import assert from "node:assert/strict";
import test from "node:test";
import {awardFields,awardHistory,awardId,createAwardStore,fiscalYear} from "../member-awards.mjs";

test("sorts history and uses the Japanese fiscal year, including dates unknown",async()=>{
  assert.equal(fiscalYear("2027-03-31"),2026);
  assert.equal(fiscalYear("2027-04-01"),2027);
  assert.equal(awardFields("member_a",{title:"優秀選手賞",date:"2026-12-05",year:2027}).record.year,2026);
  assert.equal(awardFields("member_a",{title:"優秀選手賞",year:"2025"}).record.year,2025);
  assert.throws(()=>awardFields("member_a",{title:"優秀選手賞",date:"2027-02-29"}),/受賞日/);
  assert.throws(()=>awardFields("member_a",{title:" ",year:"2026"}),/賞の名前/);
  const make=(id,date,year)=>awardFields(id,{title:"優秀選手賞",date,year}).record;
  assert.deepEqual(awardHistory([make("a","2026-03-31"),make("a","",2026),make("a","2026-12-05"),make("b","2026-12-06")],"a")
    .map(row=>row.date),["2026-12-05","","2026-03-31"]);
  assert.equal(await awardId(awardFields("a",{title:"ＭＶＰ",event:"テスト 大会",year:2026}).record),
    await awardId(awardFields("a",{title:"mvp",event:"テスト大会",year:2026}).record));
});

test("keeps one cloud record per award and rejects stale changes across clients",async()=>{
  const records=new Map();
  const snapshot=key=>({exists:records.has(key),data:()=>records.get(key)});
  let editor=false;
  const db={
    collection:name=>({doc:id=>({key:name+"/"+id})}),
    async runTransaction(action){
      const writes=[];
      await action({
        get:async ref=>snapshot(ref.key),
        set:(ref,data)=>{
          if(!editor&&records.has(ref.key))throw new Error("編集権限が必要です。");
          writes.push(()=>records.set(ref.key,data));
        },
        delete:ref=>{
          if(!editor)throw new Error("編集権限が必要です。");
          writes.push(()=>records.delete(ref.key));
        },
      });
      writes.forEach(write=>write());
    }
  };
  let time=0;
  const store=createAwardStore(db,()=>++time),other=createAwardStore(db,()=>++time);
  const {record}=awardFields("member_a",{title:"優秀選手賞",date:"2026-12-05"});
  const id=await awardId(record);
  await store.save(record,"共有しないメモ");
  assert.equal(records.get("memberAwardNotes/"+id).memo,"共有しないメモ");
  assert(!("memo" in records.get("memberAwards/"+id)));
  await assert.rejects(()=>other.save(record,""),/登録済み/);
  const before={...records.get("memberAwards/"+id),id};
  await assert.rejects(()=>other.save(record,"更新",before),/編集権限/);
  await assert.rejects(()=>store.remove(before),/編集権限/);
  const noMemo={...record,title:"努力賞"};
  await store.save(noMemo,"");
  const noMemoId=await awardId(noMemo);
  assert(records.has("memberAwards/"+noMemoId));
  assert(!records.has("memberAwardNotes/"+noMemoId));
  editor=true;
  await store.remove({...records.get("memberAwards/"+noMemoId),id:noMemoId});
  await other.save(record,"更新",before);
  await assert.rejects(()=>store.remove(before),/別の端末/);
  const current={...records.get("memberAwards/"+id),id};
  const renamed={...record,title:"敢闘賞"};
  await store.save(renamed,"更新",current);
  assert(!records.has("memberAwards/"+id));
  assert(!records.has("memberAwardNotes/"+id));
  const newId=await awardId(renamed);
  await store.remove({...records.get("memberAwards/"+newId),id:newId});
  assert.equal(records.size,0);
});
