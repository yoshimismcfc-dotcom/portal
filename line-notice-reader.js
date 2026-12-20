(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.SMCNoticeReader=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const labels={
 title:['件名','予定名','大会名','イベント名','表題'],
 date:['日時','開催日時','開催日','日程','日付','時間','開催時間'],
 venue:['会場','場所','会場名','開催場所'],
 target:['対象','対象学年','カテゴリー','カテゴリ','参加対象'],
 items:['持ち物','持参物','準備物'],
 deadline:['回答期限','返信期限','締切','締め切り'],
 common:['連絡事項','注意事項','備考','集合','集合時間','集合場所','開場','参加費','車・駐車','駐車場','台数制限','車','審判','競技形式','試合時間','募集','住所','予備日']
};
const lookup=new Map(Object.entries(labels).flatMap(([key,values])=>values.map(v=>[v,key])));
function read(raw){
 const out={title:'',common:'',date:'',venue:'',target:'',items:'',deadline:'',parent:'',coach:''};
 const other=[];let pending=null;
 const lines=String(raw||'').normalize('NFKC').replace(/\r\n?/g,'\n').split('\n');
 for(const rawLine of lines){
  const line=rawLine.trim().replace(/^[■●◆▶▷※*・\-]+\s*/,'');
  if(!line)continue;
  let label='',rest='';
  const m=line.match(/^【([^】]+)】\s*[:：]?\s*(.*)$/)||line.match(/^\[([^\]]+)\]\s*[:：]?\s*(.*)$/)||line.match(/^([^：:]{1,16})[：:]\s*(.*)$/);
  if(m){label=m[1].trim();rest=m[2].trim();}else if(lookup.has(line))label=line;
  const key=lookup.get(label);
  if(!key&&!out.title&&m&&/^【/.test(line)&&/開催概要$/.test(label)){
   out.title=label.replace(/開催概要$/,'').trim();pending=null;continue;
  }
  if(key){
   pending=null;
   if(key==='common'){other.push(label+(rest?'：'+rest:''));if(!rest)pending='common';continue;}
   if(rest)out[key]=[out[key],rest].filter(Boolean).join(' / ');
   else pending=key;
  }else if(pending){
   if(pending==='common')other[other.length-1]+='：'+line;
   else out[pending]=[out[pending],line].filter(Boolean).join(' / ');
   pending=null;
  }else other.push(rawLine.trim());
 }
 out.common=other.join('\n');
 return out;
}
function fromEvent(event,formatDate,plainDescription){
 const out={title:String(event.summary||''),date:formatDate(event),venue:String(event.location||''),target:'',items:'',deadline:'',common:'',parent:'',coach:''};
 const parsed=read(plainDescription||'');
 for(const key of ['target','items','deadline'])out[key]=parsed[key];
 if(/^U\d{1,2}$/.test(event.category||'')&&!out.target.includes(event.category))out.target=[event.category,out.target].filter(Boolean).join(' / ');
 if(event.start?.date&&!event.start?.dateTime){
  const time=parsed.date.match(/\d{1,2}:\d{2}\s*(?:〜|~|～|－|-|–|—)\s*\d{1,2}:\d{2}/);
  const single=parsed.date.match(/\d{1,2}:\d{2}/);
  out.date=event.start.date+(time?' '+time[0]:single?' '+single[0]+'（終了時刻要確認）':'（時間要確認）');
 }
 const logistics=parsed.common.split('\n').filter(line=>/^(集合|開場|参加費|車・駐車|駐車場|台数制限)[：:]/.test(line)).map(line=>line.replace(/https?:\/\/\S+|[\w.+-]+@[\w.-]+/g,'').trim());
 const notes=parsed.common.split('\n').filter(line=>/^(注意事項|連絡事項|備考)[：:]/.test(line)).join('\n');
 const opening=notes.match(/開場\s*[:：]?\s*(\d{1,2}:\d{2})/);
 const parking=notes.match(/(?:車|駐車)(?:は|が|は各|各)?\s*(?:1チーム|１チーム)?\s*(\d+\s*台(?:まで)?)/);
 if(opening&&!logistics.some(x=>x.startsWith('開場：')))logistics.push('開場：'+opening[1]);
 if(parking&&!logistics.some(x=>/^(車・駐車|駐車場|台数制限)[：:]/.test(x)))logistics.push('駐車場：'+parking[0].trim());
 out.common=logistics.join('\n');
 return out;
}
return {read,fromEvent};
});