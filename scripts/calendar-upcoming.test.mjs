import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const source=fs.readFileSync('calendar-gas/Code.gs','utf8');
const part=source.slice(source.indexOf('function listDay('),source.indexOf('// Only standard'));
function setup(){const requests=[];const ctx={auth_:()=>{},date_:s=>s,next_:()=> '2026-12-20',config:()=>({categories:['U8','U12']}),Utilities:{formatDate:()=> '2026-12-19'},path_:c=>c,publicEventAllowed_:e=>!e.private,publicEvent_:e=>e,api_:(method,path)=>{requests.push(path);if(path.startsWith('U12'))throw Error('offline');return {items:[{summary:'later',start:{date:'2026-12-25'}},{summary:'private',private:true,start:{date:'2026-12-20'}},{summary:'earlier',start:{date:'2026-12-20'}}]}}};vm.createContext(ctx);vm.runInContext(part,ctx);return {ctx,requests}}
test('upcoming range is bounded, sorted, filters private events and reports failures',()=>{const {ctx,requests}=setup();const result=ctx.listUpcoming('t','all',30);assert.equal(requests.length,2);assert.match(requests[0],/timeMin=2026-12-19T00%3A00%3A00%2B09%3A00/);assert.match(requests[0],/timeMax=2027-01-18T00%3A00%3A00%2B09%3A00/);assert.deepEqual(Array.from(result.items,x=>x.event.summary),['earlier','later']);assert.equal(result.errors.length,1);assert.match(result.errors[0],/U12/) });
test('invalid period and category are rejected before fetching',()=>{let a=setup();assert.throws(()=>a.ctx.listUpcoming('t','all',10000),/期間/);assert.throws(()=>a.ctx.listUpcoming('t','invalid',30),/カテゴリー/);assert.equal(a.requests.length,0)});
test('existing day search keeps its one-day end',()=>{let a=setup();a.ctx.listDay('t','U8','2026-12-19');assert.match(a.requests[0],/timeMax=2026-12-20T00%3A00%3A00%2B09%3A00/)});
