import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const code=fs.readFileSync(new URL('../calendar-gas/Code.gs',import.meta.url),'utf8');
const common=fs.readFileSync(new URL('../common.js',import.meta.url),'utf8');
const identity=common.slice(common.indexOf('function calendarAttendanceIdentity('),common.indexOf('async function fetchCalendar('));
const ident=vm.runInNewContext('('+identity.trim()+')');
test('moved events retain original attendance identity',()=>{
 const result=ident({extendedProperties:{shared:{smcAttendanceSource:'team@example.com:abc123'}}});
 assert.equal(result.attendanceId,'calendar_team%40example.com%3Aabc123');
});
test('split series retain matching occurrence identity',()=>{
 const result=ident({id:'new_20270101T010000Z',recurringEventId:'new',extendedProperties:{shared:{smcAttendanceSeries:'team@example.com:old'}}});
 assert.equal(result.attendanceId,'calendar_team%40example.com%3Aold_20270101T010000Z');
});
test('invalid or mismatched identity is ignored',()=>{
 assert.equal(ident({id:'other_20270101',recurringEventId:'new',extendedProperties:{shared:{smcAttendanceSeries:'team@example.com:old'}}}).attendanceId,undefined);
 assert.equal(ident({extendedProperties:{shared:{smcAttendanceSource:'../private'}}}).attendanceId,undefined);
});
function harness(){
 const calls=[],old={id:'abc',etag:'v1',summary:'Test',start:{date:'2027-01-01'},end:{date:'2027-01-02'}};
 const ctx={LockService:{getScriptLock:()=>({waitLock(){},releaseLock(){}})}};
 vm.createContext(ctx);vm.runInContext(code,ctx);
 Object.assign(ctx,{auth_:()=>{},writeAllowed_:()=>{},category_:c=>c==='全体'?'yoshimi.smc.fc@gmail.com':'unused@example.com',path_:(c,id)=>c+'/'+id,props_:()=>({getProperty:()=>null}),reserveWrite_:()=>{},backup_:()=>{},api_:(method,path,body,etag)=>{
  calls.push({method,path,body,etag});
  if(method==='get'&&path==='全体/abc')return old;
  if(method==='patch')return {...old,...body,etag:'v2'};
  if(method==='post')return {...old,id:'abc'};
  if(method==='get'&&path==='U10/abc')return {...old,extendedProperties:{shared:{smcAttendanceSource:'yoshimi.smc.fc@gmail.com:abc'}}};
 }});
 return {ctx,calls,old};
}
test('move preserves identity and checks destination',()=>{
 const {ctx,calls}=harness();
 const e=ctx.moveEvent('token','全体','U10','abc','v1');
 assert.equal(e.id,'abc');assert.equal(calls[1].body.extendedProperties.shared.smcAttendanceSource,'yoshimi.smc.fc@gmail.com:abc');
 assert.equal(calls[2].etag,'v2');assert.equal(calls[3].path,'U10/abc');
});
test('move rejects stale and recurring events before writes',()=>{
 const {ctx,calls,old}=harness();
 assert.throws(()=>ctx.moveEvent('token','U9','U10','abc','stale'));
 old.recurrence=['RRULE:FREQ=DAILY'];
 assert.throws(()=>ctx.moveEvent('token','U9','U10','abc','v1'));
 assert(calls.every(c=>c.method==='get'));
});
