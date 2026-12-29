const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),{pathToFileURL}=require('url');
(async()=>{
 const b=await chromium.launch({headless:true,executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
 fs.mkdirSync('visual-lunch',{recursive:true});
 const stub=`window.escapeHtml=function(v){var d=document.createElement("div");d.textContent=String(v??"");return d.innerHTML.replace(/"/g,"&quot;").replace(/'/g,"&#39;")};window.dbListen=function(k,cb,key,fallback){cb(fallback)};window.dbSave=function(){throw Error("保存禁止")};window.dbLoad=function(k,cb,fallback){cb(fallback)};`;
 for(const variant of ['before','after'])for(const width of [375,1280])for(const theme of ['dark','light']){
  const page=await b.newPage({viewport:{width,height:900}});
  page.on('dialog',dialog=>dialog.dismiss());
  await page.addInitScript(t=>{try{localStorage.setItem('smc-portal-theme',t)}catch(e){}},theme);
  await page.route('**/*',r=>{let u=r.request().url();if(u.endsWith('/firebase-config.js'))return r.fulfill({status:200,contentType:'application/javascript',body:stub});if(u.startsWith('file:'))return r.continue();return r.abort()});
  const root=variant==='before'?'/tmp/stage3-before':process.cwd();
  await page.goto('file://'+root+'/tournament.html',{waitUntil:'load'});
  const cssPath=require.resolve('@fontsource/noto-sans-jp/index.css'),base=pathToFileURL(path.dirname(cssPath)+'/').href;
  await page.addStyleTag({content:fs.readFileSync(cssPath,'utf8').replaceAll('./files/',base+'files/')+' body,button,input,select{font-family:"Noto Sans JP",sans-serif!important}'});
  await page.evaluate(()=>{document.getElementById('doc-youkou').classList.remove('active');document.getElementById('doc-taisen').classList.add('active');document.getElementById('t-title').value='架空のサッカー大会';document.getElementById('t-place').value='架空の会場';document.getElementById('t-date').value='2027-04-01';document.getElementById('lunch-enable').checked=true;document.getElementById('lunch-start').value='10:00';document.getElementById('lunch-min').value='30';document.querySelectorAll('[id^="t-"]').forEach(e=>{if(/^t-[0-9]+-[0-9]+$/.test(e.id))e.value='架空チーム'+e.id.slice(2)});if(!buildTaisen(true,true))throw Error('対戦表の作成に失敗');});
  await page.waitForTimeout(700);
  const result=await page.evaluate(()=>{let p=document.querySelector('#taisen-preview');let t=p.innerText;return {width:innerWidth,scroll:document.documentElement.scrollWidth,breakRows:p.querySelectorAll('.court-break-row').length,lunch:t.indexOf('昼食'),first:t.indexOf('08:30'),inputs:p.querySelectorAll('.score-input').length}});
  console.log(JSON.stringify({variant,width,theme,result}));
  if(variant==='after'&&(result.lunch<result.first||result.breakRows!==1||result.inputs===0))throw Error('昼食の位置または得点欄が不正');
  await page.locator('#taisen-preview').screenshot({path:'visual-lunch/'+variant+'-'+width+'-'+theme+'.png'});
  await page.close();
 }
 await b.close();
})().catch(e=>{console.error(e);process.exit(1)});
