import assert from "node:assert/strict";
import {test} from "node:test";
import {readFileSync} from "node:fs";
import {
  applyMemberUniformCheck, confirmationStatus, holdingSignature, memberHoldings,
  planMemberUniformCheck, planMemberUniformAction, availableForPlan
} from "../member-uniform-check.mjs";

const a = {id:"a", name:"団員 A", grade:"3年"};
const b = {id:"b", name:"団員 B", grade:"6年"};
const roster = {a, b};
const fixtures = () => [
  {id:"red", num:"9", size:"140", cname:"赤", player:a.name, memberId:a.id, memo:"既存備考"},
  {id:"white", num:"9", size:"150", cname:"白", lentTo:b.name, memberId:b.id, plannedMemberId:a.id},
  {id:"blue", num:"8", cname:"青", player:"", plannedMemberId:b.id}
];
test("団員画面では貸出変更と返却を直接表示し、新しい服は色別の管理画面へ進む", () => {
  const html = readFileSync(new URL("../uniform.html", import.meta.url), "utf8");
  const ui = readFileSync(new URL("../member-uniform-check-ui.mjs", import.meta.url), "utf8");
  assert.match(html, /id="uniform-member-actions">/);
  assert.match(html, /id="uniform-member-change"[^>]*>ユニフォームを貸す・変更/);
  assert.match(html, /id="uniform-member-return"[^>]*>ユニフォームを返却/);
  assert.match(html, /id="uniform-member-inventory-link" class="btn btn-outline uniform-inventory-link"[^>]*>＋ ユニフォームを登録/);
  assert.doesNotMatch(html, /id="uniform-member-add"|id="uniform-member-actions-toggle"|id="uniform-member-plan"/);
  assert.match(ui, /returnButton\.onclick = \(\) => openAction\("return"\)/);
  assert.match(ui, /inventory\.filter\(item => item && !belongsToMember\(item, member, roster\)\)/);
  assert.match(html, /body\.uniform-inventory-from-member \.smc-page-nav \.smc-smart-back\{display:none\}/);
});
test("色別管理画面で団員を引き継ぎ、新規登録後は元の団員へ戻れる", () => {
  const html = readFileSync(new URL("../uniform.html", import.meta.url), "utf8");
  const members = readFileSync(new URL("../members.html", import.meta.url), "utf8");
  const ui = readFileSync(new URL("../member-uniform-check-ui.mjs", import.meta.url), "utf8");
  assert.match(members, /ユニフォーム管理<\/span>/);
  assert.doesNotMatch(members, /id="uniform-check-filter"/);
  assert.match(ui, /\$\("uniform-member-inventory-link"\)\.href = "uniform\.html\?from-member="/);
  assert.match(ui, /encodeURIComponent\(memberId\) \+ "#color-folders"/);
  assert.match(html, /#color-folders\{scroll-margin-top:100px\}/);
  assert.match(ui, /\$\("uniform-page-back"\)\.href = "uniform\.html\?member="/);
  assert.match(html, /id="uniform-inventory-context"[^>]*hidden>色別のカードで「この色に追加」/);
  assert.match(ui, /openEditForMember\(item\.id\)/);
  assert.match(html, /function prefillOriginMemberForAdd\(\)[\s\S]*?document\.getElementById\("u-member-id"\)\.value=member\.id/);
  assert.match(html, /function openAddForColor\([\s\S]*?prefillOriginMemberForAdd\(\)/);
  assert.match(html, /if\(originMember\)location\.href="uniform\.html\?member="/);
  assert.match(html, /function openEditForMember\(id\)/);
  assert.match(html, /#modal-add\.member-edit-mode #u-loan-state-group,\s*#modal-add\.member-edit-mode #u-current-member-group\{display:none!important\}/);
  assert.match(html, /#modal-add\.member-edit-mode #uniform-entry-step-title/);
  assert.match(html, /function openEditForMember\(id\)[\s\S]*?classList\.add\("member-edit-mode"\)/);
  assert.match(html, /classList\.remove\("member-mode","member-edit-mode"\)/);
  assert.match(html, /\.uniform-member-focus li\{display:grid;grid-template-columns:minmax\(0,1fr\) auto/);
  assert.doesNotMatch(ui, /holdings\.includes\(item\) \? item\.whereaboutsUnconfirmed \? "所在要確認" : "貸出中"/);
  assert.match(html, /#modal-add\.member-mode #u-save-close-btn\.ready\{display:inline-flex/);
  assert.match(html, /function openEditForMember\(id\)[\s\S]*?getElementById\("u-save-close-btn"\)\.classList\.add\("ready"\)/);
  assert.match(html, /var cloudExisting=editId\?_uniformPersistedSnapshot\.find/);
  assert.match(html, /if\(document\.getElementById\("modal-add"\)\.classList\.contains\("member-mode"\)\)[\s\S]*?confirm\(/);
  assert.match(html, /id="uniform-page-back"/);
  assert.doesNotMatch(html, /id="uniform-member-back"/);
  assert.match(ui, /\$\("uniform-page-back"\)\.href = "members\.html\?member="/);
  assert.match(html, /body\.uniform-member-page #uniform-global\{display:none\}/);
});
test("貸出先変更は他の団員から選べ、返却は選んだ一着だけ倉庫へ戻す", () => {
  const items = fixtures();
  const transfer = planMemberUniformAction(items, a, roster, "white", "claim");
  assert.deepEqual(transfer.changes.map(({item,kind}) => [item.id,kind]), [["white","claim"]]);
  const moved = applyMemberUniformCheck(items, a, roster, transfer, "2026-12-31T02:00:00.000Z");
  assert.equal(moved.items[0].memberId, a.id);
  assert.equal(moved.items[1].memberId, a.id);
  assert.equal(moved.items[1].plannedMemberId, undefined);
  assert.equal(moved.history.length, 1);
  const returned = applyMemberUniformCheck(moved.items, a, roster,
    planMemberUniformAction(moved.items, a, roster, "red", "return"), "2026-12-31T02:05:00.000Z");
  assert.equal(returned.items[0].storageLocation, "warehouse");
  assert.equal(returned.items[0].memberId, undefined);
  assert.equal(returned.items[1].memberId, a.id);
  assert.equal(returned.history[0].type, "返却");
  assert.throws(() => planMemberUniformAction(items, a, roster, "white", "return"), /持っている/);
  assert.throws(() => planMemberUniformAction([...items, {...items[1]}], a, roster, "white", "claim"), /特定/);
  assert.equal(applyMemberUniformCheck([{...items[0]}, {...items[1],memberId:"c"},items[2]],a,roster,transfer,"now"), undefined);
});
test("貸出予定の候補は一意な倉庫在庫に限定する", () => {
  const items = fixtures().concat([
    {id:"free", num:"11", cname:"白", player:""},
    {id:"held", player:"別の団員"},
    {id:"unclear", whereaboutsUnconfirmed:true},
    {id:"dup", player:""}, {id:"dup", player:""}
  ]);
  assert.deepEqual(availableForPlan(items).map(item => item.id), ["free"]);
});
const update = (items, member, selected, returned = [], date = "2026-11-29T03:00:00.000Z") =>
  applyMemberUniformCheck(items, member, roster, planMemberUniformCheck(items, member, roster, selected, returned), date);

test("同じ番号の別色を選び、別学年からの付け替えで履歴と貸出予定を扱う", () => {
  const items = fixtures();
  const result = update(items, a, ["red", "white", "blue"]);
  assert.deepEqual(memberHoldings(result.items, a, roster).map(item => item.id), ["red", "white", "blue"]);
  assert.equal(result.items[0].memo, "既存備考");
  assert.equal(result.items[1].plannedMemberId, undefined);
  assert.equal(result.items[2].plannedMemberId, b.id);
  assert.equal(result.history[0].player, b.name);
  assert.equal(result.history[0].name, a.name);
  assert.equal(items[1].memberId, b.id);
});

test("交換はどちらが先でも成立し、手元にない現物を倉庫に戻さない", () => {
  for (const [first, second, firstId, secondId] of [[a,b,"white","red"], [b,a,"red","white"]]) {
    const items = fixtures();
    const next = update(items, first, [firstId]).items;
    assert.equal(next.find(item => item.id === secondId).whereaboutsUnconfirmed, true);
    const final = update(next, second, [secondId], [], "2026-11-29T03:05:00.000Z").items;
    assert.equal(final[0].memberId, b.id);
    assert.equal(final[1].memberId, a.id);
    assert.ok(final.every(item => !item.whereaboutsUnconfirmed));
  }
});

test("明示した返却だけ倉庫に戻し、予定は維持する", () => {
  const items = fixtures();
  const missing = update(items, b, []).items;
  assert.equal(missing[1].memberId, b.id);
  assert.equal(confirmationStatus([missing[1]], {}), "review");
  const returned = update(missing, b, [], ["white"]).items[1];
  assert.equal(returned.memberId, undefined);
  assert.equal(returned.storageLocation, "warehouse");
  assert.equal(returned.plannedMemberId, a.id);
  assert.equal(returned.whereaboutsUnconfirmed, undefined);
});

test("確認後に貸出内容が変わると未確認になり、空の手元も確認できる", () => {
  const items = fixtures(), existing = memberHoldings(items, b, roster);
  const check = {signature:holdingSignature(existing)};
  assert.equal(confirmationStatus(existing, check), "confirmed");
  assert.equal(confirmationStatus([], {signature:holdingSignature([])}), "confirmed");
  assert.equal(confirmationStatus([], {unlistedItem:"未特定"}), "review");
  assert.equal(confirmationStatus(memberHoldings(update(items, a, ["white"]).items, b, roster), check), "unconfirmed");
});

test("変更対象の競合は全件中止し、関係のない在庫の更新は保持する", () => {
  const items = fixtures();
  const plan = planMemberUniformCheck(items, a, roster, ["white"], []);
  const conflicted = fixtures();
  conflicted[1].plannedMemberId = "c";
  assert.equal(applyMemberUniformCheck(conflicted, a, roster, plan, "2026-11-29"), undefined);
  const unrelated = fixtures();
  unrelated[2].memo = "同時更新";
  assert.equal(applyMemberUniformCheck(unrelated, a, roster, plan, "2026-11-29").items[2].memo, "同時更新");
});

test("氏名だけの旧データは同姓同名がいないときだけ紐付け、重複IDの更新は拒否する", () => {
  const items = fixtures();
  delete items[0].memberId;
  assert.equal(memberHoldings(items, a, roster)[0].id, "red");
  assert.equal(memberHoldings(items, a, {...roster, c:{name:a.name}}).length, 0);
  assert.throws(() => planMemberUniformCheck([...items, {...items[0]}], a, roster, ["red"], []), /複数/);
});
