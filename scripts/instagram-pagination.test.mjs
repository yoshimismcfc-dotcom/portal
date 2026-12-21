import test from 'node:test';
import assert from 'node:assert/strict';
import {collectInstagramPages} from '../instagram-feed/pagination.mjs';
test('collects all pages in order',async()=>{
 const seen=[];
 const posts=await collectInstagramPages(async cursor=>{
  seen.push(cursor);
  return cursor?{data:[2]}:{data:[1],paging:{next:'next',cursors:{after:'a'}}};
 });
 assert.deepEqual(seen,['','a']);assert.deepEqual(posts,[1,2]);
});
test('rejects incomplete or looping pagination',async()=>{
 await assert.rejects(collectInstagramPages(async()=>({data:[],paging:{next:'next'}})),/cursor/);
 await assert.rejects(collectInstagramPages(async()=>({data:[],paging:{next:'next',cursors:{after:'a'}}})),/cursor/);
 await assert.rejects(collectInstagramPages(async()=>({data:[],paging:{next:'next',cursors:{after:'a'}}}),1),/limit/);
 await assert.rejects(collectInstagramPages(async()=>({error:true})),/page/);
});
