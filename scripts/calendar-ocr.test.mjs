import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const code=fs.readFileSync('calendar-gas/Code.gs','utf8');
const body=code.match(/function testOcrAnnouncement\([\s\S]*?(?=\nfunction uploadMaterial\()/)?.[0];
assert.ok(body);

function setup(mode='test',failExport=false,failDelete=false) {
  const calls=[],props={DRIVE_FOLDER_ID:'isolated'};
  const reply=(status,body='')=>({getResponseCode:()=>status,getContentText:()=>body});
  const ctx={auth_:()=>{},writeAllowed_:()=>{},mode_:()=>mode,checkFolder_:()=>{},Date,
    props_:()=>({getProperty:k=>props[k],setProperty:(k,v)=>{props[k]=v}}),
    DriveApp:{getFolderById:()=>({getId:()=> 'isolated'})},
    LockService:{getScriptLock:()=>({waitLock:()=>{},releaseLock:()=>{}})},
    ScriptApp:{getOAuthToken:()=> 'fake'},
    Utilities:{base64Decode:s=>Array.from(Buffer.from(s,'base64')),getUuid:()=> 'abc-def',newBlob:s=>({getBytes:()=>Array.from(Buffer.from(s))})},
    UrlFetchApp:{fetch:(url,options)=>{calls.push(options.method);
      if(options.method==='post')return reply(200,'{"id":"created_test_doc"}');
      if(options.method==='get')return failExport?reply(500):reply(200,'開催日：2026年12月26日');
      if(options.method==='delete')return reply(failDelete?500:204);
      throw Error('unexpected request');
    }}
  };
  vm.createContext(ctx);vm.runInContext(body,ctx);
  return {ctx,calls,props};
}
const png=Buffer.from([137,80,78,71,13,10,26,10,0]).toString('base64');
test('test mode imports text and deletes the created document',()=>{
  const {ctx,calls}=setup();const r=ctx.testOcrAnnouncement('token',{name:'test.png',base64:png});
  assert.match(r.text,/開催日/);assert.deepEqual(calls,['post','get','delete']);
});
test('production mode rejects before creating a document',()=>{
  const {ctx,calls}=setup('production');
  assert.throws(()=>ctx.testOcrAnnouncement('token',{name:'test.png',base64:png}),/テスト環境専用/);
  assert.equal(calls.length,0);
});
test('failed export still deletes temporary document',()=>{
  const {ctx,calls}=setup('test',true);assert.throws(()=>ctx.testOcrAnnouncement('token',{name:'test.png',base64:png}),/取得できません/);
  assert.deepEqual(calls,['post','get','delete']);
});
test('failed cleanup is surfaced as an error',()=>{
  const {ctx}=setup('test',true,true);assert.throws(()=>ctx.testOcrAnnouncement('token',{name:'test.png',base64:png}),/削除を確認できません/);
});
test('wrong file signatures do not invoke Drive',()=>{
  const {ctx,calls}=setup();assert.throws(()=>ctx.testOcrAnnouncement('token',{name:'x.pdf',base64:png}),/形式/);assert.equal(calls.length,0);
});
