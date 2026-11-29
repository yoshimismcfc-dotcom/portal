"use strict";

var tournamentCourtConfig=SMCTournamentCourts.settings(null,2);
var tournamentCourtOwner="";
var tournamentTeamBlockCount=2;
var tournamentTimeline=[];
var tournamentCourtIssues=[];
var tournamentMapTemplate;
var tournamentMapPreviewRequest=0;

function currentCourtConfig(){
  return tournamentCourtConfig;
}

function sameVenueDates(){
  var ownId=String(_activeGameAdjustDateId||"");
  if(!ownId)return [];
  var date=gv("t-date")||_activeDateMeta.dateIso;
  var ownVenue=SMCTournamentCourts.normalize(gv("t-place"));
  return _gameAdjustDates.filter(function(item){
    if(String(item.id)===ownId||!date||item.dateIso!==date)return false;
    var saved=linkedEntries(item.id,"taisen")[0];
    var otherVenue=SMCTournamentCourts.normalize(item.venue||saved?.[1].data?.["t-place"]);
    return !otherVenue||!ownVenue||otherVenue===ownVenue;
  });
}

function courtCategory(eventId){
  var date=_gameAdjustDates.find(function(item){return String(item.id)===eventId;});
  if(eventId===String(_activeGameAdjustDateId||""))return _activeDateMeta.category||date?.cat||"この大会";
  return date?.cat||"別カテゴリー";
}

function courtEditorMessage(message){
  document.getElementById("court-settings-status").textContent=message||"";
}

function renderCourtSettings(){
  var config=currentCourtConfig(), ownId=String(_activeGameAdjustDateId||"");
  var peer=document.getElementById("court-peer"), size=document.getElementById("t-courts");
  var owns=!tournamentCourtOwner||tournamentCourtOwner===ownId;
  var dates=sameVenueDates(), peerId=owns?config.peer:tournamentCourtOwner;
  var preset=document.getElementById("court-festival-preset");
  size.value=String(config.names.length);
  size.disabled=!owns;
  preset.hidden=!owns||(config.names.length!==3&&SMCTournamentCourts.normalize(courtCategory(ownId)).replace(/[-‐‑–−]/g,"")!=="u7");
  peer.replaceChildren(new Option("単独で開催",""));
  dates.forEach(function(item){peer.add(new Option([item.cat,item.tournamentName].filter(Boolean).join(" "),String(item.id)));});
  if(peerId&&!dates.some(function(item){return String(item.id)===peerId;})){
    peer.add(new Option(courtCategory(peerId),peerId));
  }
  peer.value=peerId;
  peer.disabled=!owns;
  document.getElementById("court-peer-row").hidden=!ownId||(!dates.length&&!peerId);
  var ownerLink=document.getElementById("court-owner-link");
  ownerLink.hidden=owns;
  if(!owns){
    var ownerDate=dates.find(function(item){return String(item.id)===tournamentCourtOwner;});
    ownerLink.href=SMCEventLinks.href("tournament.html",ownerDate||{id:tournamentCourtOwner})+"&view=setup";
    ownerLink.textContent=courtCategory(tournamentCourtOwner)+"の入力画面で共通のコート設定を変更";
  }
  document.getElementById("court-map-file").disabled=!owns;
  document.getElementById("court-map-mode").disabled=!owns;
  document.getElementById("court-map-mode").value=SMCTournamentCourts.safeImage(config.map)?"custom":config.map;
  var fields=document.getElementById("court-name-fields");
  fields.replaceChildren();
  config.names.forEach(function(name,index){
    var group=document.createElement("div");group.className="court-name-row";
    var label=document.createElement("label");label.textContent=(index+1)+"面目のコート名";
    var input=document.createElement("input");input.className="form-control";input.maxLength=20;input.value=name;input.disabled=!owns;
    input.addEventListener("input",function(){config.names[index]=input.value.trim();updateCourtMapPreview();});
    input.addEventListener("change",function(){refreshCourtSchedule();});
    label.append(input);group.append(label);
    if(ownId&&peerId){
      var assignment=document.createElement("label");assignment.textContent="利用カテゴリー";
      var choice=document.createElement("select");choice.className="form-control";
      choice.add(new Option("共用",""));
      choice.add(new Option(courtCategory(ownId),ownId));
      choice.add(new Option(courtCategory(peerId),peerId));
      choice.value=config.allocation[index]||"";choice.disabled=!owns;
      choice.addEventListener("change",function(){
        var previous=config.allocation[index];
        config.allocation[index]=choice.value;
        if(!canUseCourtConfig(config)){config.allocation[index]=previous;choice.value=previous;return;}
        pinCurrentCourtMatches();
        refreshCourtSchedule();
      });
      assignment.append(choice);group.append(assignment);
    }
    fields.append(group);
  });
  updateCourtMapPreview();
  updateVenueMapOption();
}

