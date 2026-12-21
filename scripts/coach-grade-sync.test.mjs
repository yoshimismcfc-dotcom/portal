import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const source=readFileSync(new URL('../staff-contact-publish.js',import.meta.url),'utf8');
async function run(record,deny=false){
 const elements={},updates=[];
 const el=id=>elements[id]??=({value:'',checked:false,textContent:'',hidden:false,handlers:{},addEventListener(t,f){this.handlers[t]=f;}});
 const auth={currentUser:{uid:'owner'},onAuthStateChanged(f){queueMicrotask(f);return ()=>{};}};
 const db={ref:path=>({once:async()=>({val:()=>record}),update:async patch=>{if(deny)throw Object.assign(Error('denied'),{code:'PERMISSION_DENIED'});updates.push({path,patch});Object.assign(record,patch);}})};
 const window={FIREBASE_AUTH:auth,FIREBASE_DB:db,SMCStaffPhoto:{get:()=>'',isPending:()=>false}};
 const context={window,document:{getElementById:el},saveStaff:async()=>({id:'s1',role:'コーチ｜担当学年：2年'}),setTimeout,clearTimeout,queueMicrotask};
 vm.runInNewContext(source,context);
 el('m-type').value='coach';
 await el('publish-contact').handlers.click();
 return {updates,status:el('publish-status').textContent};
}
test('existing publication updates only role',async()=>{
 const record={role:'コーチ',phone:'existing',ownerUid:'owner'};
 const r=await run(record);
 assert.equal(r.updates.length,1);
 assert.deepEqual(Object.keys(r.updates[0].patch),['role']);
 assert.equal(record.phone,'existing');assert.equal(record.ownerUid,'owner');
 assert.match(r.status,/公開反映を確認/);
});
test('unpublished record stays unpublished',async()=>{
 const r=await run(null);assert.equal(r.updates.length,0);assert.match(r.status,/未掲載/);
});
test('denied writes report ownership problem',async()=>{
 const r=await run({role:'コーチ',ownerUid:'other'},true);assert.match(r.status,/別の接続/);
});
