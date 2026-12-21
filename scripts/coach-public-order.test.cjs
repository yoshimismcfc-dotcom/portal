const test=require('node:test'),assert=require('node:assert/strict');
const order=require('../coach-public-order.js');
test('roster order includes only published IDs',()=>assert.deepEqual(order.fromRoster([{id:'b'},{id:'private'},{id:'a'}],{a:{},b:{}}),['b','a']));
test('published order is stable and keeps orphan records',()=>assert.deepEqual(order.sortedEntries({a:{},b:{},c:{}},'["b","b","invalid id"]').map(x=>x[0]),['b','a','c']));
test('invalid order does not hide records',()=>assert.deepEqual(order.sortedEntries({b:{},a:{}},'{').map(x=>x[0]),['a','b']));
test('sync stores only IDs',async()=>{let written;const db={ref:p=>({once:async()=>({val:()=>p==='staff/coach'?[{id:'b',phone:'private'},{id:'a'}]:{a:{},b:{}}}),set:async v=>{written=v;}})};await order.sync(db);assert.equal(written,'["b","a"]');});
