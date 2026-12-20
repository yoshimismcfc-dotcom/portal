(function(){
'use strict';
const $=id=>document.getElementById(id);
const fields=['title','common','date','venue','target','items','deadline','parent','coach'];
let events=[],request=0;
function today(){return new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Tokyo',dateStyle:'short'}).format(new Date());}
function addDays(day,n){return new Date(Date.parse(day+'T00:00:00Z')+n*86400000).toISOString().slice(0,10);}
function apply(data){
 if(fields.some(k=>$(k).value.trim())&&!confirm('現在の入力内容を置き換えますか？'))return false;
 fields.forEach(k=>{$(k).value=data[k]||'';$(k).dispatchEvent(new Event('input',{bubbles:true}));});
 $('title').scrollIntoView({behavior:'smooth',block:'center'});return true;
}
$('rangeStart').value=today();$('rangeEnd').value=addDays(today(),29);
$('readNotice').onclick=()=>{
 const raw=$('rawNotice').value.trim();
 if(!raw){$('readStatus').textContent='案内文を貼り付けてください。';return;}
 const data=SMCNoticeReader.read(raw);
 if(!data.title&&!data.date&&!data.venue){$('readStatus').textContent='見出しを認識できませんでした。原文を共通欄に入れる場合は確認してください。';}
 if(apply(data))$('readStatus').textContent='入力欄に反映しました。日時・対象・会場と共通欄を確認してください。未分類の文章は共通欄に入ります。';
};
function reset(){request++;events=[];$('eventChoice').replaceChildren(new Option('先に一覧表示してください',''));$('eventChoice').disabled=true;$('importEvent').disabled=true;}
['rangeStart','rangeEnd'].forEach(k=>$(k).onchange=()=>{reset();$('loadEvents').disabled=false;$('calendarStatus').textContent='期間を変更しました。再度一覧表示してください。';});
$('loadEvents').onclick=async()=>{
 reset();const id=request,start=$('rangeStart').value,end=$('rangeEnd').value;
 if(!start||!end||end<start){$('calendarStatus').textContent='開始日と終了日を確認してください。';return;}
 $('loadEvents').disabled=true;$('calendarStatus').textContent='予定を取得しています。';
 try{
  const result=await SMCNoticeCalendar.list(start,addDays(end,1));if(id!==request)return;
  events=result.events;
  const choice=$('eventChoice');choice.replaceChildren(new Option('予定を選んでください',''));
  events.forEach((e,i)=>choice.add(new Option(SMCNoticeCalendar.formatEvent(e)+' ｜ '+e.category+' ｜ '+(e.summary||'無題'),String(i))));
  choice.disabled=!events.length;
  $('calendarStatus').textContent=events.length+'件表示しました。'+(result.partial?'一部の予定を取得できていない可能性があります。':'');
 }catch(e){if(id===request)$('calendarStatus').textContent=e.message||'取得できませんでした。';}
 finally{if(id===request)$('loadEvents').disabled=false;}
};
$('eventChoice').onchange=()=>{$('importEvent').disabled=$('eventChoice').value==='';};
$('importEvent').onclick=()=>{
 const e=events[Number($('eventChoice').value)];if(!e||$('eventChoice').value==='')return;
 const data=SMCNoticeReader.fromEvent(e,SMCNoticeCalendar.formatEvent,SMCNoticeCalendar.plain(e.description));
 window.dispatchEvent(new CustomEvent('smc:notice-event',{detail:{id:e.id,category:e.category}}));
 if(apply(data)){
  $('calendarStatus').textContent='予定から連絡文を作成しました。参加費・集合・駐車情報を確認してください。';
  $('build').click();
 }
};

const params=new URLSearchParams(location.search);
const noticeDay=params.get('noticeDate'),noticeCategory=params.get('noticeCategory'),noticeId=params.get('noticeEvent');
if(noticeDay&&/^\d{4}-\d{2}-\d{2}$/.test(noticeDay)&&Number.isFinite(Date.parse(noticeDay+'T00:00:00Z'))&&noticeCategory&&noticeId){
 $('rangeStart').value=noticeDay;$('rangeEnd').value=noticeDay;
 (async()=>{
  await $('loadEvents').onclick();
  const index=events.findIndex(e=>e.id===noticeId&&e.category===noticeCategory);
  if(index<0){$('calendarStatus').textContent='指定された予定を取得できませんでした。期間と予定を選び直してください。';return;}
  $('eventChoice').value=String(index);$('eventChoice').dispatchEvent(new Event('change'));
  $('importEvent').click();
 })();
}
})();