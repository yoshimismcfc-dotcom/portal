import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import assert from 'node:assert/strict';
const props = new Map([['IG_COACH_EMAILS', 'coach@example.org']]);
const p = {getProperty:k=>props.get(k)||null,setProperty:(k,v)=>props.set(k,v),
  getProperties:()=>Object.fromEntries(props),deleteProperty:k=>props.delete(k)};
let email='coach@example.org', publishes=0;
const c = {
  PropertiesService:{getScriptProperties:()=>p},
  Session:{getActiveUser:()=>({getEmail:()=>email})},
  LockService:{getScriptLock:()=>({waitLock(){},releaseLock(){}})},
  Utilities:{getUuid:()=> '12345678-1234-1234-1234-123456789abc',
    DigestAlgorithm:{SHA_256:1},Charset:{UTF_8:1},
    computeDigest:(_,v)=>Array.from(Buffer.from(v)),base64EncodeWebSafe:v=>Buffer.from(v).toString('base64url')},
  instagramConfig_:()=>({userId:'123',origin:'https://images.example'}),
  instagramValidatePost_:()=>{},
  instagramCreateContainer_:()=> '456',
  instagramPublishContainer_:()=> {publishes++;return '789';}
};
runInNewContext(readFileSync(new URL('./Guard.gs',import.meta.url),'utf8'),c);
assert.throws(()=>c.instagramPrepareReviewedPost({}));
email='outsider@example.org';
assert.throws(()=>c.instagramPrepareReviewedPost({rightsConfirmed:true,previewConfirmed:true}));
email='coach@example.org';
const job=c.instagramPrepareReviewedPost({rightsConfirmed:true,previewConfirmed:true,imageUrl:'https://images.example/a.jpg',caption:'大会報告'});
assert.throws(()=>c.instagramConfirmReviewedPost(job.confirmationId,false));
email='outsider@example.org';
assert.throws(()=>c.instagramConfirmReviewedPost(job.confirmationId,true));
email='coach@example.org';
assert.equal(c.instagramConfirmReviewedPost(job.confirmationId,true).mediaId,'789');
assert.equal(c.instagramConfirmReviewedPost(job.confirmationId,true).alreadyPublished,true);
assert.equal(publishes,1);
const now=Date.now();
assert.throws(()=>c.instagramCheckLimits_(Array(20).fill(now-1000),now));
assert.throws(()=>c.instagramCheckLimits_(Array(100).fill(now-7200000),now));
assert.equal(c.instagramCheckLimits_([now-86400001],now).length,1);
console.log('Instagram guard tests passed');
