const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const D=require('../coach-directory.js'),P=require('../annual-plan.js'),S=require('../notice-status.js');
test('contact export includes only individually consented channels',()=>{
 const row={role:'会計',name:'担当',phone:'090-1234-5678',line:'https://line.me/ti/p/example',phoneConsent:true,lineConsent:false};
 assert.deepEqual(D.publish([row]),[{role:'会計',name:'担当',phone:'tel:09012345678',line:''}]);
 assert.deepEqual(D.publish([{...row,phoneConsent:false}]),[]);
 assert.equal(D.lineUrl('https://line.me.evil.example/a'),'');
 assert.equal(D.lineUrl('javascript:alert(1)'),'');
 assert.equal(D.phoneUrl('123'),'');
});
test('meeting task import is idempotent and preserves existing changes',()=>{
 const old=[{id:P.tasks[0].id,title:'変更済み',status:'done'}],merged=P.merge(old);
 assert.equal(merged[0].title,'変更済み');assert.equal(merged.length,P.tasks.length);
 assert.deepEqual(P.merge(merged),merged);assert.equal(old.length,1);
 assert.throws(()=>P.merge({bad:true}));
});
test('notice confirmation updates one audience and stores no message',()=>{
 const a=S.update(null,'parent',true,100),b=S.update(a,'coach',true,200);
 assert.deepEqual(b,{parent:{done:true,at:100},coach:{done:true,at:200}});
 assert.equal(S.validRef('x'),false);assert.throws(()=>S.update(a,'other',true,200));
});
test('public directory starts empty and QR target is fixed',()=>{
 assert.deepEqual(JSON.parse(fs.readFileSync('coach-directory.json','utf8')),[]);
 assert.match(fs.readFileSync('coach-contact-qr.svg','utf8'),/<svg/);
 assert.match(fs.readFileSync('coach-contact.html','utf8'),/noindex,nofollow/);
});
test('new scripts parse',()=>{
 for(const p of ['coach-directory.js','coach-directory-editor.js','annual-plan.js','notice-status.js','notice-status-ui.js','line-notice-import-ui.js'])new vm.Script(fs.readFileSync(p,'utf8'),{filename:p});
});
