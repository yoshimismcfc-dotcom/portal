const test=require('node:test'),assert=require('node:assert/strict');
const {read,fromEvent}=require('../line-notice-reader.js');
const {compose}=require('../instagram-caption.js');
test('multiline notice keeps fee and parking',()=>{
 const r=read('【ジュニアカップ開催概要】\n■カテゴリー\nU-12\n■開催日\n1月30日（土）\n■時間\n9:00〜15:00\n■会場\n吹上荒川総合運動公園\n■参加費\n6,500円\n■車\n4台まで');
 assert.equal(r.target,'U-12');assert.match(r.date,/1月30日/);assert.match(r.date,/9:00/);assert.equal(r.venue,'吹上荒川総合運動公園');assert.match(r.common,/参加費：6,500円/);assert.match(r.common,/車：4台まで/);
});
test('calendar import drops unlabelled and contact information',()=>{
 const r=fromEvent({summary:'大会',location:'公園',category:'U8'},()=> '2026-12-20','担当者 09000000000\n参加費：5500円\n集合：https://example.com');
 assert.equal(r.target,'U8');assert.match(r.common,/5500円/);assert.doesNotMatch(r.common,/09000000000|https/);
});
test('caption requires a title',()=>{assert.equal(compose({}), '');assert.match(compose({title:'U9大会',type:'match'}),/#吉見SMC/);});