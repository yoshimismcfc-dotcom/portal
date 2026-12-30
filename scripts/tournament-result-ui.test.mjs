import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import {fileURLToPath} from "node:url";

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");
const html=fs.readFileSync(path.join(root,"tournament.html"),"utf8")+"\n"+fs.readFileSync(path.join(root,"tournament-court-editor.js"),"utf8");

for(const required of [
  "入力例：2 － 1",
  "順位表・総当たり表へ自動反映されます",
  "✅ 順位表を更新しました",
  "順位表を見る ↓",
  "試合結果を入力すると自動更新",
  "試合結果未入力",
  'inputmode="numeric"',
  'pattern="[0-9]*"',
  'min="0"',
  "aria-label=",
  "SMCTournamentScheduler.standingDisplay(stat)",
  "result.homeScore!==null",
  "result.awayScore!==undefined"
]) assert.ok(html.includes(required),"得点入力・順位表UIの要件が不足しています: "+required);

assert.ok(html.includes('["played","wins","draws","losses","gf","ga","gd","points"].map'),"未入力の試合数は初期表示から空欄にしてください");
assert.doesNotMatch(html,/data-stat="played">0<\/td>/,"未入力順位表に0を入れないでください");
assert.match(html,/if\(heightAtReadableWidth>maxHeight\)/,"長い対戦表PDFは複数ページへ分割してください");
assert.ok(html.includes("対戦表・順位表をPDFで保存／共有")&&html.includes("_対戦表・順位表_A4縦.pdf"),"順位表を含む対戦表PDFをA4縦で作成してください");
assert.ok(html.includes('.tai-sheet.pdf-capture{width:794px!important')&&html.includes('.tai-sheet:not(.pdf-capture) .st{display:block'),"スマホ画面はカード表示、PDFは横一列の表形式に分離してください");
assert.ok(html.includes('#taisen-preview>.tai-sheet:not(.pdf-capture){width:100%!important'),"スマホ用の横幅制限をPDFへ適用しないでください");
assert.ok(html.includes('.pdf-capture .pdf-screen-text{display:none!important}')&&html.includes('.pdf-capture .pdf-compact-text{display:inline!important}'),"PDFでは試合番号と開始時刻を以前の短い表記にしてください");
for(const required of [
  "PDFはまだ端末へ自動保存されていません",
  "LINEなどで共有・保存する",
  "PDFを端末へダウンロード",
  "LINE内ではファイルを直接ダウンロードできません",
  "PDFを開いてLINEで共有",
  "pdf-line-help",
  "downloadLink.hidden=isLineBrowser",
  "shareButton.style.display=canShare&&!isLineBrowser",
  ".tai-sheet:not(.pdf-capture) .st{display:block",
  "#taisen-preview>.tai-sheet:not(.pdf-capture)",
  "pdf-screen-text",
  "pdf-compact-text",
  "match-editor",
  "⚽ 試合一覧",
  "ここに試合結果を入力してください",
  "function prepareScoreEntryUrl(copyAfterCreate)",
  "function copyScoreEntryLineMessage()",
  'url.searchParams.set("saveId",saveId)',
  'url.searchParams.set("view","results")',
  "function deleteScheduledMatch(blockIndex,matchId)",
  "function deleteFinalMatch(index)",
  "function deleteManualMatch(id)",
  "順位はリーグ戦の結果で計算します。"
]) assert.ok(html.includes(required),"PDFまたは試合追加・削除UIが不足しています: "+required);
assert.doesNotMatch(html,/追加試合を入れる|id="modal-manual-match"/,"追加試合の新規入力項目は表示しない");
assert.ok(!html.includes("大会要綱・対戦表へ戻る"),"モーダルにページ遷移する戻るボタンを表示しない");
assert.equal((html.match(/class="modal-close"/g)||[]).length,5,"モーダルには閉じる操作を1つずつ表示する");
assert.ok(!html.includes("ranking-pdf-actions")&&!html.includes("PDFを作成して保存先を選ぶ"),"対戦表PDFボタンは上部の1つに統一する");
assert.ok(html.includes("manualMatches:preservedManualMatches")&&html.includes("function deleteManualMatch(id)"),"既存の保存データを保持し、不要な試合は削除可能にする");
const resultsForBlockSource=html.match(/function resultsForBlock\(blockIndex,block\)\{[\s\S]*?\n\}/)?.[0]||"";
assert.ok(resultsForBlockSource.includes("block.matches.forEach")&&!resultsForBlockSource.includes("manualMatches()"),
  "順位計算は自動作成したブロック試合だけを対象にしてください");
