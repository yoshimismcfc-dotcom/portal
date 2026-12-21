const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),test=require('node:test');
const html=fs.readFileSync('calendar-gas/Admin.html','utf8');
const match=html.match(/\/\/ BEGIN LINE ANNOUNCEMENT PARSER[\s\S]*?\/\/ END LINE ANNOUNCEMENT PARSER/);
assert.ok(match,'announcement parser must exist');
const ctx={Date,console};vm.createContext(ctx);vm.runInContext(match[0],ctx);
test('初蹴りの自由文と時刻表を読み取り、参加条件を保持する',()=>{
 const input='1/3 初蹴りの修正です。\n午前は大人（6.5.4年任意参加）午後は子供になります。\n7:30 準備開始（来れる人お願い）\n9:00 大人集合挨拶\n9:15 キックオフ\n12:00 試合終了\n12:05 記念撮影\n13:00 子供集合\n13:10 神社お参り\n13:20 記念撮影\n13:30 練習開始\n15:30 練習終了\n終了後、それぞれのタイミングでモツ煮と豚汁を皆で食べる🥣';
 const v=ctx.parseLineAnnouncement(input,'2026-12-21');
 assert.equal(v.title,'初蹴り');assert.equal(v.date,'2027-01-03');
 assert.equal(v.start,'07:30');assert.equal(v.end,'15:30');
 assert.equal(v.agenda.length,10);assert.match(v.target,/大人.*子供/);
 assert.equal(v.original,input);assert.ok(v.warnings.some(w=>w.includes('推定')));
});
test('時刻表が逆順・終了不明なら開催時間を決めつけない',()=>{
 for(const input of ['1/3 初蹴り\n13:00 集合\n9:00 練習終了','1/3 初蹴り\n9:00 集合\n10:00 挨拶']){
  const v=ctx.parseLineAnnouncement(input,'2026-12-21');
  assert.equal(v.start,'');assert.equal(v.end,'');
 }
});
test('募集案内の日付・会場・時間・原文を読み取る',()=>{
const input='U-8大会募集【残り2チーム】\nお世話になります。If Levanteの中村です。\n開催概要\n* 開催日： 12月26日（土）\n* 開場： 8:00＊車1チーム4台まで\n* 開催時間： 9:00〜13:00予定\n* 対象： U-8（小学2年生以下）\n* 参加費： 5,500円（税込）／チーム\n会場\nIf Levante ARIGATO HUB\n（BTフットサルコート）\n埼玉県北本市北中丸2-125-1';
const v=ctx.parseLineAnnouncement(input,'2026-12-19');
assert.equal(v.date,'2026-12-26');assert.equal(v.title,'U-8大会');assert.equal(v.category,'U8');assert.equal(v.start,'09:00');assert.equal(v.end,'13:00');assert.equal(v.venue,'If Levante ARIGATO HUB （BTフットサルコート）');assert.equal(v.address,'埼玉県北本市北中丸2-125-1');assert.match(v.parking,/車1チーム4台まで/);assert.equal(v.fee,'5,500円（税込）／チーム');assert.equal(v.isRecruitment,true);assert.equal(v.original,input);
});
test('曜日の不一致と存在しない日は自動入力しない',()=>{
assert.equal(ctx.parseLineAnnouncement('U-8大会\n開催日：12月26日（日）','2026-12-19').date,'');
assert.equal(ctx.parseLineAnnouncement('開催日：2026年2月30日\n会場：どこか','2026-01-01').date,'');
});
test('年をまたぐ日付・開場と試合時間を区別する',()=>{
const v=ctx.parseLineAnnouncement('開催日：1月3日\n開場：8:00\n試合時間：15分ハーフ','2026-12-19');
assert.equal(v.date,'2027-01-03');assert.equal(v.start,'');assert.equal(v.end,'');
});
test('原文を変えずに保持する',()=>{
const input='<img src=x onerror=alert(1)>';assert.equal(ctx.parseLineAnnouncement(input,'2026-12-19').original,input);
});

test('参加費と駐車場をカレンダー説明欄に保存する',()=>{
const code=fs.readFileSync('calendar-gas/Code.gs','utf8');
const block=code.match(/function buildDescription_\([\s\S]*?(?=\nfunction date_\()/);
assert.ok(block);
const sandbox={clean_:(s,n)=>{assert.ok(s.length<=n);return s.trim()},kitLines_:()=>[]};
vm.createContext(sandbox);vm.runInContext(block[0],sandbox);
const result=sandbox.buildDescription_({fee:'5,500円／チーム',parking:'1チーム4台まで',participantScope:'all',kind:'tournament'},'2年','2026-12-26','2026-12-26');
assert.match(result,/【参加費】5,500円／チーム/);
assert.match(result,/【駐車場】1チーム4台まで/);
});
