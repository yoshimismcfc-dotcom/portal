import {
  applyMemberUniformCheck, confirmationStatus, holdingSignature, inventoryLabel,
  memberHoldings, planMemberUniformCheck, uniformHolder, availableForPlan
} from "./member-uniform-check.mjs?v=20261231-4";

const $ = id => document.getElementById(id);
const dialog = $("uniform-check-dialog");
const form = $("uniform-check-form");
const summary = $("uniform-check-summary");
const fields = $("uniform-check-fields");
const status = $("uniform-check-status");
const actionButtons = $("uniform-check-actions");
const search = $("uniform-check-search");
const unlisted = $("uniform-check-unlisted");
const missing = $("uniform-check-missing");
const memberId = new URLSearchParams(location.search).get("member");
const focusPanel = $("uniform-member-focus");
const changeButton = $("uniform-member-change");
const addButton = $("uniform-member-add");
const actionsToggle = $("uniform-member-actions-toggle");
const actions = $("uniform-member-actions");
const planButton = $("uniform-member-plan");
const planPicker = $("uniform-member-plan-picker");
const planSearch = $("uniform-member-plan-search");
const planList = $("uniform-member-plan-list");
const planStatus = $("uniform-member-plan-status");
const selected = new Set();
const returned = new Set();
let member, inventory, roster, previousCheck, proposal, saving = false, uniformOnline = false;

function element(tag, value) {
  const el = document.createElement(tag);
  if (value !== undefined) el.textContent = value;
  return el;
}

function listInto(target, lines, empty) {
  const list = element("ul");
  for (const line of lines) list.append(element("li", line));
  target.replaceChildren(lines.length ? list : element("p", empty));
}

const current = () => memberHoldings(inventory, member, roster);
const nameFor = (id, fallback) => roster[id]?.name || fallback || "氏名未設定";
const norm = value => value.normalize("NFKC").toLowerCase();
const itemId = item => String(item.id ?? "");
const describe = item => [
  inventoryLabel(item),
  item.whereaboutsUnconfirmed ? "所在要確認" : uniformHolder(item) ? "貸出中 " + nameFor(item.memberId, uniformHolder(item)) : "倉庫保管",
  item.plannedMemberId ? "貸出予定 " + nameFor(item.plannedMemberId, item.plannedMemberName) : ""
].filter(Boolean).join(" ・ ");

function checkLabel(text, checked, onChange) {
  const label = element("label");
  const input = element("input");
  input.type = "checkbox";
  input.checked = checked;
  input.addEventListener("change", () => onChange(input.checked));
  label.append(input, element("span", text));
  return label;
}

function renderMissing() {
  const omitted = current().filter(item => !selected.has(itemId(item)));
  missing.hidden = !omitted.length;
  missing.replaceChildren(element("legend", "手元にないユニフォーム"));
  if (!omitted.length) return;
  missing.append(element("p", "団の倉庫へ返却したものにだけチェックしてください。"));
  for (const item of omitted) {
    const id = itemId(item);
    missing.append(checkLabel(inventoryLabel(item) + "　倉庫へ返却済み", returned.has(id), checked => {
      if (checked) returned.add(id);
      else returned.delete(id);
    }));
  }
}

function renderSelected() {
  listInto($("uniform-check-selection"), inventory.filter(item => selected.has(itemId(item))).map(inventoryLabel), "選択なし");
  renderMissing();
}

function renderCatalog() {
  const target = $("uniform-check-inventory");
  const terms = norm(search.value).split(/\s+/).filter(Boolean);
  const matched = inventory.filter(item => terms.every(term => norm(describe(item)).includes(term)));
  const visualCounts = new Map();
  for (const item of inventory) {
    const label = norm(inventoryLabel(item));
    visualCounts.set(label, (visualCounts.get(label) || 0) + 1);
  }
  target.replaceChildren();
  if (!matched.length) target.append(element("p", "一致する在庫がありません。"));
  for (const item of matched) {
    const id = itemId(item);
    const ambiguous = visualCounts.get(norm(inventoryLabel(item))) > 1;
    const label = checkLabel(describe(item) + (ambiguous ? " ・ 同じ表記の在庫あり" : ""), selected.has(id), checked => {
      if (checked) { selected.add(id); returned.delete(id); }
      else selected.delete(id);
      renderSelected();
    });
    label.firstChild.disabled = !id || (ambiguous && !current().includes(item));
    target.append(label);
  }
}