function canUseCourtConfig(next){
  var ownId=String(_activeGameAdjustDateId||"");
  if(!next.names.some(function(_,index){return !next.allocation[index]||next.allocation[index]===ownId;})){
    courtEditorMessage("この大会で使えるコートを1面以上残してください。");return false;
  }
  if(next.peer&&!next.names.some(function(_,index){return !next.allocation[index]||next.allocation[index]===next.peer;})){
    courtEditorMessage("同時開催の大会で使えるコートも1面以上残してください。");return false;
  }
  var reserved=tournamentTimeline.filter(function(match){
    return match.kind==="manual"||match.fixed||match.placement;
  });
  if(_lastTournamentSchedule){
    var named=manualMatches().map(function(match){
      return {...match,courtIndex:SMCTournamentCourts.courtIndex(match,currentCourtConfig().names)};
    });
    var placed=_lastTournamentSchedule.blocks.flatMap(function(block){
      return block.matches.filter(function(match){return match.placement;}).map(function(match){
        return {...match,courtIndex:match.placement.courtIndex};
      });
    });
    reserved=reserved.concat(named,placed);
  }
  var affected=reserved.filter(function(match){
    return !next.names[match.courtIndex]||(next.allocation[match.courtIndex]&&next.allocation[match.courtIndex]!==ownId);
  });
  if(affected.length){
    var labels=Array.from(new Set(affected.map(function(match){return match.home+" 対 "+match.away;})));
    courtEditorMessage(labels.join("、")+"を「試合一覧」で移動してから変更してください。");
    return false;
  }
  courtEditorMessage("");
  return true;
}

function pinCurrentCourtMatches(){
  if(!_lastTournamentSchedule)return;
  tournamentTimeline.filter(function(row){return row.kind==="league"&&row.fixed;}).forEach(function(row){
    var match=_lastTournamentSchedule.blocks[row.block].matches.find(function(item){return String(item.id)===String(row.id);});
    if(match&&!match.placement)match.placement={courtIndex:row.courtIndex,time:SMCTournamentCourts.clock(row.start)};
  });
}

function changeCourtCount(){
  var count=Number(gv("t-courts")),current=currentCourtConfig();
  var next=SMCTournamentCourts.settings(current,count);
  if(count<current.names.length){
    var affected=tournamentTimeline.filter(function(match){return match.courtIndex>=count;});
    if(!canUseCourtConfig(next)){document.getElementById("t-courts").value=String(current.names.length);return;}
    if(affected.length&&!confirm(affected.length+"試合のコート・開始時刻を再調整します。対戦カードと得点は引き継ぎます。続けますか？")){
      document.getElementById("t-courts").value=String(current.names.length);return;
    }
  }
  pinCurrentCourtMatches();
  tournamentCourtConfig=next;
  renderCourtSettings();
  refreshCourtSchedule();
}

function changeCourtPeer(){
  var config=currentCourtConfig(),ownId=String(_activeGameAdjustDateId||"");
  config.peer=gv("court-peer");
  config.allocation=config.allocation.map(function(eventId){return eventId===ownId||eventId===config.peer?eventId:"";});
  renderCourtSettings();
  refreshCourtSchedule();
}

