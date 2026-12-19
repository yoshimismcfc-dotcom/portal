/**
 * Guarded Google Apps Script entry points. Requires a deployment that exposes
 * the signed-in user's email. Fails closed when identity is unavailable.
 * No doGet/doPost or deployment is included.
 */
function instagramRequireCoach_() {
  const email = String(Session.getActiveUser().getEmail() || '').trim().toLowerCase();
  const allowed = String(PropertiesService.getScriptProperties().getProperty('IG_COACH_EMAILS') || '')
    .split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
  if (!email || !allowed.includes(email)) throw new Error('投稿権限を確認できません。管理者に連絡してください。');
  return email;
}
function instagramLocked_(fn) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try { return fn(); } finally { lock.releaseLock(); }
}
function instagramHash_(value) {
  return Utilities.base64EncodeWebSafe(Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256, String(value), Utilities.Charset.UTF_8
  )).replace(/=+$/, '');
}
function instagramRecordKey_(id) {
  if (!/^[0-9a-f-]{36}$/i.test(String(id))) throw new Error('無効な確認番号です。');
  return 'IG_JOB_' + id;
}
function instagramCleanupRecords_() {
  const p = PropertiesService.getScriptProperties(), all = p.getProperties();
  const cutoff = Date.now() - 7 * 86400000;
  Object.keys(all).filter(k => k.startsWith('IG_JOB_')).forEach(k => {
    try {
      const record = JSON.parse(all[k]);
      if (record.created < cutoff && ['published', 'failed', 'ready'].includes(record.state)) p.deleteProperty(k);
    } catch (_) { /* Preserve malformed records for administrator review. */ }
  });
}
function instagramCheckLimits_(timestamps, now) {
  const recent = timestamps.filter(t => Number.isFinite(t) && t > now - 86400000 && t <= now);
  if (recent.length >= 100 || recent.filter(t => t > now - 3600000).length >= 20) {
    throw new Error('利用上限に達しました。時間をおいてお試しください。');
  }
  return recent.concat(now);
}
// Call only after the UI shows the processed image and caption and the coach
// explicitly confirms publication rights. The image must already be hosted
// at the configured origin by a trusted, authenticated upload service.
function instagramPrepareReviewedPost(input) {
  const email = instagramRequireCoach_();
  if (!input || input.rightsConfirmed !== true || input.previewConfirmed !== true) {
    throw new Error('写真の掲載許可と内容を確認してください。');
  }
  const config = instagramConfig_();
  instagramValidatePost_(input.imageUrl, input.caption, config.origin);
  const now = Date.now(), id = Utilities.getUuid(), key = instagramRecordKey_(id);
  const fingerprint = instagramHash_(JSON.stringify([config.userId, input.imageUrl, input.caption]));
  instagramLocked_(function() {
    const p = PropertiesService.getScriptProperties();
    instagramCleanupRecords_();
    const times = JSON.parse(p.getProperty('IG_USAGE_TIMES') || '[]');
    p.setProperty('IG_USAGE_TIMES', JSON.stringify(instagramCheckLimits_(times, now)));
    p.setProperty(key, JSON.stringify({ owner: instagramHash_(email), fingerprint: fingerprint,
      created: now, state: 'preparing' }));
  });
  try {
    const containerId = instagramCreateContainer_(input.imageUrl, input.caption);
    instagramLocked_(function() {
      const p = PropertiesService.getScriptProperties(), record = JSON.parse(p.getProperty(key));
      record.containerId = containerId; record.state = 'ready';
      p.setProperty(key, JSON.stringify(record));
    });
    return { confirmationId: id };
  } catch (_) {
    instagramLocked_(function() {
      const p = PropertiesService.getScriptProperties(), record = JSON.parse(p.getProperty(key));
      record.state = 'failed'; p.setProperty(key, JSON.stringify(record));
    });
    throw new Error('投稿準備に失敗しました。管理者に連絡してください。');
  }
}
// The UI must ask for a final explicit confirmation before calling this.
function instagramConfirmReviewedPost(id, confirmed) {
  const email = instagramRequireCoach_(), key = instagramRecordKey_(id);
  if (confirmed !== true) throw new Error('投稿の最終確認が必要です。');
  const claim = instagramLocked_(function() {
    const p = PropertiesService.getScriptProperties(), raw = p.getProperty(key);
    if (!raw) throw new Error('確認番号が見つかりません。');
    const record = JSON.parse(raw);
    if (record.owner !== instagramHash_(email)) throw new Error('権限がありません。');
    if (record.state === 'published') return { already: true, mediaId: record.mediaId };
    if (record.state !== 'ready' || Date.now() - record.created > 600000) {
      throw new Error('確認番号が期限切れ、または処理済みです。Instagramを確認してください。');
    }
    record.state = 'publishing'; p.setProperty(key, JSON.stringify(record));
    return { containerId: record.containerId };
  });
  if (claim.already) return { mediaId: claim.mediaId, alreadyPublished: true };
  try {
    const mediaId = instagramPublishContainer_(claim.containerId);
    instagramLocked_(function() {
      const p = PropertiesService.getScriptProperties(), record = JSON.parse(p.getProperty(key));
      record.state = 'published'; record.mediaId = mediaId; p.setProperty(key, JSON.stringify(record));
    });
    return { mediaId: mediaId };
  } catch (_) {
    // A network error may occur after a successful publish. Never retry blindly.
    instagramLocked_(function() {
      const p = PropertiesService.getScriptProperties(), record = JSON.parse(p.getProperty(key));
      record.state = 'needs_review'; p.setProperty(key, JSON.stringify(record));
    });
    throw new Error('投稿結果を確認できません。重複防止のためInstagramで確認してください。');
  }
}
