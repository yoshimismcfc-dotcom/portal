(function(){
'use strict';
const box=document.getElementById('contacts'),refresh=document.getElementById('refresh');
const url='https://yoshimi-smc-portal-default-rtdb.asia-southeast1.firebasedatabase.app/coachPublicDirectory.json';
let loading=false,observer;
const portraitUrls=new Set();
function preparePortrait(img,photo){
 const run=async()=>{
  if(!window.SMCCoachImage)return;
  try{
   const url=await window.SMCCoachImage.cutout(photo);
   if(!img.isConnected){URL.revokeObjectURL(url);return;}
   portraitUrls.add(url);img.src=url;
  }catch(_){/* Keep the original photo if processing is unavailable. */}
 };
 if(observer)observer.observe(img);
 else queueMicrotask(()=>void run());
 img._preparePortrait=run;
}
function element(tag,className,text){
 const node=document.createElement(tag);if(className)node.className=className;if(text!==undefined)node.textContent=text;return node;
}
function addContact(card,key,href){
 const isPhone=key==='phone',value=isPhone?SMCDirectory.formatPhone(href):href;
 const row=element('section','contact-row');
 row.append(element('p','contact-label',isPhone?'電話番号':'LINE 友だち追加URL'));
 row.append(element('span','contact-value',value));
 const actions=element('div','contact-actions'),open=element('a','contact-action',isPhone?'電話する':'LINEを開く');
 open.href=href;
 if(!isPhone){open.target='_blank';open.rel='noopener noreferrer';}
 const copy=element('button','',isPhone?'番号をコピー':'URLをコピー');
 copy.type='button';copy.dataset.copyValue=value;
 copy.setAttribute('aria-label',isPhone?'電話番号をコピー':'LINEのURLをコピー');
 actions.append(open,copy);row.append(actions);card.append(row);
}
function render(data,order){
 if(observer)observer.disconnect();
 observer=typeof IntersectionObserver==='function'?new IntersectionObserver(entries=>{
  for(const entry of entries)if(entry.isIntersecting){
   observer.unobserve(entry.target);void entry.target._preparePortrait?.();
  }
 },{rootMargin:'120px'}):null;
 for(const url of portraitUrls)URL.revokeObjectURL(url);
 portraitUrls.clear();
 const fragment=document.createDocumentFragment();
 for(const [,row] of SMCCoachPublicOrder.sortedEntries(data,order).slice(0,100)){
  if(!row||typeof row.name!=='string'||typeof row.role!=='string')continue;
  const phone=typeof row.phone==='string'&&row.phone.startsWith('tel:')?SMCDirectory.phoneUrl(row.phone):'';
  const line=SMCDirectory.lineUrl(row.line);
  const photo=typeof row.photo==='string'&&row.photo.length<=200000&&/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(row.photo)?row.photo:'';
  if(!phone&&!line&&!photo)continue;
  const card=element('article','contact-card'),head=element('div','contact-card-head'),identity=element('div','');
  const parts=SMCDirectory.splitRole(row.role);
  identity.append(element('span','contact-role',parts.title),element('h2','',row.name));
  if(parts.grade)identity.append(element('p','contact-grade','担当学年：'+parts.grade));
  head.append(identity);
  if(photo){const img=element('img','portrait');img.src=photo;img.alt=row.name+'の顔写真';img.loading='lazy';head.append(img);preparePortrait(img,photo);}
  card.append(head);if(phone)addContact(card,'phone',phone);if(line)addContact(card,'line',line);
  fragment.append(card);
 }
 if(!fragment.childNodes.length)fragment.append(element('p','contact-foot','現在、公開されている連絡先はありません。'));
 box.replaceChildren(fragment);
}
async function fetchJson(address,timeout){
 const controller=new AbortController();
 const timer=setTimeout(()=>controller.abort(),timeout);
 try{
  const response=await fetch(address,{cache:'no-store',signal:controller.signal});
  if(!response.ok)throw Error('HTTP '+response.status);
  return await response.json();
 }finally{clearTimeout(timer);}
}
async function load(){
 if(loading)return;loading=true;refresh.disabled=true;box.textContent='読み込み中…';
 try{
  const base='https://yoshimi-smc-portal-default-rtdb.asia-southeast1.firebasedatabase.app/';
  // Never display contacts if withdrawal status could not be obtained.
  const [withdrawn,rawOrder]=await Promise.all([
   fetchJson(base+'coachPublicWithdrawals.json',15000),
   fetchJson(base+'coachPublicOrder.json',15000).catch(()=>null)
  ]);
  const order=SMCCoachPublicOrder.parse(rawOrder);
  let data={};
  if(order.length){
   const ids=order.filter(id=>!withdrawn?.[id]).slice(0,100);
   const entries=await Promise.all(ids.map(async id=>[id,await fetchJson(base+'coachPublicDirectory/'+encodeURIComponent(id)+'.json',15000)]));
   data=Object.fromEntries(entries.filter(([,row])=>row));
  }else{
   const all=await fetchJson(url,15000);
   data=Object.fromEntries(Object.entries(all||{}).filter(([id])=>!withdrawn?.[id]));
  }
  render(data,order);
 }
 catch(_){box.textContent='連絡先を読み込めませんでした。通信状況を確認して更新してください。';}
 finally{loading=false;refresh.disabled=false;}
}
refresh.addEventListener('click',load);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)void load();});
void load();
})();


