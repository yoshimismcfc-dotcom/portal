(function(){
'use strict';
const $=id=>document.getElementById(id);
const panel=$('self-profile'),message=$('self-status'),form=$('self-form');
if(!panel)return;
let auth,db,user=null,photo='',photoTask=0,loaded=false;
function say(t){message.textContent=t;}
function show(signed){
 $('self-login').hidden=signed;$('self-redirect').hidden=signed;$('self-logout').hidden=!signed;
 form.hidden=!signed;
}
function preview(){
 const img=$('self-preview');img.hidden=!photo;
 if(photo)img.src=photo;else img.removeAttribute('src');
}
function clear(){
 form.reset();photo='';photoTask++;loaded=false;preview();
}
function validPhoto(s){return typeof s==='string'&&s.length<=200000&&/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(s);}
async function readPhoto(file){
 if(!file||!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>8*1024*1024)throw Error('8MB以下のJPEG・PNG・WebPを選んでください。');
 const bitmap=await createImageBitmap(file);
 try{
  const scale=Math.min(1,480/Math.max(bitmap.width,bitmap.height));
  const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
  const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
  for(const quality of [.82,.65,.45]){const data=canvas.toDataURL('image/jpeg',quality);if(validPhoto(data))return data;}
  throw Error('画像を縮小できませんでした。別の写真を選んでください。');
 }finally{bitmap.close();}
}
$('self-photo').addEventListener('change',async()=>{
 const file=$('self-photo').files[0],task=++photoTask;
 $('self-photo-consent').checked=false;
 if(!file)return;
 say('写真を準備しています…');$('self-save').disabled=true;
 try{const result=await readPhoto(file);if(task!==photoTask)return;photo=result;preview();say('写真のプレビューを確認してください。');}
 catch(e){if(task===photoTask){$('self-photo').value='';say(e.message||'写真を読み込めませんでした。');}}
 finally{if(task===photoTask)$('self-save').disabled=false;}
});
$('self-remove-photo').onclick=()=>{photoTask++;photo='';$('self-photo').value='';$('self-photo-consent').checked=false;$('self-save').disabled=false;preview();};
async function loadProfile(u){
 user=u;clear();show(!!u);$('self-save').disabled=true;
 if(!u){say('Googleで本人確認してから入力してください。');return;}
  say('認証中のアカウント：'+(u.email||'Googleアカウント'));
 try{
  const snap=await db.ref('coachPublicDirectory/'+u.uid).once('value');
  if(user!==u)return;
  const p=snap.val()||{};
  $('self-name').value=p.name||'';$('self-role').value=p.role||'';
  $('self-phone').value=String(p.phone||'').replace(/^tel:/,'');$('self-line').value=p.line||'';
  photo=validPhoto(p.photo)?p.photo:'';preview();loaded=true;
  say(snap.exists()?'公開中の内容を読み込みました。変更後は同意を確認して保存してください。':'認証中：'+(u.email||'Googleアカウント')+'。公開する自分の情報を入力してください。');
 }catch(_){say('公開情報を読み込めません。権限設定または通信を確認してください。');}
 finally{if(user===u)$('self-save').disabled=!loaded;}
}
function setup(){
 auth=window.FIREBASE_AUTH;db=window.FIREBASE_DB;
 if(!auth||!db){say('認証機能を読み込めませんでした。');return;}
 auth.getRedirectResult().catch(()=>say('Google認証を完了できませんでした。'));
 auth.onAuthStateChanged(u=>{void loadProfile(u);});
}
$('self-login').onclick=async()=>{try{await auth.signInWithPopup(new firebase.auth.GoogleAuthProvider());}catch(_){say('ポップアップを開けませんでした。「画面を切り替えて認証」をお試しください。');}};
$('self-redirect').onclick=async()=>{try{await auth.signInWithRedirect(new firebase.auth.GoogleAuthProvider());}catch(_){say('認証を開始できませんでした。');}};
$('self-logout').onclick=async()=>{await auth.signOut();};
for(const id of ['self-name','self-role','self-phone','self-line'])$(id).addEventListener('input',()=>{$('self-consent').checked=false;});
form.onsubmit=async e=>{
 e.preventDefault();if(!user||!loaded)return;
 const name=$('self-name').value.trim(),role=$('self-role').value.trim(),phone=$('self-phone').value.trim(),line=$('self-line').value.trim();
 const p=SMCDirectory.phoneUrl(phone),l=SMCDirectory.lineUrl(line);
 if(!name||!role||(!p&&!l&&!photo)||(phone&&!p)||(line&&!l))return say('名前・担当と、電話・LINE・写真の内容を確認してください。');
 if(!$('self-consent').checked|| (photo&&!$('self-photo-consent').checked))return say('公開する内容と顔写真について同意を確認してください。');
 const entry={name:name.slice(0,60),role:role.slice(0,40),phone:p,line:l,ownerUid:user.uid};if(photo)entry.photo=photo;
 const uid=user.uid;$('self-save').disabled=true;
 try{
  await db.ref('coachPublicDirectory/'+uid).set(entry);
  const res=await fetch('https://yoshimi-smc-portal-default-rtdb.asia-southeast1.firebasedatabase.app/coachPublicDirectory/'+encodeURIComponent(uid)+'.json',{cache:'no-store'});
  if(!res.ok)throw Error();const actual=await res.json();
  if(!actual||actual.name!==entry.name||actual.role!==entry.role||actual.phone!==entry.phone||actual.line!==entry.line||(actual.photo||'')!==(entry.photo||''))throw Error();
  $('self-consent').checked=false;$('self-photo-consent').checked=false;say('公開ページへの反映を確認しました。');
 }catch(e){say(String(e.code||'').toLowerCase().includes('permission')?'公開権限がありません。管理者に本人の公開権限の登録を依頼してください。':'公開の保存または反映を確認できません。通信と公開用データベースの権限設定を管理者に確認してください。');}
 finally{$('self-save').disabled=false;}
};
$('self-delete').onclick=async()=>{
 if(!user||!confirm('自分の公開プロフィールを取り消しますか？'))return;
 try{await db.ref('coachPublicDirectory/'+user.uid).remove();say('公開プロフィールを取り消しました。');clear();loaded=true;}
 catch(_){say('取り消せませんでした。権限と通信を確認してください。');}
};
if(typeof onFirebaseReady==='function')onFirebaseReady(setup);
})();
