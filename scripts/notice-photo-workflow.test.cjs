const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const read=p=>fs.readFileSync(p,'utf8');
test('calendar links point to the selected public event from management view',()=>{
 const s=read('common.js');assert.match(s,/isManagementView && editCalendar && event.sourceId/);assert.match(s,/noticeEvent: sourceEventId/);
});
test('calendar import builds both drafts without sending',()=>{
 const src=read('line-notice-import-ui.js');assert.match(src,/\$\('build'\)\.click\(\)/);assert.doesNotMatch(src,/lineParent.*click|lineCoach.*click/);
});
test('photo workflow requires review and uses local canvas',()=>{
 const src=read('instagram-photo.js');assert.match(src,/photoConsent'\)\.checked/);assert.match(src,/canvas\.toBlob/);assert.doesNotMatch(src,/\bfetch\s*\(|XMLHttpRequest/);
});
test('caption keeps audience and personal details under user control',()=>{
 const {compose}=require('../instagram-caption.js');assert.equal(compose({}), '');assert.match(compose({title:'練習',type:'practice'}),/練習/);
});
test('all-day calendar entries use explicit event times and parking from notes',()=>{
 const {fromEvent}=require('../line-notice-reader.js');
 const e={summary:'大会',category:'U8',start:{date:'2026-12-26'}};
 const description='【参加対象】男女共通\n【開催日】2026-12-26\n【時間】09:00〜13:00\n【駐車場】4台まで\n【注意事項】開場： 8:00＊車1チーム4台まで';
 const r=fromEvent(e,()=> '2026-12-26（終日）',description);
 assert.match(r.date,/09:00〜13:00/);assert.match(r.common,/開場：8:00/);assert.match(r.common,/4台まで/);assert.match(r.target,/U8/);
});
