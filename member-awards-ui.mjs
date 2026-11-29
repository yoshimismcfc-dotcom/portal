import {awardFields,awardHistory,createAwardStore,fiscalYear} from "./member-awards.mjs";

const $=id=>document.getElementById(id);
const controls=$("member-award-controls"),year=$("member-award-year"),filter=$("member-award-filter");
const dialog=$("member-award-dialog"),form=$("member-award-form"),state=$("member-award-status");
const thisYear=fiscalYear(new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Tokyo",dateStyle:"short"}).format(new Date()));
let records=[],available=false,canEdit=false,store,memberId="",editing=null,saving=false,editorSerial=0,returnButton;

function counts(){
  const map=new Map();
  for(const row of records)if(row.year===Number(year.value))map.set(row.memberId,(map.get(row.memberId)||0)+1);
  return map;
}

let byMember=new Map();
window.memberAwardsView={
  filterActive:()=>available&&Boolean(filter.value),
  accepts:member=>!available||!filter.value||(byMember.has(String(member.id))===(filter.value==="received")),
  badge(member){
    if(!available||!member.id)return "";
    const count=byMember.get(String(member.id))||0;
    return '<button type="button" class="member-award-badge" data-member-award="'+escapeHtml(String(member.id))+
      '" aria-label="'+escapeHtml(member.name+"の個人賞"+(count?count+"回":"、受賞記録なし"))+'">'+
      (count?"🏅 "+count+"回":"個人賞なし")+'</button>';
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
  byMember=counts();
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
  if(!rows.some(row=>row.year===Number(year.value)))history.append(element("p",year.value+"年度の受賞記録はありません。"));
  let previousYear;
  for(const row of rows){
    if(previousYear!==row.year)history.append(element("h3",row.year+"年度"));
    previousYear=row.year;
    const item=element("div");
    item.className="member-award-history-row";
    item.append(element("strong",row.title),element("span",[row.date||"日付不明",row.event].filter(Boolean).join(" ・ ")));
    item.append(action("修正",()=>{if(!saving)void openEditor(row);}));
    history.append(item);
  }
  $("member-award-add").hidden=!available||!member;
}

async function openEditor(row){
  const serial=++editorSerial;
  if(!available||!memberRecords[memberId])return;
  form.reset();
  editing=row;
  form.elements.year.value=row?.year||year.value;
  form.elements.title.value=row?.title||"";
  form.elements.event.value=row?.event||"";
  form.elements.date.value=row?.date||"";
  const loadMemo=Boolean(row&&canEdit);
  form.elements.memo.closest("label").hidden=Boolean(row&&!canEdit);
  form.elements.memo.disabled=Boolean(row);
  $("member-award-delete").hidden=!row;
  $("member-award-save").disabled=loadMemo;
  form.hidden=false;
  state.textContent=loadMemo?"メモを読み込んでいます…":"";
  form.elements.title.focus();
  if(!loadMemo)return;
  try{
    const memo=await store.getMemo(row.id);
    if(serial!==editorSerial||!canEdit)return;
    form.elements.memo.value=memo;
    form.elements.memo.disabled=false;
    $("member-award-save").disabled=false;
    state.textContent="";
  }catch(error){
    if(serial===editorSerial)state.textContent="メモを読み込めませんでした。履歴から開き直してください。";
  }
}

async function perform(write){
  if(!available||saving)return;
  saving=true;
  form.querySelector("fieldset").disabled=true;
  $("member-award-close").disabled=true;
  state.textContent="保存中…";
  try{
    await write();
    ++editorSerial;
    form.hidden=true;
    showHistory();
    state.textContent="個人賞の記録を更新しました。";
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
  editorSerial++;
  if(returnButton?.isConnected)returnButton.focus();
  else filter.focus();
});
$("member-award-add").onclick=()=>{if(!saving)void openEditor(null);};
$("member-award-cancel").onclick=()=>{editorSerial++;form.hidden=true;state.textContent="";};
$("member-award-delete").onclick=()=>{
  if(editing&&confirm("「"+editing.title+"」の記録を削除しますか？"))void perform(()=>store.remove(editing));
};
form.addEventListener("submit",event=>{
  event.preventDefault();
  if(!available||!memberRecords[memberId])return;
  try{
    const input=Object.fromEntries(new FormData(form));
    const {record,memo}=awardFields(memberId,input);
    void perform(()=>store.save(record,input.memo===undefined?undefined:memo,editing));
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
      const selected=year.value||String(thisYear);
      const years=Array.from(new Set([thisYear,thisYear-1,...records.map(row=>row.year)])).sort((a,b)=>b-a);
      year.replaceChildren(...years.map(value=>new Option(value+"年度",String(value))));
      year.value=years.includes(Number(selected))?selected:String(thisYear);
      available=true;
      controls.hidden=false;
      refresh();
    },()=>{available=false;controls.hidden=true;render();});
    const auth=window.FIREBASE_AUTH;
    if(!auth)return;
    $("member-award-login").hidden=false;
    $("member-award-login").onclick=async()=>{
      try{
        await auth.setPersistence(firebase.auth.Auth.Persistence.SESSION);
        await auth.signInWithPopup(new firebase.auth.GoogleAuthProvider());
      }catch(error){$("member-award-auth-status").textContent="Googleログインを完了できませんでした。";}
    };
    $("member-award-logout").onclick=()=>auth.signOut();
    let authSerial=0;
    auth.onAuthStateChanged(async user=>{
      const serial=++authSerial;
      const wasEditor=canEdit;
      canEdit=false;
      if(wasEditor&&editing&&!form.hidden&&!saving){
        editorSerial++;
        form.hidden=true;
        state.textContent="";
      }
      $("member-award-login").hidden=Boolean(user);
      $("member-award-logout").hidden=!user;
      if(dialog.open)showHistory();
      let allowed=false;
      try{if(user?.emailVerified)allowed=await store.canEdit(user.uid);}catch(error){}
      if(serial!==authSerial)return;
      canEdit=allowed;
      $("member-award-auth-status").textContent=user?(allowed?"非公開メモを確認・修正できます。":"このアカウントでは非公開メモを閲覧できません。"):"";
      if(dialog.open)showHistory();
    });
  }catch(error){controls.hidden=true;}
});
