(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.SMCNoticeReader=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const labels={
 title:['件名','予定名','大会名','イベント名','表題'],
 date:['日時','開催日時','開催日','日程','日付','時間','開催時間'],
 venue:['会場','場所','会場名','開催場所'],
 target:['対象','対象学年','カテゴリー','カテゴリ','参加対象'],
 items:['持ち物','持参物','準備物'],
 deadline:['回答期限','返信期限','締切','締め切り'],
 common:['連絡事項','注意事項','備考','集合','集合時間','集合場所','開場','参加費','車・駐車','駐車場','台数制限']
};
const lookup=new Map(Object.entries(labels).flatMap(([key,values])=>values.map(v=>[v,key])));
function read(raw){
 const out={title:'',common:'',date:'',venue:'',target:'',items:'',deadline:'',parent:'',coach:''};
 const other=[];let current=null;
 const lines=String(raw||'').replace(/\r\n?/g,'\n').split('\n');
 for(let line of lines){
  line=line.trim().replace(/^[■●◆▶▷※*・\-]+\s*/,'');
  if(!line)continue;
  const match=line.match(/^(?:【([^】]+)】|\[([^\]]+)\]|([^：:]{1,12})[：:]\s*|(.{1,12})$)(.*)$/);
  let label=match&&(match[1]||match[2]||match[3]||match[4]);
  let key=lookup.get(String(label||'').trim());
  if(key){
   const rest=(match[5]||'').trim().replace(/^[：:]\s*/,'');
   current=key;
   if(key==='common'){other.push(label+(rest?'：'+rest:''));current='common';}
   else if(rest)out[key]=[out[key],rest].filter(Boolean).join(' / ');
  }else if(current&&current!=='common'&&current!=='title'&& !/^【|^[■●◆]/.test(line)){
   out[current]=[out[current],line].filter(Boolean).join(' / ');
  }else{other.push(line);current=null;}
 }
 out.common=other.join('\n');
 return out;
}
function fromEvent(event,formatDate,plainDescription){
 const out={title:String(event.summary||''),date:formatDate(event),venue:String(event.location||''),target:'',items:'',deadline:'',common:'',parent:'',coach:''};
 const parsed=read(plainDescription||'');
 for(const key of ['target','items','deadline'])out[key]=parsed[key];
 // Keep only explicitly labelled logistical details from the calendar description.
 out.common=parsed.common;
 return out;
}
return {read,fromEvent};
});
