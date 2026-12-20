(function(){
'use strict';
const $=id=>document.getElementById(id),button=$('publish-contact'),status=$('publish-status');
for(const [field,consent] of [['m-phone','share-phone'],['m-line','share-line']])
 $(field).addEventListener('input',()=>{$(consent).checked=false;});
button.addEventListener('click',async()=>{
 const phone=$('m-phone').value.trim(),line=$('m-line').value.trim(),pc=$('share-phone').checked,lc=$('share-line').checked;
 const role=$('m-role').value.trim(),name=$('m-name').value.trim();
 if(!role||!name||(!pc&&!lc)||(pc&&!SMCDirectory.phoneUrl(phone))||(lc&&!SMCDirectory.lineUrl(line))){
  status.textContent='担当・名前と、公開する連絡先の形式・本人の了解を確認してください。';return;
 }
 const entry=SMCDirectory.publish([{role,name,phone,line,phoneConsent:pc,lineConsent:lc}])[0];
 if(!entry)return;
 if(!confirm('選択した連絡先をURLを知る人に公開します。以前の公開内容は今回の選択で置き換わります。よろしいですか？'))return;
 button.disabled=true;
 try{
  const auth=window.FIREBASE_AUTH,db=window.FIREBASE_DB;
  if(!auth||!db)throw Error('認証機能の準備ができていません。');
  let user=auth.currentUser;
  if(!user)user=(await auth.signInWithPopup(new firebase.auth.GoogleAuthProvider())).user;
  const token=await user.getIdTokenResult(true);
  if(token.claims.coachDirectoryEditor!==true)throw Error('公開権限がありません。管理者に設定を依頼してください。');
  if(phone!==$('m-phone').value.trim()||line!==$('m-line').value.trim()||role!==$('m-role').value.trim()||name!==$('m-name').value.trim()||pc!==$('share-phone').checked||lc!==$('share-line').checked)throw Error('入力が変更されました。内容を確認して再度お試しください。');
  status.textContent='担当情報を保存しています…';
  const saved=await saveStaff();
  if(!saved){status.textContent='担当情報を保存できませんでした。';return;}
  try{await db.ref('coachPublicDirectory/'+saved.id).set(entry);}
  catch(_){alert('担当情報は保存しましたが、連絡先の公開はできませんでした。公開権限と通信を確認してください。');return;}
  alert('選択した連絡先を公開しました。担当フォルダの「連絡先の公開・他チームへの共有」から共有できます。');
 }catch(e){status.textContent=e.code?'認証できませんでした。公開設定画面から認証をお試しください。':e.message;}
 finally{button.disabled=false;}
});
})();
