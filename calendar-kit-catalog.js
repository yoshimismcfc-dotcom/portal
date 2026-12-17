/* Read only. Existing Firebase rules and paths stay unchanged. */
(function(){
'use strict';
const DB='https://yoshimi-smc-portal-default-rtdb.asia-southeast1.firebasedatabase.app';
const PATHS=['uniform','uniform_color_templates','uniform_pants','uniform_socks'];
function validOrigin(s){return typeof s==='string'&&/^https:\/\/(?:script\.google\.com|script\.googleusercontent\.com|[a-z0-9-]+-script\.googleusercontent\.com)$/.test(s)}
function rows(x){if(x==null)return [];if(typeof x!=='object')throw Error('登録データ不正');return Object.values(x).filter(x=>x&&typeof x==='object')}
function label(row,template=false){let main=String(template?row.mainName||'':row.mainColorName||row.cname||'').trim(),sub=String(template?row.subName||'':row.subColorName||'').trim();if(/^(緑|緑色)$/.test(main)&&/^(黄色|黄)$/.test(sub)){main='緑';sub=''}if(/^(黄色|黄)$/.test(main)&&/^(黒|黒色)$/.test(sub)){main='黄色';sub=''}const v=main+(main&&sub?' × '+sub:'');return v&&v.length<=100&&!/[<>\r\n]/.test(v)?v:''}
function unique(values){const colors=[...new Set(values.filter(Boolean))];if(colors.length>200)throw Error('登録色が多すぎます');return colors}
function colors(data){return {version:1,shirt:unique(rows(data[0]).map(r=>label(r)).concat(rows(data[1]).map(r=>label(r,true)))),pants:unique(rows(data[2]).map(r=>label(r))),socks:unique(rows(data[3]).map(r=>label(r)))}}
if(typeof module==='object'&&module.exports){module.exports={colors,validOrigin};return}
const params=new URLSearchParams(location.hash.slice(1)),origin=params.get('origin'),nonce=params.get('nonce'),mode=params.get('mode'),target=mode==='public'?window.parent:window.opener;
const msg=s=>document.getElementById('message').textContent=s;
if(!validOrigin(origin)||!nonce||!/^[a-f0-9]{32}$/.test(nonce)||!['public','authorized'].includes(mode)||!target||target===window){msg('カレンダー管理画面から開いてください。');return}
function send(ok,catalog){target.postMessage({type:'smc-kit-catalog-v1',nonce,ok,...(ok?{catalog}:{})},origin)}
async function publicRead(){const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),10000);try{return await Promise.all(PATHS.map(async path=>{const r=await fetch(DB+'/'+path+'.json',{credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',signal:controller.signal});if(!r.ok)throw Error('閲覧不可');return r.json()}))}finally{clearTimeout(timer)}}
function authorizedRead(){return new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('timeout')),20000);const script=document.createElement('script');script.src='../firebase-config.js';script.onerror=()=>{clearTimeout(timer);reject(Error('設定取得失敗'))};script.onload=()=>{onFirebaseReady(db=>{if(!db){clearTimeout(timer);reject(Error('接続失敗'));return}const read=()=>Promise.all(PATHS.map(path=>db.ref(path).once('value').then(s=>s.val()))).then(resolve,reject).finally(()=>clearTimeout(timer));if(FIREBASE_AUTH){let off=FIREBASE_AUTH.onAuthStateChanged(()=>{if(off)off();read()},reject)}else read()})};document.head.append(script)})}
async function run(read){msg('登録色を取得中…');try{const catalog=colors(await read());send(true,catalog);msg('色一覧を送信しました。')}catch(e){msg('取得できませんでした。ユニフォーム管理の閲覧権限と接続状態を確認してください。');send(false)}}
if(mode==='public'){run(publicRead)}else{msg('登録色だけをカレンダー画面へ送ります。団員名・貸出状況・在庫数は送信しません。送信先：'+origin);const b=document.getElementById('authorize');b.hidden=false;b.onclick=()=>{b.disabled=true;run(authorizedRead)}}
})();
