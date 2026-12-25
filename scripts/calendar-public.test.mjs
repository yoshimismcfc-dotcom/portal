import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const calendar=require('../calendar-attendance.js');
const common=fs.readFileSync(new URL('../common.js',import.meta.url),'utf8');
const page=fs.readFileSync(new URL('../calendar.html',import.meta.url),'utf8');
assert.deepEqual(
 calendar.venueDisplay('If Levante ARIGATO HUB （BTフットサルコート） 埼玉県北本市北中丸2-125-1',
  {'会場':'If Levante ARIGATO HUB （BTフットサルコート）'}),
 {venue:'If Levante ARIGATO HUB （BTフットサルコート）',address:'埼玉県北本市北中丸2-125-1'}
);
assert.deepEqual(calendar.venueDisplay('北小学校',{'会場':'北小学校'}),{venue:'北小学校',address:''});
assert.deepEqual(calendar.venueDisplay('北小学校 埼玉県吉見町久米田1',{'会場':'北小学校 埼玉県吉見町久米田1'}),
 {venue:'北小学校',address:'埼玉県吉見町久米田1'});
const materials=calendar.calendarMaterials(
 '【対戦表】https://drive.google.com/file/d/1/view<br>【大会要項】<a href="https://drive.google.com/file/d/2/view">要項</a>',
 [{title:'大会要項',fileUrl:'https://drive.google.com/file/d/2/view'},
  {title:'駐車場図',fileUrl:'https://docs.google.com/document/d/3/edit'},
  {title:'危険',fileUrl:'javascript:alert(1)'}]
);
assert.deepEqual(materials.map(x=>x.label),['大会要項','対戦表','駐車場・会場図']);
assert.equal(calendar.calendarMaterials('',[{title:'大会要項',fileUrl:'https://drive.google.com/file/d/4/view'}])[0].label,'大会要項');
assert.match(common,/summary\.append\(panel\)/);
assert.match(common,/attachments: \(event\.attachments/);
assert.match(page,/\.calendar-material-button\[data-material-kind="guidelines"\]/);
assert.equal(calendar.materialPreviewUrl('https://drive.google.com/file/d/abc_123/view?resourcekey=key'),
  'https://drive.google.com/file/d/abc_123/preview?resourcekey=key');
assert.equal(calendar.materialPreviewUrl('https://drive.google.com/open?id=abc'), 'https://drive.google.com/file/d/abc/preview');
assert.equal(calendar.materialPreviewUrl('https://docs.google.com/document/d/abc/edit'), 'https://docs.google.com/document/d/abc/preview');
assert.equal(calendar.materialPreviewUrl('https://drive.google.com.evil.example/file/d/abc/view'),'');
const uploaded='【注意事項】\nビブスを忘れずに。\n【対戦表】\n比企郡対戦表.pdf\nhttps://drive.google.com/file/d/abc/view';
const uploadedLinks=calendar.calendarMaterials(uploaded);
const cleaned=calendar.detailDescription(uploaded,{}, {materials:uploadedLinks.map(x=>x.href)});
assert.match(cleaned,/ビブスを忘れずに/);
assert.doesNotMatch(cleaned,/対戦表|drive\.google/);
assert.match(common,/summary\.append\(button\)/);
assert.match(common,/materialPreviewUrl\(item\.href\)/);
assert.match(common,/summary\.append\(disclosure\)/);
const code=fs.readFileSync(new URL('../calendar-gas/Code.gs',import.meta.url),'utf8');
const html=fs.readFileSync(new URL('../calendar-gas/Admin.html',import.meta.url),'utf8');
new vm.Script(html.match(/<script>([\s\S]*?)<\/script>/)[1]);
assert.doesNotMatch(html,/type="password"|call\('login'/);
assert.match(html,/\$\('signin'\)\.onclick\(\);/);
const props={MODE:'production',PRODUCTION_ENABLED:'yes',WRITE_ENABLED:'yes',DRIVE_FOLDER_ID:'test'};
const cache=new Map();
let seq=0;
const ctx=vm.createContext({
 PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k],setProperty:(k,v)=>props[k]=v})},
 Session:{getEffectiveUser:()=>({getEmail:()=> 'yoshimi.smc.fc@gmail.com'})},
 Utilities:{getUuid:()=>String(++seq)},
 LockService:{getScriptLock:()=>({waitLock(){},releaseLock(){}})},
 CacheService:{getScriptCache:()=>({get:k=>cache.get(k),put:(k,v)=>cache.set(k,v),remove:k=>cache.delete(k)})}
});
vm.runInContext(code,ctx);
vm.runInContext("hash_=s=>(''+s).padStart(64,'a').slice(-64)",ctx);
const run=s=>vm.runInContext(s,ctx);
assert.throws(()=>run("openSession()"),/停止/);
props.PUBLIC_ACCESS='yes';
const token=run("openSession()");
ctx.token=token;
assert.ok(run('sessionStatus(token)').absoluteUntil>Date.now());
assert.throws(()=>run("sessionStatus('')"),/ログイン/);
props.PUBLIC_ACCESS='no';
assert.throws(()=>run('sessionStatus(token)'),/書き込み未設定/);
props.PUBLIC_ACCESS='yes';
assert.equal(run("publicEventAllowed_({visibility:'private'})"),false);
assert.equal(run("publicEventAllowed_({visibility:'confidential'})"),false);
assert.equal(run("publicEventAllowed_({attendees:[{email:'person@example.org'}]})"),false);
assert.equal(run("publicEventAllowed_({eventType:'outOfOffice'})"),false);
assert.equal(run("publicEventAllowed_({status:'confirmed'})"),true);
assert.equal(run("publicEvent_({id:'1',description:'準備物',creator:{email:'person@example.org'}}).creator"),undefined);
assert.equal(run("publicEvent_({id:'1',description:'準備物'}).description"),'準備物');
const changes=[];
ctx.log=changes;
ctx.old={id:'sample',etag:'v1',summary:'元の予定',description:'【注意事項】水筒',start:{date:'2027-01-09'},end:{date:'2027-01-10'}};
ctx.form={category:'全体',originalCategory:'全体',eventId:'sample',etag:'v1',name:'修正後',date:'2027-01-09',allDay:true,rawDescription:'【注意事項】水筒',location:''};
run("backup_=(action,c,id,before,after)=>log.push({action,before,after}); api_=(method,path,body)=>{if(method==='get')return old;log.push({method});old={...old,...body};return old}");
const result=run('saveEvent(token,form)');
assert.equal(result.summary,'修正後');
assert.equal(changes[0].action,'update');
assert.equal(changes[0].before.description,'【注意事項】水筒');
assert.equal(changes[1].method,'patch');
changes.length=0;
run("backup_=()=>{throw Error('backup failure')}");
assert.throws(()=>run('saveEvent(token,form)'),/backup failure/);
assert.equal(changes.length,0);
props.WRITE_ENABLED='no';
assert.throws(()=>run('saveEvent(token,form)'),/書き込み未設定|停止/);
props.WRITE_ENABLED='yes';
props.PUBLIC_WRITE_QUOTA=JSON.stringify({day:new Date().toISOString().slice(0,10),hour:new Date().toISOString().slice(0,13),writesDay:100,writesHour:30,uploadsDay:0,bytesDay:0});
assert.throws(()=>run('reserveWrite_(false,0)'),/上限/);
console.log('Public editor: explicit opt-in, anonymous sessions, stop switch, privacy filter, backup-before-mutation, quota and admin syntax passed');
const calendarHtml=fs.readFileSync(new URL('../calendar.html',import.meta.url),'utf8');
const commonSource=fs.readFileSync(new URL('../common.js',import.meta.url),'utf8');
assert.match(calendarHtml,/\.calendar-material-button\[data-material-kind="schedule"\]/);
assert.match(commonSource,/summary\.append\(panel\)/);
assert.match(commonSource,/SMCCalendarAttendance\.venueDisplay/);

