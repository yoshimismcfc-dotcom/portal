import assert from "node:assert/strict";
import fs from "node:fs";
import courts from "../tournament-courts.js";
import scheduler from "../tournament-scheduler.js";
const block=(name)=>{const teams=Array.from({length:4},(_,i)=>name+(i+1));return {teams,matches:scheduler.createRoundRobin(teams)};};
for(const count of [1,2]){
  for(const lunch of [false,true]){
    const result=courts.plan({blocks:Array.from({length:count},(_,i)=>block("架空"+i+"-")),manual:[],disabledFinals:[],config:courts.settings(null,2),eventId:"demo",start:"08:30",length:40,breakStart:lunch?"10:00":"",breakLength:lunch?60:0});
    assert.equal(result.errors.length,0);
    assert.ok(result.end>courts.minute("08:30"));
    assert.equal(result.end,Math.max(...result.rows.map(r=>r.end)));
    if(lunch)assert.ok(result.rows.every(r=>r.end<=600||r.start>=660));
    if(count===2)assert.ok(result.rows.some(r=>r.kind==="final"));
  }
}
const page=fs.readFileSync(new URL("../tournament.html",import.meta.url),"utf8");
assert.match(page,/automaticClosingTime=SMCTournamentCourts\.clock\(planned\.end\)/);
assert.match(page,/displayedClosingTime=gv\("closing-start"\)\|\|automaticClosingTime/);
const common=fs.readFileSync(new URL("../common.js",import.meta.url),"utf8");
assert.match(common,/if \(window\.SMCTournamentCourts && Array\.isArray\(window\.tournamentTimeline\)\) return;/);
console.log("closing time scenarios passed");
