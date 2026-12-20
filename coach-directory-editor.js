(function(){
'use strict';
const $=id=>document.getElementById(id);
let db,staff=[],published={};
function validId(id){return typeof id==='string'&&/^[A-Za-z0-9_-]{1,120}$/.test(id);}
function rows(value){return (Array.isArray(value)?value:Object.values(value||{})).filter(r=>r&&validId(r.id)&&typeof r.name==='string'&&r.name.trim());}
function status(s){$('status').textContent=s;}
function select(){
 const r=staff.find(x=>x.id===$('person').value)||((published[$('person').value])?{id:$('person').value,...published[$('person').value]}:null);
 $('form').hidden=!r;if(!r)return;
 const p=published[r.id]||{};
 $('identity').textContent=(r.role||'担当')+'｜'+r.name;
 $('phone').value=p.phone?String(p.phone).replace(/^tel:/,''):(r.phone||'');
 $('line').value=p.line||r.line||'';
 $('phoneConsent').checked=false;$('lineConsent').checked=false;
 $('revoke').disabled=!published[r.id];$('publish').disabled=!staff.some(x=>x.id===r.id);
 status(published[r.id]?'公開中です。変更時は同意を再確認してください。':'未掲載です。本人の了解を確認してください。');
}
function refresh(){
 const selected=$('person').value;
 $('person').replaceChildren(new Option('選択してください',''));
 for(const r of staff)$('person').add(new Option((r.role||'担当')+'｜'+r.name,r.id));
 for(const [id,p] of Object.entries(published))if(validId(id)&&!staff.some(r=>r.id===id))$('person').add(new Option((p.role||'担当')+'｜'+(p.name||'')+'（担当フォルダに未登録）',id));
 $('person').value=staff.some(r=>r.id===selected)||published[selected]?selected:'';
 $('person').disabled=false;select();
}
$('person').onchange=select;
$('phone').oninput=()=>$('phoneConsent').checked=false;
$('line').oninput=()=>$('lineConsent').checked=false;
$('form').onsubmit=async e=>{
 e.preventDefault();const r=staff.find(x=>x.id===$('person').value);if(!r||!db||!allowed)return;
 const phone=$('phone').value.trim(),line=$('line').value.trim(),pc=$('phoneConsent').checked,lc=$('lineConsent').checked;
 if((pc&&!SMCDirectory.phoneUrl(phone))||(lc&&!SMCDirectory.lineUrl(line))||(!pc&&!lc)){status('公開する項目の形式と本人の了解を確認してください。');return;}
 const entry=SMCDirectory.publish([{role:r.role||'担当',name:r.name,phone,line,phoneConsent:pc,lineConsent:lc}])[0];
 if(!entry||!confirm('選択した連絡先をURLを知る人に公開します。よろしいですか？'))return;
 $('publish').disabled=true;
 try{await db.ref('coachPublicDirectory/'+r.id).set(entry);status('公開設定を保存しました。');$('phoneConsent').checked=false;$('lineConsent').checked=false;}
 catch(_){status('公開できませんでした。通信またはデータベースの権限を確認してください。');}
 finally{$('publish').disabled=false;}
};
$('revoke').onclick=async()=>{
 const id=$('person').value;if(!validId(id)||!db||!allowed||!confirm('この担当者の公開連絡先を取り消しますか？'))return;
 try{await db.ref('coachPublicDirectory/'+id).remove();status('公開を取り消しました。');$('revoke').disabled=true;}
 catch(_){status('取り消せませんでした。権限を確認してください。');}
};
let attached=false,allowed=false,staffListener=null,publicListener=null;
function stop(){
 if(db&&attached){db.ref('staff/coach').off('value',staffListener);db.ref('coachPublicDirectory').off('value',publicListener);}
 attached=false;allowed=false;staff=[];published={};$('person').disabled=true;$('form').hidden=true;$('person').replaceChildren(new Option('選択してください',''));
}
function listen(d){
 db=d;attached=true;let gotStaff=false,gotPublic=false;
 function ready(){if(gotStaff&&gotPublic){refresh();if(!$('person').value)status('担当者を選んでください。');}}
 function fail(){stop();status('担当または公開設定を読み込めません。管理者に権限の確認を依頼してください。');}
 staffListener=s=>{staff=rows(s.val());gotStaff=true;ready();};
 d.ref('staff/coach').on('value',staffListener,fail);
 publicListener=s=>{published=s.val()||{};gotPublic=true;ready();};
 d.ref('coachPublicDirectory').on('value',publicListener,fail);
}
onFirebaseReady(d=>{
 const auth=window.FIREBASE_AUTH;
 if(!auth){$('authStatus').textContent='認証機能を読み込めません。';return;}
 $('signIn').onclick=async()=>{try{await auth.signInWithRedirect(new firebase.auth.GoogleAuthProvider());}catch(_){$('authStatus').textContent='認証を開始できませんでした。';}};
 $('signOut').onclick=()=>auth.signOut();
 auth.getRedirectResult().catch(()=>{$('authStatus').textContent='認証結果を取得できませんでした。';});
 auth.onAuthStateChanged(async user=>{
  stop();$('signIn').hidden=!!user;$('signOut').hidden=!user;
  if(!user){$('authStatus').textContent='公開担当者の認証が必要です。';status('認証後に担当者を選択できます。');return;}
  try{
   const token=await user.getIdTokenResult(true);
   if(auth.currentUser!==user)return;
   if(token.claims.coachDirectoryEditor!==true){$('authStatus').textContent='公開権限がありません。管理者に設定を依頼してください。';return;}
   allowed=true;$('authStatus').textContent='公開権限を確認しました。';listen(d);
  }catch(_){$('authStatus').textContent='公開権限を確認できませんでした。';}
 });
});
})();
