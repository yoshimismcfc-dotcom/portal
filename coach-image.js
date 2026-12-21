/* Coach portraits are processed in the browser. No image is sent to the model host. */
(function(root){
'use strict';
const base='https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14';
const model='https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/1/selfie_segmenter.tflite';
let segmenterPromise;
function valid(s){return typeof s==='string'&&s.length<=200000&&/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(s);}
function squareBounds(width,height,box){
 if(!box)return {x:(width-Math.min(width,height))/2,y:(height-Math.min(width,height))/2,size:Math.min(width,height)};
 const bw=box.right-box.left+1,bh=box.bottom-box.top+1;
 // Frame the head and upper body. Keep the full square inside the source.
 const size=Math.min(width,height,Math.max(bw*1.22,bh*.70));
 const clamp=(v,max)=>Math.max(0,Math.min(v,max));
 return {x:clamp((box.left+box.right+1-size)/2,width-size),y:clamp(box.top-bh*.10,height-size),size};
}
async function getSegmenter(){
 if(!segmenterPromise)segmenterPromise=(async()=>{
  const vision=await import(base+'/vision_bundle.mjs');
  const files=await vision.FilesetResolver.forVisionTasks(base+'/wasm');
  return vision.ImageSegmenter.createFromOptions(files,{baseOptions:{modelAssetPath:model,delegate:'CPU'},runningMode:'IMAGE',outputConfidenceMasks:true,outputCategoryMask:false});
 })().catch(e=>{segmenterPromise=null;throw e;});
 return segmenterPromise;
}
function canvas(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return c;}
async function isolate(image){
 const w=image.naturalWidth||image.width,h=image.naturalHeight||image.height;
 if(!w||!h)throw Error('写真のサイズを確認してください。');
 let timer;
 const segmenter=await Promise.race([getSegmenter(),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('timeout')),30000);})]).finally(()=>clearTimeout(timer));
 const scale=Math.min(1,768/Math.max(w,h));
 const input=canvas(Math.max(1,Math.round(w*scale)),Math.max(1,Math.round(h*scale)));
 input.getContext('2d').drawImage(image,0,0,input.width,input.height);
 let output;
 segmenter.segment(input,result=>{
  try{
   const masks=result.confidenceMasks;
   if(!masks||masks.length<1)throw Error('人物を検出できませんでした。');
   const mask=masks[masks.length===1?0:1],values=mask.getAsFloat32Array(),mw=mask.width,mh=mask.height;
   if(values.length!==mw*mh)throw Error('画像を処理できませんでした。');
   const m=canvas(mw,mh),ctx=m.getContext('2d'),pixels=ctx.createImageData(mw,mh);
   let left=mw,top=mh,right=-1,bottom=-1,count=0;
   for(let i=0;i<values.length;i++){
    const v=Math.max(0,Math.min(1,(values[i]-.15)/.7));
    pixels.data[4*i+3]=Math.round(255*v);
    if(values[i]>.65){const x=i%mw,y=Math.floor(i/mw);left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);count++;}
   }
   if(count<values.length*.015||count>values.length*.97||right<left)throw Error('人物の範囲を確認できませんでした。');
   ctx.putImageData(pixels,0,0);
   const cut=canvas(input.width,input.height),c=cut.getContext('2d');
   c.drawImage(input,0,0);c.globalCompositeOperation='destination-in';c.drawImage(m,0,0,cut.width,cut.height);
   output={source:cut,bounds:{left:left/mw*cut.width,right:right/mw*cut.width,top:top/mh*cut.height,bottom:bottom/mh*cut.height}};
  }finally{result.close();}
 });
 if(!output)throw Error('人物を検出できませんでした。');
 return output;
}
function frame(source,bounds,white){
 const sw=source.naturalWidth||source.width,sh=source.naturalHeight||source.height;
 const b=squareBounds(sw,sh,bounds),out=canvas(480,480),ctx=out.getContext('2d');
 if(white){ctx.fillStyle='#ffffff';ctx.fillRect(0,0,480,480);}
 ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
 ctx.drawImage(source,b.x,b.y,b.size,b.size,0,0,480,480);
 return out;
}
function decode(url){
 return new Promise((resolve,reject)=>{
  const image=new Image();image.onload=()=>resolve(image);image.onerror=()=>reject(Error('写真を読み込めませんでした。'));image.src=url;
 });
}
async function cutout(data){
 if(!valid(data))throw Error('写真の形式を確認してください。');
 const image=await decode(data),{source,bounds}=await isolate(image);
 const out=frame(source,bounds,false);
 const blob=await new Promise(resolve=>out.toBlob(resolve,'image/png'));
 if(!blob)throw Error('写真を変換できませんでした。');
 return URL.createObjectURL(blob);
}
async function process(file){
 if(!file||!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>8*1024*1024)throw Error('8MB以下のJPEG・PNG・WebPを選んでください。');
 const url=URL.createObjectURL(file);
 try{
  const image=await decode(url);
  let source=image,bounds=null,removed=false;
  try{({source,bounds}=await isolate(image));removed=true;}catch(_){/* Keep a square crop when segmentation is unavailable. */}
  const out=frame(source,bounds,true);
  for(const q of [.82,.65,.45]){const data=out.toDataURL('image/jpeg',q);if(valid(data))return {data,removed};}
  throw Error('写真を縮小できませんでした。');
 }finally{URL.revokeObjectURL(url);}
}
root.SMCCoachImage={process,cutout,valid,squareBounds};
})(window);