function applyFestivalCourtPreset(){
  var config=currentCourtConfig(),ownId=String(_activeGameAdjustDateId||"");
  var ownCategory=SMCTournamentCourts.normalize(courtCategory(ownId)).replace(/[-‐‑–−]/g,"");
  var pairedCategory=ownCategory==="u7"?"u9":ownCategory==="u9"?"u7":"";
  var sameFestival=/吉見.*フェス/.test(_activeDateMeta.name||gv("t-title"));
  var possible=sameVenueDates().filter(function(date){
    return SMCTournamentCourts.normalize(date.cat).replace(/[-‐‑–−]/g,"")===pairedCategory&&/吉見.*フェス/.test(date.tournamentName||"");
  });
  var peer=sameFestival&&possible.length===1?String(possible[0].id):"";
  var allocation=!peer?["","",""]:ownCategory==="u7"?[peer,ownId,ownId]:[ownId,peer,peer];
  var next={names:SMCTournamentCourts.festivalNames.slice(),allocation:allocation,peer:peer,map:"fureai-v2"};
  if(!canUseCourtConfig(next))return;
  var categoryText=peer?"\nU9はA面、U7はB1面・B2面を使用します。":"";
  if(_lastTournamentSchedule&&!confirm("コートをA面・B1面・B2面に変更し、会場配置図 ver.2を選択します。"+categoryText+"\nこの変更は保存するまで他の端末には反映されません。"))return;
  pinCurrentCourtMatches();
  tournamentCourtConfig=next;
  markTournamentDirty("taisen");
  renderCourtSettings();
  refreshCourtSchedule();
}

function refreshCourtSchedule(){
  if(_lastTournamentSchedule)buildTaisen(false,true);
}

function initializeCourtEditor(data, teams, entry){
  var parsed=SMCTournamentCourts.settings(data?.courtSettings,data?.["t-courts"]||teams?.length||1);
  tournamentCourtConfig=parsed;
  tournamentCourtOwner="";
  tournamentTimeline=[];
  var eventId=String(_activeGameAdjustDateId||"");
  if(eventId){
    var owner=Object.entries(_allSaves).filter(function(pair){
      var saved=pair[1];
      if(saved?.type!=="taisen"||!saved.data?.courtSettings||String(saved.gameAdjustDateId)===eventId)return false;
      var config=SMCTournamentCourts.settings(saved.data.courtSettings);
      return config.peer===eventId&&!config.sharedFrom;
    }).sort(function(a,b){return String(b[1].savedAt).localeCompare(String(a[1].savedAt));})[0];
    if(owner&&(!parsed.peer||owner[1].savedAt>=entry?.savedAt)){
      tournamentCourtConfig=SMCTournamentCourts.settings(owner[1].data.courtSettings,owner[1].data["t-courts"]);
      tournamentCourtOwner=String(owner[1].gameAdjustDateId);
    }
  }
  document.getElementById("t-courts").value=String(tournamentCourtConfig.names.length);
  renderCourtSettings();
}

function courtPlan(blocks,manual,disabledFinals,config,eventId,data){
  return SMCTournamentCourts.plan({
    blocks:blocks,manual:manual,disabledFinals:disabledFinals,config:config,eventId:eventId,
    start:data["t-start"],length:Number(data["t-min"]),
    breakStart:data["lunch-enable"]?data["lunch-start"]:"",
    breakLength:data["lunch-enable"]?Number(data["lunch-min"])||60:0
  });
}

