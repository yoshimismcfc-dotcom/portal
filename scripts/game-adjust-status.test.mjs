import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const game = fs.readFileSync(path.join(root, "game_adjust.html"), "utf8");
const common = fs.readFileSync(path.join(root, "common.js"), "utf8");

for (const required of [
  'var CYCLE = ["－","OK","要項送付済","NG","確認中"]',
  '"要項送付済":"s-sent"',
  'function isParticipatingStatus(status){return status==="OK"||status==="要項送付済";}',
  'ga-chip ga-chip-sent',
  'statuses={"OK":0,"要項送付済":0,"NG":0,"確認中":0,"－":0}',
  '要項送付済：" + sent.map',
  '参加：" + (ok.length+sent.length)',
  'isParticipatingStatus((t.statuses||{})[d.id]||"－")'
]) assert.ok(game.includes(required), "要項送付済ステータスの実装が不足しています: " + required);

assert.ok((game.match(/isParticipatingStatus\(/g) || []).length >= 5,
  "要項送付済を参加数・残り数へ反映してください");
assert.match(game, /function renderTable\(\)\s*\{[\s\S]*?SMCEventLinks\.sortDates\(data\.dates\)/,
  "日程一覧は開催予定を先に、終了分を新しい順に表示してください");
assert.match(game, /function copyAdjList\(\)\s*\{[\s\S]*?SMCEventLinks\.sortDates\(data\.dates\)[\s\S]*?dates\.forEach/,
  "LINE共有の日程順も画面とそろえてください");
assert.ok(common.includes('document.querySelector(".legend")?.remove();'), "試合調整画面から長いステータス凡例を外してください");
assert.ok(!common.includes("game-adjust-legend-item"), "縦幅を使うステータス凡例を再表示しないでください");
assert.match(common, /"要項送付済": 0, "OK": 1, "確認中": 2, "－": 3, "NG": 4/);
assert.match(common, /status-btn\.s-sent/);
assert.match(game, /announceGameAdjustDataRendered\(meta\)/,
  "クラウドデータの初回描画後に並び替えを通知していません");
assert.match(common, /addEventListener\("smc:game-adjust-data-rendered"[\s\S]*?pendingTeamSort = true/,
  "クラウドデータ読込後の初回並び替えがありません");
assert.ok(!game.includes("function openSelectedDateEditor()") && !game.includes("edit-selected-event-btn"),
  "試合調整画面に重複した大会名変更ボタンを残さないでください");
assert.ok(!game.includes('id="undo-btn"') && !game.includes('id="redo-btn"') && !game.includes("function undo()") && !game.includes("function redo()"),
  "分かりづらい戻す・進む操作を残さないでください");
assert.ok(!game.includes('e.key.toLowerCase()==="z"'),
  "ブラウザ標準の入力取り消しショートカットを横取りしないでください");
assert.ok(game.includes("大会名を変更しても、参加状況や任務分担などの保存データはそのまま引き継がれます。"),
  "大会名変更時のデータ引継ぎ案内がありません");
for (const required of [
  "game-adjust-view-toggle",
  "game-adjust-focus-date",
  "game-adjust-all-dates",
  "game-adjust-team-filterbar",
  "game-adjust-team-search",
  "game-adjust-status-filter",
  "function applyTeamFilters()",
  "選択日程の返答状況"
]) assert.ok(common.includes(required), "試合調整の分かりやすい表示切替・検索がありません: " + required);
for (const required of [
  "function syncFocusedOwnerFields()",
  ".ga-focused-owner .tantou-input",
  ".ga-focused-team-card",
  ".ga-focused-status",
  ".ga-focused-list-head",
  "thead tr:nth-child(2){display:none!important}",
  "thead tr:first-child th{position:static!important"
]) assert.ok(common.includes(required), "スマホの1日表示で表の列・固定見出しを整理してください: " + required);
assert.ok(game.includes("ga-overview-actions") && game.includes("📎 大会資料・日程編集") && game.includes("ga-overview-action-edit"),
  "スマホの選択中試合カードに大会資料・日程編集の入口がありません");
assert.ok(game.includes('guide.open=!window.matchMedia("(max-width:760px)").matches') && game.includes(".legend{display:none!important}"),
  "スマホで使い始めた時に案内・凡例が画面を占有しないようにしてください");
assert.ok(game.includes(".ga-overview-chips{display:none!important}") && game.includes("ga-overview-mobile-status-summary"),
  "スマホの概要カードは内訳を折りたたみ、返答状況も確認できるようにしてください");
assert.ok(common.includes("game-adjust-focus-date .game-adjust-category-label{display:none!important}") && common.includes("minmax(0,1.2fr) minmax(0,1fr)") && common.includes("ga-focused-team-card") && common.includes("tbody tr[hidden]{display:none!important") && common.includes(".adj-table thead{display:none!important") && common.includes(".adj-table tbody{display:block!important;width:100%!important"),
  "スマホの選択日・検索欄・チーム一覧を一列に詰めてください");
assert.ok(common.includes("吉見フェスティバル") && common.includes("tournamentName: cell.dataset.tournamentName"), "吉見フェスティバルの日程表示をカテゴリー中心に短縮してください");
assert.ok(common.includes('["チーム", "担当", "状況"]') && common.includes("ga-focused-list-head") && common.includes("card.append(head, ownerWrap, statusWrap)") && common.includes("grid-template-columns:minmax(0,1.6fr) minmax(0,1fr) minmax(68px,.8fr)"), "スマホではチーム名・担当・状況を1行に横並びで表示してください");
assert.ok(game.includes("data-tournament-name='") && game.includes("header.dataset.tournamentName"), "元の大会名を表示用カテゴリーとは別に判定できるようにしてください");
assert.ok(game.includes("/吉見フェスティバル/.test(tournamentName)") && game.includes("/吉見フェスティバル/.test(d.tournamentName)"), "吉見フェスティバルの概要・見出しをカテゴリー中心にしてください");
assert.ok(game.includes("全日程の一覧にも切り替えられます。"), "全日程一覧への切替を説明してください");

console.log("game adjustment guideline-sent status tests passed");

