import assert from "node:assert/strict";
import fs from "node:fs";

const html=fs.readFileSync("tournament.html","utf8");

for(const required of [
  'dbListen("tournament_saves", function(val,sourceMeta)',
  'sourceMeta && sourceMeta.authoritative',
  'cloudChanged&&(_tournamentDirty.youkou||_tournamentDirty.taisen)',
  'hydrateLinkedDate(_activeGameAdjustDateId,_activeDateMeta)',
  'if(!loadedPairs.taisen)syncGameAdjustTeamsToTournament',
  'if(_activeGameAdjustDateId&&!latestLinkedPair("taisen")&&!_tournamentDirty.taisen)',
  '☁️ 要項を保存・共有',
  '☁️ 対戦表を保存',
  '☁️ 保存する',
  'クラウドに保存しました。他の端末にも最新内容が反映されます。',
  '別の端末で新しい内容が保存されています',
  'function reloadLatestCloudSave()',
  'id="cloud-save-status"',
  'id="cloud-save-modal-status"',
  'saveButton.disabled=true',
  '通信状況を確認して、もう一度お試しください'
]) assert.ok(html.includes(required),`端末間同期・保存案内の要件が不足しています: ${required}`);

const hydrate=html.match(/function hydrateLinkedDate\(dateId, meta\)\{[\s\S]*?\n\}/)?.[0]||"";
assert.ok(hydrate.includes("loadedPairs.taisen")&&hydrate.includes("_loadedSaveVersions.taisen"),"保存済み対戦表の版を保持してください");
assert.ok(hydrate.includes("if(!loadedPairs.taisen)syncGameAdjustTeamsToTournament"),"保存済み対戦表を無条件に上書きしないでください");

const courtEditor=fs.readFileSync("tournament-court-editor.js","utf8");
assert.ok(html.includes("tournament-court-editor.js?v=20261227-1"),"更新した大会編集スクリプトのキャッシュ版を更新してください");
assert.ok(html.includes("var _legacyParallelLoaded=false;"),"旧形式の対戦表の状態を追跡してください");
assert.ok(html.includes("以前の形式で保存された対戦表を表示中です。参加チームと試合一覧を確認してから保存してください。"),"旧形式の保存データをクラウド保存済みと誤表示しないでください");
assert.ok(courtEditor.includes("setGameAdjustTeamSyncNote(null);\n  _legacyParallelLoaded=true;"),"旧形式の対戦表を試合調整から自動反映したと誤案内しないでください");
assert.ok(courtEditor.includes("以前の形式で保存された進行表を読み込みました。参加チームと試合一覧を確認してから保存してください。"),"旧形式の進行表の確認案内を表示してください");

console.log("tournament cross-device sync: OK");