function savedPeerTimeline(config){
  var peerId=tournamentCourtOwner||config.peer;
  var pair=peerId&&linkedEntries(peerId,"taisen")[0];
  if(!pair)return [];
  var data=pair[1].data;
  try{
    var schedule=JSON.parse(data.optimizedSchedule||"null"),teams=JSON.parse(data.teams||"[]");
    if(!schedule?.blocks?.length)return [];
    var blocks=schedule.blocks.map(function(block,index){return {...block,teams:teams[index]||[]};});
    var peerConfig=SMCTournamentCourts.settings(data.courtSettings,data["t-courts"]);
    // 旧対戦表は面の順番を割り当てに対応させる。
    var allowed=config.names.map(function(_,index){return index;}).filter(function(index){
      return !config.allocation[index]||config.allocation[index]===peerId;
    });
    var manual=(schedule.manualMatches||[]).map(function(match){
      var index=SMCTournamentCourts.courtIndex(match,peerConfig.names);
      var target=config.names.indexOf(peerConfig.names[index]);
      return {...match,courtIndex:target>=0&&allowed.includes(target)?target:allowed[index]};
    });
    blocks.forEach(function(block){
      block.matches=block.matches.map(function(match){
        if(!match.placement)return match;
        var target=config.names.indexOf(peerConfig.names[match.placement.courtIndex]);
        return {...match,placement:{...match.placement,courtIndex:target>=0&&allowed.includes(target)?target:allowed[match.placement.courtIndex]}};
      });
    });
    var planned=courtPlan(blocks,manual,schedule.disabledFinalMatches||[],config,peerId,data);
    return planned.rows.map(function(row){return {...row,peer:true,category:courtCategory(peerId),saveId:pair[0]};});
  }catch(error){return [];}
}

function updateCourtMapPreview(){
  var image=document.getElementById("court-map-image");
  var src=SMCTournamentCourts.mapSource(currentCourtConfig());
  var preview=document.getElementById("court-map-preview");
  preview.hidden=!src;
  var request=++tournamentMapPreviewRequest;
  if(src)resolveCourtMapImage(src,currentMapMetadata()).then(function(resolved){
    if(request===tournamentMapPreviewRequest)image.src=resolved;
  }).catch(function(error){
    if(request===tournamentMapPreviewRequest)document.getElementById("court-map-hint").textContent=error.message;
  });
  else image.removeAttribute("src");
  document.getElementById("court-map-pdf").disabled=!src;
  var requirement=document.getElementById("court-map-hint");
  requirement.textContent=currentCourtConfig().map&&!src
    ?"選択した配置図とコート名が一致しません。コート名を合わせるか、対応する画像を選んでください。":"";
  updateVenueMapOption();
}
function chooseCourtMap(){
  var select=document.getElementById("court-map-mode");
  if(select.value==="custom"){
    select.value=SMCTournamentCourts.safeImage(currentCourtConfig().map)?"custom":currentCourtConfig().map;
    document.getElementById("court-map-file").click();return;
  }
  currentCourtConfig().map=select.value;
  updateCourtMapPreview();
}
async function uploadCourtMap(event){
  var input=event.target,file=input.files[0],config=currentCourtConfig();
  input.value="";
  if(!file)return;
  if(!/^image\/(jpeg|png)$/.test(file.type)||file.size>12000000){
    courtEditorMessage("12MB以下のPNGまたはJPEG画像を選んでください。");return;
  }
  var url=URL.createObjectURL(file);
  input.disabled=true;
  try{
    var image=await readCourtMapImage(url);
    var scale=Math.min(1,2000/Math.max(image.naturalWidth,image.naturalHeight));
    var canvas=document.createElement("canvas");
    canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));
    canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));
    var ctx=canvas.getContext("2d",{alpha:false});
    ctx.fillStyle="#fff";ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(image,0,0,canvas.width,canvas.height);
    var data=SMCTournamentCourts.safeImage(canvas.toDataURL("image/jpeg",.88))||
      SMCTournamentCourts.safeImage(canvas.toDataURL("image/jpeg",.65));
    if(!data)throw Error("画像を保存できるサイズに変換できませんでした。");
    if(currentCourtConfig()!==config)return;
    config.map=data;
    document.getElementById("court-map-mode").value="custom";
    markTournamentDirty("taisen");
    updateCourtMapPreview();
    courtEditorMessage("");
  }catch(error){courtEditorMessage(error.message);}
  finally{input.disabled=!!tournamentCourtOwner;URL.revokeObjectURL(url);}
}

