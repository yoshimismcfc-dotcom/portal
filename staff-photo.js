(function(root){
'use strict';
const $=id=>document.getElementById(id);
let photo='',version=0,pending=false;
function valid(s){return typeof s==='string'&&s.length<=200000&&/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(s);}
function preview(){
 const img=$('m-photo-preview');img.hidden=!photo;
 if(photo)img.src=photo;else img.removeAttribute('src');
}
function load(value){
 version++;pending=false;photo=valid(value)?value:'';
 $('m-photo').value='';$('photo-status').textContent='';preview();
}
$('m-photo').addEventListener('change',async()=>{
 const file=$('m-photo').files[0],n=++version;
 $('share-photo').checked=false;
 if(!file){pending=false;return;}
 pending=true;$('photo-status').textContent='背景を除去して正方形に整えています。初回は時間がかかります。';
 try{
  const result=await root.SMCCoachImage.process(file);
  if(n!==version)return;
  photo=result.data;preview();
  $('photo-status').textContent=result.removed?'白背景の正方形に整えました。プレビューを確認して保存してください。':'背景を除去できなかったため、元写真を正方形に切り抜きました。別の写真もお試しください。';
 }catch(e){if(n===version){$('m-photo').value='';$('photo-status').textContent=e.message||'写真を読み込めませんでした。';}}
 finally{if(n===version)pending=false;}
});
$('m-photo-remove').onclick=()=>{load('');$('share-photo').checked=false;};
root.SMCStaffPhoto={valid,load,get:()=>photo,isPending:()=>pending};
})(window);
