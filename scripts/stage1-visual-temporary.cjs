const {chromium}=require('playwright'),fs=require('fs'),path=require('path');
(async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 const lib=process.cwd(),out=path.join(lib,'visual-output');fs.mkdirSync(out,{recursive:true});
 for(const variant of ['before','after']){
  const root=variant==='before'?'/tmp/smc-before':lib;
  for(const width of [375,1280])for(const theme of ['dark','light']){
   const page=await browser.newPage({viewport:{width,height:850}});
   await page.route('**/*',route=>{const u=route.request().url();if(u.startsWith('file:'))return route.continue();if(u.includes('html2canvas'))return route.fulfill({path:path.join(lib,'node_modules/html2canvas/dist/html2canvas.min.js'),contentType:'application/javascript'});if(u.includes('jspdf'))return route.fulfill({path:path.join(lib,'node_modules/jspdf/dist/jspdf.umd.min.js'),contentType:'application/javascript'});return route.abort();});
   await page.goto('file://'+root+'/tournament.html',{waitUntil:'load'});await page.evaluate(t=>{localStorage.setItem('smc-portal-theme',t);},theme);await page.reload({waitUntil:'load'});
   await page.evaluate(()=>{document.getElementById('y-title').value='架空チーム大会';_guidelineState.meta.forEach((x,i)=>{if(x.inputType!=='date')x.content='架空の会場・受付 '+i});_guidelineState.sections.forEach((x,i)=>{x.content=['架空の内容です。','確認用の文章 '+i].join(String.fromCharCode(10))});buildYoukou(true);});
   await page.locator('#youkou-preview').screenshot({path:out+'/'+variant+'-'+width+'-'+theme+'-youkou.png'});
   await page.evaluate(()=>{document.getElementById('doc-youkou').classList.remove('active');document.getElementById('doc-taisen').classList.add('active');document.querySelectorAll('[id^="t-"]').forEach(e=>{if(/^t-[0-9]+-[0-9]+$/.test(e.id))e.value='架空チーム'+e.id.slice(2)});document.getElementById('t-title').value='架空チーム大会';buildTaisen(true,true);});
   await page.locator('#taisen-preview').screenshot({path:out+'/'+variant+'-'+width+'-'+theme+'-taisen.png'});
   if(width===1280&&theme==='dark'){
    await page.evaluate(async()=>{await exportA4Pdf('taisen')});
    let result=await page.evaluate(async()=>{let r=await fetch(document.getElementById('pdf-download-link').href);let a=new Uint8Array(await r.arrayBuffer());let s='';for(let i=0;i<a.length;i++)s+=String.fromCharCode(a[i]);return btoa(s)});
    fs.writeFileSync(out+'/'+variant+'-taisen.pdf',Buffer.from(result,'base64'));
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
