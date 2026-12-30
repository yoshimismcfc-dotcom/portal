import assert from "node:assert/strict";
import {createRequire} from "node:module";
import fs from "node:fs";
import vm from "node:vm";

const require=createRequire(import.meta.url);
const G=require("../tournament-guidelines.js");
const source=fs.readFileSync(new URL("../tournament.html",import.meta.url),"utf8");

const defaults=G.defaults();
const coachUrl="https://yoshimismcfc-dotcom.github.io/portal/coach-contact.html";
assert.equal(G.COACH_CONTACT_URL,coachUrl);
assert.ok(defaults.sections.find(item=>item.standardKey==="contact").content.includes(coachUrl),"新規要項の問い合わせにコーチ連絡先URLを入れる");

assert.equal(defaults.meta.length,5,"基本情報の標準5項目がある");
assert.equal(defaults.sections.length,13,"本文の標準13項目がある");
assert.equal(new Set([...defaults.meta,...defaults.sections].map(item=>item.id)).size,18,"標準IDが重複しない");
assert.equal(defaults.meta.find(item=>item.standardKey==="meeting").content,"","未設定の打合せ時刻はPDFへ出さない");
assert.deepEqual(G.dayGuide("8:00より受付","8:20 本部前",[{start:555,end:595},{start:540,end:580}],"13:00").map(item=>item.label+":"+item.value),
  ["受付:8:00より受付","代表者打合せ:8:20 本部前","第1試合:09:00","表彰・閉会式:13:00"],"対戦表の最初の試合を流れに反映する");
assert.equal(G.dayGuide("8:00より受付","",[],"").length,1,"対戦表と任意時刻が未設定なら架空の時刻を作らない");

const edited=G.clone(defaults);
edited.sections[0].title="大会のねらい";
edited.sections[1].visible=false;
edited.sections[2].content="";
assert.deepEqual(G.activeItems(edited.sections).slice(0,2).map(item=>item.standardKey),["purpose","substitution"],"非表示と空欄は出力対象外");

const originalIds=edited.sections.map(item=>item.id);
const moved=G.move(edited.sections,0,3);
assert.equal(moved[3].id,originalIds[0],"並べ替えてもIDを維持する");
assert.deepEqual(moved.map(item=>item.order),moved.map((_,index)=>index),"順番を自動採番する");

const duplicated=G.duplicate(defaults.sections,0);
assert.equal(duplicated.length,defaults.sections.length+1,"項目を複製できる");
assert.notEqual(duplicated[1].id,duplicated[0].id,"複製時に一意IDを作る");
assert.equal(duplicated[1].type,"custom","複製項目は追加項目として扱う");
assert.equal(duplicated[1].standardKey,"","複製しても標準項目の復元判定を壊さない");

const withoutCeremony=defaults.sections.filter(item=>item.standardKey!=="ceremony");
assert.ok(G.missingStandards(withoutCeremony,"section").some(item=>item.standardKey==="ceremony"),"削除した標準項目を検出する");
const restored=G.restoreStandard(withoutCeremony,"section","ceremony");
assert.equal(restored.at(-1).standardKey,"ceremony","標準項目を復元できる");

const persisted=G.createState({meta:defaults.meta,sections:withoutCeremony});
assert.equal(persisted.sections.some(item=>item.standardKey==="ceremony"),false,"新形式で削除した標準項目を勝手に復活させない");
const oldMeeting=G.createState({schemaVersion:2,meta:defaults.meta.filter(item=>item.standardKey!=="meeting"),sections:defaults.sections});
assert.equal(oldMeeting.meta.filter(item=>item.standardKey==="meeting").length,1,"旧要項には任意の打合せ欄を一度だけ補う");
assert.equal(G.createState({schemaVersion:3,meta:defaults.meta.filter(item=>item.standardKey!=="meeting"),sections:defaults.sections}).meta.some(item=>item.standardKey==="meeting"),false,"削除した任意欄は復活しない");