async function resolveCourtMapImage(src,metadata){
  if(!src.endsWith("yoshimi-fureai-venue-guide-v2.svg"))return src;
  if(!tournamentMapTemplate){
    tournamentMapTemplate=fetch(src+"?v=20261130-2").then(function(response){
      if(!response.ok)throw Error("吉見フェスの配置図を読み込めませんでした。");
      return response.text();
    }).catch(function(error){tournamentMapTemplate=null;throw error;});
  }
  var svg=new DOMParser().parseFromString(await tournamentMapTemplate,"image/svg+xml");
  ["a","b1","b2"].forEach(function(id,index){
    var label=svg.getElementById("category-"+id);
    if(label){
      var category=metadata.courts[index]?.category||"";
      label.textContent=id==="b1"&&category?category+"・本部側":category;
    }
  });
  return "data:image/svg+xml;charset=utf-8,"+encodeURIComponent(new XMLSerializer().serializeToString(svg.documentElement));
}

function readCourtMapImage(src){
  return new Promise(function(resolve,reject){
    var image=new Image();
    image.onload=function(){resolve(image);};
    image.onerror=function(){reject(Error("配置図を読み込めませんでした。もう一度お試しください。"));};
    image.src=src;
  });
}
async function drawCourtMapPdfPage(pdf,src,metadata){
  var image=await readCourtMapImage(await resolveCourtMapImage(src,metadata));
  if(document.fonts?.ready)await document.fonts.ready;
  var canvas=document.createElement("canvas");
  canvas.width=2800;canvas.height=1980;
  var ctx=canvas.getContext("2d",{alpha:false});
  ctx.fillStyle="#fff";ctx.fillRect(0,0,2800,1980);
  ctx.fillStyle="#142846";
  ctx.fillRect(80,80,2640,12);
  var imageBox={x:80,y:150,width:1660,height:1740};
  var ratio=Math.min(imageBox.width/image.naturalWidth,imageBox.height/image.naturalHeight);
  var width=image.naturalWidth*ratio,height=image.naturalHeight*ratio;
  ctx.drawImage(image,imageBox.x+(imageBox.width-width)/2,imageBox.y+(imageBox.height-height)/2,width,height);
  function text(value,y,size,bold){
    ctx.font=(bold?"bold ":"")+size+"px 'Noto Sans JP', 'Yu Gothic', sans-serif";
    ctx.fillText(value,1810,y,845);
  }
  text("会場配置図",245,76,true);
  text(metadata.title||"大会",375,58,true);
  text(metadata.date||"開催日未定",480,43,false);
  text(metadata.venue||"会場未設定",565,43,false);
  text("コート・利用カテゴリー",745,43,true);
  metadata.courts.forEach(function(court,index){
    text(court.name+"　"+court.category,855+index*115,48,false);
  });
  pdf.addImage(canvas.toDataURL("image/jpeg",.96),"JPEG",0,0,297,210);
}

function currentMapMetadata(){
  var config=currentCourtConfig();
  return {
    title:gv("t-title"), date:fmtDate(gv("t-date")), venue:gv("t-place"),
    courts:config.names.map(function(name,index){
      return {name:name,category:config.allocation[index]?courtCategory(config.allocation[index]):config.peer?"共用":_activeDateMeta.category||""};
    }),
  };
}
async function exportCourtMapPdf(){
  var src=SMCTournamentCourts.mapSource(currentCourtConfig()),button=document.getElementById("court-map-pdf");
  if(!src||button.disabled)return;
  button.disabled=true;
  try{
    if(!window.jspdf?.jsPDF)throw Error("PDF作成機能が読み込まれていません。");
    var pdf=new window.jspdf.jsPDF({format:"a4",orientation:"landscape",unit:"mm",compress:true});
    var metadata=currentMapMetadata();
    await drawCourtMapPdfPage(pdf,src,metadata);
    showPdfReadyModal(pdf.output("blob"),safePdfFilename(metadata.title)+"_会場配置図_A4横.pdf","A4横・1ページ");
  }catch(error){alert(error.message);}
  finally{button.disabled=!SMCTournamentCourts.mapSource(currentCourtConfig());}
}

