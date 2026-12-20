const fs=require('node:fs'),path=require('node:path');
const fragment=require('../docs/coach-directory-rules-fragment.json');
const directory=JSON.parse(JSON.stringify(fragment.coachPublicDirectory));
const device="root.child('smcDeviceAccess').child(auth.uid)";
const admin="auth != null && "+device+".child('admin').val() === true";
const permission=(kind,key)=>"auth != null && ("+device+".child('admin').val() === true || "+device+".child('"+kind+"').child("+key+").val() === true)";
const ordinary="$path !== 'smcDeviceAccess' && $path !== 'coachPublicDirectory'";
const publisher="auth != null && ("+device+".child('admin').val() === true || "+device+".child('publish').val() === true)";
directory.$id['.write']="("+publisher+") && ("+device+".child('admin').val() === true || (!data.exists() && newData.child('ownerUid').val() === auth.uid) || (data.child('ownerUid').val() === auth.uid && (!newData.exists() || newData.child('ownerUid').val() === auth.uid)))";
const rules={rules:{
 '.read':false,'.write':false,
 '$path':{
  '.read':"("+ordinary+") && ("+permission('read','$path')+")",
  '.write':"("+ordinary+") && ("+permission('write','$path')+")",
  '.validate':"newData.isString() ? newData.val().length < 500000 : true"
 },
 smcDeviceAccess:{
  '.read':false,'.write':false,
  '$uid':{'.read':"auth != null && auth.uid === $uid"}
 },
 coachPublicDirectory:directory
}};
if(require.main===module)fs.writeFileSync(path.join(__dirname,'../docs/rtdb-device-rules.proposed.json'),JSON.stringify(rules,null,2)+'\n');
module.exports=rules;
