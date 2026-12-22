(function(){
'use strict';
const $=id=>document.getElementById(id);
const base='https://yoshimi-smc-portal-default-rtdb.asia-southeast1.firebasedatabase.app/coachPublicDirectory/';
let generation=0,busy=false;
function selected(){return ['phone','line','photo'].map(k=>$('share-'+k).checked);}
function updateLabel(){
 const coach=$('m-type').value==='coach';
 $('publish-contact').textContent=coach&&selected().some(Boolean)?'保存して公開する':'担当情報を保存';
}
function withTimeout(promise,ms,message){
 let timer;
 return Promise.race([promise,new Promise((_,reject)=>{
  timer=setTimeout(()=>reject(Error(message)),ms);
 })]).finally(()=>clearTimeout(timer));
}
async function cloud(){
 if(!window.FIREBASE_DB||!window.FIREBASE_AUTH){
  if(typeof onFirebaseReady!=='function')throw Error('クラウド接続を読み込めませんでした。');
  await withTimeout(new Promise(resolve=>onFirebaseReady(resolve)),15000,'クラウド接続がタイムアウトしました。通信を確認してください。');
 }
 const auth=window.FIREBASE_AUTH,db=window.FIREBASE_DB;
 if(!auth||!db)throw Error('認証機能を読み込めませんでした。通信を確認してください。');
 return {auth,db};
}
async function readPublic(id){
 if(!/^[A-Za-z0-9_-]{1,120}$/.test(id))throw Error('担当者IDを確認してください。');
 const {db}=await cloud();
 const snap=await withTimeout(db.ref('coachPublicDirectory/'+id).once('value'),15000,'公開状態の確認がタイムアウトしました。');
 return snap.val();
}
async function inspect(id){
 const n=++generation;$('unpublish-contact').hidden=true;
 $('publication-state').textContent=id?'公開状態を確認しています。':'新規の担当者は未公開です。';
 if(!id)return;
 try{
  const p=await readPublic(id);if(n!==generation)return;
  $('publication-state').textContent=p?'公開中：'+[p.phone?'電話':'',p.line?'LINE':'',p.photo?'顔写真':''].filter(Boolean).join('・'):'公開ページには未掲載です。';
  $('unpublish-contact').hidden=!p;
  if(p&&$('m-type').value==='coach'){
   $('share-phone').checked=!!p.phone&&SMCDirectory.phoneUrl($('m-phone').value)===p.phone;
   $('share-line').checked=!!p.line&&SMCDirectory.lineUrl($('m-line').value)===p.line;
   $('share-photo').checked=!!p.photo&&window.SMCStaffPhoto.get()===p.photo;
   updateLabel();
  }
 }catch(_){if(n===generation)$('publication-state').textContent='公開状態を読み込めません。通信状況を確認してください。';}
}
// No Google dialog. Firebase creates a device-local anonymous session for write protection.
async function deviceSession(){
 const {auth,db}=await cloud();
 await withTimeout(new Promise((resolve,reject)=>{
  let off=()=>{};
  off=auth.onAuthStateChanged(()=>{off();resolve();},reject);
 }),15000,'公開用の接続がタイムアウトしました。');
 let user=auth.currentUser;
 if(!user){
  try{user=(await withTimeout(auth.signInAnonymously(),15000,'匿名接続がタイムアウトしました。')).user;}
  catch(e){
   const code=String(e&&e.code||'');
   if(code==='auth/operation-not-allowed')throw Error('匿名接続が無効です。管理者に連絡してください。');
   if(code==='auth/network-request-failed')throw Error('通信できませんでした。接続を確認してください。');
   throw Error(e.message||'公開用の接続を開始できませんでした。');
  }
 }
 if(!user||!user.uid)throw Error('公開用の接続を確認できませんでした。');
 return {db,uid:user.uid};
}
function publicationError(error,record,uid,checked){
 const code=String(error&&error.code||'').toLowerCase();
 if(code.includes('permission')||code.includes('denied')){
  if(checked&&record&&record.ownerUid&&record.ownerUid!==uid)
   return 'この公開情報は別の接続で登録されています。登録時の端末・ブラウザでお試しください。使えない場合は管理者に所有者の確認を依頼してください。';
  if(checked&&record&&!record.ownerUid)
   return '旧登録の公開情報です。管理者に所有者と公開設定の確認を依頼してください。';
  return '公開先への書き込みが拒否されました。管理者に公開用データベースのルールと認証設定を確認してもらってください。';
 }
 return error&&error.message||'公開できませんでした。通信を確認してください。';
}
for(const [field,key] of [['m-phone','phone'],['m-line','line']]){
 $(field).addEventListener('input',()=>{$('share-'+key).checked=false;updateLabel();});
}
for(const key of ['phone','line','photo'])$('share-'+key).addEventListener('change',updateLabel);
for(const field of ['m-name'])$(field).addEventListener('input',()=>{
 for(const key of ['phone','line','photo'])$('share-'+key).checked=false;
 updateLabel();
});
for(const field of ['m-role','m-grade'])$(field).addEventListener('input',()=>{
 $('publish-status').textContent='肩書き・担当学年は「保存して公開する」で反映されます。';
 updateLabel();
});
$('m-photo').addEventListener('change',updateLabel);
$('m-photo-remove').addEventListener('click',updateLabel);
$('publish-contact').addEventListener('click',async()=>{
 if(busy||window.SMCStaffPhoto.isPending())return;
 const coach=$('m-type').value==='coach',[pc,lc,fc]=selected();
 if(!coach){await saveStaff();return;}
 if(!pc&&!lc&&!fc){
  busy=true;$('publish-contact').disabled=true;
  try{
   const saved=await saveStaff(true);if(!saved)return;
   const existing=await readPublic(saved.id);
   if(existing&&existing.role!==saved.role){
    const {db,uid}=await deviceSession();
    try{
     await withTimeout(db.ref('coachPublicDirectory/'+saved.id).update({role:saved.role}),20000,'公開保存の応答を確認できません。');
    }catch(e){throw Error('担当情報は保存しました。'+publicationError(e,existing,uid,true));}
    const verified=await readPublic(saved.id);
    if(!verified||verified.role!==saved.role)throw Error('担当情報は保存しました。公開欄の反映を確認できませんでした。');
    await inspect(saved.id);$('publish-status').textContent='肩書き・担当学年の公開反映を確認しました。';
   }else{
    await inspect(saved.id);$('publish-status').textContent=existing?'担当情報を保存しました。公開肩書きも一致しています。':'担当情報を保存しました。公開ページには未掲載です。';
   }
  }catch(e){$('publish-status').textContent=e.message||'公開状態を確認できませんでした。';}
  finally{busy=false;$('publish-contact').disabled=false;}
  return;
 }
 const title=$('m-role').value.trim(),role=SMCDirectory.composeRole(title,$('m-grade').value),name=$('m-name').value.trim();
 if(role.length>40){$('publish-status').textContent='肩書きと担当学年を合わせて40文字以内にしてください。';return;}
 const phone=pc?SMCDirectory.phoneUrl($('m-phone').value):'',line=lc?SMCDirectory.lineUrl($('m-line').value):'';
 const photo=fc?window.SMCStaffPhoto.get():'';
 if(!title||!name||(pc&&!phone)||(lc&&!line)||(fc&&!photo)){
  $('publish-status').textContent='名前・担当と、公開する項目を確認してください。';return;
 }
 if(!confirm('本人が了解した項目を、公開ページのURLを知る人に公開します。よろしいですか？'))return;
 busy=true;$('publish-contact').disabled=true;
 try{
  const {db,uid}=await deviceSession();
  const saved=await saveStaff(true);if(!saved)throw Error('担当情報を保存できませんでした。');
  const entry={role:role.slice(0,40),name:name.slice(0,60),phone,line,ownerUid:uid};
  if(photo)entry.photo=photo;
  try{await withTimeout(db.ref('coachPublicDirectory/'+saved.id).set(entry),20000,'公開保存の応答を確認できません。公開状態を更新してから再試行してください。');}
  catch(e){
   let record=null,checked=false;
   if(/permission|denied/i.test(String(e&&e.code||''))){
    try{record=await readPublic(saved.id);checked=true;}catch(_){}
   }
   throw Error('担当情報は保存しました。'+publicationError(e,record,uid,checked));
  }
  try{
   const p=await readPublic(saved.id);
   if(!p||p.name!==entry.name||p.role!==entry.role||(p.phone||'')!==phone||(p.line||'')!==line||(p.photo||'')!==photo)throw Error();
   $('publish-status').textContent='保存して公開ページへの反映を確認しました。';
  }catch(_){$('publish-status').textContent='保存しましたが、公開ページの反映を確認できませんでした。';}
  await inspect(saved.id);
  try{await SMCCoachPublicOrder.sync(db);}catch(_){$('publish-status').textContent+=' 公開順の同期に失敗しました。担当フォルダの「公開順を同期」をお試しください。';}
 }catch(e){$('publish-status').textContent=e.message||'保存できませんでした。';}
 finally{busy=false;$('publish-contact').disabled=false;}
});
// Remove the public record before deleting its roster entry. Database rules
// remain the authority for whether this device may remove a record.
async function removePublic(id){
 const record=await readPublic(id);
 if(!record)return;
 const {db,uid}=await deviceSession();
 if(record.ownerUid&&record.ownerUid!==uid)throw Error('公開情報は別の端末・ブラウザで登録されています。登録時の端末で公開を取り消してください。');
 try{await withTimeout(db.ref('coachPublicDirectory/'+id).remove(),20000,'公開削除の応答を確認できません。');}
 catch(e){throw Error(publicationError(e,record,uid,true));}
 if(await readPublic(id))throw Error('公開情報の削除を確認できませんでした。');
 try{await SMCCoachPublicOrder.sync(db);}catch(_){/* Ordering is refreshed separately. */}
}
async function listOrphans(){
 const {db}=await cloud();
 const snap=await withTimeout(db.ref('coachPublicDirectory').once('value'),15000,'公開一覧を読み込めませんでした。');
 const roster=await withTimeout(db.ref('staff/coach').once('value'),15000,'担当一覧を読み込めませんでした。');
 const ids=new Set(Object.values(roster.val()||{}).filter(Boolean).map(r=>r.id));
 return Object.entries(snap.val()||{}).filter(([id,row])=>row&&!ids.has(id));
}
$('unpublish-contact').addEventListener('click',async()=>{
 const id=typeof editId==='string'?editId:null;
 if(busy||!id||!confirm('この担当者の公開内容を取り消しますか？'))return;
 busy=true;
 try{
  const {db}=await deviceSession();await db.ref('coachPublicDirectory/'+id).remove();
  await inspect(id);$('publish-status').textContent='公開を取り消しました。';
  try{await SMCCoachPublicOrder.sync(db);}catch(_){$('publish-status').textContent+=' 公開順の同期を確認してください。';}
 }catch(e){$('publish-status').textContent=e.message||'取り消せませんでした。';}
 finally{busy=false;}
});
// Cross-device withdrawal requires a private server-verified recovery code.
async function listPublic(){
 const {db}=await cloud();
 const snap=await withTimeout(db.ref('coachPublicDirectory').once('value'),15000,'公開一覧を読み込めませんでした。');
 return Object.entries(snap.val()||{}).filter(([id,row])=>/^[A-Za-z0-9_-]{1,120}$/.test(id)&&row&&typeof row.name==='string')
  .map(([id,row])=>({id,name:row.name,role:row.role||''}));
}
async function recoveryReady(){
 const {db}=await cloud();
 try{
  await withTimeout(db.ref('coachDirectoryDeleteRequests').once('value'),15000,'設定確認がタイムアウトしました。');
  return false;
 }catch(e){
  if(/permission|denied/i.test(String(e&&e.code||'')))return true;
  throw e;
 }
}
async function removeWithCode(id,code){
 if(!/^[A-Za-z0-9_-]{1,120}$/.test(id)||typeof code!=='string'||code.length<32)
  throw Error('公開取り消しコードを確認してください。');
 if(!await recoveryReady())throw Error('Firebaseの取り消し設定が未完了です。');
 const {db,uid}=await deviceSession();
 const request=db.ref('coachDirectoryDeleteRequests/'+id);
 let attempted=false;
 try{
  attempted=true;
  await withTimeout(request.set({uid,code}),20000,'取り消し要求の応答を確認できません。公開状態を確認してください。');
  await withTimeout(db.ref('coachPublicDirectory/'+id).remove(),20000,'削除の応答を確認できません。公開状態を確認してください。');
  if(await readPublic(id))throw Error('公開取り消しを確認できませんでした。');
  try{await SMCCoachPublicOrder.sync(db);}catch(_){}
 }catch(e){
  if(/permission|denied/i.test(String(e&&e.code||'')))
   throw Error('コードが違うか、Firebase側の取り消し設定が未完了です。');
  throw e;
 }finally{
  if(attempted)try{await withTimeout(request.remove(),10000,'取り消し要求の整理を確認できません。');}catch(_){}
 }
}
window.SMCContactUI={inspect,updateLabel,removePublic,listOrphans,listPublic,removeWithCode,recoveryReady};
})();