function renderMemberFocus() {
  if (!memberId) return;
  focusPanel.hidden = false;
  const record = memberById(memberId);
  const ready = _uniformCloudReady && _uniformMemberRosterReady;
  const list = $("uniform-member-items");
  changeButton.disabled = !ready || !record;
  addButton.disabled = !ready || !record;
  planButton.disabled = !ready || !record;
  actionsToggle.disabled = !ready || !record;
  $("uniform-member-title").textContent = record ? record.name + "さんのユニフォーム" : "団員のユニフォーム";
  list.replaceChildren();
  const message = $("uniform-member-status");
  if (!ready || !record) {
    message.textContent = ready ? "団員が見つかりません。団員名簿から選び直してください。" : "貸出状況を確認しています…";
    return;
  }
  const holdings = memberHoldings(_uniformPersistedSnapshot, record, _memberRecords);
  const planned = _uniformPersistedSnapshot.filter(item => String(item.plannedMemberId || "") === memberId);
  const assigned = [...new Set([...holdings, ...planned])];
  const check = confirmationStatus(holdings, record.uniformCheck);
  message.textContent = "貸出の確認：" + {unconfirmed:"未確認", confirmed:"確認済み", review:"要確認"}[check];
  for (const item of assigned) {
    const row = element("li");
    const labels = [];
    if (holdings.includes(item)) labels.push(item.whereaboutsUnconfirmed ? "所在要確認" : "貸出中");
    if (planned.includes(item)) labels.push("貸出予定");
    row.append(element("span", inventoryLabel(item) + " ・ " + labels.join("・")));
    list.append(row);
  }
  if (!list.children.length) list.append(element("li", "貸出中・貸出予定の登録はありません。"));
  const editActions = $("uniform-member-edit-actions");
  editActions.replaceChildren();
  $("uniform-member-edit-heading").hidden = !assigned.length;
  for (const item of assigned) {
    if (!item.id) continue;
    const button = element("button", inventoryLabel(item) + "を編集");
    button.type = "button";
    button.className = "btn btn-outline";
    button.onclick = () => openEditForMember(item.id);
    editActions.append(button);
  }
  if (!planPicker.hidden) renderPlanCatalog();
}

function renderPlanCatalog() {
  const terms = norm(planSearch.value).split(/\s+/).filter(Boolean);
  const available = availableForPlan(_uniformPersistedSnapshot)
    .filter(item => terms.every(term => norm(inventoryLabel(item)).includes(term)));
  planList.replaceChildren();
  for (const item of available) {
    const row = element("li");
    const button = element("button", inventoryLabel(item) + " ・ 倉庫保管");
    button.type = "button";
    button.className = "btn btn-outline";
    button.onclick = async () => {
      const record = memberById(memberId);
      if (!record || !_uniformCloudReady || !uniformOnline) {
        planStatus.textContent = "クラウドに接続してからもう一度お試しください。"; return;
      }
      if (!confirm(inventoryLabel(item) + "を" + record.name + "さんの貸出予定にしますか？\n現物は倉庫保管のままです。")) return;
      planButton.disabled = true;
      planStatus.textContent = "クラウドに保存中…";
      try {
        const result = await atomicUniformOperations([{
          type:"plan", id:item.id, memberId:memberId, memberName:record.name,
          date:new Date().toISOString(), source:"member_roster", expectedPlannedMemberId:"", requireWarehouse:true
        }], "uniform_plan");
        if (result?.ok) {
          planPicker.hidden = true;
          planButton.setAttribute("aria-expanded", "false");
          renderMemberFocus();
          $("uniform-member-feedback").textContent = "貸出予定を保存しました。";
        } else planStatus.textContent = "保存できませんでした。最新の状況を確認してください。";
      } finally { planButton.disabled = false; }
    };
    row.append(button);planList.append(row);
  }
  if (!planList.children.length) planList.append(element("li", "選べる倉庫保管のユニフォームがありません。"));
}

