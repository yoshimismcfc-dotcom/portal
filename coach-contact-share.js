(function(){
'use strict';
const url=new URL('coach-contact.html',location.href).href;
async function share(status){
 const message='吉見SMC コーチ連絡先';
 try{
  if(navigator.share){await navigator.share({title:message,url});status.textContent='共有画面を開きました。';return;}
  await navigator.clipboard.writeText(url);status.textContent='連絡先ページのURLをコピーしました。';
 }catch(e){
  if(e.name==='AbortError'){status.textContent='共有をキャンセルしました。';return;}
  const input=document.createElement('input');input.readOnly=true;input.value=url;input.setAttribute('aria-label','共有用URL');status.replaceChildren(input);input.select();
 }
}
document.querySelectorAll('[data-contact-share],#share').forEach(btn=>btn.addEventListener('click',()=>share(document.getElementById(btn.id==='share'?'shareStatus':btn.dataset.contactShare))));
})();
