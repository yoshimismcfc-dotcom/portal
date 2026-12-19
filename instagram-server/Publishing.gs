/**
 * Instagram Login publishing helpers for Google Apps Script.
 * Private server functions only. No public web endpoint is provided.
 * Configure Script Properties on the server. Never put tokens in client code.
 */
function instagramConfig_() {
  const p = PropertiesService.getScriptProperties();
  const token = p.getProperty('IG_ACCESS_TOKEN');
  const userId = p.getProperty('IG_USER_ID');
  const origin = p.getProperty('IG_IMAGE_ORIGIN');
  const version = p.getProperty('IG_GRAPH_VERSION');
  if (!token || !/^\d+$/.test(userId || '') ||
      !/^https:\/\/[a-z0-9.-]+(?::\d+)?$/i.test(origin || '') ||
      !/^v\d+\.\d+$/.test(version || '')) {
    throw new Error('Instagramのサーバー設定を確認してください。');
  }
  return { token, userId, origin: origin.toLowerCase(), version };
}
function instagramValidatePost_(imageUrl, caption, origin) {
  const match = /^https:\/\/([^/?#]+)(\/[^#]*)$/i.exec(String(imageUrl || ''));
  if (!match || ('https://' + match[1]).toLowerCase() !== origin.toLowerCase() ||
      /[\\\s]/.test(imageUrl)) throw new Error('許可された画像配信先を指定してください。');
  if (typeof caption !== 'string' || !caption.trim() || [...caption].length > 2200) {
    throw new Error('投稿文は1〜2200文字で入力してください。');
  }
}
function instagramRequest_(config, path, payload) {
  const response = UrlFetchApp.fetch('https://graph.instagram.com/' + config.version + '/' + path, {
    method: payload ? 'post' : 'get',
    headers: { Authorization: 'Bearer ' + config.token },
    ...(payload ? { payload: payload } : {}),
    muteHttpExceptions: true,
    followRedirects: false
  });
  let data;
  try { data = JSON.parse(response.getContentText()); }
  catch (_) { throw new Error('Instagramからの応答を確認できませんでした。'); }
  if (response.getResponseCode() < 200 || response.getResponseCode() >= 300 || data.error) {
    throw new Error('Instagram APIで処理できませんでした。管理者が連携設定を確認してください。');
  }
  return data;
}
// Creates an unpublished media container. Never call without user review of the image.
function instagramCreateContainer_(imageUrl, caption) {
  const config = instagramConfig_();
  instagramValidatePost_(imageUrl, caption, config.origin);
  const data = instagramRequest_(config, config.userId + '/media', {
    image_url: imageUrl, caption: caption
  });
  if (!/^\d+$/.test(String(data.id || ''))) throw new Error('メディアIDを取得できませんでした。');
  return String(data.id);
}
function instagramContainerStatus_(containerId) {
  if (!/^\d+$/.test(String(containerId))) throw new Error('無効なメディアIDです。');
  const config = instagramConfig_();
  return instagramRequest_(config, String(containerId) + '?fields=status_code').status_code;
}
// Internal only. Caller must authenticate the operator and bind the container
// to the reviewed image and caption before calling. Never expose this directly.
function instagramPublishContainer_(containerId) {
  if (!/^\d+$/.test(String(containerId))) throw new Error('無効なメディアIDです。');
  if (instagramContainerStatus_(containerId) !== 'FINISHED') {
    throw new Error('画像の準備が完了していません。');
  }
  const config = instagramConfig_();
  const data = instagramRequest_(config, config.userId + '/media_publish', {
    creation_id: String(containerId)
  });
  if (!/^\d+$/.test(String(data.id || ''))) throw new Error('投稿IDを取得できませんでした。重複投稿を避けるためInstagramを確認してください。');
  return String(data.id);
}
