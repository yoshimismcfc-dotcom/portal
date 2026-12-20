(function(){
'use strict';
const box=document.getElementById('rows'),status=document.getElementById('status');
function add(row){
 const card=document.createElement('article'),fields={};
 function field(key,label,type,value){const l=document.createElement('label'),i=document.createElement('input');i.type=type;i.value=value||'';i.dataset.key=key;l.append(document.createTextNode(label+' '),i);card.append(l);fields[key]=i;}
 field('role','担当','text',row.role);field('name','掲載名','text','');field('phone','電話番号','tel','');field('phoneConsent','電話番号の公開について本人が了解','checkbox','');
 field('line','LINEの友だち追加URL','url','');field('lineConsent','LINE URLの公開について本人が了解','checkbox','');
 const remove=document.createElement('button');remove.type='button';remove.textContent='この担当を外す';remove.onclick=()=>card.remove();card.append(remove);box.append(card);
}
SMCDirectory.blank().forEach(add);
document.getElementById('add').onclick=()=>{if(box.children.length<30)add({});};
document.getElementById('export').onclick=()=>{
 const rows=[...box.children].map(card=>Object.fromEntries([...card.querySelectorAll('input')].map(i=>[i.dataset.key,i.type==='checkbox'?i.checked:i.value])));
 for(const r of rows)if((r.phoneConsent&&r.phone&&!SMCDirectory.phoneUrl(r.phone))||(r.lineConsent&&r.line&&!SMCDirectory.lineUrl(r.line))){status.textContent='電話番号またはLINE URLの形式を確認してください。';return;}
 const data=SMCDirectory.publish(rows);if(!data.length){status.textContent='本人が了解した連絡先を入力してください。';return;}
 const blob=new Blob([JSON.stringify(data,null,2)+'\n'],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='coach-directory.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
 status.textContent=data.length+'件の公開用ファイルを作成しました。内容を確認してから公開担当者が反映してください。';
};
})();
