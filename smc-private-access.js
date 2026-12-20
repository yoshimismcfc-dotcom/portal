(function(){
'use strict';
const setupUrl=new URL('device-access.html',document.currentScript.src).href;
let panel;
function show(message){
 if(!panel){
  panel=document.createElement('aside');panel.setAttribute('role','status');
  panel.style.cssText='position:fixed;bottom:12px;left:12px;right:12px;z-index:10000;max-width:480px;margin:auto;padding:14px;border:1px solid #768cb5;border-radius:14px;background:#172a4d;color:#fff;box-shadow:0 4px 16px #0005;font:16px/1.5 system-ui';
  const info=document.createElement('p');info.style.margin='0 0 8px';
  const link=document.createElement('a');link.href=setupUrl;link.target='_blank';link.rel='noopener';link.textContent='この端末の接続状態を確認';link.style.color='#9edfff';
  const close=document.createElement('button');close.type='button';close.textContent='閉じる';close.style.marginLeft='12px';
  close.onclick=()=>{panel.remove();panel=null;};panel.append(info,link,close);document.body.append(panel);
 }
 panel.querySelector('p').textContent=message||'この端末は内部データへのアクセスが承認されていません。';
}
function denied(error){return /permission.denied|permission_denied/i.test(String(error?.code||error?.message||''));}
window.SMCPrivateAccess={show,denied};
})();