function courtScheduleHtml(rows,config){
  var byTime=new Map();
  rows.forEach(function(row){
    if(!byTime.has(row.start))byTime.set(row.start,[]);
    byTime.get(row.start).push(row);
  });
  var html='<div class="court-grid-scroll" tabindex="0" role="region" aria-label="コート別対戦表"><table class="court-grid"><thead><tr><th scope="col">開始</th>';
  config.names.forEach(function(name,index){
    html+='<th scope="col">'+escapeHtml(name)+(config.allocation[index]?'<small>'+escapeHtml(courtCategory(config.allocation[index]))+'</small>':'')+'</th>';
  });
  html+='</tr></thead><tbody>';
  byTime.forEach(function(games,time){
    var start=SMCTournamentCourts.clock(time);
    html+='<tr><th scope="row">'+start+'</th>';
    config.names.forEach(function(_,index){
      html+='<td>';
      games.filter(function(row){return row.courtIndex===index;}).forEach(function(row){
        if(row.peer){
          html+='<div class="court-grid-match court-grid-peer"><a href="tournament.html?saveId='+encodeURIComponent(row.saveId)+'&amp;view=results">'+
            escapeHtml(row.category+" "+row.home+" 対 "+row.away)+'</a></div>';return;
        }
        var key=row.kind==="manual"?manualMatchResultKey(row.id):matchResultKey(row.kind==="final"?"final":row.block,row.home,row.away);
        var scores=storedMatchResult(key,row.home,row.away)||{};
        var klass=row.kind==="manual"?" manual-game-row":row.kind==="final"?" final-game-row":"";
        html+='<div class="taisen-game-row court-grid-match'+klass+'" data-match-id="'+esc3(row.id)+'" data-result-key="'+esc3(key)+'" data-home="'+esc3(row.home)+'" data-away="'+esc3(row.away)+'" data-time="'+start+'" data-court="'+esc3(row.court)+'">';
        html+='<div class="court-grid-team"><span>'+escapeHtml(row.home)+'</span><span>'+escapeHtml(row.away)+'</span></div>';
        html+='<div class="court-grid-score">'+scoreInputHtml(key,"home",row.home,scores.homeScore??"")+'<span>－</span>'+scoreInputHtml(key,"away",row.away,scores.awayScore??"")+'</div>';
        if(row.note)html+='<small>'+escapeHtml(row.note)+'</small>';
        if(row.kind==="league")html+='<label class="game-fixed no-print"><input class="game-fixed-input" type="checkbox" data-block-index="'+row.block+'" data-match-id="'+esc3(row.id)+'" '+(row.fixed?'checked ':'')+'>固定</label>';
        html+='</div>';
      });
      html+='</td>';
    });
    html+='</tr>';
  });
  return html+'</tbody></table></div>';
}

function courtRankingsHtml(blocks){
  var html=rankingPdfActionsHtml();
  blocks.forEach(function(block){
    var label=blocks.length>1?block.blkLabel+" ":"";
    html+='<div class="block-hd ranking-heading" data-block-index="'+block.idx+'"><span>'+escapeHtml(label)+'順位表</span><span class="ranking-help no-print">試合結果を入力すると自動更新 <span class="ranking-empty" data-block-index="'+block.idx+'">試合結果未入力</span></span></div>';
    html+='<div class="ranking-scroll"><table class="rt"><thead><tr>'+["#","チーム名","試","勝","分","負","得","失","差","点"].map(function(heading){return '<th class="rank-th">'+heading+'</th>';}).join("")+'</tr></thead><tbody class="rank-body" data-block-index="'+block.idx+'">';
    block.teams.forEach(function(team){
      html+='<tr class="rank-row" data-team="'+esc3(team)+'"><td data-stat="rank"></td><td class="td-name">'+escapeHtml(team)+'</td>'+
        ["played","wins","draws","losses","gf","ga","gd","points"].map(function(key){return '<td data-stat="'+key+'"></td>';}).join("")+'</tr>';
    });
    html+='</tbody></table></div><div class="round-title">'+escapeHtml(label)+'総当たり表</div><div class="round-scroll"><table class="rct"><thead><tr><th class="round-th-h"></th>';
    block.teams.forEach(function(team){html+='<th class="round-th-t">'+escapeHtml(team)+'</th>';});
    html+='</tr></thead><tbody>';
    block.teams.forEach(function(home){
      html+='<tr><th class="round-th-h">'+escapeHtml(home)+'</th>';
      block.teams.forEach(function(away){
        html+=home===away?'<td class="td-self">－</td>':'<td class="td-score round-result" data-result-key="'+esc3(matchResultKey(block.idx,home,away))+'" data-row-team="'+esc3(home)+'" data-opponent="'+esc3(away)+'"></td>';
      });
      html+='</tr>';
    });
    html+='</tbody></table></div>';
  });
  return html;
}

