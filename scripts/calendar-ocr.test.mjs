import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const code=fs.readFileSync('calendar-gas/Code.gs','utf8');
const body=code.match(/function ocrReconcile_\([\s\S]*?(?=\nfunction uploadMaterial\()/)?.[0];assert.ok(body);
function setup({mode='test',enabled=false,failExport=false,failDelete=false,disconnect=false}={}){
 let now=Date.parse('2026-12-19T01:00:00Z'),counter=0;const calls=[],props={DRIVE_FOLDER_ID:'isolated',OCR_ENABLED:enabled?'yes':'no'},files=[];
 const reply=(status,text='')=>({getResponseCode:()=>status,getContentText:()=>text});
 class Clock extends Date{static now(){return now}}
 const folder={getId:()=> 'isolated',getFilesByName:name=>{const matches=files.filter(f=>f.name===name&&!f.deleted);let n=0;return {hasNext:()=>n<matches.length,next:()=>matches[n++]}}};
 const ctx={auth_:()=>{},writeAllowed_:()=>{},mode_:()=>mode,checkFolder_:()=>{},Date:Clock,OWNER:'owner@example.test',
  props_:()=>({getProperty:k=>props[k],setProperty:(k,v)=>{props[k]=v}}),DriveApp:{Access:{PRIVATE:'private'},getFolderById:()=>folder},
  LockService:{getScriptLock:()=>({waitLock:()=>{},releaseLock:()=>{}})},ScriptApp:{getOAuthToken:()=> 'fake'},
  Utilities:{base64Decode:s=>Array.from(Buffer.from(s,'base64')),getUuid:()=> (++counter).toString(16).padStart(32,'0'),newBlob:s=>({getBytes:()=>Array.from(Buffer.from(s))})},
  UrlFetchApp:{fetch:(url,opt)=>{calls.push(opt.method);
   if(opt.method==='post'){let data=Buffer.from(opt.payload).toString('utf8');let name=data.match(/"name":"(_SMC_OCR_[a-f0-9]+)"/)[1];files.push({name,deleted:false,getId:()=> 'doc'+files.length,getOwner:()=>({getEmail:()=> 'owner@example.test'}),getSharingAccess:()=> 'private',getEditors:()=>[],getViewers:()=>[]});if(disconnect){disconnect=false;throw Error('network')}return reply(200,'{"id":"doc1"}')}
   if(opt.method==='get')return failExport?reply(500):reply(200,'開催日：2026年12月26日');
   if(opt.method==='delete'){if(failDelete)return reply(500);for(const f of files)if(!f.deleted){f.deleted=true;break}return reply(204)}
   throw Error('unexpected');}}
 };
 vm.createContext(ctx);vm.runInContext(body,ctx);return {ctx,calls,props,files,advance:ms=>{now+=ms}};
}
const png=Buffer.from([137,80,78,71,13,10,26,10,0]).toString('base64');const x={name:'test.png',base64:png};
test('test mode recognizes and deletes its temporary document',()=>{let a=setup(),r=a.ctx.testOcrAnnouncement('token',x);assert.match(r.text,/開催日/);assert.deepEqual(a.calls,['post','get','delete']);assert.equal(JSON.parse(a.props.OCR_PENDING_V1).length,0)});
test('production is disabled unless explicitly enabled',()=>{let a=setup({mode:'production'});assert.throws(()=>a.ctx.testOcrAnnouncement('token',x),/停止中/);assert.equal(a.calls.length,0)});
test('production with explicit opt-in retains bounded usage',()=>{let a=setup({mode:'production',enabled:true});for(let i=0;i<20;i++)a.ctx.testOcrAnnouncement('token',x);assert.throws(()=>a.ctx.testOcrAnnouncement('token',x),/上限/);assert.equal(JSON.parse(a.props.OCR_QUOTA_V1).hourCount,20)});
test('failed export deletes temporary document',()=>{let a=setup({failExport:true});assert.throws(()=>a.ctx.testOcrAnnouncement('token',x),/取得できません/);assert.deepEqual(a.calls,['post','get','delete'])});
test('failed deletion keeps record and reports error',()=>{let a=setup({failDelete:true});assert.throws(()=>a.ctx.testOcrAnnouncement('token',x),/削除を確認できません/);assert.equal(JSON.parse(a.props.OCR_PENDING_V1).length,1)});
test('lost upload response is tracked and recovered on a later request',()=>{let a=setup({disconnect:true});assert.throws(()=>a.ctx.testOcrAnnouncement('token',x),/network/);assert.equal(JSON.parse(a.props.OCR_PENDING_V1).length,1);a.advance(16*60000);a.ctx.testOcrAnnouncement('token',x);assert.equal(a.files[0].deleted,true);assert.equal(JSON.parse(a.props.OCR_PENDING_V1).length,0)});
test('invalid file is rejected before upload',()=>{let a=setup();assert.throws(()=>a.ctx.testOcrAnnouncement('token',{name:'x.pdf',base64:png}),/形式/);assert.equal(a.calls.length,0)});

test('unresolved upload remains tracked after 24 hours',()=>{let a=setup({disconnect:true});assert.throws(()=>a.ctx.testOcrAnnouncement('token',x),/network/);a.files[0].deleted=true;a.advance(25*3600000);a.ctx.ocrReconcile_({getFilesByName:()=>({hasNext:()=>false})},{getProperty:k=>a.props[k],setProperty:(k,v)=>a.props[k]=v},{},Date.parse('2026-12-20T02:00:00Z'));assert.equal(JSON.parse(a.props.OCR_PENDING_V1).length,1)});

test('daily OCR count allows 100 and blocks 101',()=>{let a=setup({mode:'production',enabled:true});for(let h=0;h<5;h++){for(let i=0;i<20;i++)a.ctx.testOcrAnnouncement('token',x);a.advance(3600000)}assert.throws(()=>a.ctx.testOcrAnnouncement('token',x),/上限/);assert.equal(JSON.parse(a.props.OCR_QUOTA_V1).count,100)});
