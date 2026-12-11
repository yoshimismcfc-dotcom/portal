import assert from "node:assert/strict";
import {createRequire} from "node:module";
import fs from "node:fs";
const require=createRequire(import.meta.url);
const {lessons,questions,toss,backpass,dropVersion}=require("../referee-eight.js");
assert.equal(questions.length,10);
assert.deepEqual([...new Set(lessons.map(x=>x[2]))].sort((a,b)=>a-b),[2,3,4,5,6,7,8,9,10,11,12,13]);
for(const w of ["A","B"])for(const c of ["goal","kickoff"])for(const d of ["left","right"]){
 const x=toss(w,c,d),other=w==="A"?"B":"A";
 assert.equal(x.first,c==="goal"?other:w);
 assert.notEqual(x.first,x.second);
 assert.equal(x.aRight,(c==="goal"?w:other)==="A"?d==="right":d==="left");
}
assert.match(backpass("inside"),/4m/);assert.match(backpass("middle"),/間接FK/);assert.match(backpass("outside"),/直接FK/);
assert.match(dropVersion("2025/26"),/停止時/);assert.match(dropVersion("2026/27"),/接触・妨害地点/);assert.match(dropVersion(""),/未確認/);
assert.ok(questions.every(q=>lessons.some(l=>l[0]===q[2])));
const html=fs.readFileSync(new URL("../referee.html",import.meta.url),"utf8");
assert.match(html,/referee-eight.js/);for(const id of ["tab-main-ref","tab-assist-ref","tab-fourth-ref","tab-check","tab-local","tab-changes"])assert.ok(html.includes('id="'+id+'"'));
assert.ok(fs.readFileSync(new URL("../sw.js",import.meta.url),"utf8").includes("./referee-eight.js"));
console.log("eight-a-side guide: topic coverage, toss combinations, restart positions, rule versions, legacy tabs and cache OK");

for(const id of ["r8-main-extra","r8-check-extra","r8-local-extra","r8-changes-extra","r8-search-results"])assert.ok(html.includes('id="'+id+'"'));
assert.ok(!html.includes('data-r8-mode='));
assert.ok(html.indexOf('class="tab-list referee-tab-list"')<html.indexOf('id="eight-guide"'));

const guideJs=fs.readFileSync(new URL("../referee-eight.js",import.meta.url),"utf8");
for(const id of ["ceremony","kickoff","flow","fouls","freekick","drop","eight"])assert.ok(guideJs.includes("figure(cards."+id+","));
assert.ok(guideJs.includes("初心者向け用語集"));
assert.ok(guideJs.includes("teachSteps(d,"));
