(function(root, factory){
  "use strict";
  var api = factory();
  if(typeof module === "object" && module.exports) module.exports = api;
  if(root) root.SMCCalendarAttendance = api;
})(typeof window !== "undefined" ? window : globalThis, function(){
  "use strict";

  function text(value){
    return String(value == null ? "" : value).trim();
  }

  function decodeCalendarText(value){
    return text(value)
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/&amp;/gi, "&")
      .replace(/&#38;/gi, "&");
  }

  var PLAYER_GRADES = ["6年", "5年", "4年", "3年", "2年", "1年", "年長"];

  function plainDescription(value){
    return decodeCalendarText(value)
      .replace(/<\/(?:p|div|li)>/gi, "\n")
      .replace(/<[^>]*>/g, "");
  }

  function descriptionLinks(value){
    var textWithLinks = String(value || "").replace(
      /<a\b[^>]*?\s+href\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))[^>]*>([\s\S]*?)<\/a\s*>/gi,
      function(tag, doubleQuoted, singleQuoted, unquoted, label){
        var href = decodeCalendarText(doubleQuoted || singleQuoted || unquoted);
        try {
          var url = new URL(href);
          if (!["https:", "http:"].includes(url.protocol) || url.username || url.password) return label;
          return plainDescription(label) === href ? href : label + " " + href;
        } catch(error){ return label; }
      }
    );
    var source = plainDescription(textWithLinks);
    var parts = [], start = 0;
    var matches = source.matchAll(/\bhttps?:\/\/[^\s<>"'、。！？【】「」『』]+/gi);
    for (var match of matches) {
      var candidate = match[0].replace(/[.,;:!?）］｝]+$/, "");
      while (candidate.endsWith(")") && candidate.split(")").length > candidate.split("(").length) {
        candidate = candidate.slice(0,-1);
      }
      try {
        var url = new URL(candidate);
        if (url.username || url.password) continue;
        if (match.index > start) parts.push({text:source.slice(start,match.index)});
        parts.push({text:candidate,href:url.href});
        start = match.index + candidate.length;
      } catch(error){}
    }
    if(start < source.length) parts.push({text:source.slice(start)});
    return parts;
  }

  function parseTargetGrades(value){
    var source = text(value).normalize("NFKC").replace(/\s+/g, "")
      .replace(/^女子(?:のみ|限定)?[:：]?|(?:の)?女子(?:のみ|限定)?$/g, "");
    if (/^(全学年|全団員|全員)$/.test(source)) return PLAYER_GRADES.slice();
    var grades = new Set();
    for (var part of source.split(/[・•･、,/＋+]/)) {
      var range = part.match(/^([1-6])(?:年(?:生)?)?[~〜～\-–—]([1-6])年(?:生)?$/);
      if (range) {
        var min = Math.min(Number(range[1]), Number(range[2]));
        var max = Math.max(Number(range[1]), Number(range[2]));
        for (var grade = min; grade <= max; grade++) grades.add(grade + "年");
        continue;
      }
      var single = part.match(/^([1-6])年(?:生)?(以下|以上)?$/);
      if (single) {
        var number = Number(single[1]);
        if (single[2] === "以下") grades.add("年長");
        for (var candidate = 1; candidate <= 6; candidate++) {
          if (single[2] === "以下" ? candidate <= number :
              single[2] === "以上" ? candidate >= number : candidate === number) grades.add(candidate + "年");
        }
      } else if (part === "年長") {
        grades.add(part);
      } else {
        return null;
      }
    }
    return PLAYER_GRADES.filter(function(grade){ return grades.has(grade); });
  }

  function targetField(description){
    return plainDescription(description).match(/(?:^|\n)\s*(?:【対象(?:学年)?】|対象(?:学年)?\s*[:：])\s*([^\n【]+)/)?.[1] || "";
  }

  // Explicit structured scope from the admin form takes precedence; legacy titles still work.
  function participantScope(description){
    var fields=Array.from(plainDescription(description).normalize("NFKC").matchAll(/(?:^|\n)\s*【参加対象】\s*([^\n【]+)/g));
    if(fields.length!==1)return "";
    var value=fields[0][1].trim();
    return value==="女子のみ"?"girls":value==="男女共通"?"all":"";
  }

  function girlsOnly(description, title){
    var scope=participantScope(description);
    if(scope)return scope==="girls";
    function includesGirls(value){
      return /女子/.test(value) &&
        !/男女|女子\s*(?:も|可|歓迎|混合)|男子\s*[・、/+＋と]\s*女子|女子\s*[・、/+＋と](?:\s*男子)/.test(value);
    }
    var field=targetField(description).normalize("NFKC");
    var name=text(title).normalize("NFKC");
    if(/女子|男子|男女/.test(field))return includesGirls(field);
    return includesGirls(name);
  }

  function targetGrades(description, title){
    var field=targetField(description);
    if(participantScope(description))return parseTargetGrades(field);
    if (field) {
      var explicit=parseTargetGrades(field);
      if(explicit || !/^女子(?:のみ|限定)?$/.test(field.normalize("NFKC").trim()))return explicit;
    }
    var name = text(title).normalize("NFKC");
    var label = name.match(/【対象(?:学年)?】\s*([^【]+)/);
    if (label) return parseTargetGrades(label[1]);
    var parts = name.matchAll(/\(([^()]*)\)/g);
    for (var part of parts) {
      var grades = parseTargetGrades(part[1]);
      if (grades) return grades;
    }
    var leading = name.match(/^(?:U(?:[7-9]|1[0-2])\s*)?([1-6](?:年(?:生)?)?\s*[~〜～–—-]\s*[1-6]年(?:生)?|[1-6]年(?:生)?(?:以下|以上)?|全学年|年長)(?=\s|$|(?:の)?女子)/i);
    return leading ? parseTargetGrades(leading[1]) : null;
  }

  function safeChouseisanUrl(value){
    try{
      var url = new URL(text(value));
      var host = url.hostname.toLowerCase();
      if(url.protocol !== "https:") return "";
      if(host !== "chouseisan.com" && !host.endsWith(".chouseisan.com")) return "";
      url.hash = "";
      return url.href;
    }catch(error){
      return "";
    }
  }

  var CATEGORY_COLORS = {
    "全体": "#616161",
    "U12": "#8e24aa",
    "U11": "#d50000",
    "U10": "#f09300",
    "U9": "#e4c441",
    "U8": "#7cb342",
    "U7": "#0b8043",
    "その他": "#4285f4"
  };

  function safeCategoryColor(value, category){
    var categoryName = text(category);
    if(CATEGORY_COLORS[categoryName]) return CATEGORY_COLORS[categoryName];
    var color = text(value).toLowerCase();
    return /^#[0-9a-f]{6}$/.test(color) ? color : CATEGORY_COLORS["その他"];
  }

  function extractChouseisanUrl(){
    var values = Array.prototype.slice.call(arguments);
    for(var i = 0; i < values.length; i += 1){
      var plain = decodeCalendarText(values[i]);
      var candidates = plain.match(/https:\/\/(?:[a-z0-9-]+\.)?chouseisan\.com\/[^\s<>"']+/gi) || [];
      for(var j = 0; j < candidates.length; j += 1){
        var candidate = candidates[j].replace(/[、。),）\]】]+$/g, "");
        var safe = safeChouseisanUrl(candidate);
        if(safe) return safe;
      }
    }
    return "";
  }

  function parseStart(value){
    var source = text(value);
    var allDay = source.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if(allDay) return new Date(Number(allDay[1]), Number(allDay[2]) - 1, Number(allDay[3]));
    var date = new Date(source);
    return Number.isNaN(date.getTime()) ? null : date;
  }

  function formatDate(value){
    var date = parseStart(value);
    if(!date) return "日付未設定";
    var days = ["日", "月", "火", "水", "木", "金", "土"];
    return (date.getMonth() + 1) + "月" + date.getDate() + "日（" + days[date.getDay()] + "）";
  }

  function normalizeEntries(events){
    var seen = new Set();
    return (Array.isArray(events) ? events : []).map(function(event){
      var title = text(event && event.title) || "（タイトル未設定）";
      var start = text(event && event.start);
      var url = safeChouseisanUrl(event && (event.attendanceUrl || event.url));
      var category = text(event && event.label) || "その他";
      return {
        title: title,
        start: start,
        dateLabel: formatDate(start),
        category: category,
        color: safeCategoryColor(event && event.color, category),
        url: url,
        key: [title, start, url].join("|")
      };
    }).filter(function(entry){
      if(!entry.url) return false;
      if(seen.has(entry.key)) return false;
      seen.add(entry.key);
      return true;
    }).sort(function(left, right){
      return left.start.localeCompare(right.start) || left.title.localeCompare(right.title, "ja");
    });
  }

  function buildLineMessage(events){
    var entries = normalizeEntries(events);
    if(!entries.length) return "";
    var blocks = entries.map(function(entry){
      return [
        "【タイトル】" + entry.title,
        "【日付】" + entry.dateLabel,
        "【調整さんURL】" + entry.url
      ].join("\n");
    });
    return [
      "【試合参加のご案内】",
      "",
      "お疲れさまです。",
      "下記の試合について、調整さんへ出欠の入力をお願いいたします。",
      "",
      blocks.join("\n\n"),
      "",
      "お手数ですが、各日程の回答をお願いいたします。"
    ].join("\n");
  }

  var tokyoDateFormat = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Tokyo", dateStyle: "short" });

  function tokyoDate(value){
    if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
    var date = new Date(value);
    return Number.isNaN(date.getTime()) ? "" : tokyoDateFormat.format(date);
  }

  function upcomingKind(event){
    var title = text(event.title).normalize("NFKC");
    var cancellation = /中止|取りやめ|キャンセル|順延|活動なし|お休み|^\s*(?:OFF|休み)\s*$/i;
    if (event.status === "cancelled" || cancellation.test(title.replace(/(?:雨天|荒天)(?:の場合は?)?中止/g, ""))) return "cancelled";
    if (["match", "tournament", "event", "camp"].includes(event.kind)) return "highlight";
    if (event.kind === "practice") return "practice";

    var highlight = /試合|大会|新人戦|交流戦|対抗戦|招待|選手権|カップ|リーグ|トレマ|フェス|マッチ|合宿|遠征|交流会|運動会|卒団式|体験会|行事|\b(?:TM|TRM|CUP|LEAGUE|vs)\b/i;
    var practice = /練習|夜[練錬]|トレーニング|自主練/;
    if (highlight.test(title)) return "highlight";
    if (practice.test(title)) return "practice";

    var kindLine = plainDescription(event.description).normalize("NFKC").match(/(?:^|\n)\s*(?:【(?:種別|種類|区分|内容)】|(?:種別|種類|区分|内容)\s*:)\s*([^\n]+)/);
    if (kindLine && highlight.test(kindLine[1])) return "highlight";
    if (kindLine && practice.test(kindLine[1])) return "practice";
    return "other";
  }

  function initialCalendarDay(events, today){
    var todaysEvents = [], nextEvents = [], nextDate = "";
    for (var event of events) {
      if (event.label === "祝日") continue;
      var start = tokyoDate(event.start);
      if (!start) continue;
      var end = Date.parse(event.allDay ? event.end + "T00:00:00+09:00" : event.end);
      var last = Number.isNaN(end) ? start : tokyoDate(end - 1);
      var kind = upcomingKind(event);
      if (start <= today && (last >= today || start === today)) {
        todaysEvents.push(event);
      } else if (start > today && kind === "highlight" && (!nextDate || start <= nextDate)) {
        if (start !== nextDate) nextEvents = [];
        nextDate = start;
        nextEvents.push(event);
      }
    }
    return {
      todaysEvents: todaysEvents,
      nextDate: nextDate,
      nextEvents: nextEvents,
      practiceOnly: todaysEvents.length > 0 && todaysEvents.every(function(event){
        return upcomingKind(event) === "practice" ||
          (upcomingKind(event) === "cancelled" && /練習|夜[練錬]|トレーニング/.test(event.title));
      })
    };
  }


  // Presentation only: never use the shortened title as an attendance key.
  function displayEvent(event){
    var original = text(event.title) || "（タイトル未設定）";
    var category = text(event.label);
    var title = original, target = targetField(event.description).trim();
    var prefix = original.match(/^(U[７８９7-9]|U[１1][０１２0-2]|Ｕ[７８９7-9]|Ｕ[１1][０１２0-2]|全体|年長)(?:\s*[（(]([^）)]+)[）)]\s*|\s*[・·：:]\s*|\s+)/i);
    var same = prefix && (prefix[1].normalize("NFKC").toUpperCase() === category || (category === "その他" && prefix[1] === "年長"));
    if(same && (!prefix[2] || parseTargetGrades(prefix[2]) || /^女子(?:のみ|限定)?$/.test(prefix[2].trim()))){
      var rest = original.slice(prefix[0].length).trim();
      if(rest){title=rest;if(!target && prefix[2])target=prefix[2].trim();}
    }
    // If a formal title starts with the category, it already carries the label.
    var embedded = title.normalize("NFKC").toUpperCase().startsWith(category.toUpperCase());
    return {title:title, category:category === "その他" && same && prefix[1] === "年長" ? "年長" : category, target:target, embedded:!!category && embedded};
  }

  function displayFields(description){
    var source=plainDescription(description), fields=Object.create(null);
    for(var match of source.matchAll(/(?:^|\n)\s*【([^】\n]+)】[ \t　]*([^\n【]+)/g)){
      var key=match[1], value=match[2].trim();
      if(Object.prototype.hasOwnProperty.call(fields,key))fields[key]="";
      else fields[key]=value;
    }
    return fields;
  }


  // Today through Sunday, in Japan. Ongoing multi-day events appear once.
  function calendarWeek(events,today){
    var d=new Date(today+"T00:00:00Z");
    d.setUTCDate(d.getUTCDate()+(7-d.getUTCDay())%7);
    var through=d.toISOString().slice(0,10);
    var entries=events.filter(function(e){
      if(e.label==="祝日")return false;
      var start=tokyoDate(e.start);
      var end=Date.parse(e.allDay?e.end+"T00:00:00+09:00":e.end);
      var last=Number.isNaN(end)?start:tokyoDate(end-1);
      return start && start<=through && (start>=today || last>=today);
    });
    return {through:through,events:entries};
  }

  function displayTime(value){
    var original=text(value), s=original.normalize("NFKC");
    var m=s.match(/^([01]?\d|2[0-3])\s*(?:時\s*(?:([0-5]?\d)\s*分)?|[:：]\s*([0-5]\d))\s*(?:[〜～~－—-]|から)\s*([01]?\d|2[0-3])\s*(?:時\s*(?:([0-5]?\d)\s*分)?|[:：]\s*([0-5]\d))$/);
    if(!m)return original;
    return Number(m[1])+":"+String(m[2]||m[3]||"0").padStart(2,"0")+"〜"+Number(m[4])+":"+String(m[5]||m[6]||"0").padStart(2,"0");
  }


  function weeklyNonPractice(event){
    var kind=upcomingKind(event);
    if(kind==="practice" || event.label==="祝日")return false;
    if(kind==="cancelled" && /練習|夜[練錬]|トレーニング|自主練/.test(text(event.title)+" "+text(event.description)) && !/試合|大会|交流戦|フェス|カップ|リーグ|トレマ/.test(text(event.title)))return false;
    return true;
  }

  // Only remove single-line fields already rendered verbatim; never remove linked or multiline notes.
  function meetingDisplay(value){
    return text(value).normalize("NFKC").replace(/(\d{1,2})\s*時(?:\s*(\d{1,2})\s*分|\s*(半)|(?!(?:\s*[\d半])))/g,function(_,h,m,half){return Number(h)+":"+String(half?30:m||"0").padStart(2,"0");});
  }

  function venueAddress(location, explicit, venue){
    if(text(explicit).trim())return text(explicit).trim();
    var s=text(location).trim();
    if(!s || s===text(venue).trim())return "";
    var parts=s.split(/[,，]/).map(function(p){return p.trim();}).filter(Boolean);
    if(parts.length>1 && /^(?:日本|Japan)(?:$|[、\s])/i.test(parts[1]))parts.shift();
    else if(parts.length>1 && parts[0]===text(venue).trim())parts.shift();
    s=parts.join("、");
    return /〒|\d{3}[-－]\d{4}|(?:都|道|府|県).*(?:市|区|町|村)|(?:市|区|町|村).*\d/.test(s)?s:"";
  }

  // Calendar locations often contain the venue name followed by an address
  // without a comma. Show each part once, while retaining the original map URL.
  function venueDisplay(location, fields){
    fields=fields||{};
    var venue=text(fields["会場"]).trim(), raw=text(location).trim();
    var explicit=text(fields["住所"]).trim();
    var addressStart=/(?:〒\s*\d{3}[-－]\d{4}|北海道|東京都|京都府|大阪府|[一-龯]{2,3}県)/;
    function split(value){
      var hit=addressStart.exec(value);
      if(!hit)return null;
      return {name:value.slice(0,hit.index).replace(/[\s,，、（(]+$/g,"").trim(),address:value.slice(hit.index).trim()};
    }
    var fromVenue=split(venue),fromLocation=split(raw);
    if(fromVenue&&fromVenue.name)venue=fromVenue.name;
    else if(fromVenue&&!fromVenue.name)venue="";
    if(!venue&&fromLocation)venue=fromLocation.name;
    if(!venue&&!fromLocation)venue=raw;
    var address=explicit||fromVenue?.address||fromLocation?.address||"";
    if(address&&venue&&address.startsWith(venue))address=address.slice(venue.length).replace(/^[\s,，、]+/,"");
    if(!address)address=venueAddress(raw,"",venue);
    if(address===venue)address="";
    return {venue:venue,address:address};
  }

  function calendarMaterials(description, attachments){
    var out=[],seen=new Map();
    function labelFor(value){
      return /要項|要綱|開催要領|大会案内/.test(value)?"大会要項":
        /対戦表|組合せ|組み合わせ|日程表/.test(value)?"対戦表":
        /駐車|会場図|会場案内/.test(value)?"駐車場・会場図":"その他の資料";
    }
    function add(raw,label,attachment){
      try{
        var url=new URL(String(raw||"").replace(/&amp;/g,"&").replace(/[。、，,;]+$/,""));
        if(url.protocol!=="https:"||url.username||url.password)return;
        if(!attachment&&!["drive.google.com","docs.google.com"].includes(url.hostname))return;
        var existing=seen.get(url.href);
        if(existing){if(existing.label==="その他の資料"&&label!=="その他の資料")existing.label=label;return;}
        var item={label:label,href:url.href};seen.set(url.href,item);out.push(item);
      }catch(error){}
    }
    function titledUrl(title,url){
      var name=plainDescription(title);
      return (labelFor(name)!=="その他の資料"?"【"+name+"】":"")+url;
    }
    var source=String(description||"").replace(/\[([^\]\r\n]*)\]\((https:\/\/(?:drive\.google\.com|docs\.google\.com)\/[^\s)]+)\)/gi,(_,title,url)=>titledUrl(title,url))
      .replace(/<a\b[^>]*?href=["'](https:\/\/(?:drive\.google\.com|docs\.google\.com)\/[^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi,(_,url,title)=>titledUrl(title,url))
      .replace(/<br\s*\/?>|<\/(?:p|div|li)>/gi,"\n");
    for(var chunk of source.split(/(?=【[^】\n]+】)/)){
      var heading=chunk.match(/^【([^】]+)】/)?.[1]||"",label=labelFor(heading);
      for(var raw of chunk.match(/https:\/\/(?:drive\.google\.com|docs\.google\.com)\/[^\s<>"'[\]）)】]+/gi)||[])add(raw,label,false);
    }
    for(var attachment of Array.isArray(attachments)?attachments:[]){
      if(attachment&&attachment.fileUrl)add(attachment.fileUrl,labelFor(text(attachment.title)),true);
    }
    var priority={"大会要項":0,"対戦表":1,"駐車場・会場図":2,"その他の資料":3};
    return out.sort(function(a,b){return priority[a.label]-priority[b.label];});
  }

  // Preview only known Google file URLs. Other links remain ordinary links.
  function materialPreviewUrl(href){
    try{
      var u=new URL(href);
      if(u.protocol!=="https:"||u.username||u.password)return "";
      var file=u.pathname.match(/^\/file\/d\/([a-zA-Z0-9_-]+)/);
      var open=u.pathname==="/open"?u.searchParams.get("id"):"";
      if(u.hostname==="drive.google.com"&&(file||/^[a-zA-Z0-9_-]+$/.test(open||""))){
        var id=file?file[1]:open;
        return "https://drive.google.com/file/d/"+id+"/preview"+(u.searchParams.get("resourcekey")?"?resourcekey="+encodeURIComponent(u.searchParams.get("resourcekey")):"");
      }
      var doc=u.pathname.match(/^\/(document|spreadsheets|presentation)\/d\/([a-zA-Z0-9_-]+)/);
      if(u.hostname==="docs.google.com"&&doc)return "https://docs.google.com/"+doc[1]+"/d/"+doc[2]+"/preview";
    }catch(error){}
    return "";
  }

  // Hide only material-only lines whose links are already shown in the panel.
  function withoutMaterialLines(lines, urls){
    var known=new Set(urls||[]), removed=new Set();
    function isKnownLine(line){
      var parts=descriptionLinks(line), links=parts.filter(function(p){return p.href});
      if(links.length!==1||!known.has(links[0].href))return false;
      var remainder=parts.filter(function(p){return !p.href}).map(function(p){return p.text}).join("").trim();
      return !remainder||/^(?:【(?:大会要項|要項|要綱|対戦表|組合せ|組み合わせ|駐車場|会場図|その他の資料)】)$/.test(remainder);
    }
    for(var i=0;i<lines.length;i++){
      if(!isKnownLine(lines[i]))continue;
      removed.add(i);
      for(var j=i-1;j>=0&&j>=i-2;j--){
        var p=plainDescription(lines[j]).trim();
        if(/^【(?:大会要項|要項|要綱|対戦表|組合せ|組み合わせ|駐車場|会場図|その他の資料)】$/.test(p)){removed.add(j);break;}
        if(!p)continue;
        if(/^[^\n【】]{1,180}\.(?:pdf|png|jpe?g|webp|xlsx|docx)$/i.test(p)){removed.add(j);continue;}
        break;
      }
    }
    return lines.filter(function(_,i){return !removed.has(i)});
  }

  // Only remove exact, independently displayed metadata before the first free-text section.
  // Never infer that equipment, food, parking, or other notes are redundant.
  // Hide only lines whose complete contents are already shown in a kit card.
  function withoutRenderedKits(lines,kits){
    var normalize=function(v){return plainDescription(v).normalize("NFKC").replace(/\s+/g,"");};
    var available=(kits||[]).filter(function(k){return k&&k.src&&(k.shirt||k.pants||k.socks);});
    if(!available.length)return lines;
    var inNotes=false,active=null;
    return lines.filter(function(line){
      var plain=plainDescription(line).trim();
      if(/^【注意事項】/.test(plain)){inNotes=true;active=null;return true;}
      if(/^【[^】]+】/.test(plain)){inNotes=false;active=null;return true;}
      if(!inNotes||!plain)return true;
      var heading=plain.match(/^(?:[①②③④⑤⑥⑦⑧⑨⑩]|[0-9０-９]+[.．、)）])?\s*(正ユニフォーム|副ユニフォーム|GKユニフォーム|追加・予備|ユニフォーム)(?:\s*[（(]([^）)]+)[）)])?\s*(?:[：:]\s*|$)(.*)$/i);
      var body=plain;
      if(heading){
        active=available.find(function(k){return k.role===heading[1]&&(!heading[2]||heading[2]===k.use||heading[2]==="指定なし");})||null;
        if(!active)return true;
        body=heading[3];
        if(!body.trim())return false;
      }
      if(!active)return true;
      var parts=body.split(/[／/]/).map(function(v){return v.trim();}).filter(Boolean);
      var fields={"シャツ":"shirt","上":"shirt","上（シャツ）":"shirt","パンツ":"pants","下":"pants","下（ショーツ）":"pants","ソックス":"socks","補足":"use"};
      var duplicate=parts.length&&parts.every(function(part){
        var m=part.match(/^(.+?)(?:\s*[：:]\s*|\s+)(.+)$/);
        if(!m)return false;
        var key=fields[m[1].trim()];
        return key&&active[key]&&normalize(m[2])===normalize(active[key]);
      });
      if(duplicate)return false;
      active=null;
      return true;
    });
  }

  function detailDescription(value, shown, options){
    options=options||{};
    var source=String(value||"");
    var lines=source.replace(/<br\s*\/?\s*>|<\/(?:p|div|li)>/gi,"\n")
      .replace(/(【注意事項】)[ \t　]*(?=\S)/g,"$1\n").split(/\r?\n/);
    if(options.materials?.length)lines=withoutMaterialLines(lines,options.materials);
    if(options.kits?.length)lines=withoutRenderedKits(lines,options.kits);
    var aliases={"対象":"対象","対象学年":"対象学年","会場":"会場","集合":"集合",
      "時間":"時間","開催時間":"時間","種別":"種別","住所":"住所","開催日":"開催日"};
    var normalize=function(v){return plainDescription(v||"").normalize("NFKC").replace(/\s+/g,"");};
    var displayed=Object.create(null);
    Object.keys(aliases).forEach(function(key){
      var value=shown&&shown[aliases[key]];
      if(value)displayed[key]=normalize(value);
    });
    return lines.filter(function(line){
      var plain=plainDescription(line).trim();
      var m=plain.match(/^【([^】]+)】\s*(.*?)\s*$/);
      if(m&&displayed[m[1]]&&m[2]&&normalize(m[2])===displayed[m[1]]){
        // Preserve linked content unless it is the already displayed map.
        var links=descriptionLinks(line).filter(function(p){return p.href;});
        if(links.length&&!(m[1]==="会場"&&options.map&&links.every(function(p){return /^https:\/\/(?:www\.google\.[^/]+\/maps|maps\.google\.[^/]+\/|maps\.app\.goo\.gl\/)/i.test(p.href);})))return true;
        return false;
      }
      // Venue addresses are sometimes written on the line after the heading.
      if(!m&&displayed["住所"]&&normalize(plain)===displayed["住所"]&&!descriptionLinks(line).some(function(p){return p.href;}))return false;
      return true;
    }).filter(function(line){return plainDescription(line).trim() !== "";})
      .filter(function(line,i,all){return !/^【注意事項】\s*$/.test(plainDescription(line).trim()) || (i+1<all.length&&!/^【[^】]+】/.test(plainDescription(all[i+1]).trim()));})
      .reduce(function(result,line){
        var plain=plainDescription(line).trim();
        // Separate each labeled item with exactly one empty line.
        if(result.length && /^【[^】]+】/.test(plain))result.push("");
        result.push(line.trim());
        return result;
      },[]).join("\n").trim();
  }

  return {
    weeklyNonPractice: weeklyNonPractice,
    detailDescription: detailDescription,
    meetingDisplay: meetingDisplay,
    venueAddress: venueAddress,
    venueDisplay: venueDisplay,
    calendarMaterials: calendarMaterials,
    materialPreviewUrl: materialPreviewUrl,
    calendarWeek: calendarWeek,
    displayTime: displayTime,
    displayEvent: displayEvent,
    displayFields: displayFields,
    tokyoDate: tokyoDate,
    initialCalendarDay: initialCalendarDay,
    upcomingKind: upcomingKind,
    plainDescription: plainDescription,
    descriptionLinks: descriptionLinks,
    targetGrades: targetGrades,
    girlsOnly: girlsOnly,
    participantScope: participantScope,
    safeChouseisanUrl: safeChouseisanUrl,
    safeCategoryColor: safeCategoryColor,
    extractChouseisanUrl: extractChouseisanUrl,
    formatDate: formatDate,
    normalizeEntries: normalizeEntries,
    buildLineMessage: buildLineMessage
  };
});


