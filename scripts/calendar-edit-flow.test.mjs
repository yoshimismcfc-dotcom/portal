import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const html=fs.readFileSync(new URL('../calendar-gas/Admin.html', import.meta.url),'utf8');
const start=html.indexOf('google.script.url.getLocation(async location=>');
const end=html.indexOf(')}catch(e){token=',start);
assert.ok(start>=0 && end>start);
const setup=html.slice(start,end+1);
function harness({categories=['U9'],event={id:'event-1'},dirty=false,reject=false}={}) {
 let callback; const calls=[]; const name={value:dirty?'draft':''};
 const els={name,category:{value:''},formTitle:{focus(){calls.push('focus')}},formSection:{scrollIntoView(){calls.push('scroll')}}};
 const context={google:{script:{url:{getLocation(fn){callback=fn}}}},cfg:{categories},token:'session',current:null,formDirty:dirty,queue:[],
  $(id){return els[id]}, async call(...args){calls.push(args);if(reject)throw Error('denied');return event},
  clear(){calls.push('clear')},showForm(){calls.push('show')},load(e){calls.push(['load',e])},msg(s){calls.push(['message',s])}};
 vm.runInNewContext(setup,context);return {callback,calls,els};
}
test('loads the exact requested event and category',async()=>{let h=harness();await h.callback({parameter:{editCategory:'U9',editEvent:'event-1'}});assert.deepEqual(h.calls[0],['getEvent','session','U9','event-1']);assert.equal(h.els.category.value,'U9');assert.ok(h.calls.some(x=>Array.isArray(x)&&x[0]==='load'&&x[1].id==='event-1'));assert.ok(h.calls.includes('show'))});
test('rejects unsupported category before requesting or opening an event',async()=>{let h=harness();await h.callback({parameter:{editCategory:'U8',editEvent:'event-1'}});assert.ok(!h.calls.some(x=>Array.isArray(x)&&x[0]==='getEvent'));assert.ok(!h.calls.includes('show'));});
test('keeps unsaved entry when a lookup completes',async()=>{let h=harness({dirty:true});await h.callback({parameter:{editCategory:'U9',editEvent:'event-1'}});assert.ok(!h.calls.includes('clear'));assert.ok(!h.calls.includes('show'));});
test('does not open the editor if the event is unavailable',async()=>{let h=harness({reject:true});await h.callback({parameter:{editCategory:'U9',editEvent:'event-1'}});assert.ok(!h.calls.includes('show'));assert.ok(h.calls.some(x=>Array.isArray(x)&&x[0]==='message'&&x[1].includes('開けません')))});
