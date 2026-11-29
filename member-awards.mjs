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
  return {
    listen(next,error){return awards.onSnapshot(snapshot=>next(snapshot.docs.map(doc=>({...doc.data(),id:doc.id}))),error);},
    async canEdit(uid){return (await db.collection("memberAwardEditors").doc(uid).get()).data()?.enabled===true;},
    async getMemo(id){return (await notes.doc(id).get()).data()?.memo||"";},
    async save(record,memo,previous){
      const id=await awardId(record),target=awards.doc(id),original=previous&&awards.doc(previous.id);
      await db.runTransaction(async tx=>{
        const current=await tx.get(target);
        if(current.exists&&(!previous||previous.id!==id))throw new Error("同じ団員・日付・大会・賞の記録が登録済みです。履歴を確認してください。");
        const old=original&&(previous.id===id?current:await tx.get(original));
        if(original&&!sameVersion(old,previous))throw new Error("別の端末で更新されています。履歴を開き直してください。");
        tx.set(target,{...record,revision:current.exists?current.data().revision+1:1,updatedAt:stamp()});
        if(memo)tx.set(notes.doc(id),{memo,updatedAt:stamp()});
        else if(original&&previous.id===id)tx.delete(notes.doc(id));
        if(original&&previous.id!==id){
          tx.delete(original);
          tx.delete(notes.doc(previous.id));
        }
      });
    },
    async remove(row){
      const ref=awards.doc(row.id);
      await db.runTransaction(async tx=>{
        const current=await tx.get(ref);
        if(!sameVersion(current,row))throw new Error("別の端末で更新されています。履歴を開き直してください。");
        tx.delete(ref);
        tx.delete(notes.doc(row.id));
      });
    }
  };
}
