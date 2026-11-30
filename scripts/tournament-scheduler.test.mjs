import assert from "node:assert/strict";
import {createRequire} from "node:module";
const require=createRequire(import.meta.url);
const scheduler=require("../tournament-scheduler.js");

function teams(count){return Array.from({length:count},(_,i)=>"チーム"+(i+1));}

[4,5,6,8].forEach((count)=>{
  const generated=scheduler.createRoundRobin(teams(count));
  assert.equal(generated.length,count*(count-1)/2);
  assert.equal(scheduler.validate(generated).valid,true);
  const result=scheduler.optimize(generated);
  assert.equal(result.matches.length,generated.length);
  assert.equal(scheduler.validate(result.matches).valid,true);
  assert.ok(result.report.consecutiveCount<=scheduler.evaluate(generated).consecutiveCount);
  assert.deepEqual(
    scheduler.optimize(generated).matches.map((m)=>m.id),
    result.matches.map((m)=>m.id),
    "同じ入力では同じ結果になる"
  );
});

{
  const original=scheduler.createRoundRobin(teams(5));
  original[2].fixed=true;
  const result=scheduler.optimize(original);
  assert.equal(result.matches[2].id,original[2].id,"固定試合は元の枠を維持する");
}

{
  const manual=[
    {id:"a",home:"A",away:"B"},
    {id:"b",home:"A",away:"C"},
    {id:"c",home:"B",away:"C"}
  ];
  const result=scheduler.optimize(manual);
  assert.equal(scheduler.validate(result.matches).valid,true);
}

{
  const standings=scheduler.calculateStandings(
    ["A","B","C"],
    [{id:"ab",home:"A",away:"B"},{id:"ac",home:"A",away:"C"},{id:"bc",home:"B",away:"C"}],
    {ab:{homeScore:0,awayScore:0},ac:{homeScore:2,awayScore:1},bc:{homeScore:"",awayScore:3}}
  );
  assert.deepEqual(standings.map(row=>row.team),["A","B","C"]);
  assert.deepEqual(standings.map(row=>[row.played,row.wins,row.draws,row.losses,row.goalsFor,row.goalsAgainst,row.points]),[
    [2,1,1,0,2,1,4],[1,0,1,0,0,0,1],[1,0,0,1,1,2,0]
  ]);
  const sameRank=scheduler.calculateStandings(["A","B"],[{id:"ab",home:"A",away:"B"}],{});
  assert.deepEqual(sameRank.map(row=>row.rank),[0,0]);
}

{
  const headToHead=scheduler.calculateStandings(
    ["A","B","C","D"],
    [{id:"ab",home:"A",away:"B"},{id:"ac",home:"A",away:"C"},{id:"ad",home:"A",away:"D"},{id:"bc",home:"B",away:"C"},{id:"bd",home:"B",away:"D"}],
    {ab:{homeScore:1,awayScore:0},ac:{homeScore:0,awayScore:1},ad:{homeScore:1,awayScore:0},bc:{homeScore:1,awayScore:0},bd:{homeScore:1,awayScore:0}}
  );
  assert.ok(headToHead.findIndex(row=>row.team==="A")<headToHead.findIndex(row=>row.team==="B"));
}

// ケースA：全試合未入力。表示上は順位・全数値を空欄にする。
{
  const rows=scheduler.calculateStandings(["吉見SMC","A FC"],[{id:"m1",home:"吉見SMC",away:"A FC"}],{});
  rows.forEach((row)=>assert.deepEqual(scheduler.standingDisplay(row),{
    rank:"",played:"",wins:"",draws:"",losses:"",goalsFor:"",goalsAgainst:"",goalDifference:"",points:""
  }));
}

// ケースB：0対0は未入力ではなく、引き分けとして0を表示する。
{
  const rows=scheduler.calculateStandings(["吉見SMC","A FC"],[{id:"m1",home:"吉見SMC",away:"A FC"}],{m1:{homeScore:0,awayScore:0}});
  const smc=scheduler.standingDisplay(rows.find((row)=>row.team==="吉見SMC"));
  assert.deepEqual([smc.played,smc.wins,smc.draws,smc.losses,smc.goalsFor,smc.goalsAgainst,smc.goalDifference,smc.points],[1,0,1,0,0,0,0,1]);
}

