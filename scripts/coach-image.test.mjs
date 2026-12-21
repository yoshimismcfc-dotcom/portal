import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const root={};
vm.runInNewContext(readFileSync(new URL('../coach-image.js',import.meta.url),'utf8'),{window:root});
const {squareBounds,valid,process}=root.SMCCoachImage;
const plain=x=>JSON.parse(JSON.stringify(x));
test('center crop is square and stays within landscape and portrait images',()=>{
 assert.deepEqual(plain(squareBounds(800,400,null)),{x:200,y:0,size:400});
 assert.deepEqual(plain(squareBounds(400,800,null)),{x:0,y:200,size:400});
});
test('portrait framing stays within image bounds',()=>{
 for(const [w,h,box] of [[800,1000,{left:280,right:520,top:70,bottom:900}],[400,400,{left:0,right:399,top:0,bottom:399}]]){
  const {x,y,size}=squareBounds(w,h,box);
  assert.ok(size>0&&x>=0&&y>=0&&x+size<=w&&y+size<=h);
 }
});
test('storage validation retains existing JPEG limit',async()=>{
 assert.equal(valid('data:image/jpeg;base64,YQ=='),true);
 assert.equal(valid('data:image/png;base64,YQ=='),false);
 assert.equal(valid('data:image/jpeg;base64,'+'a'.repeat(200000)),false);
 await assert.rejects(process({type:'image/gif',size:10}));
});
test('staff page loads helper before photo handler and blocks saving while processing',()=>{
 const html=readFileSync(new URL('../staff.html',import.meta.url),'utf8');
 assert.ok(html.indexOf('coach-image.js')<html.indexOf('staff-photo.js'));
 assert.match(html,/isPending\(\)/);
});

test('public portraits reject untrusted sources and use transparent cutouts',async()=>{
 const {cutout}=root.SMCCoachImage;
 await assert.rejects(cutout('https://example.com/image.jpg'));
 const html=readFileSync(new URL('../coach-contact.html',import.meta.url),'utf8');
 const js=readFileSync(new URL('../coach-contact-public.js',import.meta.url),'utf8');
 const css=readFileSync(new URL('../contact-design.css',import.meta.url),'utf8');
 assert.ok(html.indexOf('coach-image.js')<html.indexOf('coach-contact-public.js'));
 assert.match(js,/SMCCoachImage\.cutout/);
 assert.match(js,/URL\.revokeObjectURL/);
 assert.match(css,/object-fit:contain/);
});
