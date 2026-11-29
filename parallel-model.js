(function(root){
  "use strict";
  const normalize=value=>String(value||"").normalize("NFKC").trim().replace(/\s+/g,"").toLowerCase();
  const list=value=>Object.values(value||{});
  const ageCategory=value=>normalize(value).replace(/[-‐‑–−ー]/g,"");
  function u7Preset(selected,compatible,teams){
    if(ageCategory(selected.cat)!=="u7")return null;
    const u9Events=compatible.filter(item=>ageCategory(item.cat)==="u9"&&/吉見.*フェス/.test(item.tournamentName||""));
    const u9=/吉見.*フェス/.test(selected.tournamentName||"")&&u9Events.length===1?u9Events[0]:null;
    const categories=[{id:"c2",name:"U7",eventId:String(selected.id),mode:"generate",courts:["B1面","B2面"],teams}];
    if(u9)categories.unshift({id:"c1",name:"U9",eventId:String(u9.id),mode:"saved",courts:["A面"]});
    return {venueMap:"fureai-v2",categories};
  }
  function minutes(value){
    const match=/^(\d{1,2}):([0-5]\d)$/.exec(String(value||""));
    return match&&Number(match[1])<24?60*Number(match[1])+Number(match[2]):NaN;
  }
  function clock(value){
    return String(Math.floor(value/60)).padStart(2,"0")+":"+String(value%60).padStart(2,"0");
  }
  function duration(value){
    const number=Number(value);
    return Number.isInteger(number)&&number>0&&number<=180?number:NaN;
  }
  function afterBreak(start,length,breakAt,breakLength){
    return Number.isFinite(breakAt)&&breakLength&&start<breakAt+breakLength&&start+length>breakAt
      ?breakAt+breakLength:start;
  }
  function sourceMatches(entry,courts){
    const data=entry.data||{};
    const source=JSON.parse(data.optimizedSchedule||"null");
    if(!source||!Array.isArray(source.blocks)||!source.blocks.length)throw Error("対戦表を作成して保存してください。");
    const length=duration(data["t-min"]), start=minutes(data["t-start"]);
    if(!Number.isFinite(length)||!Number.isFinite(start)||courts.length!==source.blocks.length){
      throw Error("保存済み対戦表の開始時刻・試合枠・コート数を確認してください。");
    }
    const breakAt=data["lunch-enable"]===true?minutes(data["lunch-start"]):NaN;
    const breakLength=duration(data["lunch-min"])||60;
    const matches=[];
    let time=start;
    const total=Math.max(...source.blocks.map(block=>list(block.matches).length));
    for(let index=0;index<total;index++){
      time=afterBreak(time,length,breakAt,breakLength);
      source.blocks.forEach((block,court)=>{
        const match=list(block.matches)[index];
        if(match)matches.push({id:"league_"+court+"_"+match.id,home:match.home,away:match.away,court:courts[court],start:time,end:time+length});
      });
      time+=length;
    }
    if(courts.length===2){
      [4,3,2,1].forEach((rank,index)=>{
        if(list(source.disabledFinalMatches).includes(index))return;
        const start=time+Math.floor(index/2)*length;
        matches.push({id:"final_"+rank,home:"A"+rank+"位",away:"B"+rank+"位",court:courts[index%2],start,end:start+length});
      });
    }
    list(source.manualMatches).forEach(match=>{
      const start=minutes(match.time);
      const court=/^B/.test(match.court)?courts[1]:courts[0];
      matches.push({id:"manual_"+match.id,home:match.home,away:match.away,court,start,end:start+length});
    });
    return matches;
  }
  function roundRobin(category,scheduler){
    const length=duration(category.length), start=minutes(category.start);
    const teams=list(category.teams),courts=list(category.courts);
    const breakAt=minutes(category.breakAt),breakLength=duration(category.breakLength);
    if(teams.length<2||teams.length>16||new Set(teams.map(normalize)).size!==teams.length||
      !Number.isFinite(start)||!Number.isFinite(length)||!courts.length||
      (category.breakAt&&(!Number.isFinite(breakAt)||!breakLength))){
      throw Error("チーム名（2〜16チーム、重複なし）とコート・開始時刻・試合枠・休憩を確認してください。");
    }
    const pending=scheduler.createRoundRobin(teams);
    const matches=[];
    let time=start;
    while(pending.length){
      time=afterBreak(time,length,breakAt,breakLength);
      const used=new Set();
      for(const court of courts){
        const next=pending.findIndex(match=>!used.has(match.home)&&!used.has(match.away));
        if(next<0)break;
        const [match]=pending.splice(next,1);
        used.add(match.home);used.add(match.away);
        matches.push({id:match.id,home:match.home,away:match.away,court,start:time,end:time+length});
      }
      time+=length;
    }
    return matches;
  }
  function conflicts(matches){
    const messages=new Set();
    for(const [index,a] of matches.entries()){
      if(!a.court||!a.home||!a.away||!Number.isFinite(a.start)||!Number.isFinite(a.end)||a.end<=a.start||a.end>=1440){
        messages.add(a.category+"の試合の時刻・コート・チームを確認してください。");
        continue;
      }
      for(const b of matches.slice(index+1)){
        if(!(a.start<b.end&&b.start<a.end))continue;
        const period=clock(Math.max(a.start,b.start))+"〜"+clock(Math.min(a.end,b.end));
        if(normalize(a.court)===normalize(b.court))messages.add(a.court+"の"+period+"に試合が重なっています。");
        if(normalize(a.category)!==normalize(b.category))continue;
        for(const team of [a.home,a.away]){
          if([b.home,b.away].some(value=>normalize(value)===normalize(team)))messages.add(a.category+"の"+team+"が"+period+"に重複しています。");
        }
      }
    }
    return Array.from(messages);
  }
  const model={normalize,list,minutes,clock,sourceMatches,roundRobin,conflicts,u7Preset};
  if(typeof module==="object"&&module.exports)module.exports=model;
  else root.SMCParallelTournament=model;
})(globalThis);
