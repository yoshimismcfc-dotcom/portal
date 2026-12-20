(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.SMCInstagramCaption=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
function compose(v){
 const clean=x=>String(x||'').trim();
 const title=clean(v.title),place=clean(v.place),highlights=clean(v.highlights);
 if(!title)return '';
 const openings={match:'試合の記録です⚽',practice:'今日の練習の様子です⚽',event:'活動のご紹介です⚽',other:'吉見SMCの活動をお届けします⚽'};
 const tags=['#吉見SMC','#少年サッカー','#埼玉サッカー'];
 return [title,openings[v.type]||openings.other,place?'会場：'+place:'',highlights,'応援・運営にご協力いただいた皆さま、ありがとうございました！',tags.join(' ')].filter(Boolean).join('\n\n');
}
return {compose};
});