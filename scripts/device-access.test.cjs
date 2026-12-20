const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const rules=require('./generate-device-rules.cjs').rules;
test('generated rules match the checked-in proposal',()=>{
 assert.deepEqual(require('../docs/rtdb-device-rules.proposed.json'),{rules});
});
test('root is private and access grants cannot be edited by clients',()=>{
 assert.equal(rules['.read'],false);assert.equal(rules['.write'],false);
 assert.equal(rules.smcDeviceAccess['.write'],false);
 assert.match(rules.smcDeviceAccess.$uid['.read'],/auth.uid === \$uid/);
 for(const op of ['.read','.write']){
  const expr=rules.$path[op];
  assert.match(expr,/\$path !== 'smcDeviceAccess'/);
  assert.match(expr,/\$path !== 'coachPublicDirectory'/);
  assert.match(expr,/auth != null/);
 }
});
test('public directory is readable and publication requires an approved device',()=>{
 assert.equal(rules.coachPublicDirectory['.read'],true);
 assert.match(rules.coachPublicDirectory.$id['.write'],/child\('publish'\)/);
 assert.match(rules.coachPublicDirectory.$id['.write'],/ownerUid/);
});
test('browser scripts parse',()=>{
 for(const file of ['firebase-config.js','smc-private-access.js','device-access.js'])
  new vm.Script(fs.readFileSync(require('node:path').join(__dirname,'..',file),'utf8'),{filename:file});
});
