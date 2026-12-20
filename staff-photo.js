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
async function decode(file){
 const url=URL.createObjectURL(file);
 try{
  const image=new Image();image.src=url;
  await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=reject;});
  return {image,close:()=>URL.revokeObjectURL(url)};
 }catch(e){URL.revokeObjectURL(url);throw e;}
}
async function resize(file){
 if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>8*1024*1024)
  throw Error('8MB以下のJPEG・PNG・WebPを選んでください。');
 const decoded=await decode(file);
 try{
  const im=decoded.image,w=im.naturalWidth,h=im.naturalHeight;
  if(!w||!h)throw Error('写真を読み込めませんでした。');
  const scale=Math.min(1,480/Math.max(w,h)),canvas=document.createElement('canvas');
  canvas.width=Math.max(1,Math.round(w*scale));canvas.height=Math.max(1,Math.round(h*scale));
  const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.drawImage(im,0,0,canvas.width,canvas.height);
  for(const q of [.82,.65,.45]){const value=canvas.toDataURL('image/jpeg',q);if(valid(value))return value;}
  throw Error('写真を縮小できませんでした。');
 }finally{decoded.close();}
}
$('m-photo').addEventListener('change',async()=>{
 const file=$('m-photo').files[0],n=++version;
 $('share-photo').checked=false;if(!file){pending=false;return;}
 pending=true;$('photo-status').textContent='写真を準備しています。';
 try{const value=await resize(file);if(n!==version)return;photo=value;preview();$('photo-status').textContent='写真を確認して保存してください。';}
 catch(e){if(n===version){$('m-photo').value='';$('photo-status').textContent=e.message||'写真を読み込めませんでした。';}}
 finally{if(n===version)pending=false;}
});
$('m-photo-remove').onclick=()=>{load('');$('share-photo').checked=false;};
root.SMCStaffPhoto={valid,load,get:()=>photo,isPending:()=>pending};
})(window);
