import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { runInNewContext } from "node:vm";
import courts from "../tournament-courts.js";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const html = fs.readFileSync(path.join(root, "tournament.html"), "utf8");
const map = fs.readFileSync(path.join(root, "assets", "yoshimi-fureai-venue-guide.svg"), "utf8");
const printMap = fs.readFileSync(path.join(root, "assets", "yoshimi-fureai-venue-guide.png"));

assert.match(html, /id="include-venue-map"/);
assert.match(html, /PDFに会場案内図を付けますか？/);
assert.match(html, /会場配置図を選ぶ/);
const settings=html.match(/<div class="match-settings">[\s\S]*?<div class="sec">🍱/)[0];
assert.match(settings, /id="t-courts"[\s\S]*id="court-name-fields"[\s\S]*id="t-start"[\s\S]*id="t-min"[\s\S]*id="court-settings-save"/);
assert.doesNotMatch(settings, /会場配置図|同時開催の大会|court-map|court-peer/);
assert.match(html, /id="guideline-venue-file"/);
assert.match(html, /id="guideline-venue-pdf"/);
assert.doesNotMatch(html,/コート名に合う会場配置図を選んでください/);
assert.match(html, /<option value="standard">吉見ふれあい広場/);
assert.match(html, /<option value="festival">吉見フェス ver\.2/);
assert.doesNotMatch(html, /<option value="auto">|対戦表の配置図に合わせる/);
assert.match(html, /配置図を大会要項PDFの最後に追加します/);
assert.match(html, /id="venue-map-choice-state"/);
assert.match(html, /選択中："\+selection\.title/);
assert.match(html, /classList\.toggle\("selected",enabled\)/);
assert.match(html, /YOUKOU_FIELDS\s*=\s*\["y-title","include-venue-map","guideline-venue-map","guideline-venue-image"\]/);
assert.match(html, /async function addVenueMapPage\(pdf,selection=guidelineVenueMapSelection\(\)\)/);
assert.match(html, /pdf\.addPage\("a4","portrait"\)/);
assert.match(html, /pdf\.addPage\("a4","landscape"\)/);
assert.match(html, /if\(includeVenueMap\)await addVenueMapPage\(pdf,venueMap\)/);
assert.match(html, /yoshimi-fureai-venue-guide\.png\?v=20260810-20/);
assert.match(html, /canvas\.width=2480;canvas\.height=3508/);
assert.match(html, /getContext\("2d",\{alpha:false\}\)/);
assert.match(html, /pdf\.setFillColor\(255,255,255\);pdf\.rect\(0,0,210,297,"F"\)/);
assert.doesNotMatch(html, /image\.src="assets\/yoshimi-fureai-venue-guide\.svg/);
assert.match(html, /大会要項・会場案内_A4縦\.pdf/);
assert.deepEqual([...printMap.subarray(0,8)],[137,80,78,71,13,10,26,10]);
assert.equal(printMap.readUInt32BE(16),2480);
assert.equal(printMap.readUInt32BE(20),3508);
assert.match(map, />B面<\/text>/);
assert.match(map, />A面<\/text>/);
assert.match(map, /アップエリアのみ/);
assert.match(map, /マット通路（3か所）/);
assert.doesNotMatch(map, /<line x1="985" y1="470" x2="1435" y2="470"/);
assert.doesNotMatch(map, /<circle cx="1210" cy="470"/);

const restoreSource=html.match(/function restoreGuidelineVenueMap\(entryData,dateId\)\{[\s\S]*?\n\}/)[0];
const custom="data:image/png;base64,AAAA";
const prior={
  festival:{type:"taisen",gameAdjustDateId:"u7",data:{courtSettings:JSON.stringify({map:"fureai-v2",peer:"u9"})}},
  custom:{type:"taisen",gameAdjustDateId:"u11",data:{courtSettings:JSON.stringify({map:custom})}}
};
const restoreMap=runInNewContext(restoreSource+"\nrestoreGuidelineVenueMap",{
  SMCTournamentCourts:courts,_allSaves:prior,
  linkedEntries:dateId=>Object.entries(prior).filter(([,entry])=>entry.gameAdjustDateId===dateId)
});
assert.equal(restoreMap({"guideline-venue-map":"auto"},"u7").choice,"festival");
assert.equal(restoreMap({},"u9").choice,"festival");
assert.equal(restoreMap({"guideline-venue-map":"standard"},"u7").choice,"standard");
assert.equal(restoreMap({"guideline-venue-map":"auto"},"u11").image,custom);
assert.equal(restoreMap({},"other").choice,"standard");

console.log("tournament venue map tests passed");
