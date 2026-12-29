const fs=require('node:fs');
const vm=require('node:vm');
const assert=require('node:assert/strict');
const source=fs.readFileSync('tournament.html','utf8');
const exportSource=source.match(/async function exportA4Pdf\(kind\)\{[\s\S]*?\n\}/)[0];

async function test(kind,height){
  const pages=[], slices=[],draws=[];
  const sheet={scrollHeight:height,scrollWidth:794,classList:{add(){},remove(){}},getBoundingClientRect(){return {top:0}},querySelector(selector){if(kind!=="taisen")return null;if(selector===".court-grid")return {getBoundingClientRect(){return {top:10,bottom:height}}};if(selector===".court-grid thead")return {getBoundingClientRect(){return {top:10,bottom:30,height:20}}};return null},querySelectorAll(){return Array.from({length:Math.ceil(height/100)},(_,i)=>({getBoundingClientRect(){return {top:i*100,bottom:Math.min(height,(i+1)*100-10)}}}));}};
  const doc={querySelector(){return sheet},querySelectorAll(){return []},getElementById(){return null},fonts:{ready:Promise.resolve()},createElement(){return {getContext(){return {fillRect(){},drawImage(...a){draws.push(a);if(!(a[2]===20&&a[4]===40&&a[6]===0&&a[8]===40))slices.push([a[2],a[4]])}}},toDataURL(){return 'image'}}}};
  class Pdf{constructor(){this.internal={pageSize:{getWidth:()=>210,getHeight:()=>297}};pages.push([])} addPage(){pages.push([])} addImage(...args){pages.at(-1).push(args)} getNumberOfPages(){return pages.length} output(){return {}}}
  let result,error;
  const ctx={document:doc,window:{html2canvas:async()=>({width:1588,height:height*2,toDataURL(){return 'image'}}),jspdf:{jsPDF:Pdf}},requestAnimationFrame:f=>f(),selectedScheduleOrientation:()=>"portrait",buildTaisen:()=>true,buildYoukou(){},gv:()=>"fixture",safePdfFilename:()=>"fixture",showPdfReadyModal:(_blob,_name,label)=>{result=label},alert:e=>{error=e},guidelineVenueMapSelection(){return null}};
  await vm.runInNewContext('('+exportSource+')',ctx)(kind);
  assert.equal(error,undefined);
  assert.ok(result.includes(String(pages.length)));
  if(height>1500){assert.ok(pages.length>1,'long documents must not be scaled to one page');assert.ok(slices.length>1);assert.equal(slices.reduce((n,s)=>n+s[1],0),height*2,'all canvas rows are included');}
  else assert.equal(pages.length,1);
  if(kind==="taisen"&&height>1500)assert.ok(draws.some(a=>a[2]===20&&a[4]===40&&a[6]===0&&a[8]===40),"repeat the court heading at the top of later schedule pages");
}
(async()=>{for(const kind of ['taisen','youkou']){await test(kind,900);await test(kind,2800)}console.log('PDF pagination tests passed')})().catch(e=>{console.error(e);process.exit(1)});