const legacy=G.createState(null,{
  "y-date":"2026-10-04",
  "y-place":"北小学校",
  "y-cat":"U10",
  "y-format":"8人制",
  "y-time":"15分ハーフ",
  "y-ceremony":"開会式のみ行います。",
  "y-label-purpose":"開催目的"
});
assert.equal(legacy.meta.find(item=>item.standardKey==="date").content,"2026-10-04","旧期日を移行する");
assert.equal(legacy.sections.find(item=>item.standardKey==="category").content,"U10","旧カテゴリーを移行する");
assert.equal(legacy.sections.find(item=>item.standardKey==="method").content,"8人制\n15分ハーフ","旧複数欄を本文へ統合する");
assert.equal(legacy.sections.find(item=>item.standardKey==="ceremony").content,"開会式のみ行います。","旧開閉会式を移行する");
assert.equal(legacy.sections.find(item=>item.standardKey==="purpose").title,"開催目的","旧項目名を移行する");

const custom={id:"custom-stable",title:"持ち物",content:"帽子\n飲み物",visible:true,type:"custom",order:99};
const normalized=G.normalizeList([...defaults.sections,custom],"section");
assert.equal(normalized.at(-1).id,"custom-stable","追加項目のIDを維持する");
assert.equal(normalized.at(-1).order,normalized.length-1,"追加項目も順番を正規化する");

assert.ok(source.includes("guideline-content-input guideline-meta-textarea") && source.includes("function autoResizeGuidelineTextarea(field)"),
  "受付などの基本情報を折り返し、自動で高さを広げてください");
assert.doesNotMatch(source, /kind==="meta"\)[\s\S]{0,180}type="text" data-guideline-field="content"/,
  "基本情報の長文を1行入力欄で隠さないでください");
assert.match(source, /\.req-info\{[^}]*table-layout:fixed/,
  "要項プレビューの基本情報表を用紙幅内に固定してください");
assert.match(source, /\.req-info th,\.req-info td\{[^}]*white-space:pre-wrap;overflow-wrap:anywhere/,
  "要項プレビューの基本情報を改行・折り返し表示してください");
assert.ok(source.includes("max-inline-size:100%!important") && source.includes("grid-template-columns:minmax(0,1fr)"),
  "iPhoneの日付入力と基本情報カードを横幅内に収めてください");

const preview={innerHTML:"",style:{},scrollIntoView(){}};
const guide={style:{}};
const fixture=G.clone(defaults);
fixture.meta.forEach((item,i)=>{item.content=item.inputType==="date"?"2027-04-01":"架空の情報"+i});
fixture.sections.forEach((item,i)=>{item.content="架空の本文"+i});
fixture.sections.find(item=>item.standardKey==="fee").title="参加する費用";
fixture.sections.find(item=>item.standardKey==="rain").visible=false;
fixture.sections.unshift({id:"custom-fixture",title:"持ち物<script>",content:"飲み物<script>",visible:true,type:"custom"});
const build=source.match(/function buildYoukou\(silent\)\{[\s\S]*?\n\}/)?.[0];
assert.ok(build,"要項プレビューの生成処理が必要です");
const ctx={SMCGuidelines:G,_guidelineState:fixture,_activeDateMeta:{},gv:()=>"架空大会",displayTournamentName:s=>s,
 fmtDate:s=>s,guidelineLines:s=>String(s).split("\n").filter(Boolean),escapeHtml:s=>String(s).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;"),
 document:{getElementById:id=>id==="youkou-preview"?preview:guide}};
