(function(){
 'use strict';
 const trigger=document.getElementById('recover-contacts'),list=document.getElementById('recovery-list');
 if(!trigger||!list)return;
 function element(tag,text){const e=document.createElement(tag);if(text)e.textContent=text;return e;}
 function openDialog(record,refresh){
  const dialog=element('dialog');dialog.style.cssText='max-width:min(92vw,460px);width:100%;padding:20px;border-radius:14px;color:#fff;background:#172a4d;border:1px solid #789';
  const title=element('h2',record.name+' の公開取り消し');
  const note=element('p','公開連絡先だけを取り下げます。担当フォルダの情報は残ります。');
  const label=element('label','共有の公開取り消しコード');
  const input=element('input');input.type='password';input.autocomplete='off';input.style.cssText='display:block;width:100%;padding:12px;font-size:16px;margin:8px 0';
  label.append(input);
  const status=element('p');status.setAttribute('role','status');
  const submit=element('button','公開を取り消す'),cancel=element('button','キャンセル');
  for(const b of [submit,cancel]){b.type='button';b.className='btn btn-outline';}
  cancel.onclick=()=>dialog.close();
  submit.onclick=async()=>{
   if(input.value.length<32){status.textContent='共有コードを入力してください。';return;}
   if(!confirm(record.name+' の公開連絡先を取り消しますか？'))return;
   submit.disabled=cancel.disabled=true;status.textContent='取り消しを確認しています。';
   try{await SMCContactUI.removeWithCode(record.id,input.value);input.value='';dialog.close();await refresh();}
   catch(e){status.textContent=e.message||'取り消しできませんでした。';}
   finally{submit.disabled=cancel.disabled=false;}
  };
  dialog.addEventListener('cancel',e=>{if(submit.disabled)e.preventDefault();});
  dialog.addEventListener('close',()=>{input.value='';dialog.remove();},{once:true});
  dialog.append(title,note,label,status,submit,cancel);document.body.append(dialog);dialog.showModal();
 }
 async function refresh(){
  trigger.disabled=true;list.textContent='公開一覧を読み込んでいます。';
  try{
   if(!await SMCContactUI.recoveryReady()){list.textContent='Firebaseの取り消しコード設定が必要です。管理担当者に設定を依頼してください。';return;}
   const rows=await SMCContactUI.listPublic();list.replaceChildren();
   if(!rows.length)list.textContent='公開連絡先はありません。';
   for(const record of rows){
    const row=element('p'),button=element('button','コードで取り消す');button.type='button';button.className='btn btn-outline';
    button.onclick=()=>openDialog(record,refresh);
    row.append(document.createTextNode(record.role+' '+record.name+' '),button);list.append(row);
   }
  }catch(e){list.textContent=e.message||'公開一覧を取得できませんでした。';}
  finally{trigger.disabled=false;}
 }
 trigger.onclick=refresh;
})();
