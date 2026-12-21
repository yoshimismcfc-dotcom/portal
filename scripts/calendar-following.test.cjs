const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict'),test=require('node:test');
const context=vm.createContext({Date,Utilities:{formatDate:d=>new Date(+d+9*3600000).toISOString().slice(0,10)}});
vm.runInContext(fs.readFileSync(require('path').join(__dirname,'../calendar-gas/Code.gs'),'utf8'),context);
const run=s=>vm.runInContext(s,context);
vm.runInContext("path_=(category,id)=>id ? 'events/'+id : 'events'",context);
test('weekly count is divided and weekdays move with selected date',()=>{
 const p=run("splitRules_(['RRULE:FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,TH;COUNT=10'],3,1)");
 assert.equal(p.before[0],'RRULE:FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,TH;COUNT=3');
 assert.equal(p.after[0],'RRULE:FREQ=WEEKLY;INTERVAL=2;BYDAY=TU,FR;COUNT=7;WKST=TU');
});
test('until is retained only in the future',()=>{
 const p=run("splitRules_(['RRULE:FREQ=DAILY;UNTIL=20270101T145959Z'],2)");
 assert(!p.before[0].includes('UNTIL'));assert(p.after[0].includes('UNTIL='));
});
test('reject complex rules and first occurrence',()=>{
 assert.throws(()=>run("splitRules_(['RRULE:FREQ=MONTHLY;BYDAY=1MO'],2)"));
 assert.throws(()=>run("splitRules_(['RRULE:FREQ=DAILY'],0)"));
});
test('rule comparison ignores component ordering',()=>{
 assert.equal(run("sameRule_(['RRULE:FREQ=WEEKLY;BYDAY=MO,TH;COUNT=4'],['RRULE:COUNT=4;BYDAY=TH,MO;FREQ=WEEKLY'])"),true);
});
test('split rejects start before previous occurrence',()=>{
 assert.throws(()=>run("followingBody_({},{start:{date:'2027-01-03'}},{start:{date:'2027-01-01'},end:{date:'2027-01-02'}},{lastPrevious:Date.parse('2027-01-02T00:00:00Z')},null)"));
});
test('reject series with exceptions before writing',()=>{
 run("api_=()=>({items:[{id:'master'},{id:'exception',recurringEventId:'master'}]})");
 assert.throws(()=>run("followingPlan_('U9',{recurringEventId:'master',originalStartTime:{date:'2027-01-03'},start:{date:'2027-01-03'}},{id:'master',iCalUID:'abc',recurrence:['RRULE:FREQ=DAILY']})"),/個別変更/);
});
test('counts instances and checks selected ID',()=>{
 run(`api_=(method,path)=>path.includes('instances')?{items:[{id:'one',originalStartTime:{date:'2027-01-01'}},{id:'two',originalStartTime:{date:'2027-01-02'}}]}:{items:[{id:'master'}]}`);
 const p=run("followingPlan_('U9',{id:'two',recurringEventId:'master',originalStartTime:{date:'2027-01-02'},start:{date:'2027-01-02'}},{id:'master',iCalUID:'abc',recurrence:['RRULE:FREQ=DAILY;COUNT=5']})");
 assert.equal(p.previous,1);assert(p.after[0].includes('COUNT=4'));
});
