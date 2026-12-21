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
test('staff publication uses device session and requires explicit consent',async()=>{
 const elements={},writes=[];let handler,saves=0;
 const el=id=>elements[id]||(elements[id]={value:'',checked:false,textContent:'',addEventListener(type,fn){if(id==='publish-contact'&&type==='click')handler=fn;}});
 const auth={currentUser:null,onAuthStateChanged(fn){queueMicrotask(fn);return ()=>{};},async signInAnonymously(){this.currentUser={uid:'device1'};return {user:this.currentUser};}};
 const context={document:{getElementById:el},SMCDirectory:directory,confirm:()=>true,URL,
  fetch:async()=>({ok:true,json:async()=>writes.at(-1)?.data||null}),
  setTimeout,clearTimeout,window:{FIREBASE_AUTH:auth,FIREBASE_DB:{ref:path=>({set:async data=>writes.push({path,data}),once:async()=>({val:()=>writes.findLast(w=>w.path===path)?.data||null})})},SMCStaffPhoto:{get:()=>'',isPending:()=>false}},
  saveStaff:async()=>{saves++;return {id:'s1'};}};
 vm.runInNewContext(fs.readFileSync('staff-contact-publish.js','utf8'),context);
 el('m-type').value='coach';el('m-role').value='担当';el('m-name').value='テスト';el('m-phone').value='09012345678';el('m-line').value='https://lin.ee/example';
 await handler();assert.equal(saves,1);assert.equal(writes.length,0);
 el('share-line').checked=true;await handler();
 assert.equal(writes[0].path,'coachPublicDirectory/s1');assert.equal(writes[0].data.ownerUid,'device1');
 assert.equal(writes[0].data.phone,'');assert.equal(writes[0].data.line,'https://lin.ee/example');
 assert.match(el('publish-status').textContent,/反映を確認/);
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
 assert.equal(writes[0].data.ownerUid,user.uid);
 assert.match(el('self-status').textContent,/反映を確認/);
});
test('portrait uploads are bounded and public rules bind updates to the device owner',()=>{
 const source=fs.readFileSync('staff-photo.js','utf8');
 const photo={};const el=()=>({addEventListener(){},removeAttribute(){}});
 vm.runInNewContext(source,{window:photo,document:{getElementById:el}});
 assert.equal(photo.SMCStaffPhoto.valid('data:image/jpeg;base64,YWJj'),true);
 assert.equal(photo.SMCStaffPhoto.valid('https://example.com/photo.jpg'),false);
 assert.equal(photo.SMCStaffPhoto.valid('data:image/svg+xml;base64,YWJj'),false);
 const rules=JSON.parse(fs.readFileSync('docs/coach-directory-rules-fragment.json','utf8')).coachPublicDirectory;
 assert.match(rules.$id['.write'],/data\.child\('ownerUid'\)\.val\(\) === auth\.uid/);
 assert.ok(rules.$id.photo['.validate']);
 const html=fs.readFileSync('staff.html','utf8');
 assert.match(html,/id="m-photo"/);assert.doesNotMatch(html,/id="self-login"/);
});

test('coach title and assigned grade round trip without changing legacy roles',()=>{
 const role=directory.composeRole('コーチ','新6年・新5年');
 assert.deepEqual(directory.splitRole(role),{title:'コーチ',grade:'新6年・新5年'});
 assert.deepEqual(directory.splitRole('事務局'),{title:'事務局',grade:''});
 assert.equal(directory.composeRole('事務局',''),'事務局');
});
