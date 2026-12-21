const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
test('directory renders while order metadata is still pending',async()=>{
  function node(){return {childNodes:[],dataset:{},append(...nodes){this.childNodes.push(...nodes);},replaceChildren(...nodes){this.childNodes=nodes;},setAttribute(){},addEventListener(){}};}
  const box=node(),refresh=node();let orderStarted=false;
  const context={
    document:{getElementById(id){return id==='contacts'?box:refresh;},createDocumentFragment:node,createElement:node,addEventListener(){}},
    window:{},AbortController,setTimeout,clearTimeout,queueMicrotask,
    SMCCoachPublicOrder:require('../coach-public-order.js'),
    fetch(url){if(url.includes('coachPublicOrder')){orderStarted=true;return new Promise(()=>{});}return Promise.resolve({ok:true,json:async()=>({})});}
  };
  vm.runInNewContext(fs.readFileSync(require.resolve('../coach-contact-public.js'),'utf8'),context);
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(orderStarted,true);assert.equal(box.childNodes.length,1);
  assert.equal(box.childNodes[0].childNodes[0].textContent,'現在、公開されている連絡先はありません。');
});
