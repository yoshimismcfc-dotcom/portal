import assert from "node:assert/strict";
import test from "node:test";
import {awardCounts,awardFields,awardHistory,awardId,createAwardStore,fiscalYear} from "../member-awards.mjs";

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

test("includes earlier awards in the default roster count and supports a specific fiscal year",()=>{
  const awards=[{memberId:"a",year:2025},{memberId:"b",year:2026},{memberId:"b",year:2025}];
  assert.deepEqual([...awardCounts(awards,"all")],[["a",1],["b",2]]);
  assert.deepEqual([...awardCounts(awards,"2026")],[["b",1]]);
});

test("allows shared award edits and deletes without exposing private memos",async()=>{
  const records=new Map();
  const snapshot=key=>({exists:records.has(key),data:()=>records.get(key)});
  let nextId=0;
  const db={
    collection:name=>({doc:(id=String(++nextId))=>({id,key:name+"/"+id})}),
    async runTransaction(action){
      const writes=[];
      await action({
        get:async ref=>{
          assert(!ref.key.startsWith("memberAwardNotes/"),"public operations must not read private memos");
          return snapshot(ref.key);
        },
        set:(ref,data)=>{
          if(ref.key.startsWith("memberAwardNotes/")&&records.has(ref.key))throw new Error("メモの編集権限が必要です。");
          writes.push(()=>records.set(ref.key,data));
        },
        delete:ref=>writes.push(()=>records.delete(ref.key)),
      });
      writes.forEach(write=>write());
    }
  };
  let time=0;
  const store=createAwardStore(db,()=>++time),other=createAwardStore(db,()=>++time);
  const {record}=awardFields("member_a",{title:"優秀選手賞",date:"2026-12-05"});
  const key=await awardId(record);
  await store.save(record,"共有しないメモ");
  const id=records.get("memberAwardKeys/"+key).awardId;
  const entry=()=>({...records.get("memberAwards/"+id),id});
  const before=entry();
  assert.equal(records.get("memberAwardNotes/"+id).memo,"共有しないメモ");
  assert(!("memo" in before));
  await assert.rejects(()=>other.save(record,""),/登録済み/);

  const renamed={...record,title:"敢闘賞"};
  await other.save(renamed,undefined,before);
  const newKey=await awardId(renamed);
  assert.equal(entry().title,"敢闘賞");
  assert.equal(records.get("memberAwardKeys/"+newKey).awardId,id);
  assert.equal(records.get("memberAwardNotes/"+id).memo,"共有しないメモ");
  assert(!records.has("memberAwardKeys/"+key));
  await assert.rejects(()=>store.save(renamed,undefined,before),/別の端末/);
  await assert.rejects(()=>store.remove(before),/別の端末/);
  await assert.rejects(()=>store.save(renamed,"変更不可",entry()),/メモの編集権限/);
  await assert.rejects(()=>other.save(renamed,""),/登録済み/);

  await store.remove(entry());
  assert.equal(records.size,0);
  await other.save(renamed,"");
  const registeredAgain=records.get("memberAwardKeys/"+newKey).awardId;
  assert(!records.has("memberAwardNotes/"+registeredAgain));
  await other.remove({...records.get("memberAwards/"+registeredAgain),id:registeredAgain});
  assert.equal(records.size,0);
});
