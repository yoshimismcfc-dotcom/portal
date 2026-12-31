const compact = value => String(value ?? "").normalize("NFKC").replace(/[\s　]+/g, "").toLowerCase();

export function uniformHolder(item) {
  return String(item?.lentTo || item?.player || "").trim();
}

export function belongsToMember(item, member, roster) {
  if (!member?.id) return false;
  if (item.memberId) return String(item.memberId) === String(member.id);
  const name = compact(member.name);
  return Boolean(name && compact(uniformHolder(item)) === name &&
    Object.values(roster).filter(entry => compact(entry?.name) === name).length === 1);
}

export function memberHoldings(items, member, roster) {
  return items.filter(item => item && belongsToMember(item, member, roster));
}

export function holdingSignature(items) {
  return JSON.stringify(items.map(item => JSON.stringify([
    String(item.id ?? ""), item.holdingsChangedAt || item.updatedAt || item.lentDate || "",
    Boolean(item.whereaboutsUnconfirmed)
  ])).sort());
}

export function confirmationStatus(holdings, check) {
  if (holdings.some(item => item.whereaboutsUnconfirmed) || check?.unlistedItem) return "review";
  return check?.signature === holdingSignature(holdings) ? "confirmed" : "unconfirmed";
}

export function inventoryLabel(item) {
  const color = item.cname || [item.mainColorName, item.subColorName].filter(Boolean).join(" × ") || "色未設定";
  return [color, item.num == null || item.num === "" ? "" : "#" + item.num, item.size ? "サイズ " + item.size : ""].filter(Boolean).join("　");
}

export function availableForPlan(items) {
  const counts = new Map();
  for (const item of items) if (item?.id != null) counts.set(String(item.id), (counts.get(String(item.id)) || 0) + 1);
  return items.filter(item => item?.id != null && String(item.id) && counts.get(String(item.id)) === 1 &&
    !uniformHolder(item) && !item.plannedMemberId && !item.whereaboutsUnconfirmed);
}

export function inventoryEntrySignature(item) {
  return JSON.stringify([
    item.id, item.num, item.size, item.cname, item.mainColorName, item.subColorName,
    item.memberId, uniformHolder(item), item.lentDate, item.retDate, item.storageLocation,
    item.whereaboutsUnconfirmed, item.holdingsChangedAt, item.plannedMemberId,
    item.plannedMemberName, item.plannedAt, item.plannedSource
  ]);
}

export function planMemberUniformCheck(inventory, member, roster, selectedIds, returnedIds) {
  const selected = new Set(selectedIds), returned = new Set(returnedIds);
  const current = memberHoldings(inventory, member, roster);
  const changes = [];
  const ids = inventory.filter(Boolean).map(item => String(item.id ?? ""));
  const unique = id => id && ids.indexOf(id) === ids.lastIndexOf(id) && ids.includes(id);
  for (const id of selected) {
    if (!unique(id)) throw new Error("同じ在庫番号の記録が複数あるか、在庫が見つかりません。貸出管理で確認してください。");
    const item = inventory.find(row => row && String(row.id) === id);
    if (!belongsToMember(item, member, roster) || item.whereaboutsUnconfirmed) changes.push({item, kind:"claim"});
  }
  for (const item of current) {
    const id = String(item.id ?? "");
    if (selected.has(id) || (item.whereaboutsUnconfirmed && !returned.has(id))) continue;
    if (!unique(id)) throw new Error("識別できない在庫があります。貸出管理で確認してください。");
    changes.push({item, kind:returned.has(id) ? "return" : "review"});
  }
  return {current, changes};
}

export function planMemberUniformAction(inventory, member, roster, id, action) {
  const targetId = String(id ?? "");
  const matches = inventory.filter(item => item && String(item.id ?? "") === targetId);
  if (!targetId || matches.length !== 1) throw new Error("ユニフォームを特定できません。在庫を確認してください。");
  const item = matches[0];
  const owned = belongsToMember(item, member, roster);
  if (action === "return" && !owned) throw new Error("この団員が持っているユニフォームではありません。");
  if (action === "claim" && (owned || item.whereaboutsUnconfirmed)) {
    throw new Error(owned ? "すでにこの団員に貸し出しています。" : "所在を確認してから貸し出してください。");
  }
  if (action !== "claim" && action !== "return") throw new Error("操作を選び直してください。");
  return {current:memberHoldings(inventory, member, roster), changes:[{item, kind:action}]};
}

export function applyMemberUniformCheck(inventory, member, roster, plan, timestamp) {
  const current = memberHoldings(inventory, member, roster);
  const expected = plan.current.map(inventoryEntrySignature).sort();
  if (JSON.stringify(current.map(inventoryEntrySignature).sort()) !== JSON.stringify(expected)) return;
  const changes = new Map(plan.changes.map(change => [String(change.item.id), change]));
  for (const [id, change] of changes) {
    const found = inventory.filter(item => item && String(item.id) === id);
    if (found.length !== 1 || inventoryEntrySignature(found[0]) !== inventoryEntrySignature(change.item)) return;
  }

  const history = [];
  const items = inventory.map(item => {
    const change = item && changes.get(String(item.id));
    if (!change) return item;
    const next = {...item, holdingsChangedAt:timestamp, updatedAt:timestamp};
    const before = uniformHolder(item);
    if (change.kind === "review") {
      next.whereaboutsUnconfirmed = true;
    } else {
      delete next.whereaboutsUnconfirmed;
      delete next.retDate;
      if (change.kind === "return") {
        delete next.memberId;
        delete next.lentTo;
        delete next.lentDate;
        next.player = "";
        next.storageLocation = "warehouse";
      } else {
        next.memberId = member.id;
        next.lentTo = next.player = member.name;
        next.lentDate = belongsToMember(item, member, roster) && item.lentDate || timestamp.slice(0, 10);
        next.storageLocation = "player";
        if (String(next.plannedMemberId || "") === String(member.id)) {
          for (const key of ["plannedMemberId", "plannedMemberName", "plannedAt", "plannedBy", "plannedSource"]) delete next[key];
        }
      }
    }
    const beforeName = before ? before + (item.whereaboutsUnconfirmed ? "（所在要確認）" : "") : "倉庫保管";
    const afterName = change.kind === "return" ? "倉庫保管" : change.kind === "review" ? before + "（所在要確認）" : member.name;
    const type = {claim:"貸出先確認・変更", return:"返却", review:"所在要確認"}[change.kind];
    history.push({
      operationId:timestamp + "_" + member.id + "_" + item.id,
      type, date:timestamp.slice(0, 10), changedAt:timestamp, uniformId:item.id, num:item.num ?? "",
      cname:item.cname || inventoryLabel(item), player:beforeName, name:afterName,
      memberId:next.memberId || "", previousMemberId:item.memberId || ""
    });
    return next;
  });
  return {items, history};
}
