import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const source = fs.readFileSync(path.join(root, "coach.html"), "utf8");

for (const required of [
  "選択中の大会",
  "coach-event-select-help",
  "ここをタップすると、別の大会へ切り替えられます",
  "function coachEventOptionLabel(item)",
  "data-coach-event-select",
  "function displayTournamentName(item)",
  "function chronologicalCoachDates(dates)",
  "function nextActionFor(item,prep,confirmed)",
  "次にやること",
  "大会の全工程が完了しています",
  "大会準備の状況をLINEで共有",
  "参加状況・任務分担・要項・対戦表・試合結果の進行状況と、この大会を直接開くURLを共有します",
  "大会情報を読み込んでいます",
  "まだ大会が登録されていません",
  "＋ 最初の大会を追加する",
  "coachDataReady"
]) assert.ok(source.includes(required), "大会管理の初心者向け表示が不足しています: " + required);

assert.doesNotMatch(source, /href="members\.html"/,
  "団員名簿は入団・連絡にのみ表示し、コーチ専用メニューへ重複表示しないでください");

for (const required of [
  '{icon:"🤝",name:"参加チーム"',
  '{icon:"👥",name:"担当・任務"',
  '{icon:"📋",name:"要項・対戦表"',
  '{icon:"⚽",name:"試合結果・順位表"',
  '{icon:"💰",name:"会計・決算"',
  "💬 大会準備の状況をLINEで共有",
  "function flowStepHtml(index,action,state,current,item)",
  'class="coach-flow-step is-',
  'view:"results"'
]) assert.ok(source.includes(required), "大会の流れ・操作カードが不足しています: " + required);

assert.match(source, /flowState\(prep\.accountingReady,prep\.accountingReady\)/,
  "空欄の自動作成会計データを作業中として数えないでください");
assert.match(source, /"会計・決算："\+\(prep\.accountingReady\?"完了":"未入力"\)/,
  "大会共有の会計状況が実際の入力有無と一致しません");

assert.doesNotMatch(source, /<div class="coach-event-actions-title">大会の操作<\/div>/,
  "大会の流れと大会の操作を重複表示しないでください");
assert.doesNotMatch(source, /<div class="coach-next-actions">/,
  "大会操作の重複カードを残さないでください");

for (const required of [
  "大会管理ダッシュボード",
  "coach-event-select-help",
  "大会の進行状況",
  "STEP ",
  "完了",
  "作業中",
  "未着手",
  "参加チーム",
  "担当・任務",
  "要項・対戦表",
  "試合結果・順位表",
  "会計・決算",
  "tournament_match_results"
]) assert.ok(source.includes(required), "5段階の大会進行UIが不足しています: " + required);

assert.ok(source.includes("✏️ 大会名・日付などを変更") && source.includes("coach-event-edit-button"),
  "選択中の大会から大会名を変更する導線がありません");
assert.ok(source.includes('class="modal-top-return" id="coach-event-edit-top-return"') && source.includes("← 大会管理画面に戻る"),
  "大会名・日付の編集画面上部に戻るボタンがありません");
assert.ok(source.includes('data-coach-edit-event=') && source.includes('id="coach-event-edit-modal"'),
  "大会名・日付をコーチ画面内で直接編集できません");
assert.ok(source.includes('db.ref("game_adjust").transaction') && source.includes("item.tournamentName=values.name"),
  "大会情報を最新クラウドデータへ安全に反映する処理がありません");
assert.doesNotMatch(source, /coach-event-edit-button" href=/,
  "大会名・日付の変更で別画面へ移動しないでください");
assert.ok(source.includes("大会IDは変わらないため") && source.includes("参加状況・任務分担・要項・会計"),
  "関連データが維持される案内がありません");
assert.match(source, /function displayTournamentName\(item\)\{\s*if\(window\.SMCEventLinks&&typeof SMCEventLinks\.displayName==="function"\)return SMCEventLinks\.displayName\(item\);/,
  "大会名は共通表示処理で表記をそろえてください");
assert.match(source, /<label class="coach-event-select-label" for="coach-event-select">選択中の大会<\/label>[\s\S]*aria-describedby="coach-event-select-help"/,
  "大会名を重複表示せず、選択欄に現在の大会を表示してください");
assert.doesNotMatch(source, /id="coach-current-event"/,
  "大会名を選択欄と見出しの両方に重複表示しないでください");
assert.doesNotMatch(source, /dotted=date\.replace|name\.slice\(prefix\.length\)|name\.slice\(category\.length\)/,
  "正式な大会名から日付やカテゴリーを自動削除しないでください");

assert.doesNotMatch(source, /横にスライドできます/,
  "大会一覧に横スクロール案内を残さないでください");
assert.match(source, /\.coach-event-select\{[^}]*width:100%;[^}]*min-height:48px/,
  "選択中の大会は上部の大きな選択欄で切り替えられるようにしてください");
assert.doesNotMatch(source, /<summary>別の大会を選ぶ<\/summary>/,
  "大会選択を画面下部の折りたたみ内へ戻さないでください");
assert.match(source, /\.coach-preparation-grid\{display:grid;grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/,
  "準備状況は画面内に収まる2列表示にしてください");
assert.match(source, /\.coach-next-step\{[^}]*border:1px solid rgba\(255,82,82,[^)]+\)[^}]*background:rgba\(255,54,74,[^)]+\)/,
  "未完了の「次に行うこと」は赤系で表示してください");
