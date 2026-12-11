(function(){
"use strict";
const lessons=[
["ceremony","入場・セレモニー",2,[["本部","「担当審判です。入場とあいさつの順番を教えてください」資格証・服装・メンバー表・靴・すね当て・装飾品・ユニフォームを確認。"],["入場","「両チーム、入口のタッチラインに並んでください。入場します」主審が試合球を持ち、センターサークルと入場側のラインの間へ案内。"],["整列・礼","「横一列に並んで、本部の方を向いてください。お願いします」列がそろったら大会指定の合図で礼。観客側への礼が指定されれば反対側を向く。"],["握手・トス","握手を行う大会では入場側を向いた主審の左側から。主審は右手を出す。「両キャプテンは残ってください」"],["開始","トスの結果を復唱し、全員の位置・ボール・時計を確認して開始。集合場所、礼、握手、撮影、笛は大会指示を確認。"]]],
["toss","コイントス",3,[["最初の一言","「前半のキックオフをしますか。それとも前半に攻めるゴールを選びますか」表裏を先に決めて主審がトス。"],["後半・得点後","前後半制ではエンドを替え、前半にけらなかったチームが後半開始。得点後は失点側がセンターから再開。3ピリオド制は大会要項を確認。"]]],
["kickoff","キックオフの5つの確認",4,[["① ボール","センターマークに静止。"],["② 選手","キッカー以外は自陣。人数とGKを確認。"],["③ 距離","一般規則は9.15m、8人制のセンターサークル半径は7m。キックオフの指定距離は大会に確認。"],["④ 笛・時計","1人制は主審。川崎方式の例では攻撃側担当が開始、R1が終了。"],["⑤ インプレー","けって明らかに動けば開始。前でも後ろでも可。配置違反や笛の前の開始はやり直し。二度触りは原則相手IFK、ハンドの反則はDFKまたはPK。8人制で直接相手ゴールに入れば相手のゴールキック、自ゴールなら相手のコーナーキック。"]]],
["flow","時計・交代・試合終了",5,[["計時・得点","開始時刻、得点チーム・時刻、必要に応じ背番号を記録。ボール全体がラインを越え、反則がないことを確認。追加時間・給水・本部との計時を大会で確認。"],["交代","8人制のフィールド選手は交代ゾーンで退く選手が出てから入る。プレー中も可能、主審承認不要。GK交代・入れ替えはアウトオブプレー中に主審へ知らせ承認を得る。大会運用も確認。"],["負傷","重い負傷、頭・首への強い衝撃は停止して救護。無理に復帰させない。反則で止めたら対応する再開、反則なしで停止ならドロップ、すでに外なら本来の再開。"],["終了・報告","前半終了の笛、得点・カード確認、休憩、エンド交代。試合終了の笛、あいさつ、本部報告。「A対B、前半○対○、最終○対○、警告・退場○です」。時間満了前に与えたPKは完了まで延長。"]]],
["signals","笛とジェスチャー",6,[["間接FK","片腕を頭上に上げ、他の選手が触れるかアウトになるか直接得点できないと明らかになるまで保持。"],["2人制のオフサイド","川崎方式の例：右腕を頭上に上げ、反則地点を示す。間接FKでは片腕を頭上へ。大会指定を確認。"]]],
["fouls","直接FK・間接FK・PK",7,[["直接FK","不用意・無謀・過剰な力によるつまずかせ、ける、押す、タックルなど（けろうとする等も含む）、押さえる、接触を伴う妨害、ハンドの反則。原則反則地点。守備側が自陣PA内（境界線含む）で行えばPK。"],["間接FK","危険なプレー（接触なしで相手が負傷を恐れてプレーできない等）、接触なしの進路妨害、オフサイドの関与地点、GKの特定の手扱い、リリース妨害、言葉による反則。"],["懲戒","再開とカードは別判断。相手へのチャレンジが不用意なら通常カードなし、無謀なら警告、過剰な力なら退場。接触の有無だけで分類しない。"]]],
["backpass","バックパス・GKの手扱い",8,[["条件","味方が意図的にGKへけった球（前・横でも）を自陣PA内で手・腕で扱う、または味方のスローインを直接手で扱うとIFK。足で処理するだけなら続行。"],["置き場所","ゴールエリア外は手で触れた地点。内ならゴールラインと平行な前の辺の最も近い点（8人制4m）。PA外は通常のハンド基準でDFK。"],["例外","明らかにクリアしようとけって空振りした後は手で拾える。単なるトラップミスはIFK。自然な頭・胸での返球は通常可。規則逃れの企ては企てた選手を警告しIFK（GKが手で触れなくても）。"],["その他","放した球を他選手が触れず再び手で扱うと自陣PA内はIFK。単独のバックパス手扱いにカード不要。正当な保持8秒超は別規定。"]]],
["freekick","フリーキックの進め方",9,[["停止・再開","笛で止め種類と方向・位置を示す。ボール静止。守備側が自陣ゴールエリア内で得たFKはエリア内任意の点。壁を整えるなら笛まで待つよう伝え、準備後に笛。通常の再開は笛不要。"],["距離","8人制は相手7m以上。ゴール前で距離を取れない場合はポスト間の自ゴールライン上に立てる。守備側が自陣PAからける場合、原則相手はエリア外。3人以上の壁から攻撃側は1m以上。"],["直接ゴール","直接FKから相手ゴールへ直接入れば得点。間接FKからなら相手のゴールキック。どちらも自ゴールへ直接入れば相手のコーナーキック。IFKの合図忘れで直接得点した場合はやり直し。"],["二度触り","明らかに動いた後、別の選手が触れる前にキッカーが触ると原則IFK。足裏で触れただけで動かなければまだ再開していない。"]]],
["two","2人制審判の位置取り（川崎方式の例）",10,[["分担","R1＝主審・ベンチ側、R2＝第2審判・反対側。タッチラインは各自の側。ゴールライン共通区間は角度と距離の良い方。"],["攻守逆転","左ゴールへ攻撃する例ではR1がオフサイドライン、R2が争点。右攻撃ではR2がライン、R1が争点。角度が悪ければもう一人が判定。"],["CK・PK","左角CK例ではR1が位置・距離・ゴールライン等、R2がエリア補助と必要な再開の笛。右角の例では必要な笛はR1。PK例はR1がゴールライン付近、R2がキッカー・侵入を確認し笛。"],["開始・終了","川崎方式では開始は攻撃側担当、各ハーフ終了はR1、判定不一致はR1優先。全国共通とは限らない。"]]],
["one","1人制審判の位置取り",11,[["役割","JFAの8人制1人制は主審1名＋補助審判1名。主審が笛・判定・計時・得点・ラインを担当。補助審判は球交換、必要時のベンチ管理、主審続行不能時の交代、懲戒の誤りや見えなかった乱暴な行為の援助。"],["位置","争点を斜めから見て、接触が隠れたら横へ。攻守逆転時は次の展開へ移動。ゴール前ではボールと選手を見渡す角度を取る。"],["確認","パスの瞬間のボールと後ろから2人目、プレーへの関与。ラインは球全体。PKはキッカー、GKの足、侵入を確認。GK8秒は主審が計時・合図。大会独自のライン担当を確認。"]]],
["eight","GKの8秒・再開遅延5秒",12,[["8秒","自陣PA内で手・腕による明確な保持から計時。最後5秒を手でカウントし8秒超で相手CK。判定時のGKに近い側から。8人制CKの相手距離7m。単独の超過で通常カードなし、反復は懲戒の対象になり得る。"],["保持","両手・腕、体や地面に押さえる、手のひら、バウンド・真上への投げ上げは保持。セーブではじいただけでは開始しない。リリース妨害は別判定。2人制は計時担当を事前確認。"],["別規定","2026/27版ではスローイン・ゴールキックの不当な遅延に笛と5秒の合図。時間内に再開しなければ相手スローイン・CK。大会での採用を確認。"]]],
["drop","ドロップボール",13,[["停止理由","反則のない負傷、誤った笛、審判接触で有望な攻撃開始・直接ゴール・保持チーム変更のいずれか。該当しなければ続行、直接外なら本来の再開。"],["渡す相手","停止時にPA内なら守備側GKにエリア内で。外なら保持した・するはずのチームの1人、判断できなければ最後に触れたチーム。"],["手順","受け手以外4m以上、着地でインプレー。通常再開の笛不要、負傷処置後などは準備完了の笛。着地前接触、誰にも触れず外へ出た場合はやり直し。2人以上に触れず相手ゴールならGK、自ゴールならCK。"]]],
["check","試合前チェック",5,[["主催者へ確認","採用版、審判分担、集合・入場・礼・握手・撮影、キックオフ距離、時間・休憩・交代・退場後の補充、報告先。相方と時計・得点記録・同時に吹いた場合の確認方法を合わせる。"]]]
];
const questions=[
["Aがトスに勝ち、攻めるゴールを選んだ。","前半B、後半Aがキックオフ。","toss"],
["Aがトスに勝ち、前半のキックオフを選んだ。","Bが前半の攻撃方向を選び、後半はBがキックオフ。","toss"],
["Aの有効な得点時に追加時間を含む前半が満了。","得点を記録し次のキックオフはせず前半終了。時間が残ればBが開始。","flow"],
["8人制でキックオフが誰にも触れず相手ゴールへ。","相手のゴールキック。","kickoff"],
["味方の意図的なキックをGKが自陣ゴールエリア内で拾った。","相手IFK。ゴールラインと平行な前の辺の最も近い地点。","backpass"],
["守備側が自陣PA境界線上で相手を不用意に押した。","境界線はエリア内なのでPK。","fouls"],
["顔の近くの高い足を避けて相手がプレーできず接触なし。","危険なプレーの反則なら反則地点からIFK。","fouls"],
["GKが自陣PA内で保持したまま8秒超。","最後5秒を指で示し、超過で笛、GKに近い側の相手CK。","eight"],
["PA外でAのパスが審判に当たり場内でBへ。","停止。Aが保持を続けたと判断できればAの1人にドロップ。位置は採用版で確認。","drop"],
["AがPA外で保持中、反則なしの負傷だけで停止。","処置後に笛。停止時の球の位置でAの1人にドロップ、着地で再開。","drop"]
];
function toss(winner,choice,dir){const other=winner==="A"?"B":"A",first=choice==="goal"?other:winner,second=first==="A"?"B":"A",chooser=choice==="goal"?winner:other;return {first,second,aRight:chooser==="A"?dir==="right":dir==="left"}}
function backpass(place){return place==="inside"?"相手の間接FK：ゴールラインと平行なゴールエリア前辺の最も近い点（8人制4m）。":place==="middle"?"相手の間接FK：GKが手・腕で触れた地点。":"通常のハンドの基準で判断。反則なら相手の直接FK：反則地点。"}
function dropVersion(version){return version==="2025/26"?"2025/26：PA外は停止時のボール位置。":version==="2026/27"?"2026/27：審判員・外的要因への接触・妨害で停止した場合は接触・妨害地点。外に出るはずだった場合の再開チームも考慮。":"採用版未確認。2025/26は停止時の球の位置、2026/27は審判・外的要因との接触等なら接触・妨害地点。"}
if(typeof module!=="undefined")module.exports={lessons,questions,toss,backpass,dropVersion};
if(typeof document==="undefined")return;
const $=id=>document.getElementById(id),root=$("eight-guide");if(!root)return;
function el(tag,txt){const n=document.createElement(tag);if(txt!==undefined)n.textContent=txt;return n}
function button(txt,fn){const b=el("button",txt);b.type="button";b.onclick=fn;return b}
function answer(parent){const d=el("p");d.className="r8-answer";d.setAttribute("role","status");parent.append(d);return d}
function select(parent,label,options){const l=el("label",label),s=el("select");options.forEach(([v,t])=>{const o=el("option",t);o.value=v;s.append(o)});l.append(s);parent.append(l);return s}
function svg(parent,body,label){const n=el("div");n.innerHTML='<svg viewBox="0 0 320 180" role="img" aria-label="'+label+'">'+body+'</svg>';parent.append(n);return n}
const field='<rect x="10" y="10" width="300" height="160" rx="3" fill="#e4f0e4" stroke="#326c4f"/><g fill="none" stroke="#326c4f"><path d="M160 10V170"/><circle cx="160" cy="90" r="23"/><rect x="10" y="40" width="55" height="100"/><rect x="10" y="65" width="20" height="50"/><rect x="255" y="40" width="55" height="100"/><rect x="290" y="65" width="20" height="50"/></g>';
function dot(x,y,t,c){return '<circle cx="'+x+'" cy="'+y+'" r="13" fill="'+c+'"/><text x="'+x+'" y="'+(y+4)+'" text-anchor="middle" fill="white" font-size="12">'+t+'</text>'}
const cards={};
const glossary=[["FK","フリーキック"],["DFK","直接フリーキック"],["IFK","間接フリーキック"],["PK","ペナルティーキック"],["GK","ゴールキーパー（再開方法の文脈ではゴールキック）"],["CK","コーナーキック"],["PA","ペナルティーエリア"],["インプレー","プレーが有効な状態"]];
const quickCases=[
["スローイン","球全体がタッチラインを越えた","通常不要","投げる側の攻撃方向","出た地点から相手側が投げる（最後に触れた選手の相手）"],
["ゴールキック","攻撃側が最後に触れてゴールライン外へ","通常不要","ゴールエリアを示す","守備側がゴールエリア内からける"],
["コーナーキック","守備側が最後に触れてゴールライン外へ","通常不要","該当するコーナーを示す","攻撃側が出た地点に近いコーナーからける"],
["直接フリーキック","押す・つまずかせるなどの反則","停止に必要","攻撃方向へ腕を伸ばす","原則反則地点。守備側の自陣PA内の直接FK反則はPK"],
["間接フリーキック","危険なプレー・オフサイドなど","停止に必要","片腕を頭上に上げる","原則反則地点。ゴールエリア内には例外あり"],
["ペナルティーキック","守備側が自陣PA内で直接FKとなる反則","停止・再開に必要","ペナルティーマークを指す","マークからける"],
["ドロップボール","反則のない負傷などで停止","停止には必要、再開は通常不要","受け手と地点を案内","地面に触れたら再開"],
["アドバンテージ","反則を受けた側に利益がある","通常吹かない","片腕または両腕を前に伸ばす","プレー続行"]];
function teachSteps(parent,rows){const wrap=el("div");wrap.className="r8-step-grid";rows.forEach(([label,value])=>{const d=el("div");d.className="r8-step";d.append(el("b",label),el("p",value));wrap.append(d)});parent.append(wrap)}
function figure(parent,title,body,caption){const f=el("figure");f.className="r8-figure";f.append(el("strong",title));svg(f,body,title);f.append(el("figcaption",caption));parent.append(f)}
function player(x,y,t,team){return dot(x,y,t,team==="A"?"#245c91":team==="B"?"#ad4535":"#176955")}
function ball(x,y){return '<circle cx="'+x+'" cy="'+y+'" r="5" fill="white" stroke="#25384a" stroke-width="1.5"/>'}
function arrow(x,y,x2,y2){return '<path d="M'+x+' '+y+'L'+x2+' '+y2+'" fill="none" stroke="#b65325" stroke-width="3" stroke-dasharray="5 3"/><circle cx="'+x2+'" cy="'+y2+'" r="3" fill="#b65325"/>'}

const groups={ceremony:"check",toss:"check",kickoff:"check",flow:"check",check:"check",signals:"main-ref",fouls:"main-ref",one:"main-ref",two:"main-ref",backpass:"local",freekick:"local",drop:"local",eight:"changes"};
const mounts={"main-ref":"r8-main-extra",check:"r8-check-extra",local:"r8-local-extra",changes:"r8-changes-extra"};
Object.entries(mounts).forEach(([tab,id])=>{const panel=$("tab-"+tab).querySelector(".panel");panel.append($(id))});
function filter(){const q=$("r8-search").value.trim().toLowerCase().replace("関節","間接");const out=$("r8-search-results");out.replaceChildren();let count=0;if(q)Object.entries(cards).forEach(([id,d])=>{if(d.textContent.toLowerCase().includes(q)){count++;out.append(button(d.querySelector("summary").textContent,()=>jump(id)))}});$("r8-search-status").textContent=q?count+"件の教材":""}
$("r8-search").oninput=filter;
function roleFilter(){["one","two"].forEach(id=>{if(cards[id])cards[id].hidden=id!==$("r8-role").value})}
$("r8-role").onchange=roleFilter;
function jump(id){if(!cards[id])return;if(id==="one"||id==="two"){$("r8-role").value=id;roleFilter()}const tab=document.querySelector('.referee-tab-list .tab-btn[data-tab="'+groups[id]+'"]');if(tab)tab.click();cards[id].open=true;requestAnimationFrame(()=>cards[id].scrollIntoView({block:"start",behavior:"smooth"}))}
lessons.forEach(([id,title,page,items])=>{const d=el("details"),summary=el("summary",title);d.id="r8-"+id;d.append(summary);const p=el("p","原資料 "+page+"ページ");p.className="r8-note";d.append(p);items.forEach(([t,body])=>{const box=el("div");box.className="r8-case";box.append(el("b",t),el("p",body));d.append(box)});cards[id]=d;$(mounts[groups[id]]).append(d)});
[
["開始・得点後・ハーフ終了","笛あり。開始はセンター、得点後は失点側。"],
["明らかな得点・外に出た球","通常笛不要。得点確認・記録、スローイン・GK・CKの方向を示す。"],
["直接・間接FK","停止に笛。直接は方向、間接は頭上。壁を整えたら再開にも笛。"],
["PK","停止・再開とも笛。マークと配置を確認。"],
["アドバンテージ","笛なし。片腕または両腕を前へ。"],
["警告・退場・負傷","処置後の再開に笛。停止を伴う交代も再開に笛。自由交代は大会運用確認。"],
["ドロップボール","通常再開の笛不要。着地でインプレー。"],
["GK8秒超","笛で止め、GKに近い側の相手CK。"]
].forEach(([t,b])=>{const d=el("div");d.className="r8-case";d.append(el("b",t),el("p",b));$("r8-whistles").append(d)});
const quick=el("div");quick.className="r8-extra";quickCases.forEach(([title,scene,whistle,signal,restart])=>{const d=el("details");d.append(el("summary",title));teachSteps(d,[["どんな場面？",scene],["笛",whistle],["合図",signal],["再開",restart]]);quick.append(d)});$("r8-whistles").append(quick);
const words=el("details");words.append(el("summary","初心者向け用語集"));glossary.forEach(([a,b])=>{const p=el("p");p.append(el("strong",a+"："),document.createTextNode(b));words.append(p)});$("r8-main-extra").prepend(words);
figure(cards.ceremony,"① タッチラインで整列",field+player(135,145,"主","R")+player(85,148,"A","A")+player(55,148,"A","A")+player(185,148,"B","B")+player(215,148,"B","B")+arrow(135,130,135,95),"主審を先頭に入場する例。集合・礼の向きは大会本部に確認。");
figure(cards.ceremony,"② 入場後の整列・礼",field+player(160,110,"主","R")+[50,80,110].map(x=>player(x,110,"A","A")).join("")+[210,240,270].map(x=>player(x,110,"B","B")).join("")+'<text x="160" y="166" text-anchor="middle" font-size="12" fill="#143b2b">本部・ベンチ側（例）</text>'+arrow(160,125,160,150),"横一列に整列。礼・握手の手順は大会に合わせる。");
figure(cards.kickoff,"センターでの開始",field+player(143,90,"A","A")+player(100,60,"A","A")+player(100,120,"A","A")+player(215,60,"B","B")+player(215,120,"B","B")+ball(160,90),"ボールはセンターマーク。相手は指定距離を確保し、キッカー以外は自陣。");
figure(cards.flow,"交代ゾーンの動き",field+player(145,35,"出","A")+player(180,8,"入","A")+arrow(145,35,145,5)+arrow(180,10,180,45),"フィールド選手は退く選手が出てから交代要員が入る。GK交代は別手順。");
figure(cards.fouls,"境界線もペナルティーエリア内",field+player(255,76,"守","B")+player(242,96,"攻","A")+ball(245,87)+'<circle cx="255" cy="87" r="8" fill="none" stroke="#b65325" stroke-width="3"/>',"守備側が境界線上で直接FKとなる反則をすればPK。接触だけでは反則と決めない。");
figure(cards.freekick,"壁を整える場合の位置",field+ball(105,90)+player(88,90,"蹴","A")+[65,90,115].map(y=>player(190,y,"守","B")).join("")+'<path d="M112 133H183" stroke="#b65325" stroke-width="2"/><text x="147" y="147" text-anchor="middle" fill="#143b2b" font-size="12">8人制 7m以上</text>',"壁を下げる場合は「笛まで待って」と伝えてから再開。図は縮尺なし。");
figure(cards.drop,"ドロップボールの距離",field+player(150,90,"主","R")+player(181,90,"受","A")+ball(165,105)+player(235,90,"他","B")+'<path d="M185 125H230" stroke="#b65325" stroke-width="2"/><text x="207" y="140" font-size="12" text-anchor="middle" fill="#143b2b">4m以上</text>',"受け手以外は4m以上離れ、ボールが地面に触れたら再開。");
figure(cards.eight,"GKの保持時間",'<rect x="18" y="65" width="284" height="20" rx="8" fill="#d5e3e9"/><rect x="18" y="65" width="106.5" height="20" rx="8" fill="#176955"/><rect x="124.5" y="65" width="177.5" height="20" rx="8" fill="#bd7028"/>'+Array.from({length:9},(_,i)=>'<text x="'+(18+i*35.5)+'" y="108" text-anchor="middle" fill="currentColor" font-size="11">'+i+'</text>').join("")+'<text x="70" y="45" text-anchor="middle" font-size="12" fill="currentColor">計時</text><text x="213" y="45" text-anchor="middle" font-size="12" fill="currentColor">手で残り5秒を表示</text>',"明確な保持から計時。8秒を超えた場合に相手CK。");
const t=cards.toss,w=select(t,"トスに勝ったチーム",[["A","A"],["B","B"]]),c=select(t,"選んだもの",[["goal","攻めるゴール"],["kickoff","キックオフ"]]),dir=select(t,"ゴールを選ぶチームの攻撃方向",[["right","右"],["left","左"]]),ta=answer(t),tg=svg(t,field,"コイントス前半配置");
function renderToss(){const v=toss(w.value,c.value,dir.value);ta.textContent="前半："+v.first+"がキックオフ、Aは"+(v.aRight?"右":"左")+"へ。\n後半："+v.second+"がキックオフ、Aは反対方向へ。";tg.innerHTML='<svg viewBox="0 0 320 180" role="img" aria-label="前半配置">'+field+dot(v.aRight?85:235,90,"A","#245c91")+dot(v.aRight?235:85,90,"B","#b24734")+'<text x="160" y="150" text-anchor="middle" font-size="12" fill="#123">開始 '+v.first+'</text></svg>'}
[w,c,dir].forEach(n=>n.onchange=renderToss);renderToss();
const bp=cards.backpass,bps=select(bp,"味方の意図的なキックを手で扱った位置",[["inside","ゴールエリア内"],["middle","PA内・ゴールエリア外"],["outside","PA外"]]),ba=answer(bp),bg=svg(bp,"","バックパスの再開位置");
function renderBack(){const v=bps.value;ba.textContent=backpass(v);const x=v==="inside"?135:v==="middle"?200:260,y=v==="inside"?45:v==="middle"?85:150,ry=v==="inside"?65:y;bg.innerHTML='<svg viewBox="0 0 320 180" role="img" aria-label="反則位置と再開位置"><rect x="10" y="10" width="300" height="160" fill="#e4f0e4" stroke="#326c4f"/><rect x="45" y="10" width="230" height="110" fill="none" stroke="#326c4f"/><rect x="105" y="10" width="110" height="55" fill="none" stroke="#326c4f"/><rect x="140" y="2" width="40" height="8" fill="white" stroke="#326c4f"/><text x="160" y="28" font-size="11" text-anchor="middle" fill="#143b2b">ゴールエリア</text><circle cx="'+x+'" cy="'+y+'" r="5" fill="#a73c2e"/><path d="M'+x+' '+y+'V'+ry+'" stroke="#a73c2e" stroke-dasharray="3 2"/><circle cx="'+x+'" cy="'+ry+'" r="8" fill="none" stroke="#174b80" stroke-width="2"/><text x="18" y="163" font-size="11" fill="#143b2b">赤＝反則　青丸＝再開（模式図）</text></svg>'}bps.onchange=renderBack;renderBack();
const dr=answer(cards.drop);const dp=select(cards.drop,"停止時のボールの位置",[["inside","PA内"],["outside","PA外"]]),reason=select(cards.drop,"停止理由",[["injury","反則のない負傷・誤った笛"],["contact","審判接触で保持変更等"],["foul","反則"],["out","すでにアウト"]]),da=answer(cards.drop);function dropDecision(){da.textContent=reason.value==="foul"?"反則に対応する再開方法。":reason.value==="out"?"本来の再開方法。":dp.value==="inside"?"守備側GKにPA内でドロップ。": "保持した（するはずの）チームの1人。不明なら最後に触れたチーム。"+(reason.value==="contact"?dropVersion($("r8-version").value):"停止時のボール位置。")}dp.onchange=reason.onchange=dropDecision;function version(){dr.textContent=dropVersion($("r8-version").value);dropDecision()}$("r8-version").onchange=version;version();
const two=cards.two,side=select(two,"攻撃方向",[["left","左ゴール"],["right","右ゴール"]]),pos=svg(two,"","2人制の位置例");
function positions(){const left=side.value==="left";pos.innerHTML='<svg viewBox="0 0 320 180" role="img" aria-label="川崎方式の基本位置">'+field+'<path d="M'+(left?85:235)+' 10V170" stroke="#a74932" stroke-dasharray="5 4"/>'+dot(left?85:150,35,"R1","#245c91")+dot(left?150:235,140,"R2","#176955")+'<text x="160" y="24" text-anchor="middle" font-size="10" fill="#123">ベンチ側</text></svg>'}side.onchange=positions;positions();svg(cards.one,field+dot(135,120,"主","#176955")+'<circle cx="190" cy="80" r="5" fill="#123"/><path d="M145 110L185 85" stroke="#b24734" stroke-dasharray="4 3"/>',"争点を斜めから見る位置例");
const signals=[["スローイン","方向","M145 65H235"],["直接FK","攻撃方向","M145 65H235"],["間接FK","頭上","M145 65L150 15"],["アドバンテージ","前へ","M145 65L220 49 M115 65L190 49"],["CK","コーナー","M145 65L225 25"],["GK","ゴールエリア","M145 65L215 100"],["PK","ペナルティーマーク","M145 65L210 95"],["警告・退場","カードを掲げる","M145 65L150 15"],["残り5秒","手を上げ指で示す","M145 65L150 15"]];
// Keep the original signal artwork; add the missing indirect FK and countdown examples.
const gestures=el("div");gestures.className="gesture-grid";
signals.filter(([title])=>title==="間接FK"||title==="残り5秒").forEach(([title,desc,path])=>{const d=el("div");d.className="gesture-card";const artwork=svg(d,'<circle cx="130" cy="38" r="13" fill="#fff"/><rect x="115" y="52" width="30" height="45" rx="5" fill="#fff"/><path d="M122 97L115 145M138 97L145 145M115 65L103 90M145 65L150 15" stroke="#fff" stroke-width="9" stroke-linecap="round"/>'+(title==="残り5秒"?'<path d="M150 15L137 3M150 15L144 0M150 15V0M150 15L157 0M150 15L164 6" stroke="#fff" stroke-width="2.5" stroke-linecap="round"/>':''),title+"の模式図");artwork.querySelector("svg").setAttribute("viewBox","80 0 100 155");d.append(el("strong",title),el("p",desc));gestures.append(d)});cards.signals.append(gestures);
const list=["笛・時計・予備時計","コイン・カード・記録用紙・ペン","ゴール固定・ネット・ライン","ボール","両チームの先発・GK・用具","交代ゾーン","試合時間・休憩・給水時の時計","救護担当と合図","終了後の報告先","採用版・分担・セレモニー確認"];const check=cards.check,progress=el("p");check.append(el("p","前回のチェックがこの端末に残ります。試合ごとにリセットしてください。"),progress);const inputs=list.map((t,i)=>{const l=el("label"),cb=el("input");cb.type="checkbox";l.className="r8-check";l.append(cb,document.createTextNode(t));check.append(l);return cb});function count(){progress.textContent=inputs.filter(x=>x.checked).length+"/"+inputs.length+"確認済み";try{localStorage.setItem("smc-referee-check-v1",JSON.stringify(inputs.map(x=>x.checked)))}catch(_){}}try{const saved=JSON.parse(localStorage.getItem("smc-referee-check-v1")||"[]");inputs.forEach((x,i)=>x.checked=saved[i]===true)}catch(_){}inputs.forEach(x=>x.onchange=count);check.append(button("今回のチェックをリセット",()=>{inputs.forEach(x=>x.checked=false);count()}));count();
const timer=answer(cards.eight);let interval=null;cards.eight.append(button("8秒の練習を開始",()=>{clearInterval(interval);const start=Date.now();timer.textContent="保持開始 0秒";interval=setInterval(()=>{const elapsed=Math.floor((Date.now()-start)/1000);timer.textContent=elapsed>=8?"8秒到達。超過すれば相手CK。":elapsed>=3?"残り "+(8-elapsed)+" 秒（手で合図）":elapsed+"秒（計時）";if(elapsed>=8)clearInterval(interval)},100)}));cards.eight.append(button("停止・リセット",()=>{clearInterval(interval);timer.textContent="練習用"}));
questions.forEach(([q,a,id],i)=>{const d=el("details");d.append(el("summary",(i+1)+". "+q),el("p",a),button("関連する解説",()=>jump(id)));$("r8-questions").append(d)});roleFilter();
})();