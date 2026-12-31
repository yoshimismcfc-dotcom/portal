import {
  belongsToMember, inventoryLabel, memberHoldings, planMemberUniformAction,
  applyMemberUniformCheck, uniformHolder
} from "./member-uniform-check.mjs?v=20261231-8";

const $ = id => document.getElementById(id);
const memberId = new URLSearchParams(location.search).get("member");
const focusPanel = $("uniform-member-focus");
const lendButton = $("uniform-member-change");
const returnButton = $("uniform-member-return");
const dialog = $("uniform-action-dialog");
const search = $("uniform-action-search");
const list = $("uniform-action-list");
const preview = $("uniform-action-preview");
const status = $("uniform-action-status");
let member, roster, inventory, action, proposal, saving = false, uniformOnline = false;

function element(tag, value) {
  const node = document.createElement(tag);
  if (value !== undefined) node.textContent = value;
  return node;
}

function renderMemberFocus() {
  if (!memberId) return;
  focusPanel.hidden = false;
  const record = memberById(memberId);
  const ready = _uniformCloudReady && _uniformMemberRosterReady;
  lendButton.disabled = !ready || !record;
  $("uniform-member-title").textContent = record ? record.name + "さんのユニフォーム" : "団員のユニフォーム";
  const items = $("uniform-member-items");
  items.replaceChildren();
  if (!ready || !record) {
    returnButton.disabled = true;
    $("uniform-member-status").textContent = ready ? "団員が見つかりません。名簿から選び直してください。" : "貸出状況を確認しています…";
    return;
  }
  const holdings = memberHoldings(_uniformPersistedSnapshot, record, _memberRecords);
  const planned = _uniformPersistedSnapshot.filter(item => item && String(item.plannedMemberId || "") === memberId);
  const assigned = [...new Set([...holdings, ...planned])];
  returnButton.disabled = !holdings.length;
  $("uniform-member-status").textContent = "貸出中 " + holdings.length + "着" + (planned.length ? " ・ 貸出予定 " + planned.length + "着" : "");
  for (const item of assigned) {
    const row = element("li");
    const label = [inventoryLabel(item), holdings.includes(item) ? item.whereaboutsUnconfirmed ? "所在要確認" : "貸出中" : "", planned.includes(item) ? "貸出予定" : ""].filter(Boolean).join(" ・ ");
    row.append(element("span", label));
    if (item.id) {
      const edit = element("button", "編集");
      edit.type = "button";
      edit.className = "btn btn-outline";
      edit.setAttribute("aria-label", inventoryLabel(item) + "を編集");
      edit.onclick = () => openEditForMember(item.id);
      row.append(edit);
    }
    items.append(row);
  }
  if (!assigned.length) items.append(element("li", "貸出中・貸出予定のユニフォームはありません。"));
}

function describe(item) {
  const holder = uniformHolder(item);
  return inventoryLabel(item) + " ・ " + (holder ? "現在：" + holder + "さん" : "倉庫保管") +
    (item.plannedMemberId ? " ・ 貸出予定あり" : "");
}

function renderCandidates() {
  list.replaceChildren();
  const terms = search.value.normalize("NFKC").toLowerCase().split(/\s+/).filter(Boolean);
  if (action === "claim" && !terms.length) {
    list.append(element("p", "色や背番号を入力すると、倉庫保管・他の団員に貸出中の両方から探せます。"));
    return;
  }
  const source = action === "return" ? memberHoldings(inventory, member, roster)
    : inventory.filter(item => item && !belongsToMember(item, member, roster));
  const matched = source.filter(item => terms.every(term => describe(item).normalize("NFKC").toLowerCase().includes(term)));
  const ids = new Map(), names = new Map();
  for (const item of inventory) if (item?.id != null) ids.set(String(item.id), (ids.get(String(item.id)) || 0) + 1);
  for (const item of matched) {
    const key = describe(item);
    names.set(key, (names.get(key) || 0) + 1);
  }
  for (const item of matched.slice(0, 40)) {
    const label = describe(item);
    const button = element("button", label);
    button.type = "button";
    button.className = "btn btn-outline";
    button.disabled = !item.id || ids.get(String(item.id)) !== 1 || names.get(label) > 1 ||
      (action === "claim" && item.whereaboutsUnconfirmed);
    if (button.disabled) button.textContent += " ・ 在庫一覧で現物を確認してください";
    else button.onclick = () => choose(item);
    list.append(button);
  }
  if (!matched.length) list.append(element("p", action === "return" ? "返却できるユニフォームはありません。" : "一致するユニフォームはありません。"));
  if (matched.length > 40) list.append(element("p", "候補が多いため、色やサイズを追加して絞り込んでください。"));
  if (matched.some(item => !item.id || ids.get(String(item.id)) !== 1 || names.get(describe(item)) > 1 || item.whereaboutsUnconfirmed)) {
    const link = element("a", "在庫一覧で確認する");
    link.href = "uniform.html";
    list.append(link);
  }
}

function choose(item) {
  try {
    proposal = planMemberUniformAction(inventory, member, roster, item.id, action);
  } catch (error) {
    status.textContent = error.message;
    return;
  }
  const before = uniformHolder(item) ? uniformHolder(item) + "さん" : "倉庫保管";
  const after = action === "return" ? "倉庫保管" : member.name + "さん";
  $("uniform-action-summary").textContent = inventoryLabel(item) + "\n" + before + " → " + after +
    (item.plannedMemberId && String(item.plannedMemberId) !== member.id ? "\n登録済みの貸出予定は残ります。" : "");
  $("uniform-action-search-wrap").hidden = list.hidden = true;
  preview.hidden = false;
  status.textContent = "";
  $("uniform-action-save").focus();
}

