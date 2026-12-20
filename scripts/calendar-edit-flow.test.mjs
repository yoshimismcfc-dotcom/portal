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

const common=fs.readFileSync(new URL('../common.js', import.meta.url),'utf8');
const linkStart=common.indexOf('        const editCalendar = CALENDARS.find(c => c.label === event.label);');
const linkEnd=common.indexOf('        const attendanceId = attendanceEventId(event);',linkStart);
assert.ok(linkStart>=0 && linkEnd>linkStart);
function calendarEditLink(label,{recurring=false,sourceId,manage=true}={}) {
 const children=[];
 const document={createElement:()=>({}),getElementById:()=>({href:'https://example.test/exec'})};
 const calendars=[{label:'その他',id:'kindergarten'},{label:'U9',id:'under9'}];
 const event={label,recurring,sourceId:sourceId ?? (label==='その他'?'kindergarten:event-id':'under9:event-id')};
 const context={CALENDARS:calendars,event,document,eventDate:()=>null,URLSearchParams,details:{append(x){children.push(x)}},URL,isManagementView:manage};
 vm.runInNewContext(common.slice(linkStart,linkEnd),context);
 return children;
}
test('kindergarten events link to the correct editor category and exact event',()=>{
 const links=calendarEditLink('その他'); assert.equal(links.length,1);
 const url=new URL(links[0].href); assert.equal(url.searchParams.get('editCategory'),'年長'); assert.equal(url.searchParams.get('editEvent'),'event-id');
});
test('links the selected U9 event and excludes mismatched sources and holidays',()=>{
 assert.equal(new URL(calendarEditLink('U9')[0].href).searchParams.get('editCategory'),'U9');
 assert.equal(calendarEditLink('U9',{sourceId:'other:event-id'}).length,0);
 assert.equal(calendarEditLink('祝日').length,0);
});
test('recurring events link to the exact occurrence and explain edit scopes',()=>{
 const result=calendarEditLink('その他',{recurring:true});assert.equal(result.length,2);assert.match(result[0].textContent,/繰り返し予定/);assert.equal(new URL(result[0].href).searchParams.get('editEvent'),'event-id');assert.match(result[1].textContent,/シリーズ全体/);
});

test('ordinary calendar hides editing and recurring notices',()=>{
 assert.equal(calendarEditLink('U9',{manage:false}).length,0);
 assert.equal(calendarEditLink('その他',{manage:false,recurring:true}).length,0);
});

test('calendar detail links keep management mode only when requested',()=>{
 const start=common.indexOf('    function detailHref(date, event) {');
 const end=common.indexOf('    function externalDetailLink',start);
 assert.ok(start>=0&&end>start);
 function build(manage){const context={URLSearchParams,isManagementView:manage,attendanceEventId:e=>e.id};vm.runInNewContext(common.slice(start,end),context);return new URL(context.detailHref('2026-12-26',{id:'event-1'}),'https://example.test/');}
 assert.equal(build(true).searchParams.get('manage'),'1');assert.equal(build(false).searchParams.has('manage'),false);
 assert.equal(build(true).searchParams.get('event'),'event-1');
});

test('coach menu links to schedule management and calendar tools are hidden',()=>{
 const coach=fs.readFileSync(new URL('../coach.html',import.meta.url),'utf8');
 const calendar=fs.readFileSync(new URL('../calendar.html',import.meta.url),'utf8');
 const menu=coach.indexOf('予定・資料管理'), shared=coach.indexOf('id="coach-shared"');
 assert.ok(shared>0 && menu>shared && menu<coach.indexOf('立替・購入相談',shared));assert.match(coach.slice(menu-350,menu),/script\.google\.com\/macros\/s\//);
 assert.match(calendar,/<section class="calendar-tools"[^>]*\shidden\b[^>]*>/);
 assert.ok(!calendar.includes('予定・資料管理は上部の運営者用ボタン'));
});
