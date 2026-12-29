const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),{pathToFileURL}=require('url'),AxeBuilder=require('@axe-core/playwright').default;
(async()=>{
 const b=await chromium.launch({headless:true,executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
 const root=process.cwd();fs.mkdirSync('visual-dashboard',{recursive:true});
 const stub=`window.escapeHtml=function(v){var d=document.createElement("div");d.textContent=String(v??"");return d.innerHTML.replace(/"/g,"&quot;").replace(/'/g,"&#39;")};window.dbListen=function(k,cb,key,fallback){var x={"game_adjust":{dates:[{id:"demo",dateIso:"2027-05-23",tournamentName:"架空サッカー大会",cat:"U12",target:4},{id:"demo2",dateIso:"2027-06-13",tournamentName:"架空カップ",cat:"U9",target:3}],teams:[]},"duty_match":[],"tournament_saves":{},"tournament_match_results":{},"accounting":{tournaments:[]}};cb(Object.prototype.hasOwnProperty.call(x,k)?x[k]:fallback)};window.dbSave=function(){throw Error("保存禁止")};window.dbLoad=function(k,cb,fallback){cb(fallback)};`;
 for(const version of ['before','after'])for(const width of [375,1280])for(const theme of ['dark','light']){
  const p=await b.newPage({viewport:{width,height:900}});
  p.on('pageerror',e=>console.error('PAGEERROR',e.message));
  await p.addInitScript(t=>{try{localStorage.setItem('smc-portal-theme',t)}catch(e){}},theme);
  await p.route('**/*',r=>{let u=r.request().url();if(u.endsWith('/firebase-config.js'))return r.fulfill({status:200,contentType:'application/javascript',body:stub});if(u.startsWith('file:'))return r.continue();return r.abort()});
  const dir=version==='before'?'/tmp/smc-stage2-before':root;
  await p.goto('file://'+dir+'/coach.html#coach-match',{waitUntil:'load'});await p.waitForTimeout(500);
  const cssPath=require.resolve('@fontsource/noto-sans-jp/index.css'),base=pathToFileURL(path.dirname(cssPath)+'/').href;let css=fs.readFileSync(cssPath,'utf8').replaceAll('./files/',base+'files/');await p.addStyleTag({content:css+' body,body button,body input,body select{font-family:\"Noto Sans JP\",sans-serif!important}'});await p.waitForTimeout(800);

  let diag=await p.evaluate(()=>({title:document.title,html:document.querySelector('#coach-event-browser')?.innerText,steps:document.querySelectorAll('.coach-flow-step').length,width:innerWidth,scroll:document.documentElement.scrollWidth,nav:getComputedStyle(document.querySelector('.coach-folder-tabs')).display}));
  if(version==='after'){
    let detail=await p.evaluate(()=>{
      const root=document.querySelector('#coach-event-browser');
      const nodes=[...root.querySelectorAll('*')].filter(e=>[...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim())&&e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden');
      const fonts=[...new Set(nodes.map(e=>parseFloat(getComputedStyle(e).fontSize)))].sort((a,b)=>a-b);
      const small=nodes.filter(e=>parseFloat(getComputedStyle(e).fontSize)<14).map(e=>({text:e.textContent.trim().slice(0,30),px:getComputedStyle(e).fontSize}));
      const controls=[...root.querySelectorAll('button,a,select')].filter(e=>e.getClientRects().length&&e.getBoundingClientRect().height<44).map(e=>({text:e.textContent.trim(),height:e.getBoundingClientRect().height}));
      const radii=[...new Set([...root.querySelectorAll('*')].filter(e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden').flatMap(e=>['borderTopLeftRadius','borderTopRightRadius','borderBottomLeftRadius','borderBottomRightRadius'].map(k=>getComputedStyle(e)[k])).filter(x=>x!=='0px'))];
      return {fonts,small,controls,radii};
    });
    console.log('DETAIL '+JSON.stringify({width,theme,detail}));
    if(width===375){const checks=await p.evaluate(()=>{
      const root=document.querySelector('#coach-event-browser'),parse=s=>{let m=s.match(/[0-9.]+/g);return m?[+m[0],+m[1],+m[2],m.length>3?+m[3]:1]:[0,0,0,0]},mix=(f,b)=>f.slice(0,3).map((v,i)=>v*f[3]+b[i]*(1-f[3])),lum=c=>{let x=c.map(v=>{v/=255;return v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4)});return .2126*x[0]+.7152*x[1]+.0722*x[2]};
      return [...root.querySelectorAll('*')].filter(e=>[...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim())&&e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden').map(e=>{let chain=[],n=e,gradient=false;while(n){let c=getComputedStyle(n);chain.unshift(parse(c.backgroundColor));if(c.backgroundImage!=='none')gradient=true;if(parse(c.backgroundColor)[3]>=1)break;n=n.parentElement}let bg=chain.reduce((a,c)=>mix(c,a),[255,255,255]);let fg=mix(parse(getComputedStyle(e).color),bg),a=lum(fg),b=lum(bg);return {text:e.textContent.trim().slice(0,35),ratio:Math.round((Math.max(a,b)+.05)/(Math.min(a,b)+.05)*100)/100,gradient,color:getComputedStyle(e).color,bg:bg.map(Math.round)}})
    });console.log('LOW_CONTRAST '+JSON.stringify({theme,checked:checks.filter(x=>!x.gradient).length,untested:checks.filter(x=>x.gradient),checks:checks.filter(x=>x.ratio<4.5&&!x.gradient)}));}

  }
  if(version==='after'&&width===375&&theme==='dark'){
   const hrefs=await p.locator('.coach-flow-step').evaluateAll(es=>es.map(e=>e.getAttribute('href')));
   if(hrefs.length!==5||!hrefs[0].startsWith('game_adjust.html?')||!hrefs[1].startsWith('duty_match.html?')||!hrefs[2].startsWith('tournament.html?')||!hrefs[4].startsWith('accounting.html?'))throw Error('工程リンクの接続先が不正');
   await p.locator('#coach-event-select').selectOption('demo2');if(!(await p.locator('#coach-event-select').inputValue()).includes('demo2'))throw Error('大会を切り替えられません');
   await p.locator('#coach-event-select').selectOption('demo');
   await p.locator('[data-coach-edit-event]').click();if(!(await p.locator('#coach-event-edit-modal').evaluate(e=>e.classList.contains('open'))))throw Error('大会編集が開きません');await p.locator('#coach-event-edit-cancel').click();
   await p.locator('[data-coach-add-event]').first().click();if(!(await p.locator('#coach-event-add-modal').evaluate(e=>e.classList.contains('open'))))throw Error('大会追加が開きません');await p.locator('#coach-event-add-cancel').click();
   await p.locator('[data-coach-manage-events]').click();if(!(await p.locator('#coach-event-manage-modal').evaluate(e=>e.classList.contains('open'))))throw Error('大会整理が開きません');await p.locator('#coach-event-manage-return').click();
   console.log('INTERACTION PASS '+JSON.stringify(hrefs));
  }
  console.log(JSON.stringify({version,width,theme,diag}));if(diag.steps!==5)throw Error('５つの工程を表示できません');
  if(version==='after'&&(diag.width!==diag.scroll||diag.nav!=='none'))throw Error('表示幅または分類ナビが不正');
  await p.evaluate(()=>window.scrollTo(0,0));await p.waitForTimeout(200);
  await p.screenshot({path:'visual-dashboard/'+version+'-'+width+'-'+theme+'.png',fullPage:true});await p.close();
 }
 await b.close();
})().catch(e=>{console.error(e);process.exit(1)});