function openAction(kind) {
  if (dialog.open || !_uniformCloudReady || !_uniformMemberRosterReady) return;
  const record = memberById(memberId);
  if (!record) return;
  action = kind;
  member = record;
  roster = _memberRecords;
  inventory = _uniformPersistedSnapshot;
  proposal = null;
  search.value = "";
  status.textContent = "";
  preview.hidden = list.hidden = false;
  $("uniform-action-search-wrap").hidden = kind === "return";
  $("uniform-action-title").textContent = kind === "return" ? "ユニフォームを返却" : "ユニフォームを貸す・変更";
  $("uniform-action-hint").textContent = kind === "return" ? "倉庫へ返したユニフォームを選んでください。" :
    member.name + "さんへ渡すユニフォームを選んでください。別の団員が持っているものも選べます。";
  renderCandidates();
  dialog.showModal();
  if (kind === "claim") search.focus();
}

async function saveAction() {
  if (!proposal || saving || !_uniformCloudReady || !FIREBASE_DB) return;
  if (!uniformOnline) {
    status.textContent = "クラウドに接続できません。通信が戻ってから保存してください。";
    return;
  }
  saving = true;
  dialog.querySelectorAll("button").forEach(button => { button.disabled = true; });
  status.textContent = "クラウドに保存中…";
  let inventorySaved = false, conflict = false, historySaved = true;
  try {
    const db = FIREBASE_DB;
    const ref = db.ref("uniform");
    const latest = (await ref.once("value")).val();
    if (!Array.isArray(latest)) throw new Error("在庫を確認できませんでした。");
    const timestamp = new Date().toISOString();
    if (!applyMemberUniformCheck(latest, member, roster, proposal, timestamp)) {
      conflict = true;
      throw new Error("別の端末で変更されました。閉じて最新の状態から選び直してください。");
    }
    await db.ref("uniform_backups").push().set({
      createdAt:timestamp, reason:action === "return" ? "member_uniform_return" : "member_uniform_transfer",
      schemaVersion:2, itemCount:latest.filter(Boolean).length, items:latest
    });
    let applied;
    const result = await ref.transaction(value => {
      if (!Array.isArray(value)) return;
      applied = applyMemberUniformCheck(value, member, roster, proposal, timestamp);
      return applied?.items;
    }, undefined, false);
    if (!result.committed) {
      conflict = true;
      throw new Error("保存中に貸出状況が変わりました。閉じて選び直してください。");
    }
    inventorySaved = true;
    _uniformPersistedSnapshot = result.snapshot.val();
    _unifData = _uniformPersistedSnapshot;
    try {
      const historyRef = db.ref("uniform_hist");
      await historyRef.once("value");
      const history = await historyRef.transaction(value => {
        const entries = Array.isArray(value) ? value.slice() : [];
        const ids = new Set(entries.filter(Boolean).map(row => row.operationId));
        return entries.concat(applied.history.filter(row => !ids.has(row.operationId)));
      }, undefined, false);
      historySaved = history.committed;
    } catch { historySaved = false; }
    dialog.close();
    renderMemberFocus();
    $("uniform-member-feedback").textContent = (action === "return" ? "倉庫への返却を保存しました。" : "貸出先を保存しました。") +
      (historySaved ? "" : " 貸出履歴には記録できませんでした。");
  } catch (error) {
    status.textContent = inventorySaved ? "貸出状況は保存されましたが、履歴を確認できませんでした。" :
      conflict ? error.message : "保存できませんでした。通信状況を確認してください。";
    if (conflict) preview.hidden = true;
  } finally {
    saving = false;
    dialog.querySelectorAll("button").forEach(button => { button.disabled = false; });
  }
}

lendButton.onclick = () => openAction("claim");
returnButton.onclick = () => openAction("return");
search.addEventListener("input", renderCandidates);
$("uniform-action-back").onclick = () => {
  proposal = null;
  preview.hidden = true;
  list.hidden = false;
  $("uniform-action-search-wrap").hidden = action === "return";
  status.textContent = "";
  renderCandidates();
};
$("uniform-action-save").onclick = saveAction;
$("uniform-action-close").onclick = () => { if (!saving) dialog.close(); };
dialog.addEventListener("cancel", event => { if (saving) event.preventDefault(); });
dialog.addEventListener("close", () => (action === "return" ? returnButton : lendButton).focus());

if (memberId) {
  document.body.classList.add("uniform-member-page");
  $("uniform-page-back").href = "members.html?member=" + encodeURIComponent(memberId);
  $("uniform-page-back").textContent = "← 団員名簿に戻る";
  $("uniform-member-inventory-link").href = "uniform.html?from-member=" + encodeURIComponent(memberId);
  window.renderUniformMemberFocus = renderMemberFocus;
  onFirebaseReady(db => {
    db.ref(".info/connected").on("value", snapshot => { uniformOnline = snapshot.val() === true; });
  });
  renderMemberFocus();
} else {
  const fromMember = new URLSearchParams(location.search).get("from-member");
  if (fromMember) {
    document.body.classList.add("uniform-inventory-from-member");
    $("uniform-inventory-context").hidden = false;
    $("uniform-page-back").href = "uniform.html?member=" + encodeURIComponent(fromMember);
    $("uniform-page-back").textContent = "← 団員のユニフォームに戻る";
  }
}
