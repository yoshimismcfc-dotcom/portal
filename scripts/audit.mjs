import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const htmlFiles = fs.readdirSync(root).filter((name) => name.endsWith(".html")).sort();
const failures = [];

function fail(file, message) {
  failures.push(`${file}: ${message}`);
}

function isExternal(reference) {
  return /^(?:[a-z]+:)?\/\//i.test(reference) || /^(?:mailto:|tel:|data:|javascript:)/i.test(reference);
}

for (const file of htmlFiles) {
  const source = fs.readFileSync(path.join(root, file), "utf8");

  const ids = new Map();
  // 動的なHTML文字列内の id= は実DOMの重複ではないため、静的HTMLだけを検査する。
  const staticMarkup = source.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "");
  for (const match of staticMarkup.matchAll(/\bid=["']([^"']+)["']/gi)) {
    ids.set(match[1], (ids.get(match[1]) || 0) + 1);
  }
  for (const [id, count] of ids) {
    if (count > 1) fail(file, `id="${id}" が ${count} 回あります`);
  }

  for (const match of source.matchAll(/\b(?:href|src)=["']([^"']+)["']/gi)) {
    const raw = match[1].trim();
    if (!raw || raw.startsWith("#") || raw.includes("${") || isExternal(raw)) continue;
    let target = raw.split(/[?#]/, 1)[0];
    if (!target) continue;
    if (target.startsWith("/portal/")) target = target.slice("/portal/".length);
    else if (target.startsWith("/")) continue;
    const localPath = path.resolve(root, target);
    if (!localPath.startsWith(root + path.sep) && localPath !== root) {
      fail(file, `範囲外の参照です: ${raw}`);
    } else if (!fs.existsSync(localPath)) {
      fail(file, `リンク先がありません: ${raw}`);
    }
  }

  for (const match of source.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      new Function(match[1]);
    } catch (error) {
      fail(file, `インラインJavaScript構文エラー: ${error.message}`);
    }
  }

  if (/\bcaches\.delete\s*\(/.test(source) || /\.unregister\s*\(/.test(source)) {
    fail(file, "HTML内でService Workerまたはキャッシュを強制削除しています");
  }
  if (/\b_roster\b/.test(source)) fail(file, "未定義の旧変数 _roster が残っています");
  if (/\b(?:pw|password|passcode)\s*[:=]\s*["'][^"']+["']/i.test(source)) {
    fail(file, "平文の認証情報らしき値が埋め込まれています");
  }
  for (const link of source.matchAll(/<a\b[^>]*\btarget=["']_blank["'][^>]*>/gi)) {
    if (!/\brel=["'][^"']*\bnoopener\b/i.test(link[0])) {
      fail(file, "新しいタブで開くリンクに rel=noopener がありません");
    }
  }
  const headSource = source.match(/<head>[\s\S]*?<\/head>/i)?.[0] || "";
  if (!["offline.html", "coach-contact.html"].includes(file) && !/<script\s+src=["']common\.js(?:\?[^"']*)?["']><\/script>/i.test(headSource)) {
    fail(file, "共通JavaScript common.js がheadで読み込まれていません");
  }
  if (!["offline.html", "coach-contact.html"].includes(file) && !/<header class=["']site-header["']><\/header>/i.test(source)) {
    fail(file, "共通ヘッダーのマウント先が一元化されていません");
  }
  if (!/name=["']robots["'][^>]*noindex/i.test(headSource)) {
    fail(file, "検索除外設定がありません");
  }
  if (/name=["']smc-access["']/i.test(headSource)) {
    fail(file, "廃止した管理者ゲート設定が残っています");
  }
}

for (const file of ["common.js", "firebase-config.js", "sw.js", "tournament-guidelines.js", "tournament-management.js"]) {
  const source = fs.readFileSync(path.join(root, file), "utf8");
  try {
    new Function(source);
  } catch (error) {
    fail(file, `JavaScript構文エラー: ${error.message}`);
  }
}

const indexSource = fs.readFileSync(path.join(root, "index.html"), "utf8");
const commonCssSource = fs.readFileSync(path.join(root, "common.css"), "utf8");
const swSource = fs.readFileSync(path.join(root, "sw.js"), "utf8");
const firebaseSource = fs.readFileSync(path.join(root, "firebase-config.js"), "utf8");
if (!swSource.includes('fetch(request, {cache:"no-store"})') || !swSource.includes('["style","script"]')) {
  fail("sw.js", "起動時にJavaScript・CSSをネットワーク優先で更新していません");
}
if (!firebaseSource.includes("deliverFirebaseCloudValue") || !firebaseSource.includes('localStorage.setItem(record.localKey, JSON.stringify(latest))')) {
  fail("firebase-config.js", "Firebase取得後にクラウド値を正として端末キャッシュを最新化していません");
}
if (!firebaseSource.includes("refreshFirebaseListeners") || !firebaseSource.includes('window.addEventListener("pageshow"') || !firebaseSource.includes('document.addEventListener("visibilitychange"') || !firebaseSource.includes('window.addEventListener("focus"')) {
  fail("firebase-config.js", "配信済みPWAの画面復帰・画面切替時に最新データを再確認していません");
}
if (!firebaseSource.includes("lastCloudSignature") || !firebaseSource.includes("record.lastCloudSignature === signature")) {
  fail("firebase-config.js", "画面復帰時に同一データで不要な再描画が発生する可能性があります");
}
const indexVersion = indexSource.match(/name=["']app-version["'][^>]*content=["']([^"']+)/i)?.[1];
const swVersion = swSource.match(/APP_VERSION\s*=\s*["']([^"']+)/)?.[1];
if (!indexVersion || !swVersion || indexVersion !== swVersion) {
  fail("PWA", `バージョン不一致 index=${indexVersion || "なし"} sw=${swVersion || "なし"}`);
}
if (!commonCssSource.includes("--body-tail: #e8eef7")) {
  fail("common.css", "ライトモードのページ背景が暗色のままです");
}

const tournamentSource = fs.readFileSync(path.join(root, "tournament.html"), "utf8");
const tournamentSchedulerSource = fs.readFileSync(path.join(root, "tournament-scheduler.js"), "utf8");
const tournamentGuidelinesSource = fs.readFileSync(path.join(root, "tournament-guidelines.js"), "utf8");
const tournamentVersion = tournamentSource.match(/name=["']app-version["'][^>]*content=["']([^"']+)/i)?.[1];
if (tournamentVersion !== swVersion) {
  fail("PWA", `tournament.html のバージョンが一致しません: ${tournamentVersion || "なし"}`);
}
if (!tournamentSource.includes(".req-sections{display:grid;grid-template-columns:minmax(0,1fr);") || !tournamentSource.includes("for(var mi=0;mi<summary.length;mi++)") || !tournamentSource.includes("function returnToYoukouEditor()") || !tournamentSource.includes("← 編集画面に戻る")) {
  fail("tournament.html", "大会要項の概要・本文が縦並びではないか、編集画面へ戻るボタンがありません");
}
if (!tournamentSource.includes('class="venue-map-panel"') || !tournamentSource.includes('class="guideline-primary-actions"') || !tournamentSource.includes('class="secondary-actions no-print"') || !tournamentSource.includes('id="you-print-btn"')) {
  fail("tournament.html", "会場案内図と要項の操作ボタンが整理されていません");
}
const packageJson = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
const expectedPackageVersion = swVersion ? `${swVersion.replace("-", ".")}.0` : "";
if (packageJson.version !== expectedPackageVersion) {
  fail("PWA", `package.json のバージョンが一致しません: ${packageJson.version || "なし"}（期待値 ${expectedPackageVersion || "なし"}）`);
}

for (const legacyFile of ["album.html", "heat.html", "init-data.html", "kaikei.html"]) {
  const source = fs.readFileSync(path.join(root, legacyFile), "utf8");
  if (!/name=["']robots["'][^>]*noindex/i.test(source)) {
    fail(legacyFile, "旧ページに noindex がありません");
  }
}

const membersSource = fs.readFileSync(path.join(root, "members.html"), "utf8");
if (!membersSource.includes('MEMBER_PATH = "members_v2"')) fail("members.html", "団員単位の保存パスがありません");
if (/var INIT\s*=\s*\{[\s\S]*?name\s*:/m.test(membersSource)) fail("members.html", "HTML内に団員名簿が残っています");
if (/localStorage\.setItem\([^\n]*smc_members/i.test(membersSource)) fail("members.html", "団員名簿を端末へ保存しています");
if (!membersSource.includes("next[grade]=next[grade].filter")) fail("members.html", "Firebase名簿の空データを除外していません");

const commonSource = fs.readFileSync(path.join(root, "common.js"), "utf8");
const usageCounterSource = fs.readFileSync(path.join(root, "usage-counter.js"), "utf8");
const eventLinksSource = fs.readFileSync(path.join(root, "event-links.js"), "utf8");
const calendarSource = fs.readFileSync(path.join(root, "calendar.html"), "utf8");
if (!commonSource.includes("refreshCoachFolderLabels")) {
  fail("common.js", "旧名称を安全にコーチ専用フォルダへ置き換える処理がありません");
}
if (!commonSource.includes("controllerchange") || !commonSource.includes("event.persisted")) {
  fail("common.js", "アプリ更新時または復元表示時に最新版を取得する処理がありません");
}
if (/window\.location\.reload\s*\(/.test(commonSource)) {
  fail("common.js", "入力中の画面を消す強制再読込が残っています");
}
if (!commonSource.includes("forecast_days=8") || !commonSource.includes("offset<8")) {
  fail("common.js", "自動アラートが次回の屋外練習と8日先予報の検索に対応していません");
}
if (!commonSource.includes("clearAlertStatus") || !commonSource.includes("基準に該当したときだけ")) {
  fail("common.js", "自動アラートが該当時だけ表示される処理になっていません");
}
if (!commonSource.includes("setupDisclosureAccessibility")) {
  fail("common.js", "タップ式の説明項目にキーボード操作を追加していません");
}
if (!commonSource.includes("setupResponsiveTables") || !commonCssSource.includes("table.mobile-stack")) {
  fail("共通UI", "スマホ向け表レイアウトの共通処理がありません");
}
for (const responsiveFile of ["accounts.html", "members.html", "duty.html", "accounting.html", "weather.html", "heat.html", "guide.html"]) {
  const responsiveSource = fs.readFileSync(path.join(root, responsiveFile), "utf8");
  if (!responsiveSource.includes("mobile-stack")) fail(responsiveFile, "スマホ向け表レイアウトが適用されていません");
}
const dutySource = fs.readFileSync(path.join(root, "duty.html"), "utf8");
if (!dutySource.includes(".duty-row>*{min-width:0}") || !dutySource.includes("grid-template-columns:minmax(0,1fr)") || !dutySource.includes("#duty-date::-webkit-date-and-time-value") || !dutySource.includes("width:calc(100% - 24px)!important") || !dutySource.includes("duty-date-field")) {
  fail("duty.html", "スマホで日付と学年の入力欄が重ならない設定が不足しています");
}
const guideSource = fs.readFileSync(path.join(root, "guide.html"), "utf8");
if (!guideSource.includes("次の屋外練習を8日先まで") || !guideSource.includes("設定基準に達したときだけ")) {
  fail("guide.html", "自動アラートの8日先検索と状態表示が説明されていません");
}
if (guideSource.includes("今後1週間の予定リスト")) fail("guide.html", "廃止したカレンダー予定リストの説明が残っています");
if (guideSource.includes("パスワードは「表示」")) fail("guide.html", "廃止したパスワード表示機能の説明が残っています");
if (!guideSource.includes("予選・順位戦・閉会式の時刻も自動再計算")) fail("guide.html", "昼食後の時刻再計算が説明書にありません");
if (!guideSource.includes("参加チーム数・残りチーム数")) fail("guide.html", "試合調整のスマホ集計表示が説明書にありません");
if (guideSource.includes("先に「📊 対戦表を生成」を押してから印刷")) fail("guide.html", "古い対戦表印刷手順が残っています");
const accountsSource = fs.readFileSync(path.join(root, "accounts.html"), "utf8");
const coachSource = fs.readFileSync(path.join(root, "coach.html"), "utf8");
const financeSource = fs.readFileSync(path.join(root, "finance.html"), "utf8");
const todoSource = fs.readFileSync(path.join(root, "todo.html"), "utf8");
if (/<th>パスワード<\/th>/.test(accountsSource)) fail("accounts.html", "保存しないパスワードの列見出しが残っています");
if (/\.pw-(?:cell|text|toggle)/.test(accountsSource)) fail("accounts.html", "廃止したパスワード表示用CSSが残っています");
if (!coachSource.includes("立替・購入相談") || !coachSource.includes("finance.html?from=coach&view=request")) {
  fail("coach.html", "コーチ専用フォルダに会計さんへの立替・購入相談入口がありません");
}
if (!indexSource.includes('href="todo.html"') || coachSource.includes('href="todo.html?from=coach"')) {
  fail("index.html", "やることリストのホーム入口、または共有タスクの重複整理を確認してください");
}
if (!financeSource.includes('dbListen("family_finance"') || !financeSource.includes('dbSave("family_finance"') || !financeSource.includes("applyFinanceEntryContext")) {
  fail("finance.html", "会計さんへの入力が共通Firebaseデータまたはコーチ入口に連動していません");
}
if (!todoSource.includes('dbListen("todo"') || !todoSource.includes('dbSave("todo"') || !todoSource.includes('id="todo-back"')) {
  fail("todo.html", "やることリストが共通Firebaseデータまたはコーチ入口に連動していません");
}
if (/dbListen\("todo"[\s\S]*?Array\.isArray\(val\)\s*&&\s*val\.length\s*>\s*0/.test(todoSource)) {
  fail("todo.html", "Firebaseの空配列を受け入れず、全件削除後に古いタスクが残る可能性があります");
}
for (const text of ["重要｜毎週 水・木","体育館を使ったら必ず確認","体育館利用チェックを開く →"]) {
  if (!todoSource.includes(text)) fail("todo.html", `体育館利用チェックの目立つ導線が不足しています: ${text}`);
}
const readmeSource = fs.readFileSync(path.join(root, "README.md"), "utf8");
if (!readmeSource.includes("AI・Codexへ修正を依頼する共通プロンプト") || !readmeSource.includes("空配列や空データ")) {
  fail("README.md", "再利用可能な修正プロンプトまたは空データ同期の注意事項がありません");
}
if (!guideSource.includes("会計業務（相談・集金・会計報告）") || !guideSource.includes("申請中・了解・支払い済・差戻し")) {
  fail("guide.html", "現行の会計画面と状態変更手順が説明されていません");
}
if (!guideSource.includes("立替・購入相談") || !guideSource.includes("共有タスク") || !guideSource.includes("同じFirebaseデータ")) {
  fail("guide.html", "コーチ共有の会計・やることリスト連動が説明されていません");
}

const refereeSource = fs.readFileSync(path.join(root, "referee.html"), "utf8");
const assistantRuleNumbers = Array.from({ length: 8 }, (_, index) => refereeSource.includes(`<div class="rule-num">${index + 1}</div>`) ? index + 1 : 0);
if (assistantRuleNumbers.join(",") !== "1,2,3,4,5,6,7,8") {
  fail("referee.html", "副審の心得が1〜8の順で揃っていません");
}
for (const requiredText of ["10〜15m素早く移動", "主審とのアイコンタクト", "少なくとも片足の一部", "時計2個", "判定と次の再開の監視を優先", "copyAssistantPrinciples", "IFAB競技規則2026/27"]) {
  if (!refereeSource.includes(requiredText)) fail("referee.html", `副審の心得に必要な内容がありません: ${requiredText}`);
}
if (refereeSource.includes("キック前にGKが動きゴールインしなかった場合はフラッグアップ")) {
  fail("referee.html", "PK時の古い一律フラッグアップ説明が残っています");
}
if (!refereeSource.includes('body[data-theme="light"] .rule-title') || !refereeSource.includes("principles-source")) {
  fail("referee.html", "副審の心得のライトモードまたは出典表示がありません");
}
if (!guideSource.includes("副審の心得をLINEコピー") || !guideSource.includes("IFAB競技規則2026/27")) {
  fail("guide.html", "副審の心得・LINEコピー・現行規則の説明がありません");
}
for (const marker of ["offside-body-parts", "returning-offside-diagram", "deliberate-play-diagram", "tab-changes"]) {
  if (!refereeSource.includes(marker)) fail("referee.html", `審判ガイドの必須図解がありません: ${marker}`);
}
for (const marker of ["referee-tab-list", "quick-jump", "main-gestures", "assistant-gestures", "signal-steps", "openRefereeSection"]) {
  if (!refereeSource.includes(marker)) fail("referee.html", `審判ガイドの視認性改善がありません: ${marker}`);
}
if ((refereeSource.match(/class="signal-step"/g) || []).length !== 4) fail("referee.html", "オフサイド旗の垂直・近・中央・遠の4図が揃っていません");
if (!refereeSource.includes("頭・胴体・足") || !refereeSource.includes("手や腕だけ")) fail("referee.html", "オフサイド判定対象の身体部分が説明されていません");
if (!refereeSource.includes("8秒を超えると相手のコーナーキック") || !refereeSource.includes("最後の5秒")) fail("referee.html", "GKの8秒ルールが最新内容ではありません");
if (!refereeSource.includes("入れば蹴り直し") || !refereeSource.includes("偶発的な二度触り")) fail("referee.html", "PKの偶発的な二度触りが説明されていません");
if (refereeSource.includes("WBGT25℃以上：ハーフタイムに5分以上")) fail("referee.html", "根拠のない固定飲水時間が残っています");
if (!guideSource.includes("戻りオフサイド") || !guideSource.includes("GKの8秒ルール")) fail("guide.html", "審判ガイドの図解・改正説明がありません");

const gameAdjustSource = fs.readFileSync(path.join(root, "game_adjust.html"), "utf8");
const dutyMatchSource = fs.readFileSync(path.join(root, "duty_match.html"), "utf8");
const accountingSource = fs.readFileSync(path.join(root, "accounting.html"), "utf8");
if (!gameAdjustSource.includes("renderGameAdjustImmediately") || !gameAdjustSource.includes("connectGameAdjustCloud") || !gameAdjustSource.includes("firebase-config.js?retry=")) {
  fail("game_adjust.html", "試合調整に即時表示またはFirebase自動再接続がありません");
}
if (!gameAdjustSource.includes('window.addEventListener("online"') || !gameAdjustSource.includes('document.addEventListener("visibilitychange"')) {
  fail("game_adjust.html", "通信回復・画面復帰時の自動再接続がありません");
}
if (!guideSource.includes("端末データを先に即時表示") || !guideSource.includes("裏側で自動再接続")) {
  fail("guide.html", "試合調整の自動復旧が説明されていません");
}
if (!gameAdjustSource.includes("game-adjust-beginner-guide") || !gameAdjustSource.includes("beginner-steps")) {
  fail("game_adjust.html", "初心者向けの操作ガイドがありません");
}
if (!gameAdjustSource.includes("game-adjust-overview") || !gameAdjustSource.includes("setupGameAdjustBeginnerUI")) {
  fail("game_adjust.html", "選択日程の概要カードがありません");
}
if (!gameAdjustSource.includes("applyNearestDefault") || !gameAdjustSource.includes("data-date-iso")) {
  fail("game_adjust.html", "直近の予定日程を初期表示する処理がありません");
}
if (!gameAdjustSource.includes("データ管理（通常は使用しません）")) {
  fail("game_adjust.html", "初期データリセットが誤操作防止欄に格納されていません");
}
if (!guideSource.includes("今日以降で最も近い日程") || !guideSource.includes("概要カード")) {
  fail("guide.html", "試合調整の新しい初期表示と概要カードの説明がありません");
}
if (!gameAdjustSource.includes("duty_match.html") || !gameAdjustSource.includes("tournament.html") || !gameAdjustSource.includes("accounting.html") || !gameAdjustSource.includes("date-related-links")) {
  fail("game_adjust.html", "カテゴリー／目標下に大会関連ページへの入口がありません");
}
if (!dutyMatchSource.includes('dbListen("duty_match"') || !dutyMatchSource.includes('dbSave("duty_match"')) {
  fail("duty_match.html", "大会任務分担が共通Firebaseデータを使用していません");
}
if (!tournamentSource.includes('dbListen("tournament_saves"') || !tournamentSource.includes('dbSave("tournament_saves/"+id')) {
  fail("tournament.html", "大会要項・対戦表が共通Firebaseデータを使用していません");
}
if (!gameAdjustSource.includes("linkedDateIso") || !gameAdjustSource.includes("&dateIso=")) {
  fail("game_adjust.html", "大会関連ページへ日程IDと年月日を引き継いでいません");
}
if (!dutyMatchSource.includes("ensureLinkedMatch") || !dutyMatchSource.includes("gameAdjustDateId") || !dutyMatchSource.includes("_showAllMatches")) {
  fail("duty_match.html", "大会任務分担が試合調整の日程別データとして表示されません");
}
if (!dutyMatchSource.includes("copyDutyTemplate") || !dutyMatchSource.includes("cloneDutyTemplate")) {
  fail("duty_match.html", "大会任務分担にコピー可能な標準テンプレートがありません");
}
if (!tournamentSource.includes("hydrateLinkedDate") || !tournamentSource.includes("linked-tournament-dates") || !tournamentSource.includes("linkedEntries")) {
  fail("tournament.html", "大会要項・対戦表に日程別一覧または選択日程の読込処理がありません");
}
if (!tournamentSource.includes("copyTournamentTemplate") || !tournamentSource.includes("TOURNAMENT_TEMPLATES")) {
  fail("tournament.html", "大会要項・対戦表にコピー可能なテンプレートがありません");
}
if (!tournamentSource.includes("tournamentSaveTarget") || !tournamentSource.includes("linkedEntries") || !tournamentSource.includes("gameAdjustDateId: _activeGameAdjustDateId")) {
  fail("tournament.html", "要綱・対戦表が日程単位で更新保存されません");
}
if (accountingSource.includes('onclick="openAccountingList()"') || accountingSource.includes("function openAccountingList")) {
  fail("accounting.html", "大会一覧への重複リンクが残っています");
}
if (!accountingSource.includes("ensureLinkedAccounting") || !accountingSource.includes("gameAdjustDateId") || !accountingSource.includes("LINK_CONTEXT")) {
  fail("accounting.html", "会計・決算書が試合調整の日程別データとして開きません");
}
if (!accountingSource.includes('dbListen("accounting"') || !accountingSource.includes('dbSave("accounting"')) {
  fail("accounting.html", "会計・決算書が共通Firebaseデータを使用していません");
}
if (!accountingSource.includes("copyAccountingTemplate") || !accountingSource.includes("linkedAccountingTemplate")) {
  fail("accounting.html", "会計・決算書にコピー可能な標準テンプレートがありません");
}
if (!guideSource.includes("試合調整の日程ID") || !guideSource.includes("会計テンプレートをコピー") || !guideSource.includes("既存の未連携データは削除されません")) {
  fail("guide.html", "日程連動・テンプレート・既存データ互換の説明がありません");
}
if (!gameAdjustSource.includes('id="new-note"') || !gameAdjustSource.includes('id="edit-note"')) {
  fail("game_adjust.html", "日程の追加・編集画面に備考入力欄がありません");
}
if (!gameAdjustSource.includes("class='date-note'") || !gameAdjustSource.includes("data.備考[d.id] = note")) {
  fail("game_adjust.html", "日程備考の保存またはカテゴリー／目標下の表示がありません");
}
const gameAdjustRenderStart = gameAdjustSource.indexOf('"<br><span style=\'color:#ffaa66');
const gameAdjustNoteIndex = gameAdjustSource.indexOf("((data.備考 || {})[d.id]", gameAdjustRenderStart);
const gameAdjustLinksIndex = gameAdjustSource.indexOf('"<span class=\'date-related-links', gameAdjustRenderStart);
if (gameAdjustRenderStart < 0 || gameAdjustNoteIndex < 0 || gameAdjustLinksIndex < 0 || gameAdjustNoteIndex > gameAdjustLinksIndex) {
  fail("game_adjust.html", "備考がカテゴリー／目標の直下に配置されていません");
}
if (!gameAdjustSource.includes("min-height:25px") || !gameAdjustSource.includes("date-edit-hint") || !gameAdjustSource.includes("font-size:.72rem")) {
  fail("game_adjust.html", "大会関連ボタンの縦幅またはタップ編集表示の大きさが調整されていません");
}
if (!gameAdjustSource.includes('id="new-tournament-name"') || !gameAdjustSource.includes('id="edit-tournament-name"')) {
  fail("game_adjust.html", "日程の追加・編集画面に大会名入力欄がありません");
}
if (!gameAdjustSource.includes("date-tournament-name") || !gameAdjustSource.includes("d.tournamentName = tournamentName")) {
  fail("game_adjust.html", "大会名の保存または日付下の表示がありません");
}
if (!guideSource.includes("大会名は日付の下")) {
  fail("guide.html", "大会名の入力・表示方法が説明書にありません");
}
if (!guideSource.includes("備考は残りチーム数のすぐ下")) {
  fail("guide.html", "日程備考の入力・表示方法が説明書にありません");
}
if (!guideSource.includes("Firebaseを正") || !guideSource.includes("📎 大会資料・日程編集") || !guideSource.includes("縦に伸びないように")) {
  fail("guide.html", "起動時の最新データ取得または試合調整の配置変更が説明書にありません");
}
if (!commonSource.includes("enhanceGameAdjustMobile") || !commonSource.includes("game-adjust-date-nav")) {
  fail("common.js", "試合調整のスマホ用日程切り替え表示がありません");
}
if (!commonSource.includes('body[data-theme="light"].game-adjust-enhanced')) {
  fail("common.js", "ライトモードの試合調整表に文字色補正がありません");
}
if (commonSource.includes("game-adjust-legend-item") || !commonSource.includes('document.querySelector(".legend")?.remove();') || !commonSource.includes("cleanCategoryLabel")) {
  fail("common.js", "試合調整の長い凡例を外し、日程カテゴリー表示を維持してください");
}
if (!commonSource.includes("ga-mobile-summary") || !commonSource.includes("参加チーム数：")) {
  fail("common.js", "参加数・残り数のスマホ向け集約表示がありません");
}
if (!commonSource.includes('data-summary="note"') || !commonSource.includes('data-summary-row="note"')) {
  fail("common.js", "備考が残りチーム数の下へ集約表示されません");
}
if (!dutyMatchSource.includes("person-quick-edit") || !dutyMatchSource.includes("openEditDutyPersons")) {
  fail("duty_match.html", "未定または担当者名から直接編集するスマホ操作がありません");
}
if (!commonSource.includes("表示する日程") || !commonSource.includes(".full-badge{display:none")) {
  fail("common.js", "日程選択の強調または不要な達成チェックの非表示がありません");
}
if (!commonSource.includes("game-adjust-category-filter") || !commonSource.includes("categoryKey")) {
  fail("common.js", "試合調整にカテゴリー絞り込みがありません");
}
if (!commonSource.includes("game-adjust-view-toggle") || !commonSource.includes("game-adjust-focus-date") || !commonSource.includes("game-adjust-all-dates") || !commonSource.includes("game-adjust-team-search") || !commonSource.includes("game-adjust-status-filter")) {
  fail("common.js", "試合調整の日程表示切替・チーム検索・返答状況絞り込みがありません");
}
if (!commonSource.includes("syncFocusedOwnerFields") || !commonSource.includes("ga-focused-owner") || !commonSource.includes("ga-focused-team-card") || !commonSource.includes("ga-focused-status") || !commonSource.includes("ga-focused-list-head") || !commonSource.includes('["チーム", "担当", "状況"]') || !commonSource.includes("card.append(head, ownerWrap, statusWrap)") || !commonSource.includes("grid-template-columns:minmax(0,1.6fr) minmax(0,1fr) minmax(68px,.8fr)") || !commonSource.includes("white-space:nowrap") || !commonSource.includes("text-overflow:ellipsis") || !commonSource.includes(".adj-table thead{display:none!important") || !commonSource.includes(".adj-table tbody{display:block!important;width:100%!important")) {
  fail("common.js", "スマホの1日表示でチーム・回答状況・担当欄を一列にまとめていません");
}
if (!gameAdjustSource.includes("ga-overview-actions") || !gameAdjustSource.includes("📎 大会資料・日程編集") || !gameAdjustSource.includes("ga-overview-action-edit")) {
  fail("game_adjust.html", "選択中の試合カードに大会資料・編集の入口がありません");
}
if (!gameAdjustSource.includes('guide.open=!window.matchMedia("(max-width:760px)").matches') || !gameAdjustSource.includes(".legend{display:none!important}") || !gameAdjustSource.includes("ga-overview-mobile-status-summary")) {
  fail("game_adjust.html", "スマホで案内・凡例・返答内訳が折りたたまれず画面が縦に伸びています");
}
if (!commonSource.includes("game-adjust-focus-date .game-adjust-category-label{display:none!important") || !commonSource.includes("minmax(0,1.2fr) minmax(0,1fr)") || !commonSource.includes("padding-top:4px!important;padding-bottom:4px!important")) {
  fail("common.js", "スマホの選択日・検索欄・チーム行の縦幅を詰めていません");
}
if (!guideSource.includes("全日程を見る") || !guideSource.includes("選択日程の返答状況")) {
  fail("guide.html", "試合調整の表示切替・チーム検索方法が説明されていません");
}
if (!commonSource.includes("dateSortValue") || !commonSource.includes("visibleEntries") || !commonSource.includes("fiscalMonthIndex")) {
  fail("common.js", "試合調整の日程選択が4月始まりの年度順になっていません");
}
if (!commonSource.includes("ACTIVE_DATE_KEY") || !commonSource.includes("rememberActiveDate") || !commonSource.includes("option.value = entry.dateId")) {
  fail("common.js", "選択中の試合日程を列番号ではなく日程IDで保持していません");
}
if (!commonSource.includes("dateSortValue(dateIso, label)") || !commonSource.includes("fiscalYear * 10000")) {
  fail("common.js", "複数年度の日程を西暦込みの年度順で並べていません");
}
if (!commonSource.includes("sortTeamRowsForActiveDate") || !commonSource.includes('"要項送付済": 0') || !commonSource.includes('"確認中": 2') || !commonSource.includes('"－": 3') || !commonSource.includes('"NG": 4') || !commonSource.includes("teamReadingForSort") || !commonSource.includes("TEAM_NAME_READINGS")) {
  fail("common.js", "試合調整のチームが参加・確認中・未打診・不可・読み順で表示されません");
}
if (!commonSource.includes("pendingTeamSort = true") || !commonSource.includes("pendingTeamSort && sortTeamRowsForActiveDate()")) {
  fail("common.js", "回答タップ中の行移動を防ぐ遅延並び替えがありません");
}
if (!guideSource.includes("次の日程へ切り替えた時に並び替えます") || !guideSource.includes("チーム名の読み順")) {
  fail("guide.html", "試合調整の遅延並び替えが説明されていません");
}
if (!gameAdjustSource.includes("data-date-id") || !gameAdjustSource.includes("data-date-iso") || !gameAdjustSource.includes("var savedDateIso")) {
  fail("game_adjust.html", "日程ID・ISO日付または保存済み年を編集画面へ引き継いでいません");
}
if (/function openEditDate[\s\S]*?new Date\(\)\.getFullYear\(\)/.test(gameAdjustSource)) {
  fail("game_adjust.html", "日程編集時に保存済みの年ではなく端末の今年を使用しています");
}
if (!guideSource.includes("選択中の日程は日程IDで保持")) {
  fail("guide.html", "年をまたぐ日程選択の保持が説明されていません");
}
if (!guideSource.includes("カテゴリーで絞り込み") || !guideSource.includes("年度順（4月→翌年3月）")) {
  fail("guide.html", "試合調整の年度順表示とカテゴリー絞り込みが説明書にありません");
}
if (!commonSource.includes("enhanceTournamentPrinting") || !commonSource.includes("ensureLunchBreakRows")) {
  fail("common.js", "対戦表の昼食休憩を印刷へ確実に反映する処理がありません");
}
if (!commonSource.includes("adjustedRoundTimes") || !commonSource.includes("finalsStart")) {
  fail("common.js", "昼食後の予選・順位戦時刻を再計算する処理がありません");
}
if (!commonSource.includes("const finalsStart = cursor") || !commonSource.includes('finalsTable.querySelectorAll(".tr-break-td")')) {
  fail("common.js", "順位戦前の固定10分休憩を削除する処理がありません");
}
if (!guideSource.includes("固定10分休憩はありません")) {
  fail("guide.html", "任意休憩の説明がありません");
}
if (!commonSource.includes('data-print-target="tournament-schedule"') || !commonSource.includes("tournament-print-enhanced-style")) {
  fail("common.js", "対戦表の印刷専用デザインがありません");
}
if (!tournamentSource.includes("要項をA4縦PDFで作成") || !tournamentSource.includes("対戦表・順位表をPDFで保存／共有") || !tournamentSource.includes("exportA4Pdf") || !tournamentSource.includes("showPdfReadyModal") || !tournamentSource.includes("shareGeneratedPdf") || !tournamentSource.includes("pdf-device-help") || !tournamentSource.includes("PDFはまだ端末へ自動保存されていません")) {
  fail("tournament.html", "要項・対戦表のPDF保存手順が分かりやすく表示されていません");
}
if (!tournamentSource.includes(".tai-sheet.pdf-capture .score-input") || !tournamentSource.includes(".tai-sheet.pdf-capture .rct") || !tournamentSource.includes("SMCTournamentScheduler.standingDisplay(stat)") || !tournamentSource.includes("pdf-footnote")) {
  fail("tournament.html", "対戦表PDFの配布用デザイン、得点欄、未実施順位の表示が整っていません");
}
if (!tournamentSource.includes("selectedScheduleOrientation") || !tournamentSource.includes("_対戦表・順位表_A4縦.pdf") || !tournamentSource.includes("if(heightAtReadableWidth>maxHeight)")) {
  fail("tournament.html", "対戦表PDFのA4縦・複数ページ出力が不足しています");
}
if (!tournamentSource.includes("#doc-youkou .guideline-content-input[type=date],#doc-taisen #t-date") || !tournamentSource.includes(".guideline-content-input[type=date]::-webkit-date-and-time-value") || !tournamentSource.includes("min-inline-size:0!important")) {
  fail("tournament.html", "iPhoneで大会要綱の期日入力欄が横にはみ出す対策がありません");
}
if (!tournamentSource.includes("手書きにも使える得点記入枠") || !tournamentSource.includes(".tai-sheet.pdf-capture.pdf-one-court .st td") || !tournamentSource.includes("border:1.5px solid #c78313!important")) {
  fail("tournament.html", "対戦表の印刷版が得点記入枠付きの読みやすいレイアウトになっていません");
}
for (const feature of ["guideline-card-list","deleteGuidelineItem","undoGuidelineDelete","guideline-order-control","data-guideline-action=\"order\"","restoreStandard","guidelineMeta","guidelineSections","safePageBreaks"]) {
  if (!tournamentSource.includes(feature)) fail("tournament.html", `大会要項の自由編集機能が不足しています: ${feature}`);
}
if (!tournamentSource.includes("guideline-quick-input") || !tournamentSource.includes("項目設定") || !tournamentSource.includes("表示されている入力欄へそのまま入力")) {
  fail("tournament.html", "大会要項が前の画面のように直接入力できる分かりやすい構成になっていません");
}
for (const feature of ["safePageBreaks","heightAtReadableWidth>maxHeight","req-sheet.pdf-capture .req-li{font-size:10.7pt!important}"]) {
  if (!tournamentSource.includes(feature)) fail("tournament.html", `大会要項の読みやすい複数ページ出力が不足しています: ${feature}`);
}
for (const feature of ["DEFAULT_META","DEFAULT_SECTIONS","migrateLegacy","activeItems","missingStandards","restoreStandard"]) {
  if (!tournamentGuidelinesSource.includes(feature)) fail("tournament-guidelines.js", `大会要項データモデルが不足しています: ${feature}`);
}
if (!commonSource.includes('data-print-target="tournament-guidelines"') || !tournamentSource.includes("@page smc-taisen-page") || !tournamentSource.includes("size:A4 portrait")) {
  fail("common.js", "要項・対戦表をA4一枚へ収める印刷調整がありません");
}
for (const resultFeature of ["score-input", "handleScoreInput", "updateTournamentResults", "tournament_match_results", "result-save-status", "matchResults"]) {
  if (!tournamentSource.includes(resultFeature)) fail("tournament.html", `試合結果の入力・自動保存・反映が不足しています: ${resultFeature}`);
}
if (!tournamentSchedulerSource.includes("calculateStandings") || !tournamentSource.includes("if(buildTaisen()!==false)smcPrint")) {
  fail("tournament.html", "順位自動計算または閉会式を復活させない生成失敗処理がありません");
}
for (const ceremonyField of ["opening-enable", "opening-start", "opening-min", "closing-enable", "closing-start", "closing-min"]) {
  if (!tournamentSource.includes(`id="${ceremonyField}"`) || !tournamentSource.includes(`"${ceremonyField}"`)) {
    fail("tournament.html", `開閉会式の入力・保存項目がありません: ${ceremonyField}`);
  }
}
if (!tournamentSource.includes("ceremonyBanner") || !tournamentSource.includes("automaticClosingTime")) {
  fail("tournament.html", "開閉会式の任意表示または閉会式時刻の自動計算がありません");
}
if (!commonSource.includes("#doc-taisen #t-date") || !commonSource.includes("min-inline-size:0")) {
  fail("common.js", "対戦表の期日入力欄にスマホ向け横幅補正がありません");
}
if (!commonSource.includes("enhanceCalendarUpcomingAgenda") || !commonSource.includes("calendar-upcoming-agenda") || !commonSource.includes("calendar-event-card")) {
  fail("common.js", "カレンダー下の今後の予定表示がありません");
}
if (!commonSource.includes("extractDescriptionTime") || !commonSource.includes("descriptionTime") || !commonSource.includes('normalize("NFKC")')) {
  fail("common.js", "説明欄の時間範囲を予定カードへ反映する処理がありません");
}
if (!commonSource.includes("calendar-upcoming-refresh") || !commonSource.includes('refreshButton.addEventListener("click"') || commonSource.includes("CACHE_TTL")) {
  fail("common.js", "今後の予定がページ表示時に最新情報へ更新される構造ではありません");
}
const calendarColorMappings = [
  ['color: "#8e24aa", label: "U12"', '<span class="leg-dot" style="background:#8e24aa"></span>U12'],
  ['color: "#d50000", label: "U11"', '<span class="leg-dot" style="background:#d50000"></span>U11'],
  ['color: "#f09300", label: "U10"', '<span class="leg-dot" style="background:#f09300"></span>U10'],
  ['color: "#e4c441", label: "U9"', '<span class="leg-dot" style="background:#e4c441"></span>U9'],
  ['color: "#7cb342", label: "U8"', '<span class="leg-dot" style="background:#7cb342"></span>U8'],
  ['color: "#0b8043", label: "U7"', '<span class="leg-dot" style="background:#0b8043"></span>U7']
];
for (const [cardMapping, legendMapping] of calendarColorMappings) {
  if (!commonSource.includes(cardMapping) || !calendarSource.includes(legendMapping)) {
    fail("calendar.html", "Googleカレンダーと予定カードのカテゴリー色が一致していません");
  }
}
if (!guideSource.includes("Google Calendar API") || !guideSource.includes("利用制限")) {
  fail("guide.html", "今後の予定のAPI連携と利用制限が説明書にありません");
}


if (!eventLinksSource.includes("fiscalKey") || !eventLinksSource.includes("sortDates") || !eventLinksSource.includes("queryFor")) {
  fail("event-links.js", "試合調整の日程連携または年度順ソートがありません");
}
for (const [name, source] of [["duty_match.html", dutyMatchSource], ["tournament.html", tournamentSource], ["accounting.html", accountingSource]]) {
  if (!source.includes("event-links.js") || !source.includes('dbListen("game_adjust"')) {
    fail(name, "試合調整の全日程を共通データから読み込んでいません");
  }
}
if (!dutyMatchSource.includes('dbListen("duty_match"') || !tournamentSource.includes('dbListen("tournament_saves"') || !accountingSource.includes('dbListen("accounting"')) {
  fail("大会連携", "既存の共通Firebase保存先が変更されています");
}
if (!coachSource.includes("coach-event-browser") || !coachSource.includes("coach-menu-search") || !coachSource.includes('dbListen("game_adjust"')) {
  fail("coach.html", "大会一覧またはメニュー検索がありません");
}
if (!coachSource.includes("confirmedTeamCount") || !coachSource.includes('"参加確定："+confirmed')) {
  fail("coach.html", "大会一覧に現在決定している参加チーム数が表示されません");
}
if (coachSource.includes('id="coach-next-event"') || coachSource.includes("function renderNextEvent")) {
  fail("coach.html", "削除した「次に予定している試合」の表示処理が残っています");
}
if (!coachSource.includes("coach-event-browser") || !coachSource.includes("renderTournamentBrowser") || !coachSource.includes("data-coach-event-select") || !coachSource.includes('<label class="coach-event-select-label" for="coach-event-select">選択中の大会</label>') || !coachSource.includes('aria-describedby="coach-event-select-help"')) {
  fail("coach.html", "選択中の大会を上部で切り替える選択欄がありません");
}
if (!coachSource.includes("preparationFor") || !coachSource.includes("copyCoachPreparationSummary") || !coachSource.includes('dbListen("duty_match"') || !coachSource.includes('dbListen("tournament_saves"') || !coachSource.includes('dbListen("accounting"')) {
  fail("coach.html", "大会準備状況・LINEコピーが共通データに連動していません");
}
if (coachSource.includes("function renderAttention") || coachSource.includes("data-coach-attention-id")) {
  fail("coach.html", "削除した大会一覧の要対応表示が残っています");
}
if (!(coachSource.indexOf("セクション：試合・大会") < coachSource.indexOf("セクション：コーチ共有") && coachSource.indexOf("セクション：コーチ共有") < coachSource.indexOf("セクション：お知らせ管理"))) {
  fail("coach.html", "コーチメニューが試合・共有・お知らせの推奨順ではありません");
}
if (!guideSource.includes("<strong>試合・大会</strong>") || !guideSource.includes("同日開催の複数大会も別々に選べます")) {
  fail("guide.html", "コーチ専用フォルダの大会一覧タブが説明されていません");
}
if (!guideSource.includes("準備完了数") || !guideSource.includes("直近3大会") || !guideSource.includes("大会準備の状況をLINEで共有")) {
  fail("guide.html", "試合・大会内の縦型大会一覧とLINE共有が説明されていません");
}
if (!gameAdjustSource.includes('new URLSearchParams(location.search).get("dateId")') || !gameAdjustSource.includes("var requested=entries.find")) {
  fail("game_adjust.html", "コーチ専用メニューで選択した日程を直接表示できません");
}
if (!guideSource.includes("未保存を含む全日程") || !guideSource.includes("直近3大会")) {
  fail("guide.html", "コーチ専用メニューの日程連携と大会一覧導線が説明されていません");
}
if (!dutyMatchSource.includes('scrollIntoView({behavior:"smooth",block:"start"})') || !tournamentSource.includes('document.querySelector("#doc-youkou .panel")') || !accountingSource.includes("focusLinkedAccountingEditor")) {
  fail("大会連携", "試合調整から入力画面へ直接移動する処理がありません");
}
if (!financeSource.includes("r-notify-accountant") || !financeSource.includes("notificationUnread") || !financeSource.includes("enableAccountantDeviceNotifications") || !financeSource.includes("isCoachFinanceEntry")) {
  fail("finance.html", "会計担当だけに表示する申請通知の仕組みがありません");
}
if (!accountingSource.includes("syncAccountingWithGameAdjust") || !accountingSource.includes("isUntouchedAccountingPlaceholder") || !accountingSource.includes("_accountingCloudReady&&_gameAdjustCloudReady")) {
  fail("accounting.html", "試合調整の日程と会計大会名を安全に自動同期する処理がありません");
}
if (!guideSource.includes("入力欄まで自動で移動") || !guideSource.includes("毎回自動同期")) {
  fail("guide.html", "大会入力画面への直接移動と会計同期が説明されていません");
}
if (!swSource.includes("./event-links.js")) {
  fail("sw.js", "日程連携用JavaScriptが事前キャッシュ対象にありません");
}
if (!commonSource.includes('script.src = "usage-counter.js"') || !swSource.includes("./usage-counter.js")) {
  fail("匿名利用カウンター", "共通読込またはPWA事前キャッシュにusage-counter.jsがありません");
}
if (!usageCounterSource.includes('var STORAGE_ROOT = "usage_stats_v1"') || !usageCounterSource.includes("FEATURE_LABELS") || !usageCounterSource.includes("transaction")) {
  fail("usage-counter.js", "固定機能キーによる匿名の回数加算処理がありません");
}
for (const forbidden of ["navigator.userAgent", "geolocation", "fingerprint", "location.search", "location.hash", "localStorage"]) {
  if (usageCounterSource.includes(forbidden)) fail("usage-counter.js", `匿名集計に不要な情報を参照しています: ${forbidden}`);
}


for (const [name, source] of [["duty_match.html", dutyMatchSource], ["tournament.html", tournamentSource], ["accounting.html", accountingSource]]) {
  if (!source.includes("linked-date-disclosure") || !source.includes('class="linked-date-summary"')) {
    fail(name, "試合調整と連動する日程一覧が折りたたみ表示ではありません");
  }
  if (/<details[^>]*linked-date-disclosure[^>]*\sopen(?:\s|>)/i.test(source)) {
    fail(name, "日程一覧が初期状態で開いています");
  }
}
if (!guideSource.includes("通常は閉じています") || !guideSource.includes("見出しをタップして開く")) {
  fail("guide.html", "日程一覧の折りたたみ操作が説明されていません");
}

const rulesPath = path.join(root, "database.rules.json");
if (fs.existsSync(rulesPath)) {
  try {
    const rules = JSON.parse(fs.readFileSync(rulesPath, "utf8"));
    if (!rules.rules?.members_v2?.$memberId?.[".validate"]) fail("database.rules.json", "団員データの入力検証がありません");
  } catch (error) {
    fail("database.rules.json", `JSONを読み込めません: ${error.message}`);
  }
}

const precacheBlock = swSource.match(/const PRECACHE_URLS\s*=\s*\[([\s\S]*?)\];/)?.[1] || "";
for (const match of precacheBlock.matchAll(/["']\.\/([^"']*)["']/g)) {
  const target = match[1] || "index.html";
  if (!fs.existsSync(path.join(root, target))) fail("sw.js", `事前キャッシュ対象がありません: ./${match[1]}`);
}

// スマートフォンの入力とタップ領域を守る検査（2026-07-29 追加）
// iOS Safariは入力欄の文字が16px未満だとフォーカス時に画面を自動拡大するため、
// タッチ端末向けの下限指定が消えていないか確認する。
const cssSource = fs.readFileSync(path.join(root, "common.css"), "utf8");
const coarseBlocks = [...cssSource.matchAll(/@media\s*\(pointer:\s*coarse\)\s*\{([\s\S]*?)\n\}/g)]
  .map((match) => match[1])
  .join("\n");
if (!/font-size:\s*max\(16px/.test(coarseBlocks)) {
  fail("common.css", "タッチ端末で入力欄を16px以上にする指定がありません（iOSで入力時に画面が自動拡大します）");
}
for (const tapClass of [".btn-sm", ".back-btn", ".tab-btn", ".btn-line-copy"]) {
  if (!coarseBlocks.includes(tapClass)) {
    fail("common.css", `タッチ端末で ${tapClass} のタップ領域を広げる指定がありません`);
  }
}
if (!/min-height:\s*44px/.test(coarseBlocks)) {
  fail("common.css", "タッチ端末のタップ領域が44px未満です");
}

if (failures.length) {
  console.error(`\n${failures.length} 件の問題が見つかりました:`);
  for (const message of failures) console.error(`- ${message}`);
  process.exit(1);
}

console.log(`OK: ${htmlFiles.length} HTMLページ、共通JavaScript、PWA設定を検査しました。`);

