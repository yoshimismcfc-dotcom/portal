const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const dir=require('../coach-directory.js');
test('Japanese phone display and dialing',()=>{
 for(const [raw,display] of [['０９０－１２３４－５６７８','090-1234-5678'],['+819012345678','090-1234-5678'],['tel:0481234567','048-123-4567'],['0312345678','03-1234-5678'],['0493123456','0493-12-3456'],['0120123456','0120-123-456']]){
  assert.equal(dir.formatPhone(raw),display);
  assert.match(dir.phoneUrl(raw),/^tel:0\d{9,10}$/);
 }
 assert.equal(dir.phoneUrl('javascript:alert(1)'),'');
});
test('LINE links accept only official HTTPS hosts',()=>{
 assert.ok(dir.lineUrl('https://lin.ee/example'));
 for(const url of ['javascript:alert(1)','https://lin.ee.evil.example/a','https://user@lin.ee/a','http://line.me/a'])assert.equal(dir.lineUrl(url),'');
});
test('Contact pages load shared styles and copy support',()=>{
 for(const file of ['staff.html','coach-contact.html']){
  const html=fs.readFileSync(path.join(__dirname,'..',file),'utf8');
  assert.match(html,/contact-design\.css/);assert.match(html,/contact-design\.js/);
 }
 const js=fs.readFileSync(path.join(__dirname,'..','coach-contact-public.js'),'utf8');
 assert.match(js,/copyValue/);assert.match(js,/contact-value/);
});
