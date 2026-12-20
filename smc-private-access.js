(function(){
'use strict';
let panel,account;
function show(message){
 if(!panel){
  panel=document.createElement('aside');panel.setAttribute('role','status');
  panel.style.cssText='position:fixed;bottom:12px;left:12px;right:12px;z-index:10000;max-width:480px;margin:auto;padding:14px;border:1px solid #768cb5;border-radius:14px;background:#172a4d;color:#fff;box-shadow:0 4px 16px #0005;font:16px/1.5 system-ui';
  const title=document.createElement('strong');title.textContent='チーム内部データへのアクセス';
  const info=document.createElement('p');info.id='smc-access-message';info.style.margin='8px 0';
  const login=document.createElement('button');login.type='button';login.textContent='Googleでログイン';
  const close=document.createElement('button');close.type='button';close.textContent='閉じる';
  for(const b of [login,close])b.style.cssText='min-height:44px;padding:8px 14px;margin:4px;border-radius:8px;cursor:pointer;font:inherit';
  login.onclick=async()=>{
   try{
    const auth=window.FIREBASE_AUTH;
    if(!auth||!window.firebase?.auth)throw Error('認証機能を読み込めませんでした。');
    const result=await auth.signInWithPopup(new firebase.auth.GoogleAuthProvider());
    account=result.user;
    info.textContent='ログインしました。承認済みアカウントでも表示できない場合は管理者に UID をお知らせください。UID：'+account.uid+'。入力中の内容を保存してから画面を再読み込みしてください。';
   }catch(e){info.textContent='ログインできませんでした。ポップアップ設定と通信を確認してください。';}
  };
  close.onclick=()=>{panel.remove();panel=null;};
  panel.append(title,info,login,close);document.body.append(panel);
 }
 const info=panel.querySelector('p');
 info.textContent=message||'内部データには承認済みアカウントが必要です。';
}
function denied(error){return /permission.denied|permission_denied/i.test(String(error?.code||error?.message||''));}
window.SMCPrivateAccess={show,denied};
})();
