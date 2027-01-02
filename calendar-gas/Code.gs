// Deploy only under the SMC account. All helpers ending in _ are private RPC functions.
const OWNER='yoshimi.smc.fc@gmail.com';
const IDS={全体:OWNER,U10:'fceff821382e14ab8c504a20e126273e4fc5883bf387a7ae30262ca6e8c9ec05@group.calendar.google.com',U11:'b90bd81001cd0963551c8cd44eb53531d1587f3ab8759318e8023da65b7b08ee@group.calendar.google.com',U12:'1e5a7d7fd91ca84987b1980a6576d7034f431e79067fe2c8e1a38feb06fe2292@group.calendar.google.com',U7:'f858f43317baa1ffb0ce1110b03c6ecac3bf10a5d5367424a0b9fc538b50efcf@group.calendar.google.com',U8:'73b735bde5b9d22f273c480e5721885d51e19fedade71df07c521e99f6d53f3a@group.calendar.google.com',U9:'01d22b708d632098f45dd7bc1be0cae88eff00e4d2e4b9f077c8d70bcca46de0@group.calendar.google.com',年長:'ccd8330bb3b6efb8f90a36e1655ac0459ddbe047155325367bb0feddd1eae83d@group.calendar.google.com'};
const GRADES=['6年','5年','4年','3年','2年','1年','年長'];
function props_(){return PropertiesService.getScriptProperties()}
function owner_(){if(Session.getEffectiveUser().getEmail()!==OWNER)throw Error('SMCアカウントで設定してください')}
function hash_(s){return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,s,Utilities.Charset.UTF_8).map(b=>('0'+(b&255).toString(16)).slice(-2)).join('')}
function equal_(a,b){if(typeof a!=='string'||typeof b!=='string'||a.length!==b.length)return false;let v=0;for(let i=0;i<a.length;i++)v|=a.charCodeAt(i)^b.charCodeAt(i);return v===0}
function doGet(){return HtmlService.createHtmlOutputFromFile('Admin').setTitle('吉見SMC 予定・資料管理｜公開編集 v3.8.10').addMetaTag('viewport','width=device-width, initial-scale=1')}
const SESSION_IDLE_MS=30*60*1000,SESSION_MAX_MS=2*60*60*1000;
function sessionScope_(p){return hash_(JSON.stringify([mode_(),p.getProperty('TEST_CALENDAR_ID'),p.getProperty('WOMEN_CALENDAR_ID'),p.getProperty('DRIVE_FOLDER_ID')]))}
function newSession_(passwordHash,scope,now){return {passwordHash,scope,created:now,last:now}}
function sessionValid_(s,passwordHash,scope,now){return !!(s&&s.passwordHash===passwordHash&&s.scope===scope&&Number.isFinite(s.created)&&Number.isFinite(s.last)&&s.created<=s.last&&s.last<=now&&now-s.last<SESSION_IDLE_MS&&now-s.created<SESSION_MAX_MS)}
function publicEnabled_(){return props_().getProperty('PUBLIC_ACCESS')==='yes'}
function auth_(token){owner_();mode_();if(!/^[a-f0-9]{64}$/.test(String(token)))throw Error('ログインが必要です');const p=props_(),expected='anonymous-v3.7';if(!publicEnabled_()||!accessEnabled_())throw Error('書き込み未設定');const lock=LockService.getScriptLock();lock.waitLock(10000);try{const cache=CacheService.getScriptCache(),key='session:'+hash_(token),now=Date.now(),scope=sessionScope_(p);let s;try{s=JSON.parse(cache.get(key)||'null')}catch(e){}if(!sessionValid_(s,expected,scope,now)){cache.remove(key);throw Error('再ログインしてください')}s.last=now;cache.put(key,JSON.stringify(s),1800);return {idleUntil:now+SESSION_IDLE_MS,absoluteUntil:s.created+SESSION_MAX_MS}}finally{lock.releaseLock()}}
function sessionStatus(token){return auth_(token)}
// Public sessions prevent stale requests, not identify users. Explicit opt-in is required.
function openSession(){owner_();mode_();const p=props_(),lock=LockService.getScriptLock();lock.waitLock(10000);try{if(!publicEnabled_()||!accessEnabled_())throw Error('公開編集は停止中です。管理者に確認してください');const now=Date.now(),token=hash_(Utilities.getUuid()+Utilities.getUuid()+Utilities.getUuid());CacheService.getScriptCache().put('session:'+hash_(token),JSON.stringify(newSession_('anonymous-v3.7',sessionScope_(p),now)),1800);return token}finally{lock.releaseLock()}}
function logout(token){if(!/^[a-f0-9]{64}$/.test(String(token)))return;const lock=LockService.getScriptLock();lock.waitLock(10000);try{CacheService.getScriptCache().remove('session:'+hash_(token))}finally{lock.releaseLock()}}
function categoryValid_(c){if(!Object.prototype.hasOwnProperty.call(IDS,c)&&c!=='女子')throw Error('カテゴリー不正')}
function mode_(){const p=props_(),mode=p.getProperty('MODE')||'test';if(mode==='preview'){if(p.getProperty('WRITE_ENABLED')!=='no'||p.getProperty('PRODUCTION_ENABLED')!=='no')throw Error('本番読み取り確認では両方の書き込み設定をnoにしてください');return 'preview'}if(mode==='production'){if(p.getProperty('PRODUCTION_ENABLED')!=='yes')throw Error('本番書き込みは無効です');return 'production'}if(mode!=='test')throw Error('MODE設定不正');return 'test'}
function accessEnabled_(){return mode_()==='preview'||props_().getProperty('WRITE_ENABLED')==='yes'}
function writeAllowed_(){if(!publicEnabled_()||mode_()==='preview'||props_().getProperty('WRITE_ENABLED')!=='yes')throw Error('読み取り確認中、または書き込みが停止されています')}
function category_(c){categoryValid_(c);const p=props_();if(mode_()==='test'){if(c!=='全体')throw Error('テストでは全体のみ選択してください');const id=p.getProperty('TEST_CALENDAR_ID');if(!id||!/@group\.calendar\.google\.com$/.test(id)||Object.values(IDS).includes(id)||id===p.getProperty('WOMEN_CALENDAR_ID'))throw Error('隔離テストカレンダーIDを設定してください');return id}if(c==='女子'){const id=p.getProperty('WOMEN_CALENDAR_ID');if(!id||!/@group\.calendar\.google\.com$/.test(id)||Object.values(IDS).includes(id)||id===p.getProperty('TEST_CALENDAR_ID'))throw Error('女子専用カレンダーが未設定です');return id}return IDS[c]}
function config(token){auth_(token);return {mode:mode_(),ocrEnabled:mode_()==='test'||(mode_()==='production'&&props_().getProperty('OCR_ENABLED')==='yes'),categories:mode_()==='test'?['全体']:Object.keys(IDS).concat(props_().getProperty('WOMEN_CALENDAR_ID')?['女子']:[])}}
function maps_(location,route){return location?'https://www.google.com/maps/'+(route?'dir/?api=1&destination=':'search/?api=1&query=')+encodeURIComponent(location):''}
function kitLines_(kits){if(kits===undefined)return [];if(!Array.isArray(kits)||kits.length>8)throw Error('服装の組み合わせは8件までです');const roles=['正ユニフォーム','副ユニフォーム','GKユニフォーム','追加・予備','その他'],uses=['指定なし','着用して集合','持参','現地で着替え','当日指示','持参不要'];const excluded=new Set(kits.filter(k=>k&&k.use==='持参不要').map(k=>k.role));return kits.map(k=>{if(!k||!roles.includes(k.role)||!uses.includes(k.use))throw Error('服装の区分を確認してください');const parts=[['シャツ',k.shirt],['パンツ',k.pants],['ソックス',k.socks],['補足',k.note]].map(([label,v])=>{v=clean_(v||'',100);if(/[<>\r\n]/.test(v))throw Error('服装の入力は1行で入力してください');return v?label+'：'+v:''}).filter(Boolean);if(k.use==='持参不要'){if(k.shirt||k.pants||k.socks)throw Error('持参不要の服装には色を指定しないでください');return k.role+'：持参不要'+(parts.length?'（'+parts.join(' ／ ')+'）':'')}if(excluded.has(k.role)&&parts.length)throw Error('同じ区分の持参指定と持参不要が重複しています');return parts.length?k.role+(k.use==='指定なし'?'':'（'+k.use+'）')+'：'+parts.join(' ／ '):''}).filter(Boolean)}
function buildDescription_(x,grade,d,end){if(Array.isArray(x.kits)&&(x.kits.some(k=>k&&k.use==='持参不要'&&k.role==='副ユニフォーム')&&x.awayKit||x.kits.some(k=>k&&k.use==='持参不要'&&k.role==='正ユニフォーム')&&x.homeKit))throw Error('持参不要のユニフォーム補足は組み合わせ内の補足欄に入力してください');const section=(name,v)=>v?'【'+name+'】'+v:'';const fields=[section('対象',grade),section('参加対象',x.participantScope==='girls'?'女子のみ':'男女共通'),section('対象条件',clean_(x.eligibility||'',300)),section('種別',({match:'試合',tournament:'大会',practice:'練習',camp:'合宿',event:'行事',other:'その他'})[x.kind]||''),section('開催日',d===end?d:d+'〜'+end),section('会場',clean_(x.location||'',300)),section('集合',clean_(x.meeting||'',300)),section('時間',x.start&&x.end?x.start+'〜'+x.end:clean_(x.timeNote||'',200)),section('参加費',clean_(x.fee||'',300)),section('駐車場',clean_(x.parking||'',500)),section('駐車場住所',clean_(x.parkingAddress||'',300)),section('注意事項',[...kitLines_(x.kits),clean_(x.notes||'',2000)].filter(Boolean).join('\n')),section('正ユニフォーム補足',clean_(x.homeKit||'',500)),section('副ユニフォーム補足',clean_(x.awayKit||'',500)),section('持ち物',clean_(x.equipment||'',500)),section('昼食・飲み物',clean_(x.food||'',300)),section('連絡事項',clean_(x.description||'',4000))];const links=x.materialLinks||{};for(const key of ['要綱','対戦表','駐車場・会場図','その他']){const v=clean_(links[key]||'',2000);if(v){for(const line of v.split(/\r?\n/).filter(Boolean))if(!/^https:\/\/(?:drive\.google\.com|docs\.google\.com)\//.test(line.trim()))throw Error('資料リンクはGoogleドライブのHTTPSリンクを入力してください');fields.push('【'+key+'】\n'+v)}}return fields.filter(Boolean).join('\n')}

function date_(d){if(!/^\d{4}-\d{2}-\d{2}$/.test(d)||new Date(d+'T00:00:00Z').toISOString().slice(0,10)!==d)throw Error('日付不正');return d}
function next_(d){return new Date(Date.parse(date_(d)+'T00:00:00Z')+86400000).toISOString().slice(0,10)}
function clean_(s,max){if(typeof s!=='string'||s.length>max)throw Error('入力が長すぎます');return s.trim()}
function payload_(x){categoryValid_(x.category);const name=clean_(x.name,160);if(!name||/[<>]/.test(name))throw Error('予定名を確認');const grades=GRADES.filter(g=>Array.isArray(x.grades)&&x.grades.includes(g));if(!x.eventId&&(!grades.length||!['all','girls'].includes(x.participantScope)))throw Error('参加対象と対象学年を選択');const d=date_(x.date),end=date_(x.endDate||d);if(end<d)throw Error('終了日不正');let start,finish;if(x.allDay===true){if((x.start||x.end)&&(!/^([01]\d|2[0-3]):[0-5]\d$/.test(x.start)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(x.end)||(d===end&&x.start>=x.end)))throw Error('説明欄の開始・終了時刻を確認してください');start={date:d};finish={date:next_(end)}}else{if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(x.start)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(x.end))throw Error('時刻不正');start={dateTime:d+'T'+x.start+':00+09:00',timeZone:'Asia/Tokyo'};finish={dateTime:end+'T'+x.end+':00+09:00',timeZone:'Asia/Tokyo'};if(Date.parse(finish.dateTime)<=Date.parse(start.dateTime))throw Error('終了は開始より後にしてください')}
const grade=(grades.length===GRADES.length?'全学年':grades.join('・'))+(x.participantScope==='girls'?'女子':'');const summary=x.eventId?name:x.category+'（'+grade+'）'+name;const description=x.eventId?(typeof x.rawDescription==='string'&&x.rawDescription.length<=12000?x.rawDescription:(()=>{throw Error('説明欄が長すぎます')})()):buildDescription_(x,grade,d,end);const body={summary,description,location:clean_(x.location||'',300),start,end:finish};if(!x.eventId&&['match','tournament','practice','camp','event','other'].includes(x.kind))body.extendedProperties={shared:{kind:x.kind}};return {body}}
function api_(method,path,body,etag){if(method!=='get')writeAllowed_();const res=UrlFetchApp.fetch('https://www.googleapis.com/calendar/v3/'+path,{method,contentType:'application/json',headers:Object.assign({Authorization:'Bearer '+ScriptApp.getOAuthToken()},etag?{'If-Match':etag}:{}),...(body?{payload:JSON.stringify(body)}:{}),muteHttpExceptions:true});const code=res.getResponseCode();if(code===412)throw Error('別の端末で予定が変更されました。再取得してください');if((code===404||code===410)&&method==='get'&&/\/events\/[^?]+$/.test(path))return null;if(code<200||code>=300){let reason='';try{reason=JSON.parse(res.getContentText()).error.errors[0].reason}catch(e){}if(!/^[a-zA-Z0-9_-]{1,80}$/.test(reason))reason='';throw Error('Google Calendar API '+code+(reason?' / '+reason:'')+'（'+method.toUpperCase()+'）。実行ログとAPI権限・接続先を確認してください')}return res.getContentText()?JSON.parse(res.getContentText()):{}}
function path_(category,id){const base='calendars/'+encodeURIComponent(category_(category))+'/events';return id?base+'/'+encodeURIComponent(id):base}
function diagnose(token,category,date){auth_(token);const data=listEvents(token,category,date);const f=DriveApp.getFolderById(props_().getProperty('DRIVE_FOLDER_ID'));checkFolder_(f);return {mode:mode_(),calendarRead:true,count:(data.items||[]).length,folderVerified:true}}
function getEvent(token,category,id){auth_(token);if(typeof id!=='string'||!id||id.length>1024)throw Error('予定IDを確認');const e=api_('get',path_(category,id));if(!publicEventAllowed_(e))throw Error('この予定は公開編集の対象外です');return publicEvent_(e)}
function listEvents(token,category,date){auth_(token);const d=date_(date);const data=api_('get',path_(category)+'?singleEvents=true&orderBy=startTime&maxResults=250&timeMin='+encodeURIComponent(d+'T00:00:00+09:00')+'&timeMax='+encodeURIComponent(next_(d)+'T00:00:00+09:00'));return {items:(data.items||[]).filter(publicEventAllowed_).map(publicEvent_)}}
function listDay(token,filter,date){auth_(token);const d=date_(date);return listRange_(token,filter,d,next_(d))}
function listUpcoming(token,filter,days){auth_(token);if(![30,90,365].includes(days))throw Error('表示期間を確認してください');const d=Utilities.formatDate(new Date(),'Asia/Tokyo','yyyy-MM-dd'),end=new Date(Date.parse(d+'T00:00:00Z')+days*86400000).toISOString().slice(0,10);return listRange_(token,filter,d,end)}
function listRange_(token,filter,d,end){const categories=config(token).categories;if(filter!=='all'&&!categories.includes(filter))throw Error('検索カテゴリー不正');const selected=filter==='all'?categories:[filter],items=[],errors=[];for(const category of selected){try{const base=path_(category)+'?singleEvents=true&orderBy=startTime&maxResults=250&timeMin='+encodeURIComponent(d+'T00:00:00+09:00')+'&timeMax='+encodeURIComponent(end+'T00:00:00+09:00');let page='',n=0;do{const data=api_('get',base+(page?'&pageToken='+encodeURIComponent(page):''));for(const event of (data.items||[]))if(publicEventAllowed_(event))items.push({category,event:publicEvent_(event)});page=data.nextPageToken||'';n++}while(page&&n<10);if(page)errors.push(category+'：取得上限。Googleカレンダーで確認してください')}catch(e){errors.push(category+'：'+String(e.message||e))}}items.sort((a,b)=>String(a.event.start?.date||a.event.start?.dateTime||'').localeCompare(String(b.event.start?.date||b.event.start?.dateTime||''))||a.category.localeCompare(b.category)||String(a.event.summary||'').localeCompare(String(b.event.summary||'')));return {items,errors}}
// Only standard, non-private, non-invitation events are exposed. No guest/organizer metadata is sent.
function publicEventAllowed_(e){return !!(e&&e.status!=='cancelled'&&!['private','confidential'].includes(e.visibility)&&(!e.eventType||e.eventType==='default')&&!(e.attendees||[]).length&&!e.attendeesOmitted)}
function publicEvent_(e){const out={};for(const k of ['id','etag','summary','description','location','start','end','recurringEventId','recurrence'])if(e[k]!==undefined)out[k]=e[k];if(['match','tournament','practice','camp','event','other'].includes(e.extendedProperties?.shared?.kind))out.kind=e.extendedProperties.shared.kind;if(Array.isArray(e.attachments))out.attachments=e.attachments.map(a=>({title:a.title,fileUrl:a.fileUrl}));return out}
// Called under script lock before mutations. Limits are global, intentionally fail closed.
function reserveWrite_(upload,bytes){const p=props_(),now=new Date(),day=now.toISOString().slice(0,10),hour=now.toISOString().slice(0,13);let s;try{s=JSON.parse(p.getProperty('PUBLIC_WRITE_QUOTA')||'{}')}catch(e){throw Error('書き込み上限設定を確認してください')}if(s.day!==day)s={day,hour,writesDay:0,writesHour:0,uploadsDay:0,bytesDay:0};if(s.hour!==hour){s.hour=hour;s.writesHour=0}if(s.writesDay>=100||s.writesHour>=30||(upload&&(s.uploadsDay>=20||s.bytesDay+bytes>50000000)))throw Error('公開書き込みの上限に達しました。管理者に確認してください');s.writesDay++;s.writesHour++;if(upload){s.uploadsDay++;s.bytesDay+=bytes}p.setProperty('PUBLIC_WRITE_QUOTA',JSON.stringify(s))}
function backupFolder_(){const parent=DriveApp.getFolderById(props_().getProperty('DRIVE_FOLDER_ID'));checkFolder_(parent);const name='_SMC変更履歴（非公開）',matches=parent.getFoldersByName(name);const f=matches.hasNext()?matches.next():parent.createFolder(name);if(matches.hasNext()||f.getOwner()?.getEmail()!==OWNER||f.getSharingAccess()!==DriveApp.Access.PRIVATE||[...f.getEditors(),...f.getViewers()].some(u=>u.getEmail()!==OWNER))throw Error('非公開の履歴フォルダを確認してください');return f}
function backup_(action,category,id,before,after){const folder=backupFolder_(),data={version:1,createdAt:new Date().toISOString(),action,category,calendarId:category_(category),eventId:id,before,after};const file=folder.createFile('変更履歴_'+data.createdAt.replace(/[:.]/g,'-')+'_'+Utilities.getUuid()+'.json',JSON.stringify(data,null,2),MimeType.PLAIN_TEXT);if(file.getSharingAccess()!==DriveApp.Access.PRIVATE||file.getOwner()?.getEmail()!==OWNER||[...file.getEditors(),...file.getViewers()].some(u=>u.getEmail()!==OWNER))throw Error('履歴ファイルの非公開設定を確認してください')}
function verify_(event,body){if(!event||event.status==='cancelled')throw Error('登録結果を確認できません');for(const k of ['summary','description','location'])if((event[k]||'')!==(body[k]||''))throw Error('登録内容の照合に失敗: '+k);for(const k of ['start','end'])if(body[k].date?body[k].date!==event[k]?.date:Date.parse(body[k].dateTime)!==Date.parse(event[k]?.dateTime))throw Error('日時の照合に失敗');if(body.recurrence&&(!Array.isArray(event.recurrence)||!event.recurrence.some(r=>r.startsWith('RRULE:'))))throw Error('繰り返し設定の照合に失敗');if(body.extendedProperties?.shared?.kind&&event.extendedProperties?.shared?.kind!==body.extendedProperties.shared.kind)throw Error('種別の照合に失敗');return event}
// Delete only a single, freshly verified public event. Keep the private change history.
function deleteEvent(token,category,id,etag){
 auth_(token);writeAllowed_();
 if(typeof id!=='string'||!id||id.length>1024||/[\x00-\x1f/]/.test(id)||typeof etag!=='string'||!etag||etag.length>256)throw Error('予定情報を確認して再取得してください');
 const lock=LockService.getScriptLock();lock.waitLock(10000);
 try{
  writeAllowed_();
  const old=api_('get',path_(category,id));
  if(!old||old.status==='cancelled')return {deleted:false,alreadyAbsent:true};
  if(!publicEventAllowed_(old)||old.recurringEventId||old.recurrence)throw Error('この予定は削除対象外です。繰り返し予定はGoogleカレンダーで確認してください');
  if(old.etag!==etag)throw Error('別の端末で予定が変更されました。カレンダーから再取得してください');
  reserveWrite_(false,0);
  backup_('delete',category,id,old,null);
  api_('delete',path_(category,id),undefined,etag);
  const after=api_('get',path_(category,id));
  if(after&&after.status!=='cancelled')throw Error('削除結果を確認できません。カレンダーを更新してください');
  return {deleted:true};
 }finally{lock.releaseLock()}
}

// Supported recurrence rules are generated on the server. Existing complex rules are preserved.
function recurrenceRule_(r,start){
 if(!r||r.frequency==='none')return null;
 const frequencies={daily:'DAILY',weekly:'WEEKLY',monthly:'MONTHLY',yearly:'YEARLY'};
 const freq=frequencies[r.frequency],interval=Number(r.interval);
 if(!freq||!Number.isInteger(interval)||interval<1||interval>99)throw Error('繰り返し間隔を確認してください');
 let parts=['FREQ='+freq,'INTERVAL='+interval];
 if(freq==='WEEKLY'){
  const days=['MO','TU','WE','TH','FR','SA','SU'],selected=Array.isArray(r.weekdays)?r.weekdays:[];
  if(!selected.length||selected.some(d=>!days.includes(d)))throw Error('繰り返す曜日を選択してください');
  parts.push('BYDAY='+days.filter(d=>selected.includes(d)).join(','));
 }
 if(r.end==='count'){
  const n=Number(r.count);if(!Number.isInteger(n)||n<1||n>999)throw Error('繰り返し回数を確認してください');parts.push('COUNT='+n);
 }else if(r.end==='until'){
  const until=date_(r.until),first=start.date||Utilities.formatDate(new Date(start.dateTime),'Asia/Tokyo','yyyy-MM-dd');
  if(until<first)throw Error('終了日は開始日以降を指定してください');
  const value=start.date?until.replace(/-/g,''):new Date(until+'T23:59:59+09:00').toISOString().replace(/[-:]/g,'').replace(/\.\d{3}Z$/,'Z');
  parts.push('UNTIL='+value);
 }else if(r.end!=='never')throw Error('繰り返しの終了条件を確認してください');
 return 'RRULE:'+parts.join(';');
}
function recurringPair_(category,id){
 if(typeof id!=='string'||!id||id.length>1024||/[\x00-\x1f/]/.test(id))throw Error('予定IDを確認してください');
 const selected=api_('get',path_(category,id));
 if(!publicEventAllowed_(selected))throw Error('この予定は編集対象外です');
 const master=selected.recurringEventId?api_('get',path_(category,selected.recurringEventId)):selected;
 if(!publicEventAllowed_(master)||!Array.isArray(master.recurrence)||!master.recurrence.length)throw Error('繰り返し予定を確認してください');
 return {selected,master};
}
function getRecurringInfo(token,category,id){auth_(token);const p=recurringPair_(category,id);return {master:publicEvent_(p.master),selected:publicEvent_(p.selected)}}
function shiftSeriesSchedule_(master,selected,body){
 const a=selected.start,b=body.start,m=master.start;
 if(!!a.date!==!!b.date||!!m.date!==!!b.date)throw Error('シリーズ全体の終日・時刻指定の切り替えはGoogleカレンダーで行ってください');
 if(b.date){
  const delta=Date.parse(b.date+'T00:00:00Z')-Date.parse(a.date+'T00:00:00Z');
  const duration=Date.parse(body.end.date+'T00:00:00Z')-Date.parse(b.date+'T00:00:00Z');
  const ms=Date.parse(m.date+'T00:00:00Z')+delta;
  return {start:{date:new Date(ms).toISOString().slice(0,10)},end:{date:new Date(ms+duration).toISOString().slice(0,10)}};
 }
 const delta=Date.parse(b.dateTime)-Date.parse(a.dateTime),duration=Date.parse(body.end.dateTime)-Date.parse(b.dateTime),ms=Date.parse(m.dateTime)+delta;
 if(!Number.isFinite(ms)||duration<=0)throw Error('日時を確認してください');
 const fmt=t=>({dateTime:new Date(t).toISOString(),timeZone:m.timeZone||'Asia/Tokyo'});
 return {start:fmt(ms),end:fmt(ms+duration)};
}

// Split only simple, unmodified series. Google resets later exceptions on a split.
function splitRule_(rules){
 if(!Array.isArray(rules)||rules.length!==1||!rules[0].startsWith('RRULE:'))throw Error('複雑な繰り返し設定はGoogleカレンダーで編集してください');
 const parts=rules[0].slice(6).split(';'),p={};
 for(const part of parts){const m=part.match(/^([A-Z]+)=([^=;]+)$/);if(!m||p[m[1]]!==undefined)throw Error('繰り返し設定を確認してください');p[m[1]]=m[2]}
 if(!['DAILY','WEEKLY','MONTHLY','YEARLY'].includes(p.FREQ)||Object.keys(p).some(k=>!['FREQ','INTERVAL','BYDAY','COUNT','UNTIL','WKST'].includes(k))||
 (p.BYDAY&&(p.FREQ!=='WEEKLY'||!p.BYDAY.split(',').every(d=>['MO','TU','WE','TH','FR','SA','SU'].includes(d))))||
 (p.WKST&&!['MO','TU','WE','TH','FR','SA','SU'].includes(p.WKST))||(p.COUNT&&p.UNTIL)||
 (p.COUNT&&(!/^\d+$/.test(p.COUNT)||Number(p.COUNT)<1||Number(p.COUNT)>10000))||
 (p.INTERVAL&&(!/^\d+$/.test(p.INTERVAL)||Number(p.INTERVAL)<1||Number(p.INTERVAL)>999))||
 (p.UNTIL&&!/^\d{8}(T\d{6}Z)?$/.test(p.UNTIL)))throw Error('この繰り返し形式はGoogleカレンダーで編集してください');
 return p;
}
function splitRuleText_(p){return 'RRULE:'+Object.keys(p).map(k=>k+'='+p[k]).join(';')}
function splitRules_(rules,previous,dayShift=0){
 const p=splitRule_(rules);
 if(!Number.isInteger(previous)||previous<1||p.COUNT&&previous>=Number(p.COUNT))throw Error('先頭の予定はシリーズ全体から編集してください');
 const before={...p};delete before.UNTIL;before.COUNT=String(previous);
 const after={...p};if(p.COUNT)after.COUNT=String(Number(p.COUNT)-previous);
 if(p.BYDAY&&dayShift){
  const days=['MO','TU','WE','TH','FR','SA','SU'];
  after.BYDAY=p.BYDAY.split(',').map(d=>days[((days.indexOf(d)+dayShift)%7+7)%7]).join(',');
  after.WKST=days[((days.indexOf(p.WKST||'MO')+dayShift)%7+7)%7];
 }
 return {before:[splitRuleText_(before)],after:[splitRuleText_(after)]};
}
function sameRule_(a,b){
 try{const canon=r=>Object.entries({INTERVAL:'1',WKST:'MO',...splitRule_(r)}).sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>k+'='+(k==='BYDAY'?v.split(',').sort().join(','):v)).join(';');return canon(a)===canon(b)}catch(e){return false}
}
function originalStamp_(v){if(v?.date)return Date.parse(date_(v.date)+'T00:00:00Z');if(v?.dateTime)return Date.parse(v.dateTime);throw Error('元の繰り返し日時を確認できません')}
function followingPlan_(category,selected,master){
 if(!selected.recurringEventId||!selected.originalStartTime||!master.iCalUID)throw Error('個別の繰り返し予定を選択してください');
 splitRule_(master.recurrence);
 if(master.start?.dateTime&&master.start.timeZone&&master.start.timeZone!=='Asia/Tokyo')throw Error('日本時間以外の繰り返しはGoogleカレンダーで編集してください');
 const cutoff=originalStamp_(selected.originalStartTime);
 if(!Number.isFinite(cutoff)||originalStamp_(selected.start)!==cutoff)throw Error('移動済みの予定はGoogleカレンダーで編集してください');
 // The unexpanded list includes exceptions, including cancellations when showDeleted is enabled.
 let page='',pages=0,found=false;
 do{
  const url=path_(category)+'?singleEvents=false&showDeleted=true&maxResults=250&iCalUID='+encodeURIComponent(master.iCalUID)+(page?'&pageToken='+encodeURIComponent(page):'');
  const result=api_('get',url);
  for(const e of result.items||[]){if(e.id===master.id)found=true;if(e.recurringEventId===master.id)throw Error('個別変更・取消のあるシリーズはGoogleカレンダーで編集してください')}
  page=result.nextPageToken||'';pages++;
 }while(page&&pages<20);
 if(page||!found)throw Error('繰り返しの例外を確認できませんでした');
 const max=selected.originalStartTime.date?
  new Date(cutoff+2*86400000).toISOString():
  new Date(cutoff+1000).toISOString();
 page='';pages=0;let previous=0,seen=false,lastPrevious=-Infinity;
 do{
  const url=path_(category,master.id)+'/instances?showDeleted=true&maxResults=250&timeMax='+encodeURIComponent(max)+(page?'&pageToken='+encodeURIComponent(page):'');
  const result=api_('get',url);
  for(const e of result.items||[]){
   if(!e.originalStartTime)throw Error('繰り返し日時を確認できません');
   const stamp=originalStamp_(e.originalStartTime);
   if(e.id===selected.id&&stamp===cutoff)seen=true;
   if(stamp<cutoff){previous++;lastPrevious=Math.max(lastPrevious,stamp)}
  }
  page=result.nextPageToken||'';pages++;
 }while(page&&pages<20);
 if(page||!seen)throw Error('繰り返し回数を確認できませんでした');
 const rules=splitRules_(master.recurrence,previous);
 return {previous,cutoff,lastPrevious,...rules};
}
function getFollowingInfo(token,category,id){
 auth_(token);const {selected,master}=recurringPair_(category,id);
 const p=followingPlan_(category,selected,master);
 return {previous:p.previous,recurrence:p.after};
}
function followingBody_(master,selected,body,plan,override){
 if(!!selected.start.date!==!!body.start.date)throw Error('以降の予定の終日・時刻指定の切り替えはGoogleカレンダーで編集してください');
 const localDay=v=>v.date||Utilities.formatDate(new Date(v.dateTime),'Asia/Tokyo','yyyy-MM-dd');
 if(originalStamp_(body.start)<=plan.lastPrevious)throw Error('変更後の開始日時は直前の予定より後にしてください');
 const shift=Math.round((Date.parse(localDay(body.start)+'T00:00:00Z')-Date.parse(localDay(selected.start)+'T00:00:00Z'))/86400000);
 const rules=override?[recurrenceRule_(override,body.start)]:splitRules_(master.recurrence,plan.previous,shift).after;
 if(!rules[0])throw Error('繰り返し設定を確認してください');
 const p=splitRule_(rules);
 if(p.UNTIL){
  const start=body.start.date?body.start.date.replace(/-/g,''):new Date(body.start.dateTime).toISOString().replace(/[-:]/g,'').replace(/\.\d{3}Z$/,'Z');
  if(start>p.UNTIL)throw Error('新しい開始日が繰り返し終了日を超えています');
 }
 const out={...body,recurrence:rules};
 for(const key of ['colorId','reminders','transparency','visibility','extendedProperties','attachments','status'])if(master[key]!==undefined)out[key]=master[key];
 return out;
}
function saveFollowingEvent(token,x,masterEtag){
 auth_(token);writeAllowed_();
 if(!x.etag||x.originalCategory!==x.category||!/^[a-f0-9]{32}$/.test(x.requestId))throw Error('予定情報を再取得してください');
 const {body}=payload_(x),lock=LockService.getScriptLock();lock.waitLock(10000);
 try{
  writeAllowed_();const {selected,master}=recurringPair_(x.category,x.eventId);
  const newId='smc'+x.requestId;
  // An uncertain previous attempt must be reconciled before another write.
  const existing=api_('get',path_(x.category,newId));
  if(existing)throw Error('分割先が既に存在します。カレンダーと変更履歴を確認してください。分割先ID：'+newId);
  if(selected.etag!==x.etag||master.etag!==masterEtag)throw Error('予定が変更されました。再取得してください');
  const plan=followingPlan_(x.category,selected,master),next=followingBody_(master,selected,body,plan,x.recurrence);
  // Keep the original response key only when occurrence timestamps remain unchanged.
  const source=category_(x.category),suffix=selected.id.slice(master.id.length);
  const sameStart=originalStamp_(selected.start)===originalStamp_(body.start);
  if(!x.recurrence&&sameStart&&selected.id.startsWith(master.id+'_')&&/^_\d{8}(T\d{6}Z)?$/.test(suffix)){
   const shared=next.extendedProperties?.shared||{},original=shared.smcAttendanceSeries||source+':'+master.id;
   next.extendedProperties={...(next.extendedProperties||{}),shared:{...shared,smcAttendanceSeries:original}};
  }else if(next.extendedProperties?.shared?.smcAttendanceSeries){
   const shared={...next.extendedProperties.shared};delete shared.smcAttendanceSeries;
   next.extendedProperties={...next.extendedProperties,shared};
  }
  if(x.kindChanged===true){
   if(!['match','tournament','practice','camp','event','other'].includes(x.kind))throw Error('種別を確認してください');
   next.extendedProperties={...(master.extendedProperties||{}),shared:{...(next.extendedProperties?.shared||{}),kind:x.kind}};
  }
  const cut={recurrence:plan.before};
  reserveWrite_(false,0);reserveWrite_(false,0);
  backup_('split-before',x.category,master.id,master,cut);
  backup_('split-create',x.category,newId,null,next);
  let created;
  try{
   created=api_('post',path_(x.category)+'?supportsAttachments=true',{...next,id:newId});
  }catch(err){
   throw Error('分割先の作成結果を確認してください。ID：'+newId+'。'+String(err.message||err));
  }
  try{
   const checked=verify_(api_('get',path_(x.category,newId)),next);
   if(!sameRule_(checked.recurrence,next.recurrence))throw Error('新シリーズの繰り返し設定を確認できません');
   api_('patch',path_(x.category,master.id)+'?supportsAttachments=true',cut,master.etag);
   const truncated=api_('get',path_(x.category,master.id));
   if(!truncated||!truncated.recurrence||!sameRule_(truncated.recurrence,plan.before))throw Error('元シリーズの終了を確認できません');
   return publicEvent_(verify_(api_('get',path_(x.category,newId)),next));
  }catch(err){
   // Never delete the new series if the original update may have succeeded.
   let oldNow,newNow;
   try{oldNow=api_('get',path_(x.category,master.id));newNow=api_('get',path_(x.category,newId))}catch(e){throw Error('分割結果が未確認です。管理者は変更履歴と両シリーズを確認してください。分割先ID：'+newId)}
   if(sameRule_(oldNow?.recurrence,plan.before)&&newNow){
    return publicEvent_(verify_(newNow,next));
   }
   if(oldNow?.etag===master.etag&&newNow&&created?.etag===newNow.etag){
    try{backup_('split-rollback',x.category,newId,newNow,null);api_('delete',path_(x.category,newId),undefined,newNow.etag);
     const gone=api_('get',path_(x.category,newId));if(gone&&gone.status!=='cancelled')throw Error('未確認');
    }catch(e){throw Error('分割先の取り消しを確認できません。管理者に連絡してください。ID：'+newId)}
    throw Error('元シリーズを更新できなかったため分割先を取り消しました。再取得してください');
   }
   throw Error('分割結果を管理者が確認してください。分割先ID：'+newId);
  }
 }finally{lock.releaseLock()}
}

function saveRecurringEvent(token,x,scope,masterEtag){
 auth_(token);writeAllowed_();if(!['instance','series'].includes(scope)||!x.etag||x.originalCategory!==x.category)throw Error('編集範囲を確認してください');
 const {body}=payload_(x),lock=LockService.getScriptLock();lock.waitLock(10000);
 try{
  writeAllowed_();const {selected,master}=recurringPair_(x.category,x.eventId);
  if(selected.etag!==x.etag||master.etag!==masterEtag)throw Error('予定が変更されました。再取得してください');
  if(scope==='instance'&&!selected.recurringEventId)throw Error('個別予定を選択してください');
  if(scope==='instance'&&x.recurrence)throw Error('繰り返し設定はシリーズ全体で変更してください');
  const old=scope==='series'?master:selected;
  if(scope==='series'){
   if(x.preserveSchedule===true){body.start=master.start;body.end=master.end}
   else Object.assign(body,shiftSeriesSchedule_(master,selected,body));
   if(x.recurrence){const rule=recurrenceRule_(x.recurrence,body.start);if(!rule)throw Error('シリーズの繰り返し設定を確認してください');body.recurrence=[rule]}
  }else if(x.preserveSchedule===true){body.start=old.start;body.end=old.end}
  if(x.kindChanged===true){if(!['match','tournament','practice','camp','event','other'].includes(x.kind))throw Error('種別を確認してください');body.extendedProperties={...(old.extendedProperties||{}),shared:{...(old.extendedProperties?.shared||{}),kind:x.kind}}}
  reserveWrite_(false,0);backup_('update-'+scope,x.category,old.id,old,body);
  api_('patch',path_(x.category,old.id)+'?supportsAttachments=true',body,old.etag);
  return publicEvent_(verify_(api_('get',path_(x.category,old.id)),body));
 }finally{lock.releaseLock()}
}
function deleteRecurringEvent(token,category,id,etag,masterEtag,scope){
 auth_(token);writeAllowed_();if(!['instance','series'].includes(scope))throw Error('削除範囲を確認してください');
 const lock=LockService.getScriptLock();lock.waitLock(10000);
 try{
  writeAllowed_();const {selected,master}=recurringPair_(category,id);
  if(selected.etag!==etag||master.etag!==masterEtag)throw Error('予定が変更されました。再取得してください');
  if(scope==='instance'&&!selected.recurringEventId)throw Error('個別予定を選択してください');
  const old=scope==='series'?master:selected;
  reserveWrite_(false,0);backup_('delete-'+scope,category,old.id,old,null);
  api_('delete',path_(category,old.id),undefined,old.etag);
  const after=api_('get',path_(category,old.id));if(after&&after.status!=='cancelled')throw Error('削除結果を確認できません。再取得してください');
  return {deleted:true};
 }finally{lock.releaseLock()}
}

// Move only public, non-recurring events. Preserve the original attendance key.
function moveEvent(token,category,destination,id,etag){
 auth_(token);writeAllowed_();
 if(category===destination||!id||typeof id!=='string'||id.length>1024||/[\x00-\x1f/]/.test(id)||!etag)throw Error('移動元・移動先を確認してください');
 const source=category_(category),target=category_(destination);
 if(source===target)throw Error('同じカテゴリーには移動できません');
 const lock=LockService.getScriptLock();lock.waitLock(10000);
 try{
  writeAllowed_();const old=api_('get',path_(category,id));
  if(!publicEventAllowed_(old)||old.recurringEventId||old.recurrence)throw Error('公開の単独予定のみ移動できます');
  if(old.etag!==etag)throw Error('予定が変更されました。再取得してください');
  const shared=old.extendedProperties?.shared||{},marker=shared.smcAttendanceSource||source+':'+id;
  const allowed=Object.values(IDS).concat([props_().getProperty('WOMEN_CALENDAR_ID'),props_().getProperty('TEST_CALENDAR_ID')]).filter(Boolean);
  if(!allowed.some(cal=>marker.startsWith(cal+':')&&/^[a-zA-Z0-9_-]+$/.test(marker.slice(cal.length+1))))throw Error('出欠の識別情報を確認できません');
  reserveWrite_(false,0);reserveWrite_(false,0);
  const patch={extendedProperties:{...(old.extendedProperties||{}),shared:{...shared,smcAttendanceSource:marker}}};
  backup_('move-prepare',category,id,old,{destination,marker});
  const prepared=api_('patch',path_(category,id)+'?supportsAttachments=true',patch,etag);
  try{
   const moved=api_('post',path_(category,id)+'/move?destination='+encodeURIComponent(target)+'&sendUpdates=none',undefined,prepared.etag);
   const result=api_('get',path_(destination,moved.id));
   if(!publicEventAllowed_(result)||result.extendedProperties?.shared?.smcAttendanceSource!==marker)throw Error('移動先の照合に失敗');
   return publicEvent_(result);
  }catch(e){throw Error('移動結果を確認してください。移動元・移動先と変更履歴を確認してください。予定ID：'+id+'。'+String(e.message||e))}
 }finally{lock.releaseLock()}
}

function saveEvent(token,x){auth_(token);writeAllowed_();const {body}=payload_(x);if(!x.eventId&&x.recurrence){const rule=recurrenceRule_(x.recurrence,body.start);if(rule)body.recurrence=[rule]}const lock=LockService.getScriptLock();lock.waitLock(10000);try{writeAllowed_();if(x.eventId){if(!x.etag||x.originalCategory!==x.category)throw Error('カテゴリー移動は未対応です');const old=api_('get',path_(x.category,x.eventId));if(old&&old.etag!==x.etag)throw Error('他の端末で予定が変更されました。再取得してください');if(!publicEventAllowed_(old)||old.recurringEventId||old.recurrence)throw Error('繰り返し予定はGoogleで編集してください');if(x.preserveSchedule===true){body.start=old.start;body.end=old.end}if(x.kindChanged===true){if(!['match','tournament','practice','camp','event','other'].includes(x.kind))throw Error('種別を確認してください');body.extendedProperties={...(old.extendedProperties||{}),shared:{...(old.extendedProperties?.shared||{}),kind:x.kind}}}reserveWrite_(false,0);backup_('update',x.category,x.eventId,old,body);api_('patch',path_(x.category,x.eventId)+'?supportsAttachments=true',body,x.etag);return publicEvent_(verify_(api_('get',path_(x.category,x.eventId)),body))}if(!/^[a-f0-9]{32}$/.test(x.requestId))throw Error('再送識別子不正');const id='smc'+x.requestId;const prior=api_('get',path_(x.category,id));if(!prior){reserveWrite_(false,0);backup_('create',x.category,id,null,body);api_('post',path_(x.category),{...body,id})}else if(!publicEventAllowed_(prior))throw Error('この予定は公開編集の対象外です');return publicEvent_(verify_(api_('get',path_(x.category,id)),body))}finally{lock.releaseLock()}}
function checkFolder_(folder){const expected=mode_()==='test'?'吉見SMC_連携テスト':'吉見SMC_カレンダー資料';if(folder.getName()!==expected||folder.getOwner()?.getEmail()!==OWNER||folder.getSharingAccess()!==DriveApp.Access.PRIVATE||[...folder.getEditors(),...folder.getViewers()].some(u=>u.getEmail()!==OWNER))throw Error('指定されたSMC所有の非公開専用フォルダを確認してください')}
// OCR is disabled in production unless the owner explicitly enables it.
// Pending records are private script properties; only our UUID-named documents are reconciled.
function ocrReconcile_(folder,p,headers,now){
 let pending;try{pending=JSON.parse(p.getProperty('OCR_PENDING_V1')||'[]')}catch(e){throw Error('一時ファイルの管理情報を確認してください')}
 if(!Array.isArray(pending)||pending.length>50)throw Error('一時ファイルの管理情報を確認してください');
 const keep=[];
 for(const item of pending){
  if(!item||!/^_SMC_OCR_[a-f0-9]{32}$/.test(item.name||'')||!Number.isFinite(item.at)||item.at>now)throw Error('一時ファイルの管理情報を確認してください');
  // Another execution may have timed out before receiving a response. Never touch a recent request.
  if(now-item.at<900000){keep.push(item);continue}
  try{
   const files=folder.getFilesByName(item.name);let count=0;
   while(files.hasNext()){
    const file=files.next();if(++count>2||file.getOwner()?.getEmail()!==OWNER||file.getSharingAccess()!==DriveApp.Access.PRIVATE||[...file.getEditors(),...file.getViewers()].some(u=>u.getEmail()!==OWNER))throw Error('一時ファイルの所有者または共有設定が不正です');
    const res=UrlFetchApp.fetch('https://www.googleapis.com/drive/v3/files/'+encodeURIComponent(file.getId()),{method:'delete',headers,muteHttpExceptions:true});
    if(![204,404].includes(res.getResponseCode()))throw Error('一時ファイルの削除に失敗しました');
   }
   // Keep unresolved records until the file is found or an administrator investigates.
   if(count===0)keep.push(item);
  }catch(e){keep.push(item);p.setProperty('OCR_PENDING_V1',JSON.stringify(keep.concat(pending.slice(pending.indexOf(item)+1))));throw Error('一時ファイルの後片付けを確認できません。管理者に連絡してください')}
 }
 p.setProperty('OCR_PENDING_V1',JSON.stringify(keep));return keep;
}
function testOcrAnnouncement(token,x){
 auth_(token);writeAllowed_();
 const mode=mode_(),p=props_();if(mode!=='test'&&(mode!=='production'||p.getProperty('OCR_ENABLED')!=='yes'))throw Error('画像・PDFの読み取りは停止中です');
 if(!x||typeof x.name!=='string'||typeof x.base64!=='string'||x.base64.length>2700000)throw Error('2MB以下のファイルを選んでください');
 const ext=x.name.split('.').pop().toLowerCase(), signatures={pdf:[37,80,68,70],png:[137,80,78,71,13,10,26,10],jpg:[255,216,255],jpeg:[255,216,255]},mime={pdf:'application/pdf',png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg'};
 if(!signatures[ext])throw Error('PDF・PNG・JPEGに対応しています');
 const bytes=Utilities.base64Decode(x.base64);if(!bytes.length||bytes.length>2000000||!signatures[ext].every((b,i)=>(bytes[i]&255)===b))throw Error('ファイルのサイズまたは形式を確認してください');
 const folder=DriveApp.getFolderById(p.getProperty('DRIVE_FOLDER_ID'));checkFolder_(folder);
 const lock=LockService.getScriptLock();lock.waitLock(10000);
 try{
  // Serialize reconciliation and creation: a request in flight must never be mistaken for an orphan.
  writeAllowed_();if(mode_()!==mode||(mode==='production'&&p.getProperty('OCR_ENABLED')!=='yes'))throw Error('画像・PDFの読み取りは停止中です');
  const now=Date.now(),headers={Authorization:'Bearer '+ScriptApp.getOAuthToken()},pending=ocrReconcile_(folder,p,headers,now);
  if(pending.length>=10)throw Error('一時ファイルの確認待ちが多いため、時間をおいて再試行してください');
  const day=new Date(now).toISOString().slice(0,10),hour=new Date(now).toISOString().slice(0,13);let q;try{q=JSON.parse(p.getProperty('OCR_QUOTA_V1')||'{}')}catch(e){throw Error('読み取り上限の設定を確認してください')}
  if(q.day!==day)q={day,hour,count:0,hourCount:0,bytes:0};if(!['count','hourCount','bytes'].every(k=>Number.isSafeInteger(q[k])&&q[k]>=0)||typeof q.hour!=='string')throw Error('読み取り上限の設定を確認してください');if(q.hour!==hour){q.hour=hour;q.hourCount=0}
  if(q.count>=100||q.hourCount>=20||q.bytes+bytes.length>200000000)throw Error('読み取りの利用上限に達しました。時間をおいて再試行してください');
  q.count++;q.hourCount++;q.bytes+=bytes.length;p.setProperty('OCR_QUOTA_V1',JSON.stringify(q));
  const uuid=Utilities.getUuid().replace(/-/g,'').toLowerCase();if(!/^[a-f0-9]{32}$/.test(uuid))throw Error('一時ファイルの識別に失敗しました');
  const name='_SMC_OCR_'+uuid,record={name,at:now};pending.push(record);p.setProperty('OCR_PENDING_V1',JSON.stringify(pending));
  const boundary='smcocr'+Utilities.getUuid().replace(/-/g,''),metadata={name,mimeType:'application/vnd.google-apps.document',parents:[folder.getId()]};
  const head='--'+boundary+'\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n'+JSON.stringify(metadata)+'\r\n--'+boundary+'\r\nContent-Type: '+mime[ext]+'\r\n\r\n',tail='\r\n--'+boundary+'--\r\n';
  const data=Utilities.newBlob(head,'text/plain').getBytes().concat(bytes,Utilities.newBlob(tail,'text/plain').getBytes());let id='',result='',cleanupError=false;
  try{
   const created=UrlFetchApp.fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&ocrLanguage=ja&fields=id',{method:'post',contentType:'multipart/related; boundary='+boundary,headers,payload:data,muteHttpExceptions:true});
   if(created.getResponseCode()<200||created.getResponseCode()>=300)throw Error('Googleドライブへの変換に失敗しました（'+created.getResponseCode()+'）');
   id=JSON.parse(created.getContentText()).id;if(!/^[A-Za-z0-9_-]+$/.test(id||''))throw Error('一時ファイルを確認できません');
   const exported=UrlFetchApp.fetch('https://www.googleapis.com/drive/v3/files/'+encodeURIComponent(id)+'/export?mimeType=text%2Fplain',{method:'get',headers,muteHttpExceptions:true});
   if(exported.getResponseCode()!==200)throw Error('読み取った文字を取得できません（'+exported.getResponseCode()+'）');
   result=exported.getContentText('UTF-8').trim();if(!result)throw Error('文字を読み取れませんでした');
  }finally{
   if(id){try{const del=UrlFetchApp.fetch('https://www.googleapis.com/drive/v3/files/'+encodeURIComponent(id),{method:'delete',headers,muteHttpExceptions:true});if(![204,404].includes(del.getResponseCode()))cleanupError=true;else p.setProperty('OCR_PENDING_V1',JSON.stringify(pending.filter(v=>v.name!==name)))}catch(e){cleanupError=true}}
   if(cleanupError)throw Error('一時データの削除を確認できません。管理者に連絡してください');
  }
  return {text:result};
 }finally{lock.releaseLock()}
}
function uploadMaterial(token,x){auth_(token);writeAllowed_();const folderId=props_().getProperty('DRIVE_FOLDER_ID');if(!folderId)throw Error('資料フォルダ未設定');if(x.publicConfirmed!==true)throw Error('公開用資料の確認が必要です');if(!/^[a-f0-9]{32}$/.test(x.requestId))throw Error('再送識別子不正');const name=clean_(x.name,180);if(!/\.(pdf|png|jpe?g|webp|xlsx|docx)$/i.test(name))throw Error('対応外ファイル');if(typeof x.base64!=='string'||x.base64.length>7000000)throw Error('上限5MB');const bytes=Utilities.base64Decode(x.base64);if(bytes.length>5000000||!bytes.length)throw Error('上限5MB');const ext=name.split('.').pop().toLowerCase();const signatures={pdf:[37,80,68,70],png:[137,80,78,71,13,10,26,10],jpg:[255,216,255],jpeg:[255,216,255],webp:[82,73,70,70],xlsx:[80,75,3,4],docx:[80,75,3,4]};if(!signatures[ext].every((b,i)=>(bytes[i]&255)===b))throw Error('ファイル形式不一致');const mime={pdf:'application/pdf',png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',webp:'image/webp',xlsx:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',docx:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'}[ext];const lock=LockService.getScriptLock();lock.waitLock(10000);try{writeAllowed_();const folder=DriveApp.getFolderById(folderId);checkFolder_(folder);if(!['要綱','対戦表','駐車場・会場図','その他'].includes(x.kind))throw Error('資料区分不正');const event=api_('get',path_(x.category,x.eventId));if(!publicEventAllowed_(event))throw Error('対象予定を確認');const filename=x.requestId+'_'+name;const found=folder.getFilesByName(filename);reserveWrite_(true,bytes.length);backup_('upload',x.category,x.eventId,event,{kind:x.kind,filename,requestId:x.requestId});const file=found.hasNext()?found.next():folder.createFile(Utilities.newBlob(bytes,mime,filename));if(file.getOwner()?.getEmail()!==OWNER)throw Error('ファイル所有者不一致');if(!equal_(Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, file.getBlob().getBytes())),Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,bytes))))throw Error('同じ再送IDのファイル内容が異なります');writeAllowed_();file.setSharing(DriveApp.Access.ANYONE_WITH_LINK,DriveApp.Permission.VIEW);if(file.getSharingAccess()!==DriveApp.Access.ANYONE_WITH_LINK||file.getSharingPermission()!==DriveApp.Permission.VIEW)throw Error('共有設定を確認できません');const url=file.getUrl();const description=event.description||'';if(!description.includes(url))api_('patch',path_(x.category,x.eventId)+'?supportsAttachments=true',{description:description+'\n【'+x.kind+'】\n'+name+'\n'+url},event.etag);const verified=api_('get',path_(x.category,x.eventId));if(!verified?.description?.includes(url))throw Error('資料リンク反映未確認。同じ操作を再試行してください');return {url,name,id:file.getId()}}finally{lock.releaseLock()}}

// Remove exactly one uploadMaterial block. Never rewrite an unrelated section or a Calendar attachment.
function withoutUploadedMaterial_(description,kind,url){
 if(!['要綱','対戦表','駐車場・会場図','その他'].includes(kind)||!/^https:\/\/drive\.google\.com\/[^\s<>"']+$/.test(url))throw Error('資料を確認してください');
 const raw=String(description||''),re=/(^|\n)【(要綱|対戦表|駐車場・会場図|その他)】\r?\n([a-f0-9]{32}_[^\r\n]{1,180})\r?\n(https:\/\/drive\.google\.com\/[^\s<>"']+)/g;
 const matches=[...raw.matchAll(re)].filter(m=>m[2]===kind&&m[4]===url);
 if(matches.length!==1)throw Error('この資料は個別削除できません。予定を再取得して確認してください');
 const match=matches[0],start=match.index,end=start+match[0].length;
 return raw.slice(0,start)+raw.slice(end);
}
function removeUploadedMaterial(token,category,id,etag,kind,url){
 auth_(token);writeAllowed_();
 if(typeof id!=='string'||!id||id.length>1024||/[\x00-\x1f/]/.test(id)||typeof etag!=='string'||!etag||etag.length>256)throw Error('予定を再取得してください');
 const lock=LockService.getScriptLock();lock.waitLock(10000);
 try{
  writeAllowed_();const old=api_('get',path_(category,id));
  if(!publicEventAllowed_(old)||old.etag!==etag)throw Error('別の端末で予定が変更されました。再取得してください');
  if((old.attachments||[]).some(a=>a.fileUrl===url))throw Error('Googleカレンダーの添付資料はカレンダーから変更してください');
  const description=withoutUploadedMaterial_(old.description,kind,url);
  reserveWrite_(false,0);backup_('remove-material',category,id,old,{kind,url,description});
  api_('patch',path_(category,id)+'?supportsAttachments=true',{description},etag);
  const verified=api_('get',path_(category,id));
  if(verified?.description!==description||!publicEventAllowed_(verified))throw Error('削除結果を確認できません。予定を再取得してください');
  return publicEvent_(verified);
 }finally{lock.releaseLock()}
}


