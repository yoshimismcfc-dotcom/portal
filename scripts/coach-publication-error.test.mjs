import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const source=readFileSync(new URL('../staff-contact-publish.js',import.meta.url),'utf8');
async function attempt(record){
 const elements={},writes=[];
 const el=id=>elements[id]??=( {value:'',checked:false,textContent:'',hidden:false,handlers:{},addEventListener(type,fn){this.handlers[type]=fn;}} );
 const auth={currentUser:{uid:'current'},onAuthStateChanged(fn){queueMicrotask(fn);return ()=>{};}};
 const db={ref:path=>({once:async()=>({val:()=>record}),set:async()=>{writes.push(path);throw Object.assign(Error('denied'),{code:'PERMISSION_DENIED'});}})};
 const window={FIREBASE_AUTH:auth,FIREBASE_DB:db,SMCStaffPhoto:{get:()=>'',isPending:()=>false},SMCPrivateAccess:{show(){throw Error('unexpected generic panel');}}};
 const context={window,document:{getElementById:el},SMCDirectory:{phoneUrl:()=>'',lineUrl:()=> 'https://lin.ee/example',composeRole:(t,g)=>g?t+'｜担当学年：'+g:t},confirm:()=>true,saveStaff:async()=>({id:'s1'}),setTimeout,clearTimeout,queueMicrotask};
 vm.runInNewContext(source,context);
 el('m-type').value='coach';el('m-role').value='担当';el('m-name').value='テスト';el('share-line').checked=true;
 await el('publish-contact').handlers.click();
 assert.equal(writes.length,1);
 return el('publish-status').textContent;
}
test('different owner gives an actionable message',async()=>assert.match(await attempt({ownerUid:'other'}),/別の接続/));
test('legacy records request owner verification',async()=>assert.match(await attempt({name:'旧登録'}),/旧登録/));
test('unknown rule rejection requests configuration verification',async()=>assert.match(await attempt(null),/ルールと認証設定/));
