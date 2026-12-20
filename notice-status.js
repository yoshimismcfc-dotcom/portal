(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.SMCNoticeStatus=api;})(globalThis,function(){
'use strict';
function validRef(s){return typeof s==='string'&&/^[a-f0-9]{32,64}$/.test(s);}
function update(old,audience,done,now){
 if(!['parent','coach'].includes(audience)||typeof done!=='boolean'||!Number.isFinite(now))throw Error('確認状態が不正です');
 const result={};for(const k of ['parent','coach'])if(old&&typeof old[k]?.done==='boolean'&&Number.isFinite(old[k].at))result[k]={done:old[k].done,at:old[k].at};
 result[audience]={done,at:now};return result;
}
return {validRef,update};
});
