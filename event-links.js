(function(global){
  "use strict";

  function installTournamentUiFixes(){
    var path=String(global.location&&global.location.pathname||"");
    if(!/(?:^|\/)tournament\.html$/.test(path)) return;

    /* 1面時、チーム自動反映の途中で出る不要なネイティブ警告だけを抑止する。 */
    var nativeAlert=global.alert;
    if(typeof nativeAlert==="function"){
      global.alert=function(message){
        var value=String(message==null?"":message);
        if(value==="チーム一覧に、チーム名が2チーム以上決まってから対戦表を作成してください。") return;
        return nativeAlert.apply(global,arguments);
      };
    }

    function compact(el,width){
      if(!el) return;
      el.style.setProperty("display","block","important");
      el.style.setProperty("width",width,"important");
      el.style.setProperty("inline-size",width,"important");
      el.style.setProperty("min-width","0","important");
      el.style.setProperty("min-inline-size","0","important");
      el.style.setProperty("max-width","100%","important");
      el.style.setProperty("max-inline-size","100%","important");
      el.style.setProperty("box-sizing","border-box","important");
      el.style.setProperty("margin-left","0","important");
      el.style.setProperty("margin-right","0","important");
      el.style.setProperty("justify-self","start","important");
    }

    function compactGuidelineFields(){
      document.querySelectorAll("#guideline-meta-list .guideline-card").forEach(function(card){
        var titleEl=card.querySelector(".guideline-card-title");
        var field=card.querySelector(".guideline-content-input");
        if(!titleEl||!field) return;
        var title=String(titleEl.textContent||"").replace(/\s+/g,"");
        if(title==="期日") compact(field,"200px");
        if(title.indexOf("開始時刻")===0) compact(field,"140px");
      });
    }

    function compactTournamentFields(){
      compact(document.getElementById("t-date"),"200px");
      compact(document.getElementById("t-start"),"140px");
      compactGuidelineFields();

      var metaList=document.getElementById("guideline-meta-list");
      if(metaList&&!metaList.dataset.compactObserver){
        metaList.dataset.compactObserver="1";
        new MutationObserver(function(){compactGuidelineFields();}).observe(metaList,{childList:true,subtree:true});
      }
    }

    function startCompactWatcher(){
      compactTournamentFields();
      global.setTimeout(compactTournamentFields,100);
      global.setTimeout(compactTournamentFields,500);
      global.setTimeout(compactTournamentFields,1200);
    }

    if(document.readyState==="loading"){
      document.addEventListener("DOMContentLoaded",startCompactWatcher,{once:true});
    }else{
      startCompactWatcher();
    }
  }

  installTournamentUiFixes();

  function text(value){ return String(value == null ? "" : value).trim(); }
  function parseIso(value){
    var match=text(value).match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if(!match) return null;
    var date=new Date(Number(match[1]),Number(match[2])-1,Number(match[3]));
    return Number.isNaN(date.getTime())?null:date;
  }
  function fiscalKey(item){
    var date=parseIso(item&&item.dateIso || item&&item.date);
    if(!date) return Number.MAX_SAFE_INTEGER;
    var month=date.getMonth()+1;
    var fiscalYear=month>=4?date.getFullYear():date.getFullYear()-1;
    var fiscalMonth=month>=4?month-4:month+8;
    return fiscalYear*10000+fiscalMonth*100+date.getDate();
  }
  function sortDates(dates){
    var now=new Date();
    var today=new Date(now.getFullYear(),now.getMonth(),now.getDate());
    return (Array.isArray(dates)?dates:[]).slice().sort(function(a,b){
      var ad=parseIso(a&&a.dateIso||a&&a.date),bd=parseIso(b&&b.dateIso||b&&b.date);
      if(!ad&&!bd)return text(a&&a.label).localeCompare(text(b&&b.label),"ja");
      if(!ad)return 1;if(!bd)return -1;
      var apast=ad<today,bpast=bd<today;
      if(apast!==bpast)return apast?1:-1;
      var diff=apast?(bd-ad):(ad-bd);
      if(diff)return diff;
      return text(a&&a.label).localeCompare(text(b&&b.label),"ja");
    });
  }
  function fromGameAdjust(value){
    return sortDates(value&&Array.isArray(value.dates)?value.dates:[]);
  }
  function queryFor(date){
    var params=new URLSearchParams();
    params.set("dateId",text(date&&date.id));
    if(text(date&&date.dateIso)) params.set("dateIso",text(date.dateIso));
    if(text(date&&date.label)) params.set("date",text(date.label));
    if(text(date&&date.tournamentName)) params.set("name",text(date.tournamentName));
    if(text(date&&date.cat)) params.set("category",text(date.cat));
    return params.toString();
  }
  function href(page,date){
    var query=queryFor(date);
    return page+(query?"?"+query:"");
  }
  function validEventId(value){return /^[A-Za-z0-9_-]{1,100}$/.test(text(value))?text(value):"";}
  function dashboardHref(dateOrId){
    var id=validEventId(typeof dateOrId==="string"?dateOrId:dateOrId&&dateOrId.id||dateOrId&&dateOrId.dateId);
    return id?"coach.html?eventId="+encodeURIComponent(id)+"#coach-match":"coach.html#coach-match";
  }
  function installTournamentBackLinks(){
    var params=new URLSearchParams(location.search),dateId=validEventId(params.get("dateId"));
    document.querySelectorAll("[data-tournament-back]").forEach(function(link){link.setAttribute("href",dashboardHref(dateId));});
  }
  function nearest(dates,now){
    var list=sortDates(dates).filter(function(item){return parseIso(item&&item.dateIso);});
    if(!list.length) return null;
    var today=now instanceof Date?new Date(now.getFullYear(),now.getMonth(),now.getDate()):new Date();
    if(!(now instanceof Date)) today=new Date(today.getFullYear(),today.getMonth(),today.getDate());
    var chronological=list.slice().sort(function(a,b){return parseIso(a.dateIso)-parseIso(b.dateIso);});
    return chronological.find(function(item){return parseIso(item.dateIso)>=today;})||chronological[chronological.length-1];
  }
  function label(date){
    return text(date&&date.label)||text(date&&date.dateIso)||"日付未設定";
  }
  function displayName(date){
    function safeName(value){
      if(value&&typeof value==="object")return text(value.name||value.title||value.label||"");
      return text(value);
    }
    var raw=safeName(date&&date.tournamentName)||safeName(date&&date.name);
    if(!raw||/^\[object object\]$/i.test(raw))return "大会名未設定";
    var match=raw.match(/^(\d{4})[.\/-](\d{1,2})[.\/-](\d{1,2})\s*(U\d{1,2})?\s*(.*)$/i);
    if(!match||!text(match[5]))return raw;
    var category=safeName(date&&date.cat)||text(match[4]);
    return text(match[5])+(category?"（"+category+"）":"");
  }
  global.SMCEventLinks={
    parseIso:parseIso,
    fiscalKey:fiscalKey,
    sortDates:sortDates,
    fromGameAdjust:fromGameAdjust,
    queryFor:queryFor,
    href:href,
    dashboardHref:dashboardHref,
    nearest:nearest,
    label:label,
    displayName:displayName
  };
  document.addEventListener("DOMContentLoaded",installTournamentBackLinks);
})(window);
