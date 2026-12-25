const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync(require.resolve('../coach-contact-public.js'),'utf8');
const tick=()=>new Promise(resolve=>setImmediate(resolve));
function setup(fetch){
 function node(){return {childNodes:[],dataset:{},append(...nodes){this.childNodes.push(...nodes);},replaceChildren(...nodes){this.childNodes=nodes;},setAttribute(){},addEventListener(){}};}
 const box=node(),refresh=node();
 const context={
  document:{getElementById(id){return id==='contacts'?box:refresh;},createDocumentFragment:node,createElement:node,addEventListener(){}},
  window:{},AbortController,setTimeout,clearTimeout,queueMicrotask,
  SMCCoachPublicOrder:require('../coach-public-order.js'),fetch
 };
 vm.runInNewContext(source,context);
 return {box,refresh};
}
const response=data=>({ok:true,json:async()=>data});
test('directory renders while order metadata is still pending',async()=>{
 let finishOrder,orderStarted=false;
 const {box}=setup(url=>{
  if(url.includes('coachPublicOrder')){orderStarted=true;return new Promise(resolve=>{finishOrder=()=>resolve(response(null));});}
  return Promise.resolve(response(null));
 });
 await tick();
 assert.equal(orderStarted,true);
 assert.equal(box.childNodes[0].childNodes[0].textContent,'現在、公開されている連絡先はありません。');
 finishOrder();await tick();
});
test('withdrawal status failure prevents displaying contacts',async()=>{
 const {box}=setup(url=>url.includes('coachPublicWithdrawals')
  ?Promise.reject(Error('offline')):Promise.resolve(response(null)));
 await tick();
 assert.match(box.textContent,/読み込めません/);
});
test('withdrawn records are excluded from rendered directory',async()=>{
 const {box}=setup(url=>Promise.resolve(response(
  url.includes('coachPublicWithdrawals')?{removed:true}:
  url.includes('coachPublicOrder')?null:{removed:{name:'削除済',role:'コーチ'}}
 )));
 await tick();
 assert.equal(box.childNodes[0].childNodes[0].textContent,'現在、公開されている連絡先はありません。');
});
