const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const fees=require('../annual-fees.js'),directory=require('../coach-directory.js');
test('fiscal year fee estimate covers all months and validates inputs',()=>{
 assert.deepEqual(fees.calculate(4,1000),{months:12,monthly:12000,annual:3000,insurance:1000,total:16000});
 assert.equal(fees.calculate(1,0).total,6000);assert.equal(fees.calculate(3,0).total,4000);
 assert.throws(()=>fees.calculate(0,0));assert.throws(()=>fees.calculate(4,-1));assert.throws(()=>fees.calculate(4,1.5));
});
test('publication is limited to explicitly consented valid channels',()=>{
 const r={role:'担当',name:'テスト',phone:'090-1234-5678',line:'https://lin.ee/example',phoneConsent:false,lineConsent:true};
 assert.deepEqual(directory.publish([r]),[{role:'担当',name:'テスト',phone:'',line:'https://lin.ee/example'}]);
 assert.deepEqual(directory.publish([{...r,line:'https://line.me.evil.example/'}]),[]);
});
test('public page uses only the public directory and editor gates writes',()=>{
 const page=fs.readFileSync('coach-contact-public.js','utf8'),editor=fs.readFileSync('coach-directory-editor.js','utf8');
 assert.match(page,/coachPublicDirectory\.json/);assert.doesNotMatch(page,/staff\/coach/);
 assert.match(editor,/coachDirectoryEditor/);assert.match(editor,/!allowed/);
 for(const f of ['annual-fees-ui.js','coach-contact-share.js','coach-directory-editor.js','staff-contact-publish.js','coach-contact-public.js'])new vm.Script(fs.readFileSync(f,'utf8'),{filename:f});
});
test('staff contact publication requires consent and writes only selected fields',async()=>{
 const elements={},writes=[];let handler,saves=0;
 const el=id=>elements[id]||(elements[id]={value:'',checked:false,textContent:'',addEventListener(type,fn){if(id==='publish-contact'&&type==='click')handler=fn;}});
 const context={document:{getElementById:el},SMCDirectory:directory,confirm:()=>true,URL,
  fetch:async()=>({ok:true,json:async()=>writes[0]?.data||null}),
  window:{FIREBASE_AUTH:{currentUser:{getIdTokenResult:async()=>({claims:{coachDirectoryEditor:true}})}},FIREBASE_DB:{ref:path=>({set:async data=>writes.push({path,data})})}},
  saveStaff:async()=>{saves++;return {id:'s1'};}};
 vm.runInNewContext(fs.readFileSync('staff-contact-publish.js','utf8'),context);
 el('m-type').value='coach';el('m-role').value='担当';el('m-name').value='テスト';el('m-phone').value='09012345678';el('m-line').value='https://lin.ee/example';
 await handler();assert.equal(saves,1);assert.equal(writes.length,0);
 el('share-line').checked=true;await handler();assert.equal(saves,2);
 assert.equal(writes[0].path,'coachPublicDirectory/s1');assert.equal(writes[0].data.phone,'');assert.equal(writes[0].data.line,'https://lin.ee/example');
 context.window.FIREBASE_AUTH.currentUser.getIdTokenResult=async()=>({claims:{}});
 el('share-phone').checked=true;await handler();assert.equal(saves,2);
});
test('self publishing requires consent and writes only the authenticated user path',async()=>{
 const elements={},writes=[];let authChange;
 const el=id=>elements[id]||(elements[id]={value:'',checked:false,hidden:false,textContent:'',addEventListener(){},removeAttribute(){},reset(){}});
 const user={uid:'coach-uid',email:'coach@example.com'};
 const auth={getRedirectResult:async()=>null,onAuthStateChanged:fn=>{authChange=fn;}};
 const db={ref:path=>({once:async()=>({val:()=>null,exists:()=>false}),set:async data=>writes.push({path,data})})};
 const context={document:{getElementById:el},window:{FIREBASE_AUTH:auth,FIREBASE_DB:db},onFirebaseReady:fn=>fn(),SMCDirectory:directory,URL,
 fetch:async()=>({ok:true,json:async()=>writes.at(-1)?.data})};
 new vm.Script(fs.readFileSync('coach-self-profile.js','utf8')).runInNewContext(context);
 authChange(user);await new Promise(resolve=>setImmediate(resolve));
 el('self-name').value='テスト';el('self-role').value='担当';el('self-line').value='https://lin.ee/example';
 const submit=()=>el('self-form').onsubmit({preventDefault(){}});
 await submit();assert.equal(writes.length,0);
 el('self-consent').checked=true;await submit();
 assert.equal(writes[0].path,'coachPublicDirectory/coach-uid');assert.equal(writes[0].data.line,'https://lin.ee/example');
 assert.match(el('self-status').textContent,/反映を確認/);
});
