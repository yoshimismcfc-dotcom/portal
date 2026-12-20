(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.SMCDirectory=api;})(globalThis,function(){
'use strict';
const roles=['代表・監督','会計','事務局','新6年','新5年','新4年','新3年','新3年サポート','新2年・新1年'];
function blank(){return roles.map(role=>({role,name:'',phone:'',line:'',phoneConsent:false,lineConsent:false}));}
function phoneUrl(s){const v=String(s||'').trim().replace(/[ ()（）-]/g,'');return /^(?:0\d{9,10}|\+81\d{9,10})$/.test(v)?'tel:'+v:'';}
function lineUrl(s){try{const u=new URL(String(s||'').trim());return u.protocol==='https:'&&['line.me','lin.ee'].includes(u.hostname)&&!u.username&&!u.password&&!u.port?u.href:'';}catch(_){return '';}}
function publish(rows){
 if(!Array.isArray(rows)||rows.length>30)throw Error('一覧の形式を確認してください');
 return rows.map(r=>{
  const role=String(r.role||'').trim().slice(0,40),name=String(r.name||'').trim().slice(0,60);
  if(!role||!name)return null;
  const phone=r.phoneConsent===true?phoneUrl(r.phone):'',line=r.lineConsent===true?lineUrl(r.line):'';
  return phone||line?{role,name,phone,line}:null;
 }).filter(Boolean);
}
return {roles,blank,phoneUrl,lineUrl,publish};
});
