import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source=fs.readFileSync(new URL('../firebase-config.js',import.meta.url),'utf8');
function setup(){
  let timer;const events=[],storage=new Map();
  const context={
    console:{log(){},warn(){},error(){}},URL,Promise,
    CustomEvent:function(type,init){this.detail=init.detail;},
    localStorage:{setItem(k,v){storage.set(k,v);},getItem(k){return storage.get(k);}},
    document:{createElement(){return {};},head:{appendChild(){}}},
    window:{location:{href:'https://example.test/'},setTimeout(fn){timer=fn;return 1;},clearTimeout(){},dispatchEvent(e){events.push(e.detail);}}
  };
  vm.createContext(context);vm.runInContext(source,context);
  return {context,events,storage,timeout(){timer();}};
}
test('a save timed out before Firebase is ready is never sent later',async()=>{
  const {context,timeout}=setup();let writes=0;
  const pending=context.dbSave('staff/test',{value:1},'local');
  timeout();const result=await pending;
  assert.equal(result.ok,false);assert.equal(result.queued,false);
  context.FIREBASE_DB={ref(){writes++;return {set:async()=>{}};}};
  context.FIREBASE_READY=true;
  for(const callback of context.FIREBASE_CALLBACKS)callback(context.FIREBASE_DB);
  await Promise.resolve();assert.equal(writes,0);
});
test('a denied cloud write is not described as queued',async()=>{
  const {context}=setup();context.FIREBASE_READY=true;
  context.FIREBASE_DB={ref(){return {set:async()=>{throw Error('permission denied');}};}};
  const result=await context.dbSave('staff/test',1,'local');
  assert.equal(result.localSaved,true);assert.equal(result.queued,false);assert.equal(result.ok,false);
});
test('no local key means no local backup',async()=>{
  const {context,timeout}=setup();
  const pending=context.dbSave('staff/test',1,null);timeout();
  assert.equal((await pending).localSaved,false);
});