function open() {
  if (dialog.open) return;
  roster = _memberRecords;
  const record = memberById(memberId);
  if (!record?.name || !_uniformCloudReady || !_uniformMemberRosterReady) return;
  member = record;
  previousCheck = record.uniformCheck;
  inventory = _uniformPersistedSnapshot;
  proposal = null;
  form.reset();
  search.value = "";
  unlisted.value = record.uniformCheck?.unlistedItem === "未特定" ? "" : record.uniformCheck?.unlistedItem || "";
  $("uniform-check-unlisted-toggle").checked = Boolean(record.uniformCheck?.unlistedItem);
  unlisted.hidden = !$("uniform-check-unlisted-toggle").checked;
  selected.clear();
  returned.clear();
  current().filter(item => !item.whereaboutsUnconfirmed).forEach(item => selected.add(itemId(item)));
  $("uniform-check-title").textContent = member.name + "さんのユニフォーム";
  const scheduled = inventory.filter(item => String(item.plannedMemberId || "") === memberId);
  listInto($("uniform-check-current"), [
    ...current().map(describe),
    ...scheduled.map(item => inventoryLabel(item) + " ・ 貸出予定")
  ], "貸出の登録はありません。");
  $("uniform-check-last").textContent = previousCheck?.at
    ? "前回の確認 " + new Date(previousCheck.at).toLocaleString("ja-JP", {timeZone:"Asia/Tokyo"}) : "";
  status.textContent = "";
  fields.hidden = summary.hidden = true;
  actionButtons.hidden = false;
  $("uniform-check-start").hidden = false;
  dialog.showModal();
}

function preview(mode) {
  if (mode === "same") {
    selected.clear();
    returned.clear();
    current().filter(item => !item.whereaboutsUnconfirmed).forEach(item => selected.add(itemId(item)));
  }
  if (mode === "none") selected.clear();
  try {
    proposal = planMemberUniformCheck(inventory, member, roster, selected, returned);
  } catch (error) {
    status.textContent = error.message;
    return;
  }
  const lines = proposal.changes.map(({item, kind}) => {
    const before = uniformHolder(item) ? nameFor(item.memberId, uniformHolder(item)) + "さん" : "倉庫保管";
    const after = {claim:member.name + "さん", return:"倉庫保管", review:"所在要確認"}[kind];
    const plan = !item.plannedMemberId ? "" : kind === "claim" && String(item.plannedMemberId) === member.id
      ? "（本人への貸出予定を実施済みにします）" : "（貸出予定は " + nameFor(item.plannedMemberId, item.plannedMemberName) + "さんのまま）";
    return inventoryLabel(item) + "　" + before + " → " + after + plan;
  });
  if ($("uniform-check-unlisted-toggle").checked) lines.push("在庫一覧で特定できないユニフォームを要確認として記録します。");
  listInto($("uniform-check-confirmed-selection"), inventory.filter(item => selected.has(itemId(item))).map(inventoryLabel), "手元にあるユニフォームなし");
  listInto($("uniform-check-preview"), lines, "貸出状況は変えず、確認日時を記録します。");
  fields.hidden = actionButtons.hidden = $("uniform-check-start").hidden = true;
  summary.hidden = false;
  status.textContent = "";
  $("uniform-check-save").focus();
}