ctx.guidelineStandardContent=(kind,key)=>{const item=ctx._guidelineState[kind==="meta"?"meta":"sections"].find(x=>x.standardKey===key);return item?.visible?item.content:"";};
vm.runInNewContext(`(${build})`,ctx)(true);
const output=preview.innerHTML;
assert.match(output,/大会の要点/);
assert.equal((output.match(/参加する費用/g)||[]).length,1,"変更した見出しを要点に一度だけ表示");
assert.ok(!output.includes("雨天時"),"非表示項目を出さない");
assert.ok(output.includes("持ち物&lt;script&gt;")&&output.includes("飲み物&lt;script&gt;"),"追加項目のHTMLをエスケープする");
assert.ok(output.indexOf("持ち物&lt;script&gt;")<output.indexOf("目的"),"本文の並べ替えを維持する");
assert.ok(output.includes('class="req-sections"'),"本文を縦並び領域にまとめる");
assert.equal((output.match(/<table class="req-info"><tbody>([\s\S]*?)<\/tbody>/)?.[1]?.match(/<tr>/g)||[]).length,6,"大会の要点と当日の流れを上から表示");
ctx.guidelineScheduleForPreview=()=>({rows:[{start:570,end:610}],closing:"13:20",issues:[]});
ctx._guidelineState.meta.find(item=>item.standardKey==="meeting").content="8:30 本部前";
vm.runInNewContext(`(${build})`,ctx)(true);
assert.ok(preview.innerHTML.includes("当日の流れ")&&preview.innerHTML.includes("第1試合")&&preview.innerHTML.includes("09:30")&&preview.innerHTML.includes("8:30 本部前")&&preview.innerHTML.includes("13:20"),"要項冒頭へ対戦表の時刻と任意の打合せ時刻を反映する");
assert.equal((preview.innerHTML.match(/代表者打合せ/g)||[]).length,1,"打合せ案内を一度だけ表示する");
delete ctx.guidelineScheduleForPreview;
assert.ok(source.includes(".req-info th{width:24%")&&source.includes(".req-info td{width:76%"),"概要の見出しと内容を縦一列で読みやすく配置");
const contactFixture=G.clone(defaults);
contactFixture.meta.forEach(item=>{if(item.inputType==="date")item.content="2027-04-01"});
ctx._guidelineState=contactFixture;
vm.runInNewContext(`(${build})`,ctx)(true);
assert.equal((preview.innerHTML.match(/class="req-coach-contact-link"/g)||[]).length,1,"連絡先のURLとQRコードは問い合わせに1組だけ表示する");
assert.ok(preview.innerHTML.includes('href="'+coachUrl+'"')&&preview.innerHTML.includes('assets/coach-contact-qr.svg'),"QRコードとハイパーリンクは同じ連絡先へ向ける");
const oldContact=G.clone(contactFixture);oldContact.sections.find(item=>item.standardKey==="contact").content="以前から保存していた連絡先";
const migratedContact=G.createState(oldContact);
assert.ok(migratedContact.sections.find(item=>item.standardKey==="contact").content.includes("以前から保存していた連絡先"),"既存の問い合わせ文は維持する");
assert.equal(migratedContact.sections.find(item=>item.standardKey==="contact").content.split(coachUrl).length-1,1,"保存済み要項にも連絡先URLを一度だけ補う");
assert.equal(G.createState(migratedContact).sections.find(item=>item.standardKey==="contact").content.split(coachUrl).length-1,1,"再読込してもURLを重複追加しない");
ctx._guidelineState=migratedContact;
vm.runInNewContext(`(${build})`,ctx)(true);
assert.ok(preview.innerHTML.includes("以前から保存していた連絡先")&&preview.innerHTML.includes('href="'+coachUrl+'"'),"保存済み要項のPDFにもリンクとQRを表示する");
const legacyContact=G.createState(null,{"y-rep":"以前の代表者","y-contact":"以前の電話番号"});
assert.ok(legacyContact.sections.find(item=>item.standardKey==="contact").content.includes(coachUrl),"旧形式の要項にもURLを補う");



