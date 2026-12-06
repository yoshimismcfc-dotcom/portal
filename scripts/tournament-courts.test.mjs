import assert from "node:assert/strict";
import courts from "../tournament-courts.js";
import scheduler from "../tournament-scheduler.js";

const teamNames=Array.from({length:8},(_,index)=>"チーム"+(index+1));
const block={teams:teamNames,matches:scheduler.createRoundRobin(teamNames)};
const config=courts.settings(null,4);
function plan(override={}){
  return courts.plan({blocks:[block],manual:[],disabledFinals:[],config,eventId:"u7",start:"09:00",length:15,
    breakStart:"",breakLength:0,...override});
}
for(const count of [1,2,3,4]){
  const result=plan({config:courts.settings(null,count)});
  assert.equal(result.rows.length,28);
  assert.equal(new Set(result.rows.map(row=>row.court)).size,count);
  assert.deepEqual(result.errors,[]);
  result.rows.forEach((row,index)=>result.rows.slice(index+1).forEach(other=>assert.equal(courts.collision(row,other),"")));
}

const shared={names:courts.festivalNames,allocation:["u9","u7","u7"],peer:"u9",map:"fureai-v2"};
assert.deepEqual(courts.eligibleCourtIndexes(shared,"u7"),[1,2]);
assert.deepEqual(courts.eligibleCourtIndexes(shared,"u9"),[0]);
assert.deepEqual(courts.eligibleCourtIndexes({...shared,allocation:["u9","","u7"]},"u7"),[1,2]);
assert.deepEqual(courts.eligibleCourtIndexes({...shared,allocation:["u9","","u7"]},"u9"),[0,1]);
const moved={...block.matches[0],fixed:true,placement:{courtIndex:2,time:"11:15"}};
const withFixed=plan({config:shared,blocks:[{...block,matches:[moved,...block.matches.slice(1)]}],breakStart:"10:00",breakLength:30});
assert.deepEqual(withFixed.errors,[]);
assert.equal(withFixed.rows.length,28);
assert.deepEqual([...new Set(withFixed.rows.map(row=>row.court))].sort(),["B1面","B2面"]);
assert.equal(withFixed.rows.find(row=>row.id===moved.id).start,courts.minute("11:15"));
assert.equal(withFixed.rows.find(row=>row.id===moved.id).court,"B2面");
assert.ok(withFixed.rows.every(row=>row.end<=600||row.start>=630));
assert.match(courts.mapSource(shared),/venue-3-courts\.svg$/);
assert.match(courts.mapSource({map:"fureai-v1",names:["A面","B面"]}),/venue-2-courts\.svg$/);
assert.equal(courts.mapSource({...shared,names:["A面","B面","C面"]}),"");
assert.equal(courts.safeImage("data:image/svg+xml;base64,AAAA"),"");

const sameTime={home:"同名クラブ",away:"相手",start:540,end:555,court:"A面"};
assert.match(courts.collision(sameTime,{...sameTime,court:"B1面"}),/複数の試合/);
assert.equal(courts.collision(sameTime,{...sameTime,court:"B1面"},false),"");
assert.match(courts.collision(sameTime,{...sameTime,home:"別チーム"},false),/試合が重なっています/);
assert.match(plan({config:shared,manual:[{...moved,time:"09:00",courtIndex:0}]}).errors[0],/コート・開始時刻/);

const actualFetch=globalThis.fetch;
const requests=[];
const base="https://mock.firebase.test";
try{
  globalThis.fetch=async (url,options)=>{
    requests.push({url,options});
    return options.method==="PUT"?new Response(null,{status:200}):new Response('{"savedAt":"v1"}',{headers:{ETag:'"revision"'}});
  };
  await courts.saveEntry(base,"taisen_u7",{savedAt:"v2"},"v1");
  assert.equal(requests[1].url,base+"/tournament_saves/taisen_u7.json");
  assert.equal(requests[1].options.headers["If-Match"],'"revision"');
  await assert.rejects(courts.saveEntry(base,"taisen_u7",{savedAt:"v2"},"stale"),/別の端末/);
  assert.equal(requests.length,3);
}finally{globalThis.fetch=actualFetch;}
console.log("tournament court allocation, map and conditional save tests passed");

const friendly = {id:"friendly",format:"friendly",playMinutes:15,changeoverMinutes:5,
  time:"09:40",courtIndex:0,home:"吉見",away:"対戦相手"};
const standard = {id:"standard",time:"10:00",courtIndex:0,home:"吉見",away:"別チーム"};
const full = {start:"09:00",length:40,config:courts.settings(null,1),blocks:[]};
const saved = JSON.parse(JSON.stringify([friendly,standard]));
const mixed = plan({...full,manual:saved});
assert.deepEqual(mixed.errors,[]);
assert.deepEqual(mixed.rows.map(row=>[row.start,row.playEnd,row.end]),[[580,595,600],[600,640,640]]);
assert.match(plan({...full,manual:[friendly,{...standard,time:"09:55"}]}).errors[0],/09:55〜10:00/);
assert.deepEqual(plan({...full,manual:[{...friendly,changeoverMinutes:0},{...standard,time:"09:55"}]}).errors,[]);
assert.match(plan({...full,manual:[{...friendly,playMinutes:0}]}).errors[0],/確認/);
const priorLeague={...standard,placement:{time:"09:00",courtIndex:0}};
const withLeague=plan({...full,blocks:[{teams:["吉見","別チーム"],matches:[priorLeague]}],manual:[friendly]});
assert.deepEqual(withLeague.errors,[]);
assert.deepEqual(withLeague.rows.map(row=>[row.kind,row.start,row.end]),[["league",540,580],["manual",580,600]]);
