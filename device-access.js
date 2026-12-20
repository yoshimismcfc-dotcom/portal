(function(){
'use strict';
const $=id=>document.getElementById(id);
async function check(){
 const user=window.FIREBASE_AUTH?.currentUser,db=window.FIREBASE_DB;
 if(!user||!db){$('status').textContent='接続できませんでした。通信を確認して開き直してください。';return;}
 $('uid').value=user.uid;$('copy').disabled=false;
 try{
  const snap=await db.ref('smcDeviceAccess/'+user.uid).once('value');
  $('status').textContent=snap.exists()?'この端末は承認されています。利用できる機能は管理者の設定によります。':'端末IDを取得しました。内部機能を利用するには管理者の承認が必要です。';
 }catch(_){$('status').textContent='承認状態を確認できませんでした。管理者に設定を確認してください。';}
}
$('copy').onclick=async()=>{
 try{await navigator.clipboard.writeText($('uid').value);$('status').textContent='端末IDをコピーしました。';}
 catch(_){$('uid').focus();$('uid').select();$('status').textContent='選択した端末IDをコピーしてください。';}
};
$('check').onclick=check;
if(typeof onFirebaseReady==='function')onFirebaseReady(check);
})();
