import {awardCounts,awardFields,awardHistory,createAwardStore,fiscalYear} from "./member-awards.mjs?v=20261129-1";

const $=id=>document.getElementById(id);
const controls=$("member-award-controls"),year=$("member-award-year"),filter=$("member-award-filter");
const dialog=$("member-award-dialog"),form=$("member-award-form"),state=$("member-award-status");
const thisYear=fiscalYear(new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Tokyo",dateStyle:"short"}).format(new Date()));
let records=[],available=false,store,memberId="",editing=null,saving=false,returnButton;

let byMember=new Map();
window.memberAwardsView={
  filterActive:()=>available&&Boolean(filter.value),
  accepts:member=>!available||!filter.value||(byMember.has(String(member.id))===(filter.value==="received")),
  badge(member){
    if(!available||!member.id)return "";
    const count=byMember.get(String(member.id))||0;
    const period=year.value==="all"?"全年度":year.value+"年度";
    return '<button type="button" class="member-award-badge" data-member-award="'+escapeHtml(String(member.id))+
      '" aria-label="'+escapeHtml(member.name+"の個人賞、"+period+"で"+count+"回")+'">'+
      '<span aria-hidden="true">🏅</span> <span>'+count+'</span>'+'</button>';
  },
  refreshCounts(){
    const roster=(currentGrade==="all"?GRADES:[currentGrade]).flatMap(grade=>(data[grade]||[]).filter(member=>member?.name));
    const received=roster.filter(member=>byMember.has(String(member.id))).length;
    ["すべて","受賞記録あり","受賞記録なし"].forEach((label,i)=>{
      filter.options[i].textContent=label+"（"+[roster.length,received,roster.length-received][i]+"）";
    });
  }
};

function refresh(){
  byMember=awardCounts(records,year.value);
  render();
  if(dialog.open&&!saving)showHistory();
}

function element(tag,text){
  const node=document.createElement(tag);
  if(text!==undefined)node.textContent=text;
  return node;
}

function action(label,callback){
  const button=element("button",label);
  button.type="button";
  button.className="btn btn-outline";
  button.onclick=callback;
  return button;
}

function showHistory(){
  const history=$("member-award-history");
  const member=memberRecords[memberId];
  $("member-award-title").textContent=(member?.name||"団員")+"の個人賞";
  const rows=awardHistory(records,memberId);
  history.replaceChildren();
  if(!rows.length)history.append(element("p","受賞記録はまだありません。"));
  else if(year.value!=="all"&&!rows.some(row=>row.year===Number(year.value)))history.append(element("p",year.value+"年度の記録はありません。他の年度の履歴を表示しています。"));
  let previousYear;
  for(const row of rows){
    if(previousYear!==row.year)history.append(element("h3",row.year+"年度"));
    previousYear=row.year;
    const item=element("div");
    item.className="member-award-history-row";
    item.append(element("strong",row.title),element("span",[row.date||"日付不明",row.event].filter(Boolean).join(" ・ ")));
    item.append(action("修正",()=>{if(!saving)openEditor(row);}));
    history.append(item);
  }
  $("member-award-add").hidden=!available||!member;
}

function openEditor(row){
  if(!available||!memberRecords[memberId])return;
  form.reset();
  editing=row;
  form.elements.year.value=row?.year||(year.value==="all"?thisYear:year.value);
  form.elements.title.value=row?.title||"";
  form.elements.event.value=row?.event||"";
  form.elements.date.value=row?.date||"";
  $("member-award-delete").hidden=!row;
  form.hidden=false;
  state.textContent="";
  form.elements.title.focus();
}

async function perform(write,savedYear){
  if(!available||saving)return;
  saving=true;
  form.querySelector("fieldset").disabled=true;
  $("member-award-close").disabled=true;
  state.textContent="保存中…";
  try{
    await write();
    if(savedYear!==undefined){
      if(year.value!=="all"&&Number(year.value)!==savedYear)year.value="all";
      if(filter.value==="none")filter.value="";
    }
    form.hidden=true;
    refresh();
    showHistory();
    state.textContent=savedYear===undefined?"個人賞の記録を削除しました。":savedYear+"年度の個人賞として保存しました。";
  }catch(error){
    state.textContent=error.code?"保存できませんでした。権限と通信を確認してください。":error.message;
  }finally{
    saving=false;
    form.querySelector("fieldset").disabled=false;
    $("member-award-close").disabled=false;
  }
}

year.addEventListener("change",refresh);
filter.addEventListener("change",render);
document.addEventListener("click",event=>{
  const button=event.target.closest("[data-member-award]");
  if(!button||!available)return;
  memberId=button.dataset.memberAward;
  returnButton=button;
  form.hidden=true;
  state.textContent="";
  showHistory();
  dialog.showModal();
});
$("member-award-close").onclick=()=>dialog.close();
dialog.addEventListener("cancel",event=>{if(saving)event.preventDefault();});
dialog.addEventListener("close",()=>{
  if(returnButton?.isConnected)returnButton.focus();
  else filter.focus();
});
$("member-award-add").onclick=()=>{if(!saving)openEditor(null);};
$("member-award-cancel").onclick=()=>{form.hidden=true;state.textContent="";};
$("member-award-delete").onclick=()=>{
  if(editing&&confirm("「"+editing.title+"」の記録を削除しますか？"))void perform(()=>store.remove(editing));
};
form.addEventListener("submit",event=>{
  event.preventDefault();
  if(!available||!memberRecords[memberId])return;
  try{
    const input=Object.fromEntries(new FormData(form));
    const {record}=awardFields(memberId,input);
    void perform(()=>store.save(record,undefined,editing),record.year);
  }catch(error){state.textContent=error.message;}
});

onFirebaseReady(async()=>{
  try {
    await new Promise((resolve,reject)=>{
      const script=document.createElement("script");
      script.src="https://www.gstatic.com/firebasejs/9.23.0/firebase-firestore-compat.js";
      script.onload=resolve;
      script.onerror=reject;
      document.head.append(script);
    });
    store=createAwardStore(firebase.firestore(),()=>firebase.firestore.FieldValue.serverTimestamp());
    store.listen(rows=>{
      records=rows;
      const selected=year.value||"all";
      const years=Array.from(new Set([thisYear,thisYear-1,...records.map(row=>row.year)])).sort((a,b)=>b-a);
      year.replaceChildren(new Option("全年度","all"),...years.map(value=>new Option(value+"年度",String(value))));
      year.value=years.includes(Number(selected))?selected:"all";
      available=true;
      controls.hidden=false;
      refresh();
    },()=>{available=false;controls.hidden=true;render();});
  }catch(error){controls.hidden=true;}
});
