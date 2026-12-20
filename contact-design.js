(function(){
'use strict';
function status(message){
 let node=document.getElementById('copy-status');
 if(!node){node=document.createElement('p');node.id='copy-status';node.setAttribute('role','status');document.body.append(node);}
 node.textContent=message;
}
async function copy(value){
 try{
  if(!navigator.clipboard?.writeText)throw Error();
  await navigator.clipboard.writeText(value);status('コピーしました。');return true;
 }catch(_){
  const field=document.createElement('textarea');field.value=value;field.readOnly=true;
  field.style.cssText='position:fixed;bottom:12px;left:12px;width:calc(100% - 24px);z-index:1000;padding:12px;font-size:16px';
  document.body.append(field);field.focus();field.select();
  let ok=false;try{ok=document.execCommand('copy');}catch(_){}
  if(ok){field.remove();status('コピーしました。');}
  else{
   const close=document.createElement('button');close.type='button';close.textContent='閉じる';
   close.style.cssText='position:fixed;bottom:65px;right:12px;z-index:1001;min-height:44px';
   close.onclick=()=>{field.remove();close.remove();};document.body.append(close);
   status('自動コピーできません。表示された文字を選択してコピーしてください。');
  }
  return ok;
 }
}
document.addEventListener('click',event=>{
 const button=event.target.closest('button[data-copy-value],button[data-copy-field]');
 if(!button)return;
 let value=button.dataset.copyValue;
 if(button.dataset.copyField){
  const field=document.getElementById(button.dataset.copyField);
  value=field?.value.trim();
  if(button.dataset.copyField==='m-phone')value=window.SMCDirectory?.phoneDigits(value)?SMCDirectory.formatPhone(value):'';
  if(button.dataset.copyField==='m-line')value=window.SMCDirectory?.lineUrl(value)||'';
 }
 if(value)void copy(value);else status('コピーできる内容を確認してください。');
});
document.addEventListener('DOMContentLoaded',()=>{
 const phone=document.getElementById('m-phone');
 if(phone)phone.addEventListener('blur',()=>{if(window.SMCDirectory?.phoneDigits(phone.value))phone.value=SMCDirectory.formatPhone(phone.value);});
 if(typeof window.renderCoach==='function')window.renderCoach();
});
window.SMCContactCopy={copy};
})();
