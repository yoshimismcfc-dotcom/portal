export function fiscalYear(date) {
  const [year,month]=date.split("-").map(Number);
  return year-Number(month<4);
}

export function awardFields(memberId,input) {
  const title=String(input.title||"").trim(),event=String(input.event||"").trim();
  const date=String(input.date||""),memo=String(input.memo||"").trim();
  const year=date?fiscalYear(date):Number(input.year);
  if(!memberId||!title||title.length>80||event.length>120||memo.length>240||
    !Number.isInteger(year)||year<1900||year>2200){
    throw new Error("賞の名前と受賞年度を確認してください。");
  }
  if(date&&(!/^\d{4}-\d{2}-\d{2}$/.test(date)||Number.isNaN(Date.parse(date))||
    new Date(date).toISOString().slice(0,10)!==date)){
    throw new Error("受賞日を確認してください。");
  }
  return {record:{memberId,title,event,date,year},memo};
}

export function awardCounts(records,year) {
  const counts=new Map();
  for(const row of records){
    if(year==="all"||row.year===Number(year)){
      counts.set(row.memberId,(counts.get(row.memberId)||0)+1);
    }
  }
  return counts;
}

export function awardHistory(records,memberId) {
  return records.filter(row=>row.memberId===memberId).sort((a,b)=>
    b.year-a.year||b.date.localeCompare(a.date)||a.title.localeCompare(b.title,"ja"));
}

export async function awardId(record) {
  const normalize=value=>value.normalize("NFKC").replace(/\s+/g,"").toLowerCase();
  const key=JSON.stringify([record.memberId,record.year,record.date,normalize(record.event),normalize(record.title)]);
  const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(key));
  return Array.from(new Uint8Array(digest),value=>value.toString(16).padStart(2,"0")).join("");
}

function sameVersion(current,previous) {
  if(!current.exists)return false;
  const value=current.data();
  return value.revision===previous.revision&&
    (value.updatedAt?.isEqual?.(previous.updatedAt)??value.updatedAt===previous.updatedAt);
}

export function createAwardStore(db,stamp) {
  const awards=db.collection("memberAwards"),notes=db.collection("memberAwardNotes");
  const keys=db.collection("memberAwardKeys");
  return {
    listen(next,error){return awards.onSnapshot(snapshot=>next(snapshot.docs.map(doc=>({...doc.data(),id:doc.id}))),error);},
    async canEdit(uid){return (await db.collection("memberAwardEditors").doc(uid).get()).data()?.enabled===true;},
    async getMemo(id){return (await notes.doc(id).get()).data()?.memo||"";},
    async save(record,memo,previous){
      const key=await awardId(record);
      const target=previous?awards.doc(previous.id):awards.doc();
      const index=keys.doc(key);
      await db.runTransaction(async tx=>{
        const current=previous&&await tx.get(target);
        if(previous&&!sameVersion(current,previous))throw new Error("別の端末で更新されています。履歴を開き直してください。");
        const keyChanged=!previous||previous.key!==key;
        if(keyChanged&&(await tx.get(index)).exists)throw new Error("同じ団員・日付・大会・賞の記録が登録済みです。履歴を確認してください。");
        tx.set(target,{...record,key,revision:previous?previous.revision+1:1,updatedAt:stamp()});
        if(keyChanged){
          tx.set(index,{awardId:target.id});
          if(previous)tx.delete(keys.doc(previous.key));
        }
        if(memo)tx.set(notes.doc(target.id),{memo,updatedAt:stamp()});
        else if(previous&&memo==="")tx.delete(notes.doc(target.id));
      });
    },
    async remove(row){
      const ref=awards.doc(row.id);
      await db.runTransaction(async tx=>{
        const current=await tx.get(ref);
        if(!sameVersion(current,row))throw new Error("別の端末で更新されています。履歴を開き直してください。");
        tx.delete(ref);
        tx.delete(keys.doc(row.key));
        tx.delete(notes.doc(row.id));
      });
    }
  };
}
