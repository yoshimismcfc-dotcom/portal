import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import {createRequire} from "node:module";
const require=createRequire(import.meta.url);
const parser=require("../calendar-attendance.js");
const gs=fs.readFileSync(new URL("../calendar-gas/Code.gs",import.meta.url),"utf8");
const admin=fs.readFileSync(new URL("../calendar-gas/Admin.html",import.meta.url),"utf8");
const js=admin.match(/<script>([\s\S]*?)<\/script>/)[1];
new vm.Script(js);
const ctx=vm.createContext({});
vm.runInContext(gs,ctx);
const form={category:"U10",name:"交流大会",grades:["4年","3年"],participantScope:"girls",date:"2027-01-09",allDay:true,kind:"tournament",start:"09:00",end:"12:00",notes:"ビブス",location:"会場",materialLinks:{"要綱":"https://drive.google.com/file/d/sample/view"}};
const make=(x)=>{ctx.x=x;return vm.runInContext("payload_(x).body",ctx)};
const one=make(form);
assert.equal(one.summary,"U10（4年・3年女子）交流大会");
assert.equal(one.start.date,"2027-01-09");
assert.match(one.description,/【対象】4年・3年女子/);
assert.match(one.description,/【参加対象】女子のみ/);
assert.match(one.description,/ビブス/);
assert.match(one.description,/https:\/\/drive.google.com/);
assert.equal(parser.girlsOnly(one.description,one.summary),true);
assert.deepEqual(parser.targetGrades(one.description,one.summary),["4年","3年"]);
const all=make({...form,category:"全体",grades:["年長","1年","2年","3年","4年","5年","6年"]});
assert.equal(all.summary,"全体（全学年女子）交流大会");
assert.equal(parser.targetGrades(all.description,all.summary).length,7);
const mixed=make({...form,participantScope:"all",name:"女子合同交流大会"});
assert.equal(parser.girlsOnly(mixed.description,mixed.summary),false);
assert.deepEqual(parser.targetGrades(mixed.description,mixed.summary),["4年","3年"]);
assert.throws(()=>make({...form,grades:[]}),/対象/);
assert.throws(()=>make({...form,participantScope:"unknown"}),/対象/);
const saved=make({...form,eventId:"existing",name:"原文",rawDescription:"【対象】3年女子<br>【要綱】<a href='https://drive.google.com/file/d/test/view'>資料</a>"});
assert.equal(saved.description,"【対象】3年女子<br>【要綱】<a href='https://drive.google.com/file/d/test/view'>資料</a>");
const legacy=js.slice(js.indexOf("// BEGIN LEGACY PARSER"),js.indexOf("// END LEGACY PARSER"));
const scope=js.slice(js.indexOf("// BEGIN PARTICIPANT SCOPE"),js.indexOf("// END PARTICIPANT SCOPE"));
const client=vm.createContext({});
vm.runInContext("const GRADES=['6年','5年','4年','3年','2年','1年','年長'];"+legacy+scope,client);
for(const body of [one,all,mixed,saved,{summary:"U10大会（女子）",description:""},{summary:"女子交流戦（女子も可）",description:"【対象】４年・３年"}]){
 client.e=body;
 assert.equal(vm.runInContext("girlsOnly(e.description,e.summary)",client),parser.girlsOnly(body.description,body.summary));
 assert.equal(JSON.stringify(vm.runInContext("targetGrades(e.description,e.summary)",client)),JSON.stringify(parser.targetGrades(body.description,body.summary)));
}
client.raw="【対象】4年・3年<br>【注意事項】忘れ物注意<br>【要綱】<a href='https://drive.google.com/file/d/test/view'>資料</a>";
const result=vm.runInContext("applyScope(raw,['5年','3年'],'girls')",client);
assert.equal(parser.girlsOnly(result,""),true);
assert.deepEqual(parser.targetGrades(result,""),["5年","3年"]);
assert.ok(result.includes("【注意事項】忘れ物注意<br>【要綱】<a href='https://drive.google.com/file/d/test/view'>資料</a>"));
client.raw="【対象】4年<br>【対象】3年";
assert.throws(()=>vm.runInContext("applyScope(raw,['5年'],'girls')",client),/原文/);
console.log("Girls scope: GAS, admin syntax, legacy preservation, explicit and legacy parser parity passed");

assert.deepEqual(parser.displayEvent({label:"U7",title:"U7（1年以下）吉見フェスティバル",description:"【対象】1年生以下"}),{category:"U7",title:"吉見フェスティバル",target:"1年生以下",embedded:false});
assert.equal(parser.displayEvent({label:"U9",title:"Ｕ９（３年）吉見フェスティバル"}).title,"吉見フェスティバル");
assert.equal(parser.displayEvent({label:"全体",title:"全体練習"}).embedded,true);
assert.equal(parser.displayEvent({label:"U12",title:"第3回 U12選手権"}).title,"第3回 U12選手権");
assert.equal(parser.displayEvent({label:"U10",title:"U10（4年・3年女子）交流大会"}).target,"4年・3年女子");
assert.equal(parser.displayEvent({label:"U10",title:"U10（公式名称）大会"}).title,"U10（公式名称）大会");
assert.equal(parser.displayFields("【集合】7時現地集合<br>【時間】8時30分〜13時")["集合"],"7時現地集合");
assert.equal(parser.displayFields("【会場】A\n【会場】B")["会場"],"");

