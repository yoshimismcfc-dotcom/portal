import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const code=fs.readFileSync(new URL('../calendar-gas/Code.gs',import.meta.url),'utf8');
const html=fs.readFileSync(new URL('../calendar-gas/Admin.html',import.meta.url),'utf8');
function harness(event={id:'abc',etag:'v1'},options={}){
 const calls=[];let stored=event;
 const ctx={
  auth_:()=>{calls.push('auth');if(options.authFail)throw Error('auth')},
  writeAllowed_:()=>{if(options.readOnly)throw Error('read only')},
  LockService:{getScriptLock:()=>({waitLock:()=>calls.push('lock'),releaseLock:()=>calls.push('unlock')})},
  path_:(c,id)=>c+'/'+id,
  publicEventAllowed_:e=>!!e&&!e.private,
  reserveWrite_:()=>calls.push('reserve'),
  backup_:()=>{calls.push('backup');if(options.backupFail)throw Error('backup')},
  api_:(method,path,body,etag)=>{
   calls.push(method);
   if(method==='get')return stored;
   if(method==='delete'){assert.equal(etag,'v1');if(options.conflict)throw Error('412');stored={status:'cancelled'};}
  }
 };
 vm.runInNewContext(code.slice(code.indexOf('function deleteEvent('),code.indexOf('function saveEvent(')),ctx);
 return {calls,run:(etag='v1')=>ctx.deleteEvent('token','U9','abc',etag)};
}
test('backs up before deleting and verifies the result',()=>{
 const h=harness();assert.equal(h.run().deleted,true);
 assert.deepEqual(h.calls,['auth','lock','get','reserve','backup','delete','get','unlock']);
});
test('rejects unauthorized, read-only, changed and recurring events',()=>{
 for(const [event,options,etag] of [[{}, {authFail:true}], [{},{readOnly:true}], [{etag:'v2'},{}], [{etag:'v1',recurringEventId:'series'},{}], [{etag:'v1',recurrence:['RRULE']},{}], [{etag:'v1',private:true},{}]]){
  const h=harness(event,options);assert.throws(()=>h.run(etag));assert.ok(!h.calls.includes('delete'));
 }
});
test('backup and concurrency failures do not report success',()=>{
 for(const options of [{backupFail:true},{conflict:true}]){const h=harness(undefined,options);assert.throws(()=>h.run());assert.equal(h.calls.at(-1),'unlock');}
});
test('already absent is safe to retry',()=>{
 const h=harness(null);assert.equal(h.run().alreadyAbsent,true);assert.ok(!h.calls.includes('delete'));
});
test('UI confirms before delete and hides on new and preview',()=>{
 assert.match(html,/id="deleteEvent" hidden/);
 assert.match(html,/\$\('deleteEvent'\)\.hidden=!current\|\|mode==='preview'\|\|\$\('recScope'\)\.value==='following'/);
 const handler=html.slice(html.indexOf("$('deleteEvent').onclick="),html.indexOf("$('upload').onclick="));
 assert.ok(handler.indexOf('confirm(')<handler.indexOf("call('deleteEvent'"));
 assert.match(handler,/queue\.some/);
});
