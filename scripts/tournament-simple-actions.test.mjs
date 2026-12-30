import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const html=fs.readFileSync("tournament.html","utf8");
const createButtons=html.match(/<button[^>]*>[^<]*対戦表を自動作成<\/button>/g)||[];

assert.equal(createButtons.length,1,"画面上の対戦表自動作成ボタンは1つにしてください");
for(const required of [
  "⚽ 対戦表を自動作成",
  "参加チームから試合順を自動で作ります。",
  "☁️ 対戦表を保存",
  "☁️ 保存する",
  "📄 対戦表・順位表をPDFで保存／共有",
  "要項・対戦表のPDFは、各画面のPDF作成ボタンからA4縦で作成できます。",
  "📄 PDFの保存・共有方法",
  '<details class="secondary-actions no-print">',
  "その他の操作",
  'aria-label="対戦表と順位表をPDFで保存または共有する"'
]) assert.ok(html.includes(required),`シンプルな大会操作UIの要件が不足しています: ${required}`);

assert.ok(html.includes("⚽ 試合一覧"),"試合操作は一覧へ集約する");
assert.ok(!html.includes("☁️ 変更を保存"),"試合編集欄の重複した保存ボタンを表示しない");
assert.ok(!html.includes("☁️ 対戦表を保存・共有"),"対戦表保存ボタンに不要な『共有』を表示しないでください");
assert.ok(!html.includes("☁️ 変更を保存・共有"),"変更保存ボタンに不要な『共有』を表示しないでください");


assert.ok(html.includes('function openTournamentModal(modalId)'),"大会画面のダイアログは共通の排他制御を通してください");
for(const modalId of ["modal-save","modal-load","modal-line","modal-guideline-add","modal-pdf-ready"]){
  assert.ok(!html.includes('document.getElementById("'+modalId+'").classList.add("open")'),"ダイアログを個別に開いて重複表示しないでください: "+modalId);
}
assert.ok(html.includes("function closeTournamentModals("),"戻る操作で表示中のダイアログをすべて閉じてください");
assert.ok(html.includes("window.scrollTo(0,returnScrollY)"),"ダイアログを閉じたら元の画面位置へ戻してください");
for(const modalId of ["modal-save","modal-load","modal-line","modal-guideline-add","modal-pdf-ready"]){
  assert.match(html,new RegExp('<div class="save-modal-bg" id="'+modalId+'" hidden'),"初期表示でダイアログを隠してください: "+modalId);
}
assert.ok(html.includes(".save-modal-bg[hidden]{display:none!important}"),"スタイルに影響されず閉じたダイアログを隠してください");
assert.ok(html.includes(".req-info th{width:24%;background:#003087;color:#fff;font-weight:bold;text-align:center;padding:5px 8px}"),"要項CSSの閉じ括弧が欠けると後続のボタンとダイアログが崩れます");
assert.ok(!html.includes(">×</button>"),"閉じる操作は文字で示してください");
assert.doesNotMatch(html,/id="pdf-(?:open|download)-link" href="#"/,"未生成PDFへの空リンクを作らないでください");

const managerStart=html.indexOf("function closeTournamentModals(");
const managerEnd=html.indexOf("function openGuidelineAddModal(",managerStart);
const modalManagerSource=html.slice(managerStart,managerEnd);
assert.ok(managerStart>=0&&managerEnd>managerStart,"共通ダイアログ制御を定義してください");
const modalState={};
const modalNodes={};
function node(id){
  if(!modalNodes[id])modalNodes[id]={hidden:true,classList:{
    add:()=>{modalState[id]=true;},
    remove:()=>{modalState[id]=false;}
  }};
  return modalNodes[id];
}
const modalContext={document:{
  querySelectorAll:()=>Object.keys(modalState).filter(id=>modalState[id]).map(node),
  querySelector:()=>Object.values(modalState).some(Boolean)?{}:null,
  activeElement:{isConnected:true,focus:()=>{}},
  getElementById:node
},window:{scrollY:321,scrollTo:(x,y)=>{modalContext.restoredScroll=y;}}};
vm.runInNewContext(modalManagerSource+"\nthis.openTournamentModal=openTournamentModal;",modalContext);
assert.equal(modalContext.openTournamentModal("modal-save"),true);
assert.deepEqual({...modalState},{"modal-save":true});
assert.equal(node("modal-save").hidden,false,"開くと hidden 属性も解除");
assert.equal(modalContext.openTournamentModal("modal-line"),true);
assert.deepEqual({...modalState},{"modal-save":false,"modal-line":true},"LINE案内を開くと保存モーダルを閉じる");
assert.equal(node("modal-save").hidden,true,"切替時に前の画面を隠す");
assert.equal(node("modal-line").hidden,false,"切替先は表示する");
modalContext.closeTournamentModals();
assert.deepEqual({...modalState},{"modal-save":false,"modal-line":false},"戻ると重複表示中のモーダルをすべて閉じる");
assert.equal(node("modal-line").hidden,true,"閉じると hidden 属性も戻す");
assert.equal(modalContext.restoredScroll,321,"戻るとモーダルを開いた位置へ戻る");

console.log("tournament simple actions: OK");