const weeklyFixtures=[
 {title:"今日",start:"2026-12-17",allDay:true},
 {title:"土曜",start:"2026-12-19",allDay:true},
 {title:"日曜",start:"2026-12-20",allDay:true},
 {title:"月曜",start:"2026-12-21",allDay:true},
 {title:"終了済",start:"2026-12-16",end:"2026-12-17",allDay:true},
 {title:"継続中",start:"2026-12-16",end:"2026-12-18",allDay:true},
 {title:"祝日",label:"祝日",start:"2026-12-19",allDay:true}
];
assert.equal(parser.calendarWeek(weeklyFixtures,"2026-12-17").through,"2026-12-20");
assert.deepEqual(parser.calendarWeek(weeklyFixtures,"2026-12-17").events.map(e=>e.title),["今日","土曜","日曜","継続中"]);
assert.equal(parser.calendarWeek(weeklyFixtures,"2026-12-20").through,"2026-12-20");
assert.equal(parser.calendarWeek([],"2026-12-31").through,"2027-01-03");
assert.equal(parser.displayTime("８時３０分〜１３時"),"8:30〜13:00");
assert.equal(parser.displayTime("8:00〜10:30"),"8:00〜10:30");
assert.equal(parser.displayTime("雨天時は変更"),"雨天時は変更");
assert.equal(parser.displayTime("8時〜13時（予定）"),"8時〜13時（予定）");

assert.equal(parser.weeklyNonPractice({title:"全体練習"}),false);
assert.equal(parser.weeklyNonPractice({title:"夜練中止"}),false);
assert.equal(parser.weeklyNonPractice({title:"練習試合"}),true);
assert.equal(parser.weeklyNonPractice({title:"コーチ会議"}),true);
assert.equal(parser.weeklyNonPractice({title:"大会中止"}),true);
assert.equal(parser.weeklyNonPractice({title:"祝日",label:"祝日"}),false);
assert.equal(parser.detailDescription("【会場】北小学校\n【集合】7時\n【注意事項】室内靴",{会場:"北小学校",集合:"7時"}),"【注意事項】\n室内靴");
assert.equal(parser.detailDescription("【会場】北小学校\n雨天時は体育館",{会場:"北小学校"}),"雨天時は体育館");
assert.equal(parser.detailDescription("【会場】<a href='https://example.com'>北小学校</a>",{会場:"北小学校"}),"【会場】<a href='https://example.com'>北小学校</a>");

assert.equal(parser.meetingDisplay("南小８時３０分集合"),"南小8:30集合");
assert.equal(parser.venueAddress("会場, 日本, 〒355-0000 埼玉県比企郡嵐山町1","","会場"),"日本、〒355-0000 埼玉県比企郡嵐山町1");
assert.equal(parser.venueAddress("北小学校","","北小学校"),"");
assert.equal(parser.detailDescription("【対象】4年<br>【集合】8時<br>【注意事項】室内靴",{対象:"4年",集合:"8時"}),"【注意事項】\n室内靴");
assert.equal(parser.detailDescription("【会場】<a href='https://www.google.com/maps/search/?q=A'>A</a><br>【注意事項】雨天連絡",{会場:"A"},{map:true}),"【注意事項】\n雨天連絡");
assert.equal(parser.detailDescription("【注意事項】\n①正ユニフォーム\nシャツ：白\n雨天時は別途連絡",{}, {kits:[{role:"正ユニフォーム",shirt:"白"}]}),"【注意事項】\n①正ユニフォーム\nシャツ：白\n雨天時は別途連絡");

const noteFixture="【対象】４年～３年  \n【会場】嵐山町Ｂ＆Ｇ海洋センター  \n【集合】南小８時３０分集合  \n【時間】９時～１６時30分  \n【注意事項】  \n①正ユニフォーム  \n  \n②副ユニフォーム  \n  \n③ビブス・すねあてを忘れないでください。  \n④お昼をまたぐので昼食を忘れずに。  \n  \n【対戦表】\nhttps://drive.google.com/file/d/example/view";
for(const raw of [noteFixture,noteFixture.replaceAll("\n","<br>"),noteFixture.split("\n").map(l=>"<div>"+l+"</div>").join("")]){
 const shown=parser.displayFields(raw);
 const remaining=parser.detailDescription(raw,shown,{kits:[{role:"正ユニフォーム",shirt:"白"}]});
 const rendered=parser.descriptionLinks(remaining).map(p=>p.text).join("");
 for(const required of ["①正ユニフォーム","②副ユニフォーム","ビブス・すねあて","昼食","対戦表"])assert.ok(rendered.includes(required),required);
 assert.ok(!rendered.includes("【集合】"));
}
const extra="【注意事項】\n【集合】8時\n【準備物】水筒\n【持ち物】室内靴\n【駐車場】指定場所\n【連絡事項】雨天中止";
assert.equal(parser.detailDescription(extra,{集合:"8時"}),"【準備物】水筒\n\n【持ち物】室内靴\n\n【駐車場】指定場所\n\n【連絡事項】雨天中止");
assert.equal(parser.venueAddress("嵐山町Ｂ＆Ｇ海洋センター, 日本、〒355-0225 埼玉県比企郡嵐山町鎌形８５５","","嵐山町Ｂ＆Ｇ海洋センター"),"日本、〒355-0225 埼玉県比企郡嵐山町鎌形８５５");