// ケースC：2対1を正しく勝敗・得失点・勝点へ反映する。
{
  const rows=scheduler.calculateStandings(["吉見SMC","A FC"],[{id:"m1",home:"吉見SMC",away:"A FC"}],{m1:{homeScore:2,awayScore:1}});
  const smc=scheduler.standingDisplay(rows.find((row)=>row.team==="吉見SMC"));
  assert.deepEqual([smc.rank,smc.played,smc.wins,smc.draws,smc.losses,smc.goalsFor,smc.goalsAgainst,smc.goalDifference,smc.points],[1,1,1,0,0,2,1,1,3]);
}

// ケースD：複数試合は勝点→得失点差→総得点の順で並ぶ。
{
  const matches=[{id:"ab",home:"A",away:"B"},{id:"ac",home:"A",away:"C"},{id:"bc",home:"B",away:"C"}];
  const rows=scheduler.calculateStandings(["A","B","C"],matches,{ab:{homeScore:2,awayScore:1},ac:{homeScore:0,awayScore:0},bc:{homeScore:3,awayScore:0}});
  assert.deepEqual(rows.map((row)=>row.team),["A","B","C"]);
  assert.deepEqual(rows.map((row)=>row.rank),[1,2,3]);
}

// 片方だけの得点は未確定として計算に含めない。
{
  const rows=scheduler.calculateStandings(["A","B"],[{id:"ab",home:"A",away:"B"}],{ab:{homeScore:0,awayScore:""}});
  assert.deepEqual(rows.map((row)=>row.played),[0,0]);
}

console.log("tournament scheduler tests: ok");

const parallel=require("../parallel-model.js");
const festivalU7={id:"future-u7",cat:"Ｕ－７",tournamentName:"吉見フェスティバル"};
const festivalU9={id:"future-u9",cat:"U9",tournamentName:"吉見フェスティバル"};
const confirmed=["松山東","滑川"];
assert.equal(parallel.u7Preset(festivalU9,[festivalU7],confirmed),null);
assert.deepEqual(parallel.u7Preset(festivalU7,[],confirmed).categories.map(({courts,teams})=>[courts,teams]),
  [[["B1面","B2面"],confirmed]]);
assert.deepEqual(parallel.u7Preset(festivalU7,[festivalU9],confirmed).categories.map(({eventId,courts})=>[eventId,courts]),
  [["future-u9",["A面"]],["future-u7",["B1面","B2面"]]]);
assert.equal(parallel.u7Preset(festivalU7,[festivalU9,{...festivalU9,id:"other-u9"}],confirmed).categories.length,1);
const kickoff=parallel.roundRobin({
  teams:["松山東","坂戸片柳","滑川","吉見"],
  courts:["B1面","B2面"],start:"09:00",length:20
},scheduler).map(match=>({...match,category:"U7"}));
assert.equal(kickoff.length,6);
assert.equal(new Set(kickoff.map(match=>match.start)).size,3);
assert.deepEqual(parallel.conflicts(kickoff),[]);
const u9=parallel.sourceMatches({data:{
  "t-start":"09:10","t-min":"25","lunch-enable":true,"lunch-start":"09:40","lunch-min":"20",
  optimizedSchedule:JSON.stringify({blocks:[{matches:[{id:"1",home:"吉見",away:"相手A"},{id:"2",home:"吉見",away:"相手B"}]}]})
}},["A面"]).map(match=>({...match,category:"U9"}));
assert.deepEqual(u9.map(match=>parallel.clock(match.start)),["09:10","10:00"]);
assert.deepEqual(parallel.conflicts(kickoff.concat(u9)),[]);
assert.match(parallel.conflicts(kickoff.concat({...u9[0],court:"B1面"}))[0],/B1面/);
assert.ok(parallel.conflicts(kickoff.concat({...kickoff[0],court:"C面"})).some(message=>/重複しています/.test(message)));

{
  const first={id:"0-1",home:"吉見SMC",away:"滑川",round:1};
  const second={...first,id:"r2-0-1",round:2};
  const key=match=>scheduler.matchResultKey(0,match.home,match.away,match.round);
  assert.equal(key(first),scheduler.matchResultKey(0,first.home,first.away));
  assert.notEqual(key(first),key(second));
  assert.equal(key(second),scheduler.matchResultKey(0,second.away,second.home,2));
  const results=new Map([[key(first),{homeScore:2,awayScore:0}],[key(second),{homeScore:1,awayScore:1}]]);
  const standings=scheduler.calculateStandings([first.home,first.away],[first,second],
    Object.fromEntries([first,second].map(match=>[match.id,results.get(key(match))])));
  assert.deepEqual(standings.map(team=>[team.team,team.played,team.points]),[[first.home,2,4],[first.away,2,1]]);
}