async function save() {
  if (!proposal || saving || !_uniformCloudReady || !FIREBASE_DB) return;
  if (!uniformOnline) {
    status.textContent = "クラウドに接続できません。通信が戻ってからもう一度お試しください。";
    return;
  }
  saving = true;
  for (const button of dialog.querySelectorAll("button")) button.disabled = true;
  status.textContent = "クラウドに保存中…";
  const timestamp = new Date().toISOString();
  const db = FIREBASE_DB;
  const ref = db.ref("uniform");
  let inventorySaved = false;
  let conflict = false;
  try {
    const latest = (await ref.once("value")).val() || [];
    if (!Array.isArray(latest)) throw new Error("在庫データを確認できません。");
    const initial = applyMemberUniformCheck(latest, member, roster, proposal, timestamp);
    if (!initial) { conflict = true; throw new Error("別の端末から貸出状況が更新されました。開き直して確認してください。"); }
    let confirmedItems = latest;
    let historySaved = true;
    if (proposal.changes.length) {
      await db.ref("uniform_backups").push().set({
        createdAt:timestamp, reason:"member_uniform_check", schemaVersion:2,
        itemCount:latest.filter(Boolean).length, items:latest
      });
      let applied;
      const result = await ref.transaction(value => {
        if (!Array.isArray(value)) return;
        applied = applyMemberUniformCheck(value, member, roster, proposal, timestamp);
        return applied?.items;
      }, undefined, false);
      if (!result.committed) { conflict = true; throw new Error("保存中に貸出状況が変わりました。開き直して確認してください。"); }
      inventorySaved = true;
      confirmedItems = result.snapshot.val();
      const historyRef = db.ref("uniform_hist");
      try {
        await historyRef.once("value");
        const history = await historyRef.transaction(value => {
          const entries = Array.isArray(value) ? value.slice() : [];
          const ids = new Set(entries.filter(Boolean).map(row => row.operationId));
          return entries.concat(applied.history.filter(row => !ids.has(row.operationId)));
        }, undefined, false);
        historySaved = history.committed;
      } catch { historySaved = false; }
    }

    const recordRef = db.ref("members_v2/" + member.id);
    await recordRef.once("value");
    const confirmation = {
      at:timestamp, signature:holdingSignature(memberHoldings(confirmedItems, member, roster)),
      unlistedItem:$("uniform-check-unlisted-toggle").checked ? unlisted.value.trim() || "未特定" : ""
    };
    const result = await recordRef.transaction(record => {
      if (!record?.name || (record.uniformCheck?.at || "") !== (previousCheck?.at || "")) return;
      return {...record, uniformCheck:confirmation};
    }, undefined, false);
    if (!result.committed) { conflict = true; throw new Error("確認状況が変わりました。開き直して確認してください。"); }
    status.textContent = historySaved ? "確認内容を保存しました。" : "確認内容と貸出先を保存しました。貸出履歴への記録はできませんでした。";
    summary.hidden = true;
  } catch (error) {
    status.textContent = inventorySaved ? "貸出状況は更新されました。確認日時を保存できなかったため、開き直して確認してください。"
      : conflict ? error.message : "確認内容を保存できませんでした。通信と編集権限を確認してください。";
    if (inventorySaved || conflict) summary.hidden = true;
  } finally {
    saving = false;
    for (const button of dialog.querySelectorAll("button")) button.disabled = false;
    if (summary.hidden) $("uniform-check-close").focus();
  }
}

changeButton.onclick = open;
addButton.onclick = () => {
  if (addButton.disabled) return;
  openAddForMember(memberId);
};
actionsToggle.onclick = () => {
  if (actionsToggle.disabled) return;
  actions.hidden = !actions.hidden;
  actionsToggle.setAttribute("aria-expanded", String(!actions.hidden));
  if (actions.hidden) {
    planPicker.hidden = true;
    planButton.setAttribute("aria-expanded", "false");
  } else changeButton.focus();
};
planButton.onclick = () => {
  if (planButton.disabled) return;
  planPicker.hidden = !planPicker.hidden;
  planButton.setAttribute("aria-expanded", String(!planPicker.hidden));
  if (!planPicker.hidden) { planSearch.value = ""; planStatus.textContent = ""; $("uniform-member-feedback").textContent = ""; renderPlanCatalog(); planSearch.focus(); }
};
planSearch.addEventListener("input", renderPlanCatalog);
dialog.addEventListener("cancel", event => { if (saving) event.preventDefault(); });
dialog.addEventListener("close", () => changeButton.focus());
$("uniform-check-close").onclick = () => dialog.close();
$("uniform-check-same").onclick = () => preview("same");
$("uniform-check-change").onclick = () => {
  actionButtons.hidden = true;
  fields.hidden = false;
  renderSelected();
  renderCatalog();
  search.focus();
};
$("uniform-check-none").onclick = () => {
  selected.clear();
  $("uniform-check-change").click();
};
$("uniform-check-review").onclick = () => preview();
$("uniform-check-back").onclick = () => {
  summary.hidden = true;
  $("uniform-check-change").click();
  $("uniform-check-start").hidden = false;
};
$("uniform-check-save").onclick = save;
search.addEventListener("input", renderCatalog);
$("uniform-check-unlisted-toggle").onchange = event => { unlisted.hidden = !event.target.checked; };
form.addEventListener("submit", event => event.preventDefault());

if (memberId) {
  document.body.classList.add("uniform-member-page");
  $("uniform-page-back").href = "members.html?member=" + encodeURIComponent(memberId);
  $("uniform-page-back").textContent = "← 団員名簿に戻る";
  window.renderUniformMemberFocus = renderMemberFocus;
  onFirebaseReady(db => {
    db.ref(".info/connected").on("value", snapshot => { uniformOnline = snapshot.val() === true; });
  });
  renderMemberFocus();
}