assert.match(html,/\.st tr\.taisen-game-row\{display:grid/,"スマホでは試合行を得点入力カードとして表示してください");
assert.match(html,/\.score-input\{width:50px;min-height:48px/,"スマホの得点欄は十分なタップサイズにしてください");


assert.ok(html.includes('.ceremony-row{display:block!important;width:100%!important;max-width:100%!important;min-width:0!important;height:auto!important;min-height:0!important;max-height:none!important'),"スマホの開会式・閉会式カードは巨大化しない高さにしてください");
assert.ok(html.includes('.ceremony-toggle input[type="checkbox"]{display:block!important;width:22px!important'),"開会式・閉会式のチェックボックスは通常サイズにしてください");
assert.ok(html.includes('.ceremony-detail .form-group{width:100%!important;max-width:100%!important;min-width:0!important;height:auto!important'),"開会式・閉会式の入力欄はスマホ幅内へ収めてください");
console.log("tournament result UI tests passed");

assert.match(html,/<details class="match-editor-details" id="match-editor-details">/,"試合追加・削除一覧は必要なときに開ける折りたたみ表示にしてください");
assert.ok(html.includes('body.score-entry-mode #doc-taisen>.panel'),"共有URLでは設定画面を隠し、得点入力に集中できるようにしてください");

assert.ok(!html.includes('id="match-day-actions"'),"対戦表上部に重複したスコア入力URLパネルを表示しないでください");

for(const required of [
  "function resolveGameAdjustDate(dateId)",
  'normalized==="要綱送付済"',
  'normalized==="要項送付済"',
  'var all=["吉見SMC"].concat(confirmed)',
  "game-adjust-team-sync-note",
  '#team-inputs [id^="names-"]{grid-template-columns:minmax(0,1fr)!important',
  '.ceremony-detail{grid-template-columns:minmax(0,1fr)!important'
]) assert.ok(html.includes(required),"試合調整連携またはスマホ幅対策が不足しています: "+required);

assert.ok(html.includes('["#","チーム名","試合","勝","分","敗","得点","失点","得失差","勝点"]'),"順位表の見出しは意味が分かる表記にしてください");

// 昼食は実際の時刻に従って試合の前・間・後に配置し、得点欄も残す。
const scheduleSource=html.match(/function courtScheduleHtml\(rows,config,eventId,lunch\)\{[\s\S]*?\n\}/)?.[0];
assert.ok(scheduleSource,"コート別対戦表の生成処理が必要です");
const context={
  SMCTournamentCourts:{eligibleCourtIndexes:()=>[0,1],minute:s=>Number(s.slice(0,2))*60+Number(s.slice(3)),clock:m=>String(Math.floor(m/60)).padStart(2,"0")+":"+String(m%60).padStart(2,"0")},
  escapeHtml:s=>String(s).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;"),
  esc3:s=>String(s||""),courtCategory:s=>s,
  ceremonyBanner:(_kind,label,start)=>`<div>${label} ${start}</div>`,
  matchResultKey:()=>"result",manualMatchResultKey:()=>"manual",storedMatchResult:()=>({}),scoreInputHtml:()=>'<input class="score-input">'
};
const render=vm.runInNewContext(`(${scheduleSource})`,context);
const config={names:["架空Aコート","架空Bコート"],allocation:["",""]};
const rows=[{start:780,courtIndex:0,home:"架空C",away:"架空D",kind:"league"},{start:600,courtIndex:0,home:"架空A",away:"架空B",kind:"league"}];
for(const [at,expected] of [["09:00",["昼食","10:00","13:00"]],["12:00",["10:00","昼食","13:00"]],["14:00",["10:00","13:00","昼食"]]]){
  const result=render(rows,config,"",{label:"昼食",start:at,minutes:60});
  assert.ok(result.indexOf(expected[0])<result.indexOf(expected[1])&&result.indexOf(expected[1])<result.indexOf(expected[2]),`昼食 ${at} の時刻順`);
  assert.equal((result.match(/court-break-row/g)||[]).length,1);
  assert.equal((result.match(/class="score-input"/g)||[]).length,4);
}
assert.ok(!render(rows,config,"",null).includes("court-break-row"),"昼食なしの場合は昼食行を出さない");
const events=[{kind:"closing",label:"閉会式",start:"11:00",minutes:20},{kind:"opening",label:"開会式",start:"09:00",minutes:20}];
const withCeremonies=render(rows,config,"",{label:"昼食",start:"12:00",minutes:60},events);
const positions=["開会式","10:00","閉会式","昼食","13:00"].map(x=>withCeremonies.indexOf(x));
assert.ok(positions.every((x,i)=>x>=0&&(!i||positions[i-1]<x)),"開閉会式と昼食は試合と時刻順に表示する");
assert.deepEqual(events.map(x=>x.label),["閉会式","開会式"],"元の行事データを並び替えない");

