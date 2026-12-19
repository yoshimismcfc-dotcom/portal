import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const html=fs.readFileSync('calendar-gas/Admin.html','utf8');
const code=html.slice(html.indexOf('function parseLineAnnouncement'),html.indexOf('// END LINE ANNOUNCEMENT PARSER'));
const parse=vm.runInNewContext(`(${code.trim()})`);
const sample=`U-8大会募集【残り2チーム】
お世話になります。If Levanteの中村です。
開催日： 12月26日（土）
開場： 8:00＊車1チーム4台まで
開催時間： 9:00〜13:00予定
対象： U-8（小学2年生以下）
参加費： 5,500円（税込）／チーム
会場
If Levante ARIGATO HUB
（BTフットサルコート）
埼玉県北本市北中丸2-125-1`;
const a=parse(sample,'2026-12-19');
assert.equal(a.date,'2026-12-26');assert.equal(a.start,'09:00');assert.equal(a.end,'13:00');assert.match(a.parking,/4台まで/);assert.match(a.fee,/5,500/);assert.match(a.venue,/If Levante/);assert.equal(a.isRecruitment,true);
const b=parse('テスト大会\n開催日:2026/12/26 (土)\n開催時間:9:00~13:00\n対象:U-8\n会場:北本スポーツ広場\n住所:埼玉県北本市北中丸2-125-1\n駐車場:1チーム4台まで\n参加費:5,500円/チーム','2026-12-19');
assert.equal(b.date,'2026-12-26');assert.equal(b.address,'埼玉県北本市北中丸2-125-1');assert.match(b.parking,/4台まで/);assert.equal(b.fee,'5,500円/チーム');
const c=parse('テスト大会\n開催日:2026/12/26 (日)','2026-12-19');assert.equal(c.date,'');assert.ok(c.warnings.length);
const d=parse('大会\n開催日:12月26日〜27日','2026-12-19');assert.equal(d.date,'');
console.log('4 parser scenarios passed');
const real=`ご無沙汰しております。
主催チームの担当者です。
以下の日程でU-12大会を予定しております。ぜひご検討頂けますと幸いです。
【ジュニアカップ開催概要】
■カテゴリー
U-12
■開催日
1月30日 (土)
※予備日：1月31日 (日)
■時間
9:00〜15:00
■会場
吹上荒川総合運動公園
多目的グラウンド
■参加費
6,500円
■表彰
優勝・準優勝・第3位`;
const e=parse(real,'2026-12-19');
assert.equal(e.title,'ジュニアカップ');assert.equal(e.date,'2027-01-30');assert.equal(e.start,'09:00');assert.equal(e.end,'15:00');assert.equal(e.category,'U12');assert.equal(e.venue,'吹上荒川総合運動公園 多目的グラウンド');assert.equal(e.fee,'6,500円');assert.ok(e.warnings.some(w=>w.includes('予備日')));assert.ok(e.isRecruitment===true);assert.ok(e.warnings.some(w=>w.includes('参加決定')));console.log('actual separated-heading example passed');


assert.equal(parse('大会\n開催日:12月19日','2026-12-19').date,''); // This month/day is ambiguous between today and the anniversary.
assert.equal(parse('大会\n開催日:12月20日（月）','2026-12-19').date,'');
assert.equal(parse('大会\n開催日:2月28日','2024-02-29').date,'2025-02-28');
console.log('one-year inference boundaries passed');
