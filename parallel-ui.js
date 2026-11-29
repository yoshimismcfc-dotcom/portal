(function(){
  "use strict";
  const model=window.SMCParallelTournament;
  const keyPrefix="parallel_";
  const mapUrl="assets/yoshimi-fureai-venue-guide-v2.svg";
  const el=(tag,content)=>Object.assign(document.createElement(tag),content===undefined?{}:{textContent:content});
  function add(parent,tag,content){const item=el(tag,content);parent.append(item);return item;}
  function button(parent,label,action){
    const item=add(parent,"button",label);item.type="button";item.className="btn btn-outline";
    item.addEventListener("click",action);return item;
  }
  function link(parent,label,href){
    const item=add(parent,"a",label);item.href=href;item.className="btn btn-outline";return item;
  }
  function field(parent,label,type,value){
    const wrap=add(parent,"label",label);
    const input=add(wrap,type==="textarea"?"textarea":"input");
    if(type!=="textarea")input.type=type;
    input.value=value??"";
    return input;
  }
  function select(parent,label,options,value){
    const wrap=add(parent,"label",label), input=add(wrap,"select");
    input.replaceChildren(...options.map(([id,name])=>new Option(name,id)));
    input.value=value||options[0]?.[0]||"";
    return input;
  }
  function sourceFor(eventId,saves){
    return Object.entries(saves).filter(([,row])=>row?.type==="taisen"&&String(row.gameAdjustDateId)===String(eventId))
      .sort((a,b)=>String(b[1].savedAt||"").localeCompare(String(a[1].savedAt||"")))[0];
  }
  const teamsValue=value=>String(value||"").split(/\r?\n/).map(line=>line.trim()).filter(Boolean);
  const courtsValue=value=>String(value||"").split(/[,、]/).map(court=>court.trim()).filter(Boolean);
  const copy=value=>JSON.parse(JSON.stringify(value));
  function groupFor(eventId,saves){
    return Object.entries(saves).find(([,row])=>row?.type==="parallel"&&model.list(row.categories).some(cat=>String(cat.eventId)===String(eventId)));
  }
  function liveMatches(group,saves){
    const warnings=[],matches=[];
    for(const cat of model.list(group.categories)){
      const source=cat.eventId&&sourceFor(cat.eventId,saves);
      if(cat.mode==="saved"&&!source){warnings.push(cat.name+"の対戦表がまだ保存されていません。");continue;}
      if(cat.mode==="generate"&&!model.list(cat.matches).length){warnings.push(cat.name+"は開始時刻と試合枠を設定すると、対戦表を作成できます。");continue;}
      try{
        const rows=cat.mode==="saved"?model.sourceMatches(source[1],model.list(cat.courts)):model.list(cat.matches);
        matches.push(...rows.map(row=>({...row,category:cat.name,categoryId:cat.id,saveId:cat.mode==="saved"?source[0]:""})));
      }catch(error){warnings.push(cat.name+"："+error.message);}
    }
    return {matches,warnings};
  }
  async function persist(key,group,revision){
    const base=window.FIREBASE_CONFIG?.databaseURL;
    if(!base)throw Error("クラウドの保存先を確認できませんでした。");
    const url=base+"/tournament_saves/"+encodeURIComponent(key)+".json";
    const pending={...group,type:"parallel",revision:revision+1,savedAt:new Date().toISOString()};
    const conflict="別の端末で更新されています。設定を開き直して最新の内容を確認してください。";
    const controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),8000);
    function check(response){
      if(response.status===401||response.status===403)throw Error("クラウドへのアクセス権限がありません（"+response.status+"）。");
      if(!response.ok)throw Error("クラウドとの通信に失敗しました（"+response.status+"）。もう一度お試しください。");
    }
    try{
      const read=await fetch(url,{headers:{"X-Firebase-ETag":"true"},cache:"no-store",signal:controller.signal});
      check(read);
      const current=await read.json(),etag=read.headers.get("ETag");
      if((current?.revision||0)!==revision)throw Error(conflict);
      if(!etag)throw Error("クラウド上の更新状態を確認できませんでした。");
      const response=await fetch(url,{method:"PUT",headers:{"Content-Type":"application/json","If-Match":etag},
        body:JSON.stringify(pending),signal:controller.signal});
      if(response.status===412)throw Error(conflict);
      check(response);
      return pending;
    }catch(error){
      if(error.name==="AbortError"||error instanceof TypeError)throw Error("クラウド保存を確認できませんでした。通信状況と進行表の最新内容を確認してください。");
      throw error;
    }finally{clearTimeout(timer);}
  }
  function printBoard(group,table){
    const frame=window.open("","_blank");
    if(!frame){alert("印刷画面を開けませんでした。ポップアップを許可してください。");return;}
    frame.opener=null;
    frame.document.title=group.title+" 進行表";
    const style=frame.document.createElement("style");
    style.textContent="@page{size:A4 landscape;margin:10mm}body{font:14px sans-serif}table{border-collapse:collapse;width:100%}th,td{border:1px solid #bbb;padding:7px}tr{break-inside:avoid}a,button{color:#000;text-decoration:none}button{border:none;background:none;text-align:left}small{display:block}h1{margin-bottom:.2em}";
    frame.document.head.append(style);
    frame.document.body.append(el("h1",group.title),el("p",[group.date,group.venue].join("　")),table.cloneNode(true));
    frame.focus();frame.print();
  }
  function scoreDialog(group,match,key,saves,onSaved){
    const category=model.list(group.categories).find(cat=>cat.id===match.categoryId);
    const result=category.results?.[match.id]||{};
    const dialog=el("dialog");dialog.className="parallel-dialog";
    add(dialog,"h2",category.name+" "+match.home+" 対 "+match.away);
    const form=add(dialog,"form");
    const home=field(form,match.home+"の得点","number",result.homeScore);
    const away=field(form,match.away+"の得点","number",result.awayScore);
    for(const input of [home,away]){input.min="0";input.max="999";input.required=true;}
    const status=add(form,"p");status.setAttribute("role","status");
    const save=add(form,"button","得点を保存");save.className="btn btn-primary";
    const close=button(form,"閉じる",()=>dialog.close());
    form.onsubmit=async event=>{
      event.preventDefault();save.disabled=true;close.disabled=true;status.textContent="クラウドに保存しています…";
      try{
        const next=copy(group),target=model.list(next.categories).find(cat=>cat.id===match.categoryId);
        target.results={...target.results,[match.id]:{homeScore:Number(home.value),awayScore:Number(away.value)}};
        saves[key]=await persist(key,next,group.revision||0);dialog.close();onSaved();
      }catch(error){status.textContent=error.message;save.disabled=false;close.disabled=false;}
    };
    dialog.addEventListener("cancel",event=>{if(save.disabled)event.preventDefault();});
    dialog.addEventListener("close",()=>dialog.remove(),{once:true});document.body.append(dialog);dialog.showModal();
  }
  function board(root,key,group,saves,edit,cloudConfirmed){
    root.replaceChildren();
    add(root,"h3","全体の進行表");
    add(root,"p",[group.title,group.date,group.venue].filter(Boolean).join(" ・ "));
    const saveStatus=add(root,"p",cloudConfirmed?"☁️ クラウド保存済み":"端末に残っている進行表を表示中。クラウドの最新内容は未確認です。");
    saveStatus.setAttribute("role","status");
    const categories=model.list(group.categories), menu=add(root,"div");menu.className="parallel-actions";
    const filter=select(menu,"カテゴリー",[["all","すべて"],...categories.map(c=>[c.id,c.name])],"all");
    button(menu,"進行表を設定",()=>edit(group,key));
    if(group.venueMap==="fureai-v2"){
      const map=link(menu,"会場配置図 ver.2",mapUrl);map.target="_blank";map.rel="noopener";
    }
    const panel=add(root,"div");
    const print=button(menu,"印刷・PDF",()=>{const table=panel.querySelector("table");if(table)printBoard(group,table);});
    function render(){
      panel.replaceChildren();
      const {matches,warnings}=liveMatches(group,saves);
      for(const issue of warnings.concat(model.conflicts(matches)))add(panel,"p",issue).className="parallel-warning";
      const shown=matches.filter(match=>filter.value==="all"||match.categoryId===filter.value);
      print.disabled=!shown.length;
      if(!shown.length){add(panel,"p","表示できる試合はまだありません。");return;}
      const courts=Array.from(new Set(categories.flatMap(cat=>model.list(cat.courts))));
      const startTimes=Array.from(new Set(shown.map(match=>match.start))).sort((a,b)=>a-b);
      const scroll=add(panel,"div");scroll.className="parallel-scroll";scroll.tabIndex=0;
      const table=add(scroll,"table"), head=add(add(table,"thead"),"tr");
      for(const name of ["開始",...courts])add(head,"th",name).scope="col";
      const body=add(table,"tbody");
      for(const start of startTimes){
        const row=add(body,"tr");add(row,"th",model.clock(start)).scope="row";
        for(const court of courts){
          const cell=add(row,"td");
          const games=shown.filter(match=>match.start===start&&model.normalize(match.court)===model.normalize(court));
          for(const match of games){
            const label=match.category+" "+match.home+" 対 "+match.away;
            const existing=match.saveId?link(cell,label,"tournament.html?saveId="+encodeURIComponent(match.saveId)+"&view=results")
              :button(cell,label,()=>scoreDialog(group,match,key,saves,()=>board(root,key,saves[key],saves,edit,true)));
            existing.classList.add("parallel-match");
            add(cell,"small",model.clock(match.start)+"〜"+model.clock(match.end));
          }
        }
      }
      for(const category of categories.filter(cat=>cat.mode==="generate"&&model.list(cat.matches).length&&(filter.value==="all"||filter.value===cat.id))){
        const details=add(panel,"details");add(details,"summary",category.name+"の順位表");
        const table=add(details,"table"), row=add(add(table,"thead"),"tr");
        for(const label of ["順位","チーム","試合","得失点差","勝点"])add(row,"th",label).scope="col";
        const body=add(table,"tbody");
        const standings=window.SMCTournamentScheduler.calculateStandings(model.list(category.teams),model.list(category.matches),category.results||{});
        for(const standing of standings){
          const row=add(body,"tr");
          for(const value of [standing.rank||"—",standing.team,standing.played,standing.goalDifference,standing.points])add(row,"td",String(value));
        }
      }
    }
    filter.addEventListener("change",render);render();
  }
  function setup(root,{selected,dates,saves,venue,confirmedTeams,cloudConfirmed}){
    const slot=add(root,"section");slot.className="parallel-panel";
    const compatible=dates.filter(item=>item.dateIso===selected.dateIso&&
      (venue(item)===venue(selected)||venue(item)==="会場未設定"||venue(selected)==="会場未設定"));
    const key=keyPrefix+String(selected.id);
    const existing=groupFor(selected.id,saves);
    const preset=model.u7Preset(selected,compatible.filter(item=>!groupFor(item.id,saves)),confirmedTeams);
    const fresh=()=>({title:selected.tournamentName||"大会",date:selected.dateIso,venue:venue(selected),venueMap:"",
      categories:[{id:"c1",name:selected.cat,eventId:String(selected.id),mode:"saved",courts:["A面"]}]});
    function edit(initial,saveKey){
      const draft=copy(initial),dialog=el("dialog");dialog.className="parallel-dialog";
      add(dialog,"h2","全体の進行表を設定");
      const form=add(dialog,"form");
      const title=field(form,"進行表の名前","text",draft.title);title.required=true;title.maxLength=100;
      const map=select(form,"会場配置図",[["none","なし"],["fureai-v2","吉見ふれあい広場 ver.2（A・B1・B2面）"]],draft.venueMap||"none");
      const cards=add(form,"div");
      const editors=[];
      const status=add(form,"p");status.setAttribute("role","status");
      function addCategory(category){
        const card=add(cards,"fieldset");add(card,"legend","カテゴリー");
        const source=select(card,"アプリに登録済みの大会",[["new","大会を指定しない"],...compatible.map(item=>[String(item.id),(item.cat||"")+" "+(item.tournamentName||"")])],category.eventId||"new");
        const name=field(card,"カテゴリー名","text",category.name);name.required=true;name.maxLength=50;
        const courts=field(card,"コート名（複数ある場合は「、」で区切る）","text",model.list(category.courts).join("、"));courts.required=true;courts.maxLength=100;
        const mode=select(card,"対戦表",[["saved","保存済みの対戦表を使う"],["generate","総当たりを作る"]],category.mode||"saved");
        const settings=add(card,"div");
        const teams=field(settings,"チーム名（1行に1チーム）","textarea",model.list(category.teams).join("\n"));
        const start=field(settings,"開始時刻","time",category.start);
        const length=field(settings,"1試合の枠（分）","number",category.length||"");
        length.min="1";length.max="180";
        const breakAt=field(settings,"休憩の開始時刻（任意）","time",category.breakAt);
        const breakLength=field(settings,"休憩時間（分）","number",category.breakLength||"");breakLength.min="1";breakLength.max="180";
        const adjustments=add(settings,"details");add(adjustments,"summary","試合ごとの時刻・コートを調整");
        const overrides=add(adjustments,"div");
        function updateMode(){
          settings.hidden=mode.value!=="generate";
          for(const input of [teams,start,length,breakAt,breakLength])input.disabled=settings.hidden;
        }
        mode.onchange=updateMode;updateMode();
        source.onchange=()=>{
          const item=compatible.find(value=>String(value.id)===source.value);
          if(!item)return;
          name.value=item.cat||"";
          const latest=sourceFor(source.value,saves);
          if(latest){
            courts.value=Number(latest[1].data?.["t-courts"])===2?"A面、B面":"A面";
            mode.value="saved";updateMode();
          }
        };
        const editor={category,card,source,name,courts,mode,teams,start,length,breakAt,breakLength,overrides:[]};
        function read(){
          return {id:category.id,eventId:source.value==="new"?"":source.value,name:name.value.trim(),courts:courtsValue(courts.value),
            mode:mode.value,teams:teamsValue(teams.value),start:start.value,length:Number(length.value),breakAt:breakAt.value,breakLength:Number(breakLength.value)};
        }
        editor.read=read;
        function addOverrides(rows){
          editor.overrides=[];overrides.replaceChildren();
          for(const row of rows){
            const line=add(overrides,"div");
            add(line,"strong",row.home+" 対 "+row.away);
            const time=field(line,"開始時刻","time",model.clock(row.start));
            const court=select(line,"コート",read().courts.map(name=>[name,name]),row.court);
            editor.overrides.push({row,time,court});
          }
        }
        button(settings,"この条件で試合を組む",()=>{
          try{addOverrides(model.roundRobin(read(),window.SMCTournamentScheduler));adjustments.open=true;status.textContent="";}
          catch(error){status.textContent=error.message;}
        });
        if(model.list(category.matches).length)addOverrides(model.list(category.matches));
        for(const input of [teams,start,length,breakAt,breakLength,courts])input.addEventListener("input",()=>{editor.overrides=[];overrides.replaceChildren();});
        button(card,"このカテゴリーを外す",()=>{editors.splice(editors.indexOf(editor),1);card.remove();});
        editors.push(editor);
      }
      model.list(draft.categories).forEach(addCategory);
      button(form,"＋ カテゴリーを追加",()=>addCategory({id:"c"+Date.now().toString(36)+editors.length,courts:[],mode:"generate"}));
      add(form,"p","開始時刻と試合枠が未定の場合は、空欄のままコート設定を保存できます。");
      const save=add(form,"button","☁️ クラウドに保存");save.className="btn btn-primary";
      const close=button(form,"閉じる",()=>dialog.close());
      form.onsubmit=async event=>{
        event.preventDefault();save.disabled=true;close.disabled=true;status.textContent="";
        try{
          const categories=editors.map(editor=>{
            const cat=editor.read();
            if(!cat.name||!cat.courts.length||new Set(cat.courts.map(model.normalize)).size!==cat.courts.length)throw Error("カテゴリー名とコート名を確認してください。");
            if(cat.mode==="saved"){
              if(!cat.eventId)throw Error(cat.name+"の対戦表を読み込む大会を指定してください。");
              return cat;
            }
            if(!cat.start&&!cat.length&&!cat.breakAt&&!cat.breakLength)return cat;
            const rows=model.roundRobin(cat,window.SMCTournamentScheduler);
            cat.matches=rows.map(row=>{
              const override=editor.overrides.find(item=>item.row.id===row.id&&item.row.home===row.home&&item.row.away===row.away);
              if(!override)return row;
              const start=model.minutes(override.time.value);
              return {...row,court:override.court.value,start,end:start+cat.length};
            });
            const before=model.list(editor.category.matches);
            cat.results=Object.fromEntries(Object.entries(editor.category.results||{}).filter(([id])=>
              cat.matches.some(row=>row.id===id&&before.some(old=>old.id===id&&old.home===row.home&&old.away===row.away))));
            return cat;
          });
          const name=title.value.trim();
          if(!name||!categories.length)throw Error("進行表の名前を入力し、カテゴリーを登録してください。");
          if(new Set(categories.map(cat=>model.normalize(cat.name))).size!==categories.length)throw Error("カテゴリー名が重複しています。");
          if(!categories.some(cat=>cat.eventId===String(selected.id)))throw Error("現在の大会をいずれかのカテゴリーに指定してください。");
          const linked=categories.map(cat=>cat.eventId).filter(Boolean);
          if(new Set(linked).size!==linked.length)throw Error("同じ大会は1回だけ指定できます。");
          if(linked.some(id=>{const group=groupFor(id,saves);return group&&group[0]!==saveKey;}))throw Error("別の全体進行表に含まれている大会があります。");
          const next={...draft,title:name,venueMap:map.value,categories};
          const {matches}=liveMatches(next,saves),issues=model.conflicts(matches);
          if(issues.length)throw Error(issues.join("\n"));
          status.textContent="クラウドに保存しています…";
          saves[saveKey]=await persist(saveKey,next,draft.revision||0);
          dialog.close();board(slot,saveKey,saves[saveKey],saves,edit,true);
        }catch(error){status.textContent=error.message;}
        finally{save.disabled=false;close.disabled=false;}
      };
      dialog.addEventListener("cancel",event=>{if(save.disabled)event.preventDefault();});
      dialog.addEventListener("close",()=>dialog.remove(),{once:true});document.body.append(dialog);dialog.showModal();
    }
    if(existing){board(slot,existing[0],existing[1],saves,edit,cloudConfirmed);return;}
    button(slot,"＋ カテゴリーを追加",()=>edit(fresh(),key));
    if(preset){
      button(slot,"吉見フェスの3面設定を使う",()=>edit({...fresh(),...preset},key));
      const map=link(slot,"会場配置図 ver.2",mapUrl);map.target="_blank";map.rel="noopener";
    }
  }
  window.SMCParallelDashboard={setup};
})();
