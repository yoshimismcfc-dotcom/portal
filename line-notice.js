(function(root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.LineNotice = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function() {
  'use strict';
  function compose(input) {
    const clean = value => String(value || '').trim();
    const title = clean(input.title);
    const common = clean(input.common);
    const details = [
      ['日時', input.date], ['会場', input.venue], ['対象', input.target],
      ['持ち物', input.items], ['回答期限', input.deadline]
    ].filter(pair => clean(pair[1])).map(pair => pair[0] + '：' + clean(pair[1]));
    const body = [title ? '【' + title + '】' : '', common, ...details].filter(Boolean).join('\n');
    const parent = [body ? '保護者の皆さま、お疲れさまです。' : '', body, clean(input.parent)].filter(Boolean).join('\n\n');
    const coach = [body ? 'コーチの皆さま、お疲れさまです。' : '', body, clean(input.coach) ? '【コーチ向け補足】\n' + clean(input.coach) : ''].filter(Boolean).join('\n\n');
    return {parent, coach};
  }
  function shareUrl(message) {
    return 'https://line.me/R/share?text=' + encodeURIComponent(String(message));
  }
  return {compose, shareUrl};
});