function reorderCourtBlock(matches){
  var result=optimizeBlockMatches(matches);
  return result.matches.map(function(match){
    var previous=matches.find(function(item){return String(item.id)===String(match.id);});
    return {...previous,...match};
  });
}

function restoreLegacyParallelTournament(){
  if(tournamentCourtOwner)return false;
  var eventId=String(_activeGameAdjustDateId||"");
  var legacy=Object.values(_allSaves).find(function(record){
    return record?.type==="parallel"&&Object.values(record.categories||{}).some(function(category){return String(category.eventId)===eventId;});
  });
  if(!legacy)return false;
  var categories=Object.values(legacy.categories||{});
  var own=categories.find(function(category){return String(category.eventId)===eventId;});
  var peer=categories.find(function(category){return category.eventId&&String(category.eventId)!==eventId;});
  var names=Array.from(new Set(categories.flatMap(function(category){return Object.values(category.courts||{});})));
  if(legacy.venueMap==="fureai-v2"&&names.every(function(name){return SMCTournamentCourts.festivalNames.includes(name);})){
    names=SMCTournamentCourts.festivalNames.slice();
  }
  if(!names.length||names.length>4)return false;
  tournamentCourtConfig=SMCTournamentCourts.settings({
    names:names,
    allocation:names.map(function(name){
      var owners=categories.filter(function(category){return Object.values(category.courts||{}).includes(name);});
      return owners.length===1?owners[0].eventId:"";
    }),
    peer:peer?.eventId||"",map:legacy.venueMap
  },names.length);
  var teams=Object.values(own.teams||{}),matches=Object.values(own.matches||{});
  if(own.mode!=="generate"||teams.length<2||teams.length>16)return false;
  applyTeamValues([teams]);
  document.getElementById("t-start").value=own.start||"";
  document.getElementById("t-min").value=own.length||"";
  document.getElementById("lunch-enable").checked=!!own.breakAt;
  if(own.breakAt)document.getElementById("lunch-start").value=own.breakAt;
  if(own.breakLength)document.getElementById("lunch-min").value=own.breakLength;
  toggleLunch();
  _lastTournamentSchedule=matches.length?{
    signature:scheduleSignature(1,[{teams:teams}]),
    blocks:[{matches:matches.map(function(match){
      return {id:match.id,home:match.home,away:match.away,fixed:true,
        placement:{courtIndex:names.indexOf(match.court),time:SMCTournamentCourts.clock(match.start)}};
    })}],manualMatches:[],disabledFinalMatches:[]
  }:null;
  syncMatchResultsForContext();
  matches.forEach(function(match){
    var key=matchResultKey(0,match.home,match.away),result=own.results?.[match.id];
    if(result&&!_matchResults[key]){
      _matchResults[key]={home:match.home,away:match.away,homeScore:result.homeScore,awayScore:result.awayScore};
    }
  });
  courtEditorMessage("保存済みの進行表を読み込みました。この入力画面からコート設定と対戦表を保存できます。");
  return true;
}

function eligibleCourtOptions(){
  var config=currentCourtConfig(),ownId=String(_activeGameAdjustDateId||"");
  return config.names.map(function(name,index){return [name,index];}).filter(function(pair){
    return !config.allocation[pair[1]]||config.allocation[pair[1]]===ownId;
  }).map(function(pair){return new Option(pair[0],String(pair[1]));});
}

