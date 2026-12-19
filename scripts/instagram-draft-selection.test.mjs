import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const html=fs.readFileSync(new URL('../instagram-draft.html',import.meta.url),'utf8');
const start=html.indexOf("$('files').addEventListener('change'");
const end=html.indexOf("$('moveLeft').onclick",start);
assert.ok(start>=0 && end>start);
function harness(existing,initial) {
 const context={items:Array.from({length:existing},()=>({})),current:initial,handler:null,status:{textContent:''},URL:{createObjectURL:f=>f.name,revokeObjectURL(){}},update(){}};
 context.$=id=>id==='files'?{addEventListener:(_,fn)=>{context.handler=fn}}:context.status;
 context.Image=class {set src(value){Promise.resolve().then(()=>value==='broken'?this.onerror():this.onload())}};
 vm.runInNewContext(html.slice(start,end),context);
 return context;
}
const file=(name,type='image/jpeg',size=100)=>({name,type,size});
test('selects first successfully added image when files are mixed',async()=>{
 const h=harness(3,1);await h.handler({target:{files:[file('large','image/jpeg',11000000),file('ok','image/png')],value:'x'}});
 assert.equal(h.items.length,4);assert.equal(h.current,3);
});
test('keeps the current image when no file was accepted',async()=>{
 const h=harness(3,1);await h.handler({target:{files:[file('bad','image/heic'),file('broken')],value:'x'}});
 assert.equal(h.items.length,3);assert.equal(h.current,1);
});
test('keeps the current image when the photo limit is reached',async()=>{
 const h=harness(10,5);await h.handler({target:{files:[file('ok')],value:'x'}});
 assert.equal(h.items.length,10);assert.equal(h.current,5);
});
