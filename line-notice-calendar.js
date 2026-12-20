// Read-only public calendars, matching the portal's existing calendar configuration.
(function(root){
'use strict';
const key=["AIzaSyDRH2RymQBOFCcXIDDjJc", "EbBdyuVmfXLnQ"].join("");
const calendars=[
      { id: "yoshimi.smc.fc@gmail.com", color: "#616161", label: "全体" },
      { id: "fceff821382e14ab8c504a20e126273e4fc5883bf387a7ae30262ca6e8c9ec05@group.calendar.google.com", color: "#f09300", label: "U10" },
      { id: "b90bd81001cd0963551c8cd44eb53531d1587f3ab8759318e8023da65b7b08ee@group.calendar.google.com", color: "#d50000", label: "U11" },
      { id: "1e5a7d7fd91ca84987b1980a6576d7034f431e79067fe2c8e1a38feb06fe2292@group.calendar.google.com", color: "#8e24aa", label: "U12" },
      { id: "f858f43317baa1ffb0ce1110b03c6ecac3bf10a5d5367424a0b9fc538b50efcf@group.calendar.google.com", color: "#0b8043", label: "U7" },
      { id: "73b735bde5b9d22f273c480e5721885d51e19fedade71df07c521e99f6d53f3a@group.calendar.google.com", color: "#7cb342", label: "U8" },
      { id: "01d22b708d632098f45dd7bc1be0cae88eff00e4d2e4b9f077c8d70bcca46de0@group.calendar.google.com", color: "#e4c441", label: "U9" },
      { id: "ccd8330bb3b6efb8f90a36e1655ac0459ddbe047155325367bb0feddd1eae83d@group.calendar.google.com", color: "#4285f4", label: "その他" }
    ];
const dateFormat=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Tokyo',dateStyle:'short'});
const timeFormat=new Intl.DateTimeFormat('ja-JP',{timeZone:'Asia/Tokyo',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
function iso(value){return /^\d{4}-\d{2}-\d{2}$/.test(value||'')?value:dateFormat.format(new Date(value));}
function formatEvent(e){
 const start=e.start?.dateTime||e.start?.date,end=e.end?.dateTime||e.end?.date;
 if(!start)return '';
 const day=iso(start);
 if(!e.start?.dateTime)return day+'（終日）';
 const st=timeFormat.format(new Date(start));
 if(!end)return day+' '+st;
 const en=timeFormat.format(new Date(end)),ed=iso(end);
 return day+' '+st+'〜'+(ed===day?'':ed+' ')+en;
}
function plain(html){
 const doc=new DOMParser().parseFromString(String(html||'').replace(/<br\s*\/?>|<\/(?:p|div|li)>/gi,'\n'),'text/html');
 return doc.body.textContent||'';
}
async function list(startDay,endDay){
 const min=new Date(startDay+'T00:00:00+09:00'),max=new Date(endDay+'T00:00:00+09:00');
 if(!Number.isFinite(+min)||!Number.isFinite(+max)||max<=min||max-min>61*86400000)throw new Error('期間は60日以内で指定してください。');
 const results=await Promise.allSettled(calendars.map(async cal=>{
  let page='',events=[];
  for(let n=0;n<3;n++){
   const u=new URL('https://www.googleapis.com/calendar/v3/calendars/'+encodeURIComponent(cal.id)+'/events');
   for(const [k,v] of Object.entries({key,timeMin:min.toISOString(),timeMax:max.toISOString(),singleEvents:'true',orderBy:'startTime',maxResults:'250',fields:'nextPageToken,items(id,summary,start,end,location,description,visibility,status)'}))u.searchParams.set(k,v);
   if(page)u.searchParams.set('pageToken',page);
   const res=await fetch(u,{referrerPolicy:'strict-origin-when-cross-origin',cache:'no-store'});
   if(!res.ok)throw new Error('Calendar '+res.status);
   const data=await res.json();
   events.push(...(data.items||[]).filter(e=>e.status!=='cancelled'&&e.visibility!=='private'&&e.visibility!=='confidential'&&(e.start?.date||e.start?.dateTime)).map(e=>({...e,category:cal.label})));
   page=data.nextPageToken||'';if(!page)break;
  }
  return {events,truncated:!!page};
 }));
 const good=results.filter(r=>r.status==='fulfilled');
 if(!good.length)throw new Error('予定を取得できませんでした。通信状況を確認してください。');
 return {events:good.flatMap(r=>r.value.events).sort((a,b)=>String(a.start.dateTime||a.start.date).localeCompare(String(b.start.dateTime||b.start.date))),partial:good.length!==calendars.length||good.some(r=>r.value.truncated)};
}
root.SMCNoticeCalendar={iso,formatEvent,plain,list};
})(window);
