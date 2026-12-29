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
 let rows=Array.from({length:30},(_,i)=>`<tr><th>${i+8}:00</th><td><div class="court-grid-match"><div class="court-grid-team"><span>架空吉見サッカーチーム${i}</span><span>架空上尾サッカーチーム${i}</span></div><div class="court-grid-score"><input class="score-input" value="2"><span>－</span><input class="score-input" value="1"></div></div></td><td><div class="court-grid-match"><div class="court-grid-team"><span>架空川越</span><span>架空桶川</span></div><div class="court-grid-score"><input class="score-input"><span>－</span><input class="score-input"></div></div></td></tr>`).join('');
 const css=fs.readFileSync('tournament-courts.css','utf8');
 await page.setContent(`<style>${styles}\n${css}</style><div id="taisen-preview"><div class="tai-sheet"><div class="tai-title">架空サッカー大会 対戦表</div><div class="court-grid-scroll" style="--court-grid-min-width:368px"><table class="court-grid"><thead><tr><th>開始</th><th>A面</th><th>B面</th></tr></thead><tbody>${rows}</tbody></table></div></div></div><div id="youkou-preview"><div class="req-sheet"><div class="req-title">架空大会 大会要項</div><div class="req-sections">${Array.from({length:30},(_,i)=>`<div class="req-section"><div class="req-num">${i+1}）開催項目</div><ul class="req-li"><li>参加する子どもたちが安全に楽しくサッカーを行います。長い内容の確認です。</li></ul></div>`).join('')}</div></div></div><button id="tai-print-btn"></button><button id="you-print-btn"></button>`);
 await page.addScriptTag({path:require.resolve('html2canvas/dist/html2canvas.min.js')});await page.addScriptTag({path:require.resolve('jspdf/dist/jspdf.umd.min.js')});
 await page.evaluate(`(()=>{`+fn+`; window.exportA4Pdf=exportA4Pdf; window.selectedScheduleOrientation=()=>"portrait";window.buildTaisen=()=>true;window.buildYoukou=()=>{};window.safePdfFilename=()=>"fixture";window.gv=()=>"fixture";window.showPdfReadyModal=async function(blob,name,label){window.result={name,label,bytes:Array.from(new Uint8Array(await blob.arrayBuffer()))}};window.alert=(s)=>{window.err=s};})()`);
 const metrics=await page.evaluate(()=>{let el=document.querySelector('.court-grid-scroll');return {viewport:innerWidth,scroll:el.scrollWidth,width:el.clientWidth,document:document.documentElement.scrollWidth}});
 console.log('mobile',metrics);if(metrics.scroll<=metrics.width)throw Error('対戦表が横にスクロールできません');if(metrics.document>metrics.viewport)throw Error('画面全体が横にはみ出しています');await page.screenshot({path:'mobile-check.png'});
 for(const kind of ['taisen','youkou']){await page.evaluate(k=>exportA4Pdf(k),kind);await page.waitForFunction(()=>window.result||window.err,{timeout:30000});const out=await page.evaluate(()=>window.result);if(!out)throw Error(await page.evaluate(()=>window.err));fs.writeFileSync(kind+'-check.pdf',Buffer.from(out.bytes));console.log(kind,out.label, out.bytes.length);if(!/全[2-9]/.test(out.label))throw Error('長い資料が複数ページになっていません');await page.evaluate(()=>{window.result=null;window.err=null});}
 await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});
