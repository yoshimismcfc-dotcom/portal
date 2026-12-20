(function(){
'use strict';
const $=id=>document.getElementById(id);
const button=$('publish-contact'),status=$('publish-status'),state=$('publication-state'),remove=$('unpublish-contact');
const base='https://yoshimi-smc-portal-default-rtdb.asia-southeast1.firebasedatabase.app/coachPublicDirectory/';
let generation=0,busy=false;
function validId(id){return typeof id==='string'&&/^[A-Za-z0-9_-]{1,120}$/.test(id);}
async function readPublic(id){
 if(!validId(id))throw Error('担当IDを確認してください。');
 const r=await fetch(base+encodeURIComponent(id)+'.json',{cache:'no-store'});
 if(!r.ok)throw Error('公開状態を読み込めませんでした。');
 return r.json();
}
function updateLabel(){
 const coach=$('m-type').value==='coach';
 button.textContent=coach&&($('share-phone').checked||$('share-line').checked)?'保存して公開する':'担当情報を保存';
}
async function inspect(id){
 const n=++generation;remove.hidden=true;state.textContent=id?'公開状態を確認しています。':'新規の担当者は未公開です。';
 if(!id)return;
 try{
  const p=await readPublic(id);if(n!==generation)return;
  state.textContent=p?'公開中：'+[p.phone?'電話':'',p.line?'LINE':''].filter(Boolean).join('・'):'公開ページには未掲載です。';
  remove.hidden=!p;
  if(p&&$('m-type').value==='coach'){
   $('share-phone').checked=Boolean(p.phone&&SMCDirectory.phoneUrl($('m-phone').value)===p.phone);
   $('share-line').checked=Boolean(p.line&&SMCDirectory.lineUrl($('m-line').value)===p.line);
   updateLabel();
  }
 }catch(_){if(n===generation)state.textContent='公開状態を確認できません。通信状況を確認してください。';}
}
async function authorize(){
 const auth=window.FIREBASE_AUTH,db=window.FIREBASE_DB;
 if(!auth||!db)throw Error('認証機能を読み込めません。再読み込みしてください。');
 let user=auth.currentUser;
 if(!user){
  try{user=(await auth.signInWithPopup(new firebase.auth.GoogleAuthProvider())).user;}
  catch(_){throw Error('Google認証を完了できませんでした。「共有・公開の管理」から認証をお試しください。');}
 }
 const token=await user.getIdTokenResult(true);
 if(token.claims.coachDirectoryEditor!==true)throw Error('公開権限がありません。管理者に公開権限の設定を依頼してください。');
 return db;
}
for(const [field,consent] of [['m-phone','share-phone'],['m-line','share-line']]){
 $(field).addEventListener('input',()=>{$(consent).checked=false;updateLabel();});
 $(consent).addEventListener('change',updateLabel);
}
button.addEventListener('click',async()=>{
 if(busy)return;
 const coach=$('m-type').value==='coach';
 const pc=coach&&$('share-phone').checked,lc=coach&&$('share-line').checked;
 if(!pc&&!lc){
  if(!coach){await saveStaff();return;}
  busy=true;button.disabled=true;
  try{const saved=await saveStaff(true);if(saved){await inspect(saved.id);status.textContent='担当情報を保存しました。公開ページの内容は変更していません。';}}
  finally{busy=false;button.disabled=false;}
  return;
 }
 const phone=$('m-phone').value.trim(),line=$('m-line').value.trim(),role=$('m-role').value.trim(),name=$('m-name').value.trim();
 if(!role||!name||(pc&&!SMCDirectory.phoneUrl(phone))||(lc&&!SMCDirectory.lineUrl(line))){
  status.textContent='担当・名前と、選んだ連絡先の形式を確認してください。';return;
 }
 const entry=SMCDirectory.publish([{role,name,phone,line,phoneConsent:pc,lineConsent:lc}])[0];
 if(!entry)return;
 if(!confirm('本人が了解した項目を公開します。以前の公開内容は今回の選択に置き換わります。よろしいですか？'))return;
 busy=true;button.disabled=true;
 try{
  status.textContent='公開権限を確認しています。';
  const db=await authorize();
  if(phone!==$('m-phone').value.trim()||line!==$('m-line').value.trim()||role!==$('m-role').value.trim()||name!==$('m-name').value.trim()||pc!==$('share-phone').checked||lc!==$('share-line').checked)throw Error('入力が変更されました。内容を確認してください。');
  const saved=await saveStaff(true);
  if(!saved)throw Error('担当情報を保存できませんでした。');
  try{await db.ref('coachPublicDirectory/'+saved.id).set(entry);}
  catch(_){throw Error('担当情報は保存しましたが、公開できませんでした。権限と通信を確認してください。');}
  $('share-phone').checked=false;$('share-line').checked=false;updateLabel();
  await inspect(saved.id);
  try{
   const actual=await readPublic(saved.id);
   if(!actual||actual.role!==entry.role||actual.name!==entry.name||(actual.phone||'')!==entry.phone||(actual.line||'')!==entry.line)throw Error();
   status.textContent='公開ページへの反映を確認しました。「公開ページを確認」から表示できます。';
  }catch(_){status.textContent='公開設定は保存しましたが、公開ページへの反映は確認できませんでした。公開ページを再読み込みしてください。';}
 }catch(e){status.textContent=e.message||'公開できませんでした。';}
 finally{busy=false;button.disabled=false;}
});
remove.addEventListener('click',async()=>{
 const id=typeof editId==='string'?editId:null;
 if(busy||!validId(id)||!confirm('この担当者の公開連絡先を取り消しますか？'))return;
 busy=true;remove.disabled=true;
 try{
  const db=await authorize();await db.ref('coachPublicDirectory/'+id).remove();
  await inspect(id);status.textContent='公開設定を取り消しました。';
 }catch(e){status.textContent=e.message||'公開を取り消せませんでした。';}
 finally{busy=false;remove.disabled=false;}
});
window.SMCContactUI={inspect,updateLabel};
})();
