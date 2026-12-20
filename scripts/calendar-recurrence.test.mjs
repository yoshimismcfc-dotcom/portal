import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const code=fs.readFileSync(new URL('../calendar-gas/Code.gs',import.meta.url),'utf8');
const ctx={Utilities:{formatDate:d=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Tokyo',dateStyle:'short'}).format(d)}};
vm.createContext(ctx);vm.runInContext(code,ctx);
test('weekly rules sort weekdays and limit repetitions',()=>{
 assert.equal(ctx.recurrenceRule_({frequency:'weekly',interval:2,weekdays:['WE','MO'],end:'count',count:8},{date:'2027-01-04'}),'RRULE:FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,WE;COUNT=8');
});
test('inclusive end dates use the correct calendar format',()=>{
 const r={frequency:'daily',interval:1,end:'until',until:'2027-01-10'};
 assert.equal(ctx.recurrenceRule_(r,{date:'2027-01-04'}),'RRULE:FREQ=DAILY;INTERVAL=1;UNTIL=20270110');
 assert.equal(ctx.recurrenceRule_(r,{dateTime:'2027-01-04T09:00:00+09:00'}),'RRULE:FREQ=DAILY;INTERVAL=1;UNTIL=20270110T145959Z');
});
test('invalid rules are rejected',()=>{
 assert.throws(()=>ctx.recurrenceRule_({frequency:'weekly',interval:1,weekdays:[],end:'never'},{date:'2027-01-04'}));
 assert.throws(()=>ctx.recurrenceRule_({frequency:'daily',interval:1,end:'until',until:'2027-01-01'},{date:'2027-01-04'}));
});
test('series schedule shifts relative to the selected occurrence',()=>{
 const r=ctx.shiftSeriesSchedule_({start:{date:'2027-01-04'}},{start:{date:'2027-01-18'}},{start:{date:'2027-01-19'},end:{date:'2027-01-20'}});
 assert.equal(r.start.date,'2027-01-05');assert.equal(r.end.date,'2027-01-06');
});