assert.match(source, /body\[data-theme="light"\] \.coach-next-step\{background:#fff0f2;border-color:#c6283d\}/,
  "ライトモードの「次に行うこと」も赤系で表示してください");
assert.doesNotMatch(source, /@media\(max-width:340px\)\{[^}]*\.coach-next-actions\{grid-template-columns:1fr/,
  "320pxでも大会操作カードの2列表示を維持してください");
assert.match(source, /status==="OK"\|\|status==="要項送付済"/,
  "要項送付済みも参加確定数に含めてください");
assert.ok(source.indexOf('id="coach-event-browser"') < source.indexOf("セクション：コーチ共有"),
  "大会管理はコーチ共有より上へ配置してください");

assert.ok(source.includes('if(location.hash==="#coach-match"){document.documentElement.classList.add("match-dashboard-only");document.title="大会管理ダッシュボード｜吉見SMC FC";}'),
  "大会管理リンクから専用表示へ切り替わりません");
assert.ok(source.includes('var matchDashboardOnly=location.hash==="#coach-match";') && source.includes('url.hash=matchDashboardOnly?"coach-match":"";'),
  "通常メニューで大会専用URLへ意図せず切り替わらないようにしてください");
assert.ok(source.includes("html:not(.match-dashboard-only) #coach-event-browser{display:none}"),
  "通常のコーチ専用メニューで大会管理を隠してください");
assert.ok(source.includes("html.match-dashboard-only #coach-content>:not(#coach-match):not(#coach-event-browser):not(.modal-bg){display:none!important}"),
  "大会管理の専用表示にコーチ用メニューが混在しています");
assert.equal((source.match(/<nav class="coach-quick-nav"/g) || []).length, 0,
  "分類ナビゲーションは1列に統合してください");
assert.equal((source.match(/<nav class="coach-folder-tabs"/g) || []).length, 1,
  "分類ナビゲーションは1列だけ表示してください");
assert.match(source, /<nav class="coach-folder-tabs"[\s\S]*href="#coach-shared"[\s\S]*href="#coach-admin"[\s\S]*href="#coach-data"[\s\S]*href="#coach-tools"[\s\S]*href="index\.html#sec-camp"/,
  "統合した分類ナビから主要セクションと合宿へ移動できません");

const home = fs.readFileSync(path.join(root, "index.html"), "utf8");
const parentStart = home.indexOf('id="sec-join"');
const coachStart = home.indexOf('id="sec-match"', parentStart);
const adminStart = home.indexOf('id="sec-admin"', coachStart);
assert.ok(parentStart>=0 && coachStart>parentStart && adminStart>coachStart,"ホームの分類順序を確認してください");
const parentSection=home.slice(parentStart,coachStart);
const coachSection=home.slice(coachStart,adminStart);
assert.ok(parentSection.includes('href="members.html"'),"団員名簿は保護者・団員向けに表示してください");
assert.ok(coachSection.includes('href="coach.html#coach-match"') && coachSection.includes("大会管理ダッシュボード"),"大会管理へ移動できません");
for(const page of ["duty.html","uniform.html","pitch.html","referee.html"]){
  assert.ok(home.includes('href="'+page+'"'),page+" のホームへの導線を残してください");
  assert.ok(fs.existsSync(path.join(root,page)),page+" を削除しないでください");
}
assert.ok(home.includes('href="coach-contact.html"'),"コーチ連絡先への導線を表示してください");
assert.ok(home.includes('id="home-search"'),"ホームの機能検索を表示してください");

const homeCoachCards=Array.from(coachSection.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*>/g),m=>m[1]);
assert.ok(homeCoachCards[0].startsWith("https://script.google.com/macros/s/"),"コーチ・運営向けの先頭は予定・資料管理にしてください");
assert.equal(homeCoachCards[1],"coach.html#coach-match","大会管理を右隣に表示してください");
assert.equal(homeCoachCards.filter(h=>h==="todo.html").length,1,"やることリストを1つ表示してください");
assert.ok(!source.includes('href="todo.html?from=coach"'),"共有タスクの重複カードを表示しないでください");
const searchScript=home.match(/<script>\s*\(function\(\)\{\s*'use strict';\s*var input=document\.getElementById\('home-search'\)[\s\S]*?<\/script>/);
assert.ok(searchScript,"ホーム検索の処理がありません");
const handlers={};
const searchInput={value:"",addEventListener:(name,fn)=>{handlers[name]=fn;}};
const searchButton={addEventListener:(name,fn)=>{handlers["button:"+name]=fn;}};
const searchOutput={children:[],replaceChildren(){this.children=[];},appendChild(node){this.children.push(node);}};
const fakeDocument={getElementById:(id)=>id==="home-search"?searchInput:id==="home-search-button"?searchButton:searchOutput,createElement:()=>({textContent:"",href:""})};
new Function("document",searchScript[0].replace(/^<script>/,"").replace(/<\/script>$/,""))(fakeDocument);
for(const word of ["お休み","おやすみ","休みたい","明日お休みする"]){
  searchInput.value=word;handlers.input();
  assert.ok(searchOutput.children.some(node=>node.href==="attendance-preview.html"),word+" で出欠が見つかりません");
}
searchInput.value="お休み";handlers.compositionend();
assert.ok(searchOutput.children.some(node=>node.href==="attendance-preview.html"),"日本語変換の確定後に検索できません");
handlers["button:click"]();
assert.ok(searchOutput.children.some(node=>node.href==="attendance-preview.html"),"検索ボタンから出欠が見つかりません");

const matchSectionStart = source.indexOf("セクション：試合・大会");
const sharedSectionStart = source.indexOf("セクション：コーチ共有");
const matchSection = source.slice(matchSectionStart, sharedSectionStart);
assert.doesNotMatch(matchSection, /class="c-card-grid"/,
  "大会カード内と同じ機能の大きなカードを重複表示しないでください");

console.log("coach event browser mobile UX tests passed");
