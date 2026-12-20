(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.SMCAnnualPlan=api;})(globalThis,function(){
'use strict';
const tasks=[
 ['festival','2月・3月フェスの参加チーム募集','各学年担当','2026-12-31','U8・U9・U12。参加先を確認し、予定が決まり次第登録。'],
 ['schedule','担当学年の予定を登録','各学年担当','','試合・練習・行事。未確定は原則登録しない。'],
 ['graduation','卒団式の会場予約・保護者調整','担当未定','','3月20日で調整中。会場・内容・予算・記念品を確認。'],
 ['camp','春合宿の役割・申込期限確認','担当未定','','3月13〜14日。参加費・補助・当日の役割を確認。'],
 ['equipment','救急グッズ3セットの準備依頼','担当未定','','新6年の保護者への依頼担当を決める。'],
 ['uniform','ユニフォーム所有者の更新呼びかけ','担当未定','','借りたユニフォームは使用後に返却。'],
 ['contact','連絡先ページ掲載の本人了解確認','コーチ全員','','電話・LINEは各本人が了解した項目だけ掲載。'],
 ['recruit','新1年生の体験会日程と担当を決める','担当未定','','4月下旬を候補として検討。'],
 ['facility','町の施設予約変更を確認','担当未定','','雨天時の調整方法と支払いを確認。']
].map(([key,title,who,due,note])=>({id:'meeting2027-'+key,title,who,due,status:'todo',note,created:Date.UTC(2026,11,20)}));
function merge(existing){if(existing!==null&&!Array.isArray(existing))throw Error('既存データの形式を確認してください');const result=(existing||[]).slice();for(const task of tasks)if(!result.some(x=>x&&x.id===task.id))result.push({...task});return result;}
return {tasks,merge};
});
