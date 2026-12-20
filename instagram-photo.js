(function(){
'use strict';
const $=id=>document.getElementById(id),canvas=$('photoCanvas'),ctx=canvas.getContext('2d');
let image=null,boxes=[],start=null,preview=null,loadId=0,objectUrl='';
function invalidate(){if(objectUrl){URL.revokeObjectURL(objectUrl);objectUrl='';}$('photoConsent').checked=false;buttons();}
function buttons(){const ready=!!image&&$('photoConsent').checked;$('savePhoto').disabled=!ready;$('sharePhoto').disabled=!ready;$('undoPhoto').disabled=!boxes.length;}
function draw(){
 if(!image)return;
 ctx.drawImage(image,0,0,canvas.width,canvas.height);
 ctx.fillStyle='#151515';
 for(const b of boxes.concat(preview?[preview]:[]))ctx.fillRect(b.x,b.y,b.w,b.h);
}
function rect(a,b){return {x:Math.min(a.x,b.x),y:Math.min(a.y,b.y),w:Math.abs(a.x-b.x),h:Math.abs(a.y-b.y)};}
function point(e){const r=canvas.getBoundingClientRect();return {x:Math.max(0,Math.min(canvas.width,(e.clientX-r.left)*canvas.width/r.width)),y:Math.max(0,Math.min(canvas.height,(e.clientY-r.top)*canvas.height/r.height))};}
function add(b){if(b.w<2||b.h<2)return;boxes.push(b);invalidate();draw();}
$('photoFile').onchange=async()=>{
 const id=++loadId,file=$('photoFile').files[0];image=null;boxes=[];start=null;preview=null;canvas.hidden=true;invalidate();
 if(!file)return;
 if(!['image/jpeg','image/png','image/webp'].includes(file.type)){$('photoStatus').textContent='JPEG・PNG・WebPを選んでください。';return;}
 if(file.size>25*1024*1024){$('photoStatus').textContent='25MB以下の画像を選んでください。';return;}
 const url=URL.createObjectURL(file),img=new Image();
 try{img.src=url;await img.decode();if(id!==loadId)return;
  const scale=Math.min(1,1600/Math.max(img.naturalWidth,img.naturalHeight));
  canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));
  image=img;canvas.hidden=false;draw();$('photoStatus').textContent='隠したい顔や名札を指で囲んでください。';
 }catch(_){if(id===loadId)$('photoStatus').textContent='画像を開けませんでした。JPEGまたはPNGでお試しください。';}
 finally{URL.revokeObjectURL(url);}
};
canvas.onpointerdown=e=>{if(!image||start)return;e.preventDefault();start=point(e);canvas.setPointerCapture(e.pointerId);};
canvas.onpointermove=e=>{if(!start)return;preview=rect(start,point(e));draw();};
canvas.onpointerup=e=>{if(!start)return;const b=rect(start,point(e));start=null;preview=null;add(b);draw();};
canvas.onpointercancel=()=>{start=null;preview=null;draw();};
$('undoPhoto').onclick=()=>{boxes.pop();invalidate();draw();};
$('clearPhoto').onclick=()=>{boxes=[];invalidate();draw();};
$('addCenter').onclick=()=>{if(image)add({x:canvas.width*.35,y:canvas.height*.35,w:canvas.width*.3,h:canvas.height*.3});};
$('photoConsent').onchange=buttons;
function blob(){return new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error('画像を作成できませんでした。')),'image/jpeg',.92));}
$('savePhoto').onclick=async()=>{if(!image||!$('photoConsent').checked)return;try{
 const b=await blob();if(!image||!$('photoConsent').checked)return;
 if(objectUrl)URL.revokeObjectURL(objectUrl);objectUrl=URL.createObjectURL(b);
 const a=document.createElement('a');a.href=objectUrl;a.download='yoshimi-smc-photo.jpg';a.click();
 $('photoStatus').textContent='加工済み画像の保存を開始しました。';
}catch(e){$('photoStatus').textContent=e.message;}};
$('sharePhoto').onclick=async()=>{if(!image||!$('photoConsent').checked)return;try{
 const b=await blob();if(!image||!$('photoConsent').checked)return;
 const file=new File([b],'yoshimi-smc-photo.jpg',{type:'image/jpeg'});
 if(!navigator.canShare||!navigator.canShare({files:[file]})){$('photoStatus').textContent='この端末は画像共有に対応していません。画像を保存してInstagramで選んでください。';return;}
 await navigator.share({files:[file]});
 $('photoStatus').textContent='共有画面を閉じました。Instagramで投稿結果を確認してください。';
}catch(e){if(e.name!=='AbortError')$('photoStatus').textContent='共有できませんでした。画像を保存してお試しください。';}};
buttons();
})();