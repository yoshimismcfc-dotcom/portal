(function(){
'use strict';
const $=id=>document.getElementById(id),panel=$('sharedStatus'),status=$('sharedStatusMessage');
let ref='',listener=null,db=null,version=0;
function random(){return Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');}
async function eventRef(e){
 const data=new TextEncoder().encode('smc-notice-v1:'+e.category+':'+e.id);
 return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),b=>b.toString(16).padStart(2,'0')).join('');
}
function detach(){if(listener&&db&&ref)db.ref('notice_status_v1/'+ref).off('value',listener);listener=null;db=null;}
function setRef(next){version++;detach();ref=next;$('shareStatusEnable').checked=false;status.textContent='共有状態を確認するには「共有状態を使う」を選んでください。';$('sharedParent').textContent='未確認';$('sharedCoach').textContent='未確認';}
function render(value){for(const k of ['parent','coach']){const v=value?.[k];$(k==='parent'?'sharedParent':'sharedCoach').textContent=v?.done===true?'送信確認済み '+new Intl.DateTimeFormat('ja-JP',{timeZone:'Asia/Tokyo',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'}).format(new Date(v.at)):'未確認';}}
setRef(random());
window.addEventListener('smc:notice-event',async e=>{const v=++version;try{const next=await eventRef(e.detail);if(v===version)setRef(next);}catch(_){status.textContent='予定の共有識別子を作成できませんでした。';}});
$('newStatusRef').onclick=()=>{if(confirm('別の連絡として共有状態を作りますか？'))setRef(random());};
$('shareStatusEnable').onchange=()=>{
 detach();if(!$('shareStatusEnable').checked){status.textContent='共有を停止しました。';return;}
 if(typeof onFirebaseReady!=='function'){status.textContent='共有機能を読み込めません。';return;}
 const v=++version;status.textContent='共有状態に接続しています…';
 const timer=setTimeout(()=>{if(v===version){status.textContent='接続を確認できません。';$('shareStatusEnable').checked=false;version++;detach();}},12000);
 onFirebaseReady(function(d){if(v!==version)return;db=d;listener=s=>{clearTimeout(timer);status.textContent='共有状態を表示しています。送信確認は手動です。';render(s.val());};
 db.ref('notice_status_v1/'+ref).on('value',listener,()=>{clearTimeout(timer);status.textContent='共有権限を確認してください。';$('shareStatusEnable').checked=false;detach();});});
};
for(const k of ['parent','coach']){
 const btn=$(k==='parent'?'markSharedParent':'markSharedCoach');
 btn.onclick=async()=>{if(!db||!$('shareStatusEnable').checked){status.textContent='先に共有状態を使うを選択してください。';return;}
 const done=$(k+'Done').checked;
 try{await db.ref('notice_status_v1/'+ref).transaction(old=>SMCNoticeStatus.update(old,k,done,Date.now()));status.textContent='手動確認の状態を共有しました。';}
 catch(_){status.textContent='共有できませんでした。権限と接続を確認してください。';}
 };
}
$('copyStatusRef').onclick=async()=>{const url=new URL(location.href);url.search='';url.hash='status='+ref;
 try{await navigator.clipboard.writeText(url.href);status.textContent='共有状態のリンクをコピーしました。コーチにだけ共有してください。';}catch(_){$('statusLink').hidden=false;$('statusLink').value=url.href;$('statusLink').select();}};
const initial=location.hash.match(/^#status=([a-f0-9]{32,64})$/);if(initial)setRef(initial[1]);
})();