assert.equal(defaults.meta.find(item=>item.standardKey==="reception").content,"8:00より受付","受付案内と参加費の集金案内を重複させない");
assert.ok(!defaults.sections.some(item=>/追加試合/.test(item.title+" "+item.content)),"要項テンプレートに追加試合の重複項目を置かない");
assert.doesNotMatch(source,/追加試合を入れる|id="modal-manual-match"/,"対戦表の追加試合入力項目を表示しない");
assert.ok(source.includes("manualMatches:preservedManualMatches"),"既存保存データの試合情報は保持する");
assert.doesNotMatch(source,/↑ 上へ|↓ 下へ/,"項目ごとの上下ボタンを表示しない");
assert.match(source,/data-guideline-action="order"/,"表示順の選択で並べ替えられる");
assert.doesNotMatch(source,/bindGuidelineLongPress\s*\(/,"並べ替え方法をドラッグ操作に重ねない");
assert.ok(source.includes("function copyYoukou(){openLineInvite();}"),"要項画面から編集できるLINE案内作成を開く");
assert.doesNotMatch(source,/id="line-(meeting|kickoff|map|doc-url|items|deadline)"/,"LINE作成画面の重複する手入力欄を省く");
assert.equal((source.match(/class="modal-close"/g)||[]).length,5,"各モーダルに閉じる操作を1つだけ置く");
assert.doesNotMatch(source,/大会要綱・対戦表へ戻る/,"モーダル内にページ先頭へ戻る操作を表示しない");
assert.equal((source.match(/id="pdf-guide"/g)||[]).length,1,"要項・対戦表共通のPDF案内を1つだけ置く");
assert.doesNotMatch(source,/id="(?:y-guide|t-guide)"|pdf-ready-device|save-modal-explain/,"旧PDF案内と重複説明を残さない");
assert.ok(source.includes("入力済みの項目だけを表示しています。送信前に文章を確認してください。"),"自動生成文の注意を初めての人にも伝える");

const inviteSource=source.match(/function collectLineInviteData\(\)\{[\s\S]*?\n\}/)?.[0]
  +"\n"+source.match(/function generateLineInvite\(\)\{[\s\S]*?\n\}/)?.[0];
const inviteValues={
  "meta:date":"2027-01-24",
  "meta:place":"吉見ふれあい広場",
  "meta:reception":"8:00より受付",
  "section:category":"U12",
  "section:fee":"1チーム5,000円（受付にて集金）",
  "section:rain":"当日6:00に判断します"
};
const linePreview={value:""},lineStatus={textContent:"",classList:{toggle(){}}};
const inviteCtx={
  lineValue:()=>"",
  gv:id=>id==="y-title"?"吉見フェスティバル":"2027-01-24",
  guidelineStandardContent:(kind,key)=>inviteValues[kind+":"+key]||"",
  fmtDate:value=>value==="2027-01-24"?"2027/1/24（日）":value,
  document:{getElementById:id=>id==="line-preview"?linePreview:lineStatus}
};
vm.runInNewContext(inviteSource,inviteCtx);
inviteCtx.generateLineInvite();
assert.ok(linePreview.value.includes("日程：2027/1/24（日）"),"LINE案内文へ要項の日程を反映する");
assert.ok(linePreview.value.includes("カテゴリー：U12"),"LINE案内文へカテゴリーを反映する");
assert.ok(linePreview.value.includes("参加費：1チーム5,000円"),"LINE案内文へ費用を反映する");
assert.ok(!linePreview.value.includes("試合方法")&&!linePreview.value.includes("注意事項"),"依頼に不要な要項内容を短い案内文から除外する");
assert.ok(linePreview.value.includes("雨天時：当日6:00に判断します"),"LINE案内文へ要項の雨天案内を反映する");

const reviewSource=source.match(/function guidelineScheduleForPreview\(\)\{[\s\S]*?\n\}/)?.[0];
assert.ok(reviewSource,"対戦表と要項の照合処理が必要です");
const reviewCtx={
  tournamentTimeline:[{start:540,end:580,home:"架空A",away:"架空B"}],
  tournamentCourtIssues:[],
  _guidelineScheduleStart:"08:30",
  _lastTournamentSchedule:{signature:JSON.stringify({courts:1,teams:[["架空A","架空B"]]})},
  tournamentTeamBlockCount:1,
  _activeDateMeta:{},
  document:{querySelector:()=>({}),getElementById:()=>({checked:true})},
  gv:id=>({"y-title":"架空大会","t-title":"架空大会","t-date":"2027-01-10","t-start":"08:30","closing-start":""})[id]||"",
  displayTournamentName:name=>name,
  guidelineStandardContent:(kind,key)=>key==="date"?"2027-01-10":"",
  captureTeamValues:()=>[["架空A","架空B"]],
  scheduleSignature:(count,blocks)=>JSON.stringify({courts:count,teams:blocks.map(block=>block.teams)}),
  SMCTournamentCourts:{clock:minutes=>`${String(Math.floor(minutes/60)).padStart(2,"0")}:${String(minutes%60).padStart(2,"0")}`}
};
vm.runInNewContext(reviewSource,reviewCtx);
assert.equal(reviewCtx.guidelineScheduleForPreview().closing,"09:40","対戦表の終了時刻から閉会式を導く");
reviewCtx.gv=id=>id==="y-title"?"別大会":id==="t-title"?"架空大会":id==="t-date"?"2027-01-10":id==="t-start"?"08:30":"";
assert.equal(reviewCtx.guidelineScheduleForPreview().rows.length,0,"大会名が異なる対戦表の時刻を要項へ混ぜない");
assert.ok(reviewCtx.guidelineScheduleForPreview().issues[0].includes("大会名"),"修正先が分かる警告を出す");

console.log("tournament-guidelines tests passed");
