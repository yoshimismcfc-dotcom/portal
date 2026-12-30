const { chromium }=require('playwright');
const fs=require('fs');
(async()=>{
 const html=fs.readFileSync('tournament.html','utf8');
 const styles=[...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map(x=>x[1]).join('\n');
 const fn=html.match(/async function exportA4Pdf\(kind\)\{[\s\S]*?\n\}/)[0];
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 const page=await browser.newPage({viewport:{width:375,height:800},deviceScaleFactor:1});
 page.on('pageerror',e=>console.log('PAGE ERROR',e.message));
 await page.route('**/*',route=>route.abort());
 let rows=Array.from({length:30},(_,i)=>`<tr><th>${i+8}:00</th><td><div class="court-grid-match"><div class="court-grid-team"><span>架空吉見SMCフットボールクラブ長いチーム名${i}</span><span>架空上尾サッカークラブ長いチーム名${i}</span></div><div class="court-grid-score"><input class="score-input" value="2"><span>－</span><input class="score-input" value="1"></div></div></td><td><div class="court-grid-match"><div class="court-grid-team"><span>架空川越</span><span>架空桶川</span></div><div class="court-grid-score"><input class="score-input"><span>－</span><input class="score-input"></div></div></td></tr>`).join('');
 const blocks=Array.from({length:2},(_,b)=>`<div class="block-hd">第${b+1}ブロック 順位表</div><div class="ranking-scroll"><table class="rt"><thead><tr><th class="rank-th">順位</th><th class="rank-th">チーム名</th><th class="rank-th">勝点</th></tr></thead><tbody>${Array.from({length:8},(_,i)=>`<tr><td>${i+1}</td><td>架空ブロック${b+1}の長いチーム名${i+1}</td><td>${8-i}</td></tr>`).join('')}</tbody></table></div><div class="round-title">第${b+1}ブロック 総当たり表</div>`).join('');
 const css=fs.readFileSync('tournament-courts.css','utf8');
 const coachUrl='https://yoshimismcfc-dotcom.github.io/portal/coach-contact.html';
 const qrData='data:image/svg+xml,'+encodeURIComponent(fs.readFileSync('assets/coach-contact-qr.svg','utf8'));
 await page.setContent(`<style>${styles}\n${css}</style><div id="taisen-preview"><div class="tai-sheet"><div class="tai-title">架空サッカー大会 対戦表</div><div class="court-grid-scroll" style="--court-grid-min-width:368px"><table class="court-grid"><thead><tr><th>開始</th><th>A面</th><th>B面</th></tr></thead><tbody>${rows}</tbody></table></div>${blocks}</div></div><div id="youkou-preview"><div class="req-sheet"><div class="req-title">架空大会 大会要項</div><div class="req-summary-title">大会の要点</div><table class="req-info"><tbody><tr><th>問い合わせ</th><td><a class="req-coach-contact-link" href="${coachUrl}"><span>各コーチの連絡先 ${coachUrl}</span><img src="${qrData}" width="76" height="76" alt="連絡先QR"></a></td></tr></tbody></table><div class="req-sections">${Array.from({length:30},(_,i)=>`<div class="req-section"><div class="req-num">${i+1}）開催項目</div><ul class="req-li"><li>参加する子どもたちが安全に楽しくサッカーを行います。長い内容の確認です。</li></ul></div>`).join('')}</div></div></div><button id="tai-print-btn"></button><button id="you-print-btn"></button>`);
 const modalMarkup=html.slice(html.indexOf('<!-- 保存モーダル -->'),html.indexOf('<!-- 読込モーダル -->'));
 if(!modalMarkup.includes('id="modal-save" hidden'))throw Error('保存ダイアログの初期非表示が欠けています');
 await page.evaluate(markup=>document.body.insertAdjacentHTML('beforeend',markup),modalMarkup);
 const modalStyles=await page.$eval('#modal-save',el=>({closed:getComputedStyle(el).display,close:getComputedStyle(el.querySelector('.modal-close')).display}));
 if(modalStyles.closed!=='none'||modalStyles.close!=='flex')throw Error('ダイアログのCSSが途中で破損しています: '+JSON.stringify(modalStyles));
 await page.$eval('#modal-save',el=>{el.hidden=false;el.classList.add('open')});
 const openedModal=await page.$eval('#modal-save',el=>({display:getComputedStyle(el).display,position:getComputedStyle(el).position}));
 if(openedModal.display!=='grid'||openedModal.position!=='fixed')throw Error('ダイアログが画面上に開けません: '+JSON.stringify(openedModal));
 await page.$eval('#modal-save',el=>{el.hidden=true;el.classList.remove('open')});
 const guidelineColumns=await page.$eval('.req-sections',el=>getComputedStyle(el).gridTemplateColumns.split(/\s+/).filter(Boolean).length);
 if(guidelineColumns!==1)throw Error('大会要項の項目が左右2列で並んでいます');
 const qrReady=await page.$eval('.req-coach-contact-link img',img=>img.complete&&img.naturalWidth>0);
 if(!qrReady)throw Error('QRコード画像を読み込めませんでした');
 await page.addScriptTag({path:require.resolve('html2canvas/dist/html2canvas.min.js')});await page.addScriptTag({path:require.resolve('jspdf/dist/jspdf.umd.min.js')});
 await page.evaluate(()=>{const original=CanvasRenderingContext2D.prototype.drawImage;window.__repeatedCourtHeaders=0;CanvasRenderingContext2D.prototype.drawImage=function(...args){if(args.length===9&&args[0] instanceof HTMLCanvasElement&&args[0].width>1000&&args[2]>0&&args[4]<120&&args[6]===0&&args[8]<120)window.__repeatedCourtHeaders++;return original.apply(this,args)}});
 await page.evaluate(`(()=>{`+fn+`; window.exportA4Pdf=exportA4Pdf; window.selectedScheduleOrientation=()=>"portrait";window.buildTaisen=()=>true;window.buildYoukou=()=>{};window.safePdfFilename=()=>"fixture";window.gv=()=>"fixture";window.showPdfReadyModal=async function(blob,name,label){window.result={name,label,bytes:Array.from(new Uint8Array(await blob.arrayBuffer()))}};window.alert=(s)=>{window.err=s};})()`);
 const metrics=await page.evaluate(()=>{let el=document.querySelector('.court-grid-scroll');return {viewport:innerWidth,scroll:el.scrollWidth,width:el.clientWidth,document:document.documentElement.scrollWidth}});
 console.log('mobile',metrics);if(metrics.scroll<=metrics.width)throw Error('対戦表が横にスクロールできません');if(metrics.document>metrics.viewport)throw Error('画面全体が横にはみ出しています');await page.screenshot({path:'mobile-check.png'});
 for(const kind of ['taisen','youkou']){await page.evaluate(k=>exportA4Pdf(k),kind);await page.waitForFunction(()=>window.result||window.err,{timeout:30000});const out=await page.evaluate(()=>({result:window.result,headers:window.__repeatedCourtHeaders}));if(!out.result)throw Error(await page.evaluate(()=>window.err));fs.writeFileSync(kind+'-check.pdf',Buffer.from(out.result.bytes));console.log(kind,out.result.label,out.result.bytes.length);if(!/全[2-9]/.test(out.result.label))throw Error('長い資料が複数ページになっていません');if(kind==='taisen'&&out.headers<1)throw Error('2ページ目以降のコート見出しがPDFに反映されていません');if(kind==='youkou'&&!Buffer.from(out.result.bytes).toString('latin1').includes(coachUrl))throw Error('要項PDFの連絡先ハイパーリンクがありません');if(kind==='youkou'){const images=require('child_process').execFileSync('pdfimages',['-list','youkou-check.pdf'],{encoding:'utf8'});if(!/\b448\s+448\b/.test(images))throw Error('要項PDFに高解像度のQRが貼られていません: '+images);}await page.evaluate(()=>{window.result=null;window.err=null;window.__repeatedCourtHeaders=0});}
 const commonCss=fs.readFileSync('common.css','utf8');
 const guidelineFixture='<main id="doc-youkou"><div class="guideline-card-list">'+['競技規則・ユニフォーム','雨天時','問い合わせ'].map(title=>'<article class="guideline-card"><div class="guideline-card-summary"><div><div class="guideline-card-title">'+title+'</div></div><button class="guideline-edit-toggle">項目設定</button></div><div class="guideline-quick-input"><textarea class="form-control">例文をここに記入します。</textarea></div></article>').join('')+'</div></main>';
 await page.setContent('<style>'+commonCss+'\n'+styles+'</style>'+guidelineFixture);
 for(const width of [375,320]){
   await page.setViewportSize({width,height:800});
   const layout=await page.evaluate(()=>({viewport:innerWidth,page:document.documentElement.scrollWidth,cards:[...document.querySelectorAll('.guideline-card')].map(card=>({card:card.getBoundingClientRect().width,title:card.querySelector('.guideline-card-title').getBoundingClientRect().width,button:card.querySelector('.guideline-edit-toggle').getBoundingClientRect().width,textarea:card.querySelector('textarea').getBoundingClientRect().width}))}));
   console.log('guideline mobile',width,layout);
   if(layout.page>layout.viewport||layout.cards.some(c=>c.title<125||c.button<80||c.textarea<c.card-24))throw Error('大会要項の見出しが縦書きになるか画面外にはみ出しています: '+JSON.stringify(layout));
 }
 await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});

