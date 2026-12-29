const {chromium}=require('playwright'),fs=require('fs'),path=require('path');
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
 const lib=process.cwd(),out=path.join(lib,'visual-output');fs.mkdirSync(out,{recursive:true});
 for(const variant of ['before','after']){
  const root=variant==='before'?'/tmp/smc-before':lib;
  for(const width of [375,1280])for(const theme of ['dark','light']){
   const page=await browser.newPage({viewport:{width,height:850}});page.on('dialog',dialog=>dialog.accept());
   await page.route('**/*',route=>{const u=route.request().url();if(u.startsWith('file:'))return route.continue();if(u.includes('html2canvas'))return route.fulfill({path:path.join(lib,'node_modules/html2canvas/dist/html2canvas.min.js'),contentType:'application/javascript'});if(u.includes('jspdf'))return route.fulfill({path:path.join(lib,'node_modules/jspdf/dist/jspdf.umd.min.js'),contentType:'application/javascript'});return route.abort();});
   await page.goto('file://'+root+'/tournament.html',{waitUntil:'load'});await page.evaluate(t=>{localStorage.setItem('smc-portal-theme',t);},theme);await page.reload({waitUntil:'load'});
   await page.evaluate(()=>{document.getElementById('y-title').value='架空チーム大会';_guidelineState.meta.forEach((x,i)=>{if(x.inputType!=='date')x.content='架空の会場・受付 '+i});_guidelineState.sections.forEach((x,i)=>{x.content=['架空の内容です。','確認用の文章 '+i].join(String.fromCharCode(10))});buildYoukou(true);});
   await page.locator('#youkou-preview').screenshot({path:out+'/'+variant+'-'+width+'-'+theme+'-youkou.png'});
   await page.evaluate(()=>{document.getElementById('doc-youkou').classList.remove('active');document.getElementById('doc-taisen').classList.add('active');document.querySelectorAll('[id^="t-"]').forEach(e=>{if(/^t-[0-9]+-[0-9]+$/.test(e.id))e.value='架空チーム'+e.id.slice(2)});document.getElementById('t-title').value='架空チーム大会';buildTaisen(true,true);});
   await page.locator('#taisen-preview').screenshot({path:out+'/'+variant+'-'+width+'-'+theme+'-taisen.png'});\n   if(variant==='after'){const dims=await page.evaluate(()=>({width:innerWidth,scroll:document.documentElement.scrollWidth}));console.log('layout '+JSON.stringify({width,theme,dims}));if(dims.scroll>dims.width)throw Error('横はみ出し '+JSON.stringify(dims));}
   if(width===1280&&theme==='dark'){
    await page.evaluate(async()=>{await exportA4Pdf('taisen')});
    let result=await page.evaluate(async()=>{let r=await fetch(document.getElementById('pdf-download-link').href);let a=new Uint8Array(await r.arrayBuffer());let s='';for(let i=0;i<a.length;i++)s+=String.fromCharCode(a[i]);return btoa(s)});
    fs.writeFileSync(out+'/'+variant+'-taisen.pdf',Buffer.from(result,'base64'));

    if(variant==='after'){
      for(const scenario of [{blocks:1,n:4,lunch:false},{blocks:1,n:4,lunch:true},{blocks:2,n:4,lunch:false},{blocks:2,n:4,lunch:true},{blocks:2,n:6,lunch:true},{blocks:2,n:8,lunch:true}]){
        const actual=await page.evaluate(({blocks,n,lunch})=>{document.getElementById('t-block-count').value=String(blocks);changeTournamentTeamBlocks();document.getElementById('t-min').value='15';document.getElementById('lunch-enable').checked=lunch;document.getElementById('lunch-start').value='08:45';document.getElementById('lunch-min').value='45';document.getElementById('closing-start').value='';for(let b=0;b<blocks;b++){document.getElementById('cnt-'+b).value=String(n);updateNames(b);for(let j=0;j<n;j++)document.getElementById('t-'+b+'-'+j).value='架空チーム'+b+'-'+j;}buildTaisen(true,true);let x=document.querySelector('.ceremony-closing .ceremony-time');return {blocks:tournamentTeamBlockCount,expected:SMCTournamentCourts.clock(Math.max(...tournamentTimeline.map(r=>r.end))),display:x?.textContent,final:tournamentTimeline.some(r=>r.kind==='final'),count:tournamentTimeline.length}},scenario);
        if(actual.blocks!==scenario.blocks||!actual.count||!actual.display?.startsWith(actual.expected)||(scenario.blocks===2&&!actual.final)||(scenario.blocks===1&&actual.final))throw Error('時刻の不一致 '+JSON.stringify({scenario,actual}));
        const manual=await page.evaluate(()=>{document.getElementById('closing-start').value='17:45';buildTaisen(true,true);return document.querySelector('.ceremony-closing .ceremony-time')?.textContent});
        if(!manual?.startsWith('17:45'))throw Error('手入力の時刻が優先されていません '+manual);
        await page.evaluate(()=>{document.getElementById('closing-start').value='';buildTaisen(true,true)});
        await page.evaluate(async()=>{closePdfReadyModal();await exportA4Pdf('taisen')});
        let encoded=await page.evaluate(async()=>{let r=await fetch(document.getElementById('pdf-download-link').href);let a=new Uint8Array(await r.arrayBuffer());let s='';for(let i=0;i<a.length;i++)s+=String.fromCharCode(a[i]);return btoa(s)});
        fs.writeFileSync(out+'/after-'+scenario.blocks+'block-'+scenario.n+'teams-'+(scenario.lunch?'lunch':'nolunch')+'.pdf',Buffer.from(encoded,'base64'));
        console.log('scenario '+JSON.stringify({scenario,actual,manual}));
      }
    }
    await page.evaluate(()=>{closePdfReadyModal();document.getElementById('doc-taisen').classList.remove('active');document.getElementById('doc-youkou').classList.add('active');});
    await page.evaluate(async()=>{await exportA4Pdf('youkou')});
    let res=await page.evaluate(async()=>{let r=await fetch(document.getElementById('pdf-download-link').href);let a=new Uint8Array(await r.arrayBuffer());let s='';for(let i=0;i<a.length;i++)s+=String.fromCharCode(a[i]);return btoa(s)});
    fs.writeFileSync(out+'/'+variant+'-youkou.pdf',Buffer.from(res,'base64'));
   }
   await page.goto('file://'+root+'/accounting.html',{waitUntil:'load'});
   await page.evaluate(()=>{let note=document.querySelector('.input-note');document.body.innerHTML='';document.body.appendChild(note);document.body.style.padding='20px';});await page.screenshot({path:out+'/'+variant+'-'+width+'-'+theme+'-accounting.png'});
   await page.close();
  }
 }
 await browser.close();
})().catch(e=>{console.error(e);process.exitCode=1});
