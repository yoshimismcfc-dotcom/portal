import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { runInNewContext } from "node:vm";
import courts from "../tournament-courts.js";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const html = fs.readFileSync(path.join(root, "tournament.html"), "utf8");
const editor = fs.readFileSync(path.join(root, "tournament-court-editor.js"), "utf8");
const worker = fs.readFileSync(path.join(root, "sw.js"), "utf8");
const two = courts.venueMaps["fureai-v1"];
const three = courts.venueMaps["fureai-v2"];
assert.notEqual(two, three);
for (const [file, labels, excluded] of [
  [two, ["A面", "B面"], /aria-label="B[12]面"/],
  [three, ["A面", "B1面", "B2面"], /aria-label="B面"/],
]) {
  const map = fs.readFileSync(path.join(root, file), "utf8");
  assert.match(map, /width="297mm"/);
  assert.match(map, /height="210mm"/);
  assert.match(map, /aria-label="P 駐車場（本部向かい）"/);
  assert.ok(labels.every(label => map.includes(`aria-label="${label}"`)));
  assert.doesNotMatch(map, excluded);
  assert.doesNotMatch(map, /U[79]|吉見フェスティバル|2026年|デザイン確認用/);
  assert.ok(worker.includes(`"./${file}"`));
}

assert.match(html, /id="include-venue-map"/);
assert.match(html, /🗺️ 会場案内図/);
assert.match(html, /会場を選択/);
const settings=html.match(/<div class="match-settings">[\s\S]*?<div class="sec">🍱/)[0];
assert.match(settings, /id="t-courts"[\s\S]*id="court-name-fields"[\s\S]*id="t-start"[\s\S]*id="t-min"[\s\S]*id="court-settings-save"/);
assert.doesNotMatch(settings, /会場配置図|同時開催の大会|court-map|court-peer/);
assert.match(html, /id="guideline-venue-file"/);
assert.match(html, /id="guideline-venue-pdf"/);
assert.doesNotMatch(html,/コート名に合う会場配置図を選んでください/);
assert.match(html, /<option value="standard">吉見ふれあい広場/);
assert.match(html, /<option value="festival">吉見ふれあい広場（3面/);
assert.doesNotMatch(html, /<option value="auto">|対戦表の配置図に合わせる/);
assert.match(html, /要項PDFに会場案内図を追加/);
assert.match(html, /id="venue-map-choice-state"/);
assert.match(html, /選択中："\+selection\.title/);
assert.match(html, /classList\.toggle\("selected",enabled\)/);
assert.match(html, /YOUKOU_FIELDS\s*=\s*\["y-title","include-award-form","include-venue-map","guideline-venue-map","guideline-venue-image"\]/);
assert.match(html, /async function addVenueMapPage\(pdf,selection=guidelineVenueMapSelection\(\)\)/);
assert.match(html, /pdf\.addPage\("a4","landscape"\)/);
assert.match(html, /if\(includeVenueMap\)await addVenueMapPage\(pdf,venueMap\)/);
assert.match(html, /大会要項・会場案内_A4\.pdf/);
assert.match(html, /id="include-award-form"[^>]*type="checkbox"/);
assert.match(html, /if\(includeVenueMap\)await addVenueMapPage\(pdf,venueMap\);\s*if\(includeAwardForm\)await addAwardFormPage\(pdf\)/);
assert.ok(html.indexOf('id="venue-map-heading"')<html.indexOf('id="award-form-heading"'),"会場図を連絡票より先に表示する");
assert.match(html, /この画面でできること/);
assert.match(html, /要項を編集・保存してPDFに。対戦表で試合順と得点を管理し、順位を確認できます。/);
assert.match(html, /大会未選択：下の「大会を選ぶ・切り替える」から選べます。/);
assert.doesNotMatch(html, /大会未選択：上の「大会を選ぶ・切り替える」/);
assert.match(html, /"include-award-form":false,"include-venue-map":false/);
assert.match(html, /function updateAwardFormOption\(\)/);

const formSource=html.match(/async function addAwardFormPage\(pdf\)\{[\s\S]*?\n\}/)[0];
{
  const pages=[], images=[], fields=[];
  function element(){return {style:{},children:[],setAttribute(){},append(...nodes){this.children.push(...nodes)},appendChild(node){this.children.push(node)},remove(){this.removed=true},set textContent(value){this.text=value;fields.push(value)}};}
  const body=element();
  const form=runInNewContext(formSource+"\naddAwardFormPage",{
    document:{createElement:element,body,fonts:{ready:Promise.resolve()}},
    window:{html2canvas:async page=>{assert.equal(page.children.length,8);return {toDataURL:()=>"image"};}},
    gv:()=>"吉見SMC U9大会",fmtDate:()=>"2027年1月9日",guidelineStandardContent:()=>"2027-01-09"
  });
  await form({addPage:(...args)=>pages.push(args),addImage:(...args)=>images.push(args)});
  assert.deepEqual(pages,[["a4","portrait"]]);
  assert.equal(images.length,1);
  assert.equal(body.children[0].removed,true);
  for(const label of ["優秀選手賞 連絡票","吉見SMC U9大会","チーム名","フリガナ","選手氏名","選出理由・これから期待すること（任意）"])
    assert.ok(fields.includes(label),label);
}

const selectSource = html.match(/function guidelineVenueMapSelection\(\)\{[\s\S]*?\n\}/)[0];
const selectVenue = choice => runInNewContext(selectSource+"\nguidelineVenueMapSelection()", {
  SMCTournamentCourts: courts,
  gv: key => key === "guideline-venue-map" ? choice : "",
});
assert.equal(selectVenue("standard").src, two);
assert.equal(selectVenue("festival").src, three);
assert.equal(selectVenue("festival").metadata, undefined);
assert.equal(selectVenue("standard").metadata, undefined);

const drawSource = editor.match(/async function drawCourtMapPdfPage\(pdf,src,metadata\)\{[\s\S]*?\n\}/)[0];
for (const file of [two, three]) {
  const image = {};
  const draw = [];
  const images = [];
  const canvas = {
    getContext: () => ({fillRect() {}, drawImage: (...args) => draw.push(args)}),
    toDataURL: () => "jpg",
  };
  const drawPage = runInNewContext(drawSource+"\ndrawCourtMapPdfPage", {
    SMCTournamentCourts: courts, document: {createElement: () => canvas},
    readCourtMapImage: src => { assert.equal(src, file); return image; },
  });
  await drawPage({addImage: (...args) => images.push(args)}, file);
  assert.deepEqual(draw, [[image, 0, 0, 2800, 1980]]);
  assert.deepEqual(images, [["jpg", "JPEG", 0, 0, 297, 210]]);
}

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
