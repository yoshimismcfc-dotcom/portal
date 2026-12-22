(function(){
 'use strict';
 const url=new URL('coach-contact.html',location.href).href;
 function status(message){
  const el=document.getElementById('copy-status')||document.getElementById('public-order-status');
  if(el)el.textContent=message;
 }
 async function copy(){
  try{await navigator.clipboard.writeText(url);status('コーチ連絡先の公開URLをコピーしました。');}
  catch(_){window.prompt('公開URLをコピーしてください。',url);}
 }
 document.querySelectorAll('[data-contact-share]').forEach(button=>button.addEventListener('click',async()=>{
  if(button.dataset.contactShare==='share'&&navigator.share){
   try{await navigator.share({title:'吉見SMC FC コーチ連絡先',url});return;}
   catch(e){if(e.name==='AbortError')return;}
  }
  await copy();
 }));
})();
