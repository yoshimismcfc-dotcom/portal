(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.SMCDirectory=api;})(globalThis,function(){
'use strict';
const roles=['代表・監督','会計','事務局','新6年','新5年','新4年','新3年','新3年サポート','新2年・新1年'];
function blank(){return roles.map(role=>({role,name:'',phone:'',line:'',phoneConsent:false,lineConsent:false}));}
function phoneDigits(s){
 const raw=String(s||'').normalize('NFKC').trim().replace(/^tel:/i,'').replace(/[\s()（）‐‑‒–—―ー−-]/g,'');
 const v=raw.startsWith('+81')?'0'+raw.slice(3):raw;
 return /^0[1-9]\d{8,9}$/.test(v)?v:'';
}
function formatPhone(s){
 const v=phoneDigits(s);if(!v)return String(s||'').trim();
 if(v.length===11)return /^0800/.test(v)?v.slice(0,4)+'-'+v.slice(4,7)+'-'+v.slice(7):v.slice(0,3)+'-'+v.slice(3,7)+'-'+v.slice(7);
 if(/^(0120|0570)/.test(v))return v.slice(0,4)+'-'+v.slice(4,7)+'-'+v.slice(7);
 if(/^049[3-5]/.test(v))return v.slice(0,4)+'-'+v.slice(4,6)+'-'+v.slice(6);
 if(/^(03|06|04(?![89]))/.test(v))return v.slice(0,2)+'-'+v.slice(2,6)+'-'+v.slice(6);
 return v.slice(0,3)+'-'+v.slice(3,6)+'-'+v.slice(6);
}
function phoneUrl(s){const v=phoneDigits(s);return v?'tel:'+v:'';}
function lineUrl(s){try{const u=new URL(String(s||'').trim());return u.protocol==='https:'&&['line.me','lin.ee'].includes(u.hostname)&&!u.username&&!u.password&&!u.port?u.href:'';}catch(_){return '';}}
function splitRole(value){
 const text=String(value||'').trim(),marker='｜担当学年：',i=text.lastIndexOf(marker);
 return i<0?{title:text,grade:''}:{title:text.slice(0,i).trim(),grade:text.slice(i+marker.length).trim()};
}
function composeRole(title,grade){
 const t=String(title||'').trim(),g=String(grade||'').trim();
 return g?t+'｜担当学年：'+g:t;
}
function publish(rows){
 if(!Array.isArray(rows)||rows.length>30)throw Error('一覧の形式を確認してください');
 return rows.map(r=>{
  const role=String(r.role||'').trim().slice(0,40),name=String(r.name||'').trim().slice(0,60);
  if(!role||!name)return null;
  const phone=r.phoneConsent===true?phoneUrl(r.phone):'',line=r.lineConsent===true?lineUrl(r.line):'';
  return phone||line?{role,name,phone,line}:null;
 }).filter(Boolean);
}
return {roles,blank,phoneDigits,formatPhone,phoneUrl,lineUrl,publish,splitRole,composeRole};
});
