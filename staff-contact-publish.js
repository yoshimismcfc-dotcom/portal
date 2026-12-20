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
async function readPublic(id){
 if(!/^[A-Za-z0-9_-]{1,120}$/.test(id))throw Error();
 const r=await fetch(base+encodeURIComponent(id)+'.json',{cache:'no-store'});
 if(!r.ok)throw Error();return r.json();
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
 const auth=window.FIREBASE_AUTH,db=window.FIREBASE_DB;
 if(!auth||!db)throw Error('クラウド接続を読み込めませんでした。');
 await new Promise((resolve,reject)=>{const off=auth.onAuthStateChanged(()=>{off();resolve();},reject);});
 let user=auth.currentUser;
 if(!user){
  try{user=(await auth.signInAnonymously()).user;}
  catch(_){throw Error('公開用の接続が許可されていません。管理者による公開設定の確認が必要です。');}
 }
 return {db,uid:user.uid};
}
for(const [field,key] of [['m-phone','phone'],['m-line','line']]){
 $(field).addEventListener('input',()=>{$('share-'+key).checked=false;updateLabel();});
}
for(const key of ['phone','line','photo'])$('share-'+key).addEventListener('change',updateLabel);
for(const field of ['m-name','m-role'])$(field).addEventListener('input',()=>{
 for(const key of ['phone','line','photo'])$('share-'+key).checked=false;
 updateLabel();
});
$('m-photo').addEventListener('change',updateLabel);
$('m-photo-remove').addEventListener('click',updateLabel);
$('publish-contact').addEventListener('click',async()=>{
 if(busy||window.SMCStaffPhoto.isPending())return;
 const coach=$('m-type').value==='coach',[pc,lc,fc]=selected();
 if(!coach){await saveStaff();return;}
 if(!pc&&!lc&&!fc){
  busy=true;try{const saved=await saveStaff(true);if(saved){await inspect(saved.id);$('publish-status').textContent='担当情報を保存しました。公開内容は変更していません。';}}finally{busy=false;}
  return;
 }
 const role=$('m-role').value.trim(),name=$('m-name').value.trim();
 const phone=pc?SMCDirectory.phoneUrl($('m-phone').value):'',line=lc?SMCDirectory.lineUrl($('m-line').value):'';
 const photo=fc?window.SMCStaffPhoto.get():'';
 if(!role||!name||(pc&&!phone)||(lc&&!line)||(fc&&!photo)){
  $('publish-status').textContent='名前・担当と、公開する項目を確認してください。';return;
 }
 if(!confirm('本人が了解した項目を、公開ページのURLを知る人に公開します。よろしいですか？'))return;
 busy=true;$('publish-contact').disabled=true;
 try{
  const {db,uid}=await deviceSession();
  const saved=await saveStaff(true);if(!saved)throw Error('担当情報を保存できませんでした。');
  const entry={role:role.slice(0,40),name:name.slice(0,60),phone,line,ownerUid:uid};
  if(photo)entry.photo=photo;
  try{await db.ref('coachPublicDirectory/'+saved.id).set(entry);}
  catch(_){throw Error('担当情報は保存しましたが、公開できませんでした。公開権限または保存端末の設定を確認してください。');}
  try{
   const p=await readPublic(saved.id);
   if(!p||p.name!==entry.name||p.role!==entry.role||(p.phone||'')!==phone||(p.line||'')!==line||(p.photo||'')!==photo)throw Error();
   $('publish-status').textContent='保存して公開ページへの反映を確認しました。';
  }catch(_){$('publish-status').textContent='保存しましたが、公開ページの反映を確認できませんでした。';}
  await inspect(saved.id);
 }catch(e){$('publish-status').textContent=e.message||'保存できませんでした。';}
 finally{busy=false;$('publish-contact').disabled=false;}
});
$('unpublish-contact').addEventListener('click',async()=>{
 const id=typeof editId==='string'?editId:null;
 if(busy||!id||!confirm('この担当者の公開内容を取り消しますか？'))return;
 busy=true;
 try{
  const {db}=await deviceSession();await db.ref('coachPublicDirectory/'+id).remove();
  await inspect(id);$('publish-status').textContent='公開を取り消しました。';
 }catch(e){$('publish-status').textContent=e.message||'取り消せませんでした。';}
 finally{busy=false;}
});
window.SMCContactUI={inspect,updateLabel};
})();
