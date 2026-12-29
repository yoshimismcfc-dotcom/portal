const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),{pathToFileURL}=require('url'),AxeBuilder=require('@axe-core/playwright').default;
(async()=>{
 const b=await chromium.launch({headless:true,executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
 const root=process.cwd();fs.mkdirSync('visual-dashboard',{recursive:true});
 const stub=`window.escapeHtml=function(v){var d=document.createElement("div");d.textContent=String(v??"");return d.innerHTML.replace(/"/g,"&quot;").replace(/'/g,"&#39;")};window.dbListen=function(k,cb,key,fallback){var x={"game_adjust":{dates:[{id:"demo",dateIso:"2027-05-23",tournamentName:"架空サッカー大会",cat:"U12",target:4}],teams:[]},"duty_match":[],"tournament_saves":{},"tournament_match_results":{},"accounting":{tournaments:[]}};cb(Object.prototype.hasOwnProperty.call(x,k)?x[k]:fallback)};window.dbSave=function(){throw Error("保存禁止")};window.dbLoad=function(k,cb,fallback){cb(fallback)};`;
 for(const version of ['before','after'])for(const width of [375,1280])for(const theme of ['dark','light']){
  const p=await b.newPage({viewport:{width,height:900}});
  p.on('pageerror',e=>console.error('PAGEERROR',e.message));
  await p.addInitScript(t=>{try{localStorage.setItem('smc-portal-theme',t)}catch(e){}},theme);
  await p.route('**/*',r=>{let u=r.request().url();if(u.endsWith('/firebase-config.js'))return r.fulfill({status:200,contentType:'application/javascript',body:stub});if(u.startsWith('file:'))return r.continue();return r.abort()});
  const dir=version==='before'?'/tmp/smc-stage2-before':root;
  await p.goto('file://'+dir+'/coach.html#coach-match',{waitUntil:'load'});await p.waitForTimeout(500);\n  const cssPath=require.resolve('@fontsource/noto-sans-jp/index.css'),base=pathToFileURL(path.dirname(cssPath)+'/').href;let css=fs.readFileSync(cssPath,'utf8').replaceAll('./files/',base+'files/');await p.addStyleTag({content:css+'\\nbody,body button,body input,body select{font-family:\"Noto Sans JP\",sans-serif!important}'});await p.evaluate(()=>document.fonts.ready);\n  if(version==='after'){const result=await new AxeBuilder({page:p}).include('#coach-event-browser').withRules(['color-contrast']).analyze();console.log('AXE '+JSON.stringify({width,theme,violations:result.violations.map(v=>({id:v.id,nodes:v.nodes.map(n=>({target:n.target,summary:n.failureSummary}))}))}));}
  let diag=await p.evaluate(()=>({title:document.title,html:document.querySelector('#coach-event-browser')?.innerText,steps:document.querySelectorAll('.coach-flow-step').length,width:innerWidth,scroll:document.documentElement.scrollWidth,nav:getComputedStyle(document.querySelector('.coach-folder-tabs')).display}));
  console.log(JSON.stringify({version,width,theme,diag}));if(diag.steps!==5)throw Error('５つの工程を表示できません');
  if(version==='after'&&(diag.width!==diag.scroll||diag.nav!=='none'))throw Error('表示幅または分類ナビが不正');
  await p.screenshot({path:'visual-dashboard/'+version+'-'+width+'-'+theme+'.png',fullPage:true});await p.close();
 }
 await b.close();
})().catch(e=>{console.error(e);process.exitCode=1});
