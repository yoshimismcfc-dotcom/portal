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