(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.SMCCoachPublicOrder=api;})(globalThis,function(){
'use strict';
const valid=id=>typeof id==='string'&&/^[A-Za-z0-9_-]{1,120}$/.test(id);
function parse(value){
 try{const a=typeof value==='string'?JSON.parse(value):value;return Array.isArray(a)?[...new Set(a.filter(valid))]:[];}catch(_){return [];}
}
function fromRoster(roster,published){
 const rows=Array.isArray(roster)?roster:Object.values(roster||{});
 return [...new Set(rows.filter(r=>r&&valid(r.id)&&Object.hasOwn(published||{},r.id)).map(r=>r.id))];
}
function sortedEntries(published,order){
 const entries=Object.entries(published||{}),positions=new Map(parse(order).map((id,i)=>[id,i]));
 return entries.sort(([a],[b])=>(positions.get(a)??Infinity)-(positions.get(b)??Infinity)||a.localeCompare(b));
}
let queue=Promise.resolve();
function sync(db){
 const run=async()=>{
  if(!db)throw Error('クラウドに接続できません。');
  const [roster,published]=await Promise.all([db.ref('staff/coach').once('value'),db.ref('coachPublicDirectory').once('value')]);
  const order=fromRoster(roster.val(),published.val());
  await db.ref('coachPublicOrder').set(JSON.stringify(order));
  return order;
 };
 const result=queue.then(run,run);queue=result.catch(()=>{});return result;
}
return {parse,fromRoster,sortedEntries,sync};
});
