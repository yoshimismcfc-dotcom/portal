// ============================================================
// Firebase config - yoshimi-smc-portal
// ============================================================

var FIREBASE_CONFIG = {
  apiKey:            "AIzaSyCzJUtjC4ODuw2zO7yg4KR6TqILE05_jNk",
  authDomain:        "yoshimi-smc-portal.firebaseapp.com",
  databaseURL:       "https://yoshimi-smc-portal-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId:         "yoshimi-smc-portal",
  storageBucket:     "yoshimi-smc-portal.firebasestorage.app",
  messagingSenderId: "155203351289",
  appId:             "1:155203351289:web:72d49675b0243684922828"
};

var FIREBASE_READY = false;
var FIREBASE_DB = null;
var FIREBASE_AUTH = null;
var FIREBASE_CALLBACKS = [];
var FIREBASE_FAILED = false;
var FIREBASE_SAVE_TIMEOUT = 8000;
var FIREBASE_LISTENERS = [];
var FIREBASE_REFRESH_TIMER = null;
var FIREBASE_LAST_REFRESH_AT = 0;

function onFirebaseReady(cb){
  if(FIREBASE_READY) cb(FIREBASE_DB);
  else FIREBASE_CALLBACKS.push(cb);
}

(function(){
  if(!document.currentScript || !document.currentScript.src) return;
  var helper=document.createElement("script");
  helper.src=new URL("smc-private-access.js",document.currentScript.src).href;
  document.head.appendChild(helper);
})();

(function(){
  var scripts = [
    "https://www.gstatic.com/firebasejs/9.23.0/firebase-app-compat.js",
    "https://www.gstatic.com/firebasejs/9.23.0/firebase-database-compat.js",
    "https://www.gstatic.com/firebasejs/9.23.0/firebase-auth-compat.js"
  ];
  var connectionNotice = null;
  function clearConnectionNotice(){
    if(connectionNotice){ connectionNotice.remove(); connectionNotice = null; }
  }
  function showConnectionNotice(retry){
    function mount(){
      clearConnectionNotice();
      var notice = document.createElement("aside");
      notice.setAttribute("role","status");
      notice.style.cssText = "position:fixed;bottom:12px;left:12px;right:12px;z-index:10001;max-width:480px;margin:auto;padding:14px;border-radius:12px;background:#172a4d;color:white;font:16px/1.5 system-ui";
      var message = document.createElement("p");
      message.textContent = "クラウド接続を読み込めませんでした。通信を確認して再試行してください。";
      var button = document.createElement("button");
      button.type = "button"; button.textContent = "接続を再試行";
      button.style.cssText = "min-height:44px;padding:8px 14px;font:inherit";
      button.onclick = function(){ button.disabled = true; retry(); };
      notice.append(message,button); document.body.appendChild(notice); connectionNotice = notice;
    }
    if(document.body) mount();
    else document.addEventListener("DOMContentLoaded",mount,{once:true});
  }
  function finishFirebaseInitialization(authAvailable){
    try{
      if(!firebase.apps.length) firebase.initializeApp(FIREBASE_CONFIG);
      FIREBASE_DB = firebase.database();
      FIREBASE_AUTH = authAvailable && typeof firebase.auth === "function" ? firebase.auth() : null;
      // Restore the existing device session before listeners start. Anonymous
      // authentication requires no Google login screen.
      var ready = function(){
        clearConnectionNotice();
        FIREBASE_FAILED = false;
        FIREBASE_READY = true;
        var callbacks = FIREBASE_CALLBACKS;
        FIREBASE_CALLBACKS = [];
        callbacks.forEach(function(cb){
          try{ cb(FIREBASE_DB); }
          catch(error){ console.error("[SMC Portal] Firebase callback error:", error); }
        });
        console.log("[SMC Portal] Firebase ready");
      };
      if(!FIREBASE_AUTH){ ready(); return; }
      var settled = false, unsubscribe = function(){};
      var deviceOptIn = false;
      try{
        if(location.pathname.endsWith('/device-access.html')){
          localStorage.setItem('smcDeviceAccessOptIn','1');
        }
        deviceOptIn = localStorage.getItem('smcDeviceAccessOptIn') === '1';
      }catch(e){
        deviceOptIn = location.pathname.endsWith('/device-access.html');
      }
      var finish = function(){
        if(settled) return;
        settled = true;
        clearTimeout(timer);
        unsubscribe();
        ready();
      };
      var timer = setTimeout(finish, 8000);
      unsubscribe = FIREBASE_AUTH.onAuthStateChanged(function(user){
        if(user || !deviceOptIn){ finish(); return; }
        FIREBASE_AUTH.signInAnonymously().then(finish, function(error){
          console.warn("[SMC Portal] Device session unavailable:", error.code);
          finish();
        });
      }, finish);
    }catch(e){
      FIREBASE_FAILED = true;
      console.error("[SMC Portal] Firebase init error:", e);
      showConnectionNotice(function(){ finishFirebaseInitialization(authAvailable); });
    }
  }

  function loadFirebaseScript(index){
    var src = scripts[index];
    var s = document.createElement("script");
    s.src = src;
    s.onload = function(){
      if(index < scripts.length - 1) loadFirebaseScript(index + 1);
      else finishFirebaseInitialization(true);
    };
    s.onerror = function(){
      console.error("[SMC Portal] Firebase SDK load error:", src);
      // 認証SDKだけが取得できない場合も、通常の在庫閲覧・入力は止めない。
      if(index === scripts.length - 1) finishFirebaseInitialization(false);
      else {
        FIREBASE_FAILED = true;
        showConnectionNotice(function(){ loadFirebaseScript(index); });
      }
    };
    document.head.appendChild(s);
  }
  loadFirebaseScript(0);
})();