function proposedCourtPlacement(row,time,courtIndex){
  var start=SMCTournamentCourts.minute(time),length=Number(gv("t-min"));
  if(!Number.isFinite(start)||!Number.isInteger(length)||length<1||start+length>1440)return "開始時刻と試合枠を確認してください。";
  var config=currentCourtConfig(),court=config.names[courtIndex],ownId=String(_activeGameAdjustDateId||"");
  if(!court||(config.allocation[courtIndex]&&config.allocation[courtIndex]!==ownId))return "この大会が使用できるコートを選んでください。";
  var proposed={home:row.home,away:row.away,start:start,end:start+length,court:court};
  if(document.getElementById("lunch-enable").checked){
    var lunch=SMCTournamentCourts.minute(gv("lunch-start"));
    if(start<lunch+(Number(gv("lunch-min"))||60)&&proposed.end>lunch)return "昼食休憩と重なっています。";
  }
  var others=tournamentTimeline.filter(match=>!(match.kind===row.kind&&String(match.id)===String(row.id)&&match.block===row.block))
    .concat(savedPeerTimeline(config));
  return others.map(other=>SMCTournamentCourts.collision(proposed,other,!other.peer||SMCTournamentCourts.normalize(other.category)===SMCTournamentCourts.normalize(courtCategory(ownId)))).find(Boolean)||"";
}

function openMoveCourtMatch(kind,id,block){
  var row=tournamentTimeline.find(function(match){
    return match.kind===kind&&String(match.id)===id&&(kind!=="league"||match.block===block);
  });
  if(!row)return;
  var dialog=document.getElementById("court-move-dialog"),court=document.getElementById("court-move-select");
  var form=document.getElementById("court-move-form"),time=document.getElementById("court-move-time");
  var status=document.getElementById("court-move-status");
  document.getElementById("court-move-title").textContent=row.home+" 対 "+row.away;
  time.value=SMCTournamentCourts.clock(row.start);
  court.replaceChildren(...eligibleCourtOptions());court.value=String(row.courtIndex);
  status.textContent="";
  form.onsubmit=function(event){
    event.preventDefault();
    var courtIndex=Number(court.value),error=proposedCourtPlacement(row,time.value,courtIndex);
    if(error){status.textContent=error;return;}
    _scheduleUndo=cloneScheduleState(_lastTournamentSchedule);
    if(kind==="manual"){
      var match=manualMatches().find(item=>String(item.id)===id);
      match.time=time.value;match.courtIndex=courtIndex;match.court=currentCourtConfig().names[courtIndex];
    }else{
      var item=_lastTournamentSchedule.blocks[block].matches.find(item=>String(item.id)===id);
      item.placement={courtIndex:courtIndex,time:time.value};item.fixed=true;
    }
    dialog.close();
    markTournamentDirty("taisen");
    document.getElementById("schedule-undo").disabled=false;
    buildTaisen(false,true);
    setMatchEditorFeedback("試合を移動しました。「変更を保存」で確定します。");
  };
  dialog.showModal();
}


function changeTournamentTeamBlocks(){
  var field=document.getElementById("t-block-count"),count=Number(field.value);
  var names=captureTeamValues().flat().map(function(team){return team.trim();}).filter(Boolean);
  var protectedSchedule=_lastTournamentSchedule&&(manualMatches().length||_lastTournamentSchedule.blocks.some(function(block){
    return block.matches.some(function(match){return match.fixed||match.placement;});
  })||Object.values(_matchResults).some(function(result){return result.homeScore!==""||result.awayScore!=="";}));
  if(protectedSchedule||(count===1&&names.length>16)){
    field.value=String(tournamentTeamBlockCount);
    courtEditorMessage(protectedSchedule?"得点・固定試合・追加試合がある大会では、編成を変更できません。コート数と試合の配置は変更できます。":"1グループに登録できるチームは16チームまでです。");
    return;
  }
  if(_lastTournamentSchedule&&!confirm("対戦方式を切り替えて試合を組み直しますか？")){
    field.value=String(tournamentTeamBlockCount);return;
  }
  var split=Math.ceil(names.length/2);
  applyTeamValues(count===1?[names]:[names.slice(0,split),names.slice(split)]);
  _lastTournamentSchedule=null;_scheduleUndo=null;tournamentTimeline=[];
  document.getElementById("taisen-preview").innerHTML="";
  renderMatchEditor();
  courtEditorMessage("");
}
