(function(){
'use strict';
const box=document.getElementById('contacts'),refresh=document.getElementById('refresh');
const url='https://yoshimi-smc-portal-default-rtdb.asia-southeast1.firebasedatabase.app/coachPublicDirectory.json';
let loading=false;
function safeLink(value,key){
 if(typeof value!=='string')return '';
 if(key==='phone')return /^tel:(?:0\d{9,10}|\+81\d{9,10})$/.test(value)?value:'';
 try{const u=new URL(value);return u.protocol==='https:'&&['line.me','lin.ee'].includes(u.hostname)&&!u.username&&!u.password&&!u.port?u.href:'';}catch(_){return '';}
}
function render(data){
 const fragment=document.createDocumentFragment();
 for(const row of Object.values(data||{}).slice(0,100)){
  if(!row||typeof row.name!=='string'||typeof row.role!=='string')continue;
  const links=[['phone','電話する'],['line','LINEで友だち追加']].map(([k,label])=>[safeLink(row[k],k),label,k]).filter(([href])=>href);
  const photo=typeof row.photo==='string'&&row.photo.length<=200000&&/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(row.photo)?row.photo:'';
  if(!links.length&&!photo)continue;
  const card=document.createElement('article'),role=document.createElement('p'),name=document.createElement('h2'),actions=document.createElement('div');
  role.className='role';role.textContent=row.role;name.textContent=row.name;actions.className='actions';
  if(photo){const img=document.createElement('img');img.className='portrait';img.src=photo;img.alt=row.name+'の顔写真';img.loading='lazy';card.append(img);}
  card.append(role,name,actions);
  for(const [href,label,key] of links){
   const a=document.createElement('a');a.href=href;a.textContent=label;
   if(key==='line'){a.target='_blank';a.rel='noopener noreferrer';}
   actions.append(a);
  }
  fragment.append(card);
 }
 if(!fragment.childNodes.length)fragment.append(document.createTextNode('現在、公開されている連絡先はありません。'));
 box.replaceChildren(fragment);
}
async function load(){
 if(loading)return;loading=true;refresh.disabled=true;box.textContent='読み込み中…';
 try{const response=await fetch(url,{cache:'no-store'});if(!response.ok)throw Error();render(await response.json());}
 catch(_){box.textContent='連絡先を読み込めませんでした。通信状況を確認して更新してください。';}
 finally{loading=false;refresh.disabled=false;}
}
refresh.addEventListener('click',load);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)void load();});
void load();
})();