function readLocalResult(localKey, fallback){
  try{
    if(!localKey) return { has: false, value: fallback };
    var raw = localStorage.getItem(localKey);
    if(!raw) return { has: false, value: fallback };
    var parsed = JSON.parse(raw);
    var isEmpty = parsed === null || parsed === undefined ||
      (Array.isArray(parsed) && parsed.length === 0) ||
      (typeof parsed === "object" && !Array.isArray(parsed) && Object.keys(parsed).length === 0);
    return { has: !isEmpty, value: isEmpty ? fallback : parsed };
  }catch(e){
    return { has: false, value: fallback };
  }
}

function firebaseValueSignature(value){
  try{ return JSON.stringify(value); }
  catch(e){ return String(value); }
}

function deliverFirebaseCloudValue(record, val, reason){
  var latest = (val !== null && val !== undefined) ? val : record.fallback;
  var signature = firebaseValueSignature(latest);
  if(record.lastCloudSignature === signature) return false;
  record.lastCloudSignature = signature;

  try{
    if(record.localKey) localStorage.setItem(record.localKey, JSON.stringify(latest));
  }catch(cacheError){
    console.warn("[SMC Portal] latest cache update error:", record.localKey, cacheError);
  }

  record.callback(latest, {
    source:"cloud",
    authoritative:true,
    empty:val === null || val === undefined,
    refreshReason:reason || "listener"
  });
  try{
    window.dispatchEvent(new CustomEvent("smc:data-refreshed", {
      detail:{path:record.path, reason:reason || "listener"}
    }));
  }catch(eventError){}
  return true;
}

function dbListen(path, callback, localKey, fallback){
  var deliveredLocal = false;
  var record = {
    path:path,
    callback:callback,
    localKey:localKey,
    fallback:fallback,
    lastCloudSignature:null,
    applyCloud:null
  };
  FIREBASE_LISTENERS.push(record);

  function deliverLocal(){
    if(deliveredLocal) return;
    var local = readLocalResult(localKey, fallback);
    if(!local.has) return;
    deliveredLocal = true;
    callback(local.value, {source:"local", authoritative:false});
  }

  // 保存済みデータを先に表示し、クラウドの最新値が届いた時だけ差し替える。
  deliverLocal();

  if(typeof FIREBASE_CONFIG === "undefined" || FIREBASE_CONFIG.apiKey === "YOUR_API_KEY"){
    if(!deliveredLocal) callback(fallback, {source:"fallback", authoritative:false});
    return;
  }

  window.setTimeout(function(){
    if(!deliveredLocal && !FIREBASE_READY){
      callback(fallback, {source:"fallback", authoritative:false});
    }
  }, 3500);

  onFirebaseReady(function(db){
    record.applyCloud = function(val, reason){
      return deliverFirebaseCloudValue(record, val, reason);
    };
    db.ref(path).on("value", function(snap){
      record.applyCloud(snap.val(), "listener");
    }, function(err){
      console.error("[SMC Portal] dbListen error:", path, err);
      if(window.SMCPrivateAccess && SMCPrivateAccess.denied(err)) SMCPrivateAccess.show();
      var local = readLocalResult(localKey, fallback);
      callback(local.has ? local.value : fallback, {source:local.has ? "local-error" : "error", authoritative:false});
    });
  });
}

// ホーム画面アプリの画面復帰・戻る操作では、ページを強制再読込せず、
// 登録済みのFirebaseデータだけを再確認する。
function refreshFirebaseListeners(reason){
  if(FIREBASE_REFRESH_TIMER) window.clearTimeout(FIREBASE_REFRESH_TIMER);
  FIREBASE_REFRESH_TIMER = window.setTimeout(function(){
    FIREBASE_REFRESH_TIMER = null;
    var now = Date.now();
    if(now - FIREBASE_LAST_REFRESH_AT < 600) return;
    FIREBASE_LAST_REFRESH_AT = now;

    onFirebaseReady(function(db){
      try{ if(typeof db.goOnline === "function") db.goOnline(); }catch(onlineError){}
      FIREBASE_LISTENERS.forEach(function(record){
        db.ref(record.path).once("value").then(function(snap){
          if(record.applyCloud) record.applyCloud(snap.val(), reason || "resume");
        }).catch(function(error){
          console.warn("[SMC Portal] resume refresh error:", record.path, error);
        });
      });
    });
  }, 900);
}

(function setupFirebaseResumeRefresh(){
  if(typeof window.addEventListener !== "function" || typeof document.addEventListener !== "function") return;
  function refresh(reason){ refreshFirebaseListeners(reason); }
  window.addEventListener("pageshow", function(event){
    refresh(event && event.persisted ? "back-forward-cache" : "page-show");
  });
  window.addEventListener("focus", function(){ refresh("window-focus"); });
  window.addEventListener("online", function(){ refresh("online"); });
  document.addEventListener("visibilitychange", function(){
    if(document.visibilityState === "visible") refresh("app-visible");
  });
})();

function emitSaveStatus(detail){
  try{
    window.dispatchEvent(new CustomEvent("smc:save-status", {detail:detail}));
  }catch(e){
    console.log("[SMC Portal] save status:", detail);
  }
}

function dbSave(path, data, localKey, onSuccess, onError){
  emitSaveStatus({saving:true,path:path,ok:false});
  var localSaved = Boolean(localKey);
  try{
    if(localKey) localStorage.setItem(localKey, JSON.stringify(data));
  }catch(e){
    localSaved = false;
    console.error("[SMC Portal] localStorage save error:", e);
  }

  if(typeof FIREBASE_CONFIG === "undefined" || FIREBASE_CONFIG.apiKey === "YOUR_API_KEY"){
    var localResult = {
      ok: localSaved,
      path: path,
      localSaved: localSaved,
      cloudSaved: false,
      localOnly: true,
      queued: false,
      error: localSaved ? null : "端末への保存に失敗しました"
    };
    emitSaveStatus(localResult);
    if(localSaved && onSuccess) onSuccess(localResult);
    if(!localSaved && onError) onError(localResult);
    return Promise.resolve(localResult);
  }

  return new Promise(function(resolve){
    var settled = false;
    var waitingNoticeSent = false;
    var writeStarted = false;

    function settle(result){
      if(settled) return;
      settled = true;
      emitSaveStatus(result);
      if(result.ok){
        if(onSuccess) onSuccess(result);
      }else if(onError){
        onError(result);
      }
      resolve(result);
    }

    var timer = window.setTimeout(function(){
      waitingNoticeSent = true;
      settle({
        ok: false,
        path: path,
        localSaved: localSaved,
        cloudSaved: false,
        localOnly: false,
        queued: writeStarted,
        error: "クラウド接続がタイムアウトしました"
      });
    }, FIREBASE_SAVE_TIMEOUT);

    onFirebaseReady(function(db){
      // A request that timed out before initialization must never be sent later.
      if(settled) return;
      writeStarted = true;
      Promise.resolve().then(function(){ return db.ref(path).set(data); }).then(function(){
        window.clearTimeout(timer);
        var result = {
          ok: true,
          path: path,
          localSaved: localSaved,
          cloudSaved: true,
          localOnly: false,
          queued: false,
          error: null,
          syncedAfterTimeout: waitingNoticeSent
        };
        if(settled){
          emitSaveStatus(result);
          return;
        }
        settle(result);
      }).catch(function(err){
        window.clearTimeout(timer);
        console.error("[SMC Portal] dbSave error:", path, err);
        settle({
          ok: false,
          path: path,
          localSaved: localSaved,
          cloudSaved: false,
          localOnly: false,
          queued: false,
          error: err && err.message ? err.message : "クラウド保存に失敗しました"
        });
      });
    });
  });
}

/* ===== 共通の文字列・URL安全化 ===== */
function escapeHtml(value){
  return String(value == null ? "" : value)
    .replace(/&/g,"&amp;")
    .replace(/</g,"&lt;")
    .replace(/>/g,"&gt;")
    .replace(/"/g,"&quot;")
    .replace(/'/g,"&#39;");
}

function normalizeExternalUrl(value){
  var raw = String(value || "").trim();
  if(!raw) return "";
  try{
    var parsed = new URL(raw, window.location.href);
    if(parsed.protocol !== "https:") return "";
    return parsed.href;
  }catch(e){
    return "";
  }
}

// 既存のインラインイベントへ値を渡す場合の安全な1引数表現。
// JSON文字列化した後にHTML属性用エスケープを行う。
function inlineJsArg(value){
  return escapeHtml(JSON.stringify(String(value == null ? "" : value)));
}

