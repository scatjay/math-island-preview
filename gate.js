// 登入＋解密載入器（T-83）。payload.bin＝前 12 位元組 IV＋AES-256-GCM 密文（含 16 位元組標籤）。
// 金鑰放在 Firebase RTDB mathPreview/key（base64），只有規則允許的帳號讀得到；這裡不放任何名單或金鑰。
// 網頁用 Firebase 設定（公開識別碼，不是密碼；帳號A 12-03 提供，見 _work_wave2/firebase_web_config_1203.txt）
var FIREBASE_CONFIG = {
  apiKey: "AIzaSyBwPR0oE5VK0eBlqq8JY1B56UXy3R9cyng",
  authDomain: "gen-lang-client-0929530380.firebaseapp.com",
  databaseURL: "https://gen-lang-client-0929530380-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "gen-lang-client-0929530380"
};
(function () {
  var V = 'https://www.gstatic.com/firebasejs/10.12.2/';
  var $ = function (id) { return document.getElementById(id); };
  function say(t) { $('msg').textContent = t || ''; }
  function err(t) { $('err').textContent = t || ''; }
  function busy(b) { $('go').disabled = !!b; }
  function load(src) {
    return new Promise(function (ok, no) {
      var s = document.createElement('script'); s.src = src; s.onload = ok;
      s.onerror = function () { no(new Error('載入失敗：' + src)); }; document.head.appendChild(s);
    });
  }
  function b64bytes(s) { var b = atob(s), u = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; }
  var TYPES = { webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg', json: 'application/json', js: 'text/javascript' };

  // 寫進遊戲頁最前面：把 hd/… 路徑換成解密後的 blob 網址；讀回來時仍給原路徑，遊戲程式不用改
  function shim(map) {
    return '<script>(function(){var M=' + JSON.stringify(map).replace(/</g, '\\u003c') + ';'
      + 'function m(v){return (typeof v==="string"&&M[v.replace(/^\\.\\//,"")])||v;}'
      + 'var P=HTMLImageElement.prototype,d=Object.getOwnPropertyDescriptor(P,"src");'
      + 'Object.defineProperty(P,"src",{configurable:true,enumerable:d.enumerable,get:function(){return this.__hdo!==undefined?this.__hdo:d.get.call(this);},'
      + 'set:function(v){var t=m(v);if(t!==v)this.__hdo=v;else delete this.__hdo;d.set.call(this,t);}});'
      + 'var sa=Element.prototype.setAttribute,ga=Element.prototype.getAttribute;'
      + 'Element.prototype.setAttribute=function(n,v){if(String(n).toLowerCase()==="src"){var t=m(v);if(t!==v){this.__hdo=v;return sa.call(this,n,t);}delete this.__hdo;}return sa.call(this,n,v);};'
      + 'Element.prototype.getAttribute=function(n){if(this.__hdo!==undefined&&String(n).toLowerCase()==="src")return this.__hdo;return ga.call(this,n);};'
      + 'addEventListener("DOMContentLoaded",function(){var b=document.createElement("button");b.type="button";b.id="gateOut";b.textContent="登出";'
      + 'b.style.cssText="position:fixed;top:8px;right:8px;z-index:99999;min-height:44px;min-width:64px;padding:8px 14px;border-radius:10px;border:2px solid #8a6d3b;background:#fffdf7;color:#2b2a26;font:700 16px sans-serif;cursor:pointer";'
      + 'b.onclick=function(){var p;try{p=window.__gateSignOut&&window.__gateSignOut();}catch(e){}Promise.resolve(p).then(null,function(){}).then(function(){location.replace(location.pathname);});};'
      + 'document.body.appendChild(b);});})();<\/script>';
  }

  function openGame(key64) {
    say('驗證通過，正在解開內容…');
    return Promise.all([
      fetch('payload.bin', { cache: 'no-store' }).then(function (r) { if (!r.ok) throw new Error('讀不到內容檔（' + r.status + '）'); return r.arrayBuffer(); }),
      crypto.subtle.importKey('raw', b64bytes(key64), 'AES-GCM', false, ['decrypt'])
    ]).then(function (a) {
      var buf = new Uint8Array(a[0]);
      return crypto.subtle.decrypt({ name: 'AES-GCM', iv: buf.slice(0, 12) }, a[1], buf.slice(12));
    }).then(function (plain) {
      var o = JSON.parse(new TextDecoder().decode(plain)), map = {};
      Object.keys(o.files).forEach(function (p) {
        var ext = p.split('.').pop().toLowerCase();
        map[p] = URL.createObjectURL(new Blob([b64bytes(o.files[p])], { type: TYPES[ext] || 'application/octet-stream' }));
      });
      // 遊戲靠網址參數 hd=auto&ns=1 開新版功能：先把這一頁的網址換成帶參數（不重新載入）
      history.replaceState(null, '', location.pathname + '?hd=auto&ns=1&demo=1&preview=1');   // demo=1：一進來就問要不要用示範班級；preview=1：老師預覽，所有島開放、迷霧全散（12-03 母線）
      var html = o.html, i = html.indexOf('<head>');
      if (i < 0) throw new Error('內容格式不對（找不到 head）');
      html = html.slice(0, i + 6) + shim(map) + html.slice(i + 6);
      document.open(); document.write(html); document.close();
    });
  }

  function boot() {
    if (FIREBASE_CONFIG.apiKey.indexOf('待') === 0) err('登入設定還沒填好（apiKey 等由帳號A 填），現在按登入會失敗。');
    load(V + 'firebase-app-compat.js').then(function () { return load(V + 'firebase-auth-compat.js'); })
      .then(function () { return load(V + 'firebase-database-compat.js'); }).then(function () {
        firebase.initializeApp(FIREBASE_CONFIG);
        var auth = firebase.auth(), prov = new firebase.auth.GoogleAuthProvider(), started = false;
        window.__gateSignOut = function () { return auth.signOut(); };
        $('out').onclick = function () { auth.signOut().then(function () { location.replace(location.pathname); }); };
        auth.getRedirectResult().catch(function (e) { err('登入失敗：' + (e.code || '') + ' ' + (e.message || e)); });
        $('go').onclick = function () {
          err(''); busy(true); say('正在開登入視窗…');
          auth.signInWithPopup(prov).catch(function (e) {
            if (e && (e.code === 'auth/popup-blocked' || e.code === 'auth/operation-not-supported-in-this-environment')) {
              say('彈出視窗被擋，改用整頁登入…'); return auth.signInWithRedirect(prov);
            }
            busy(false); say(''); err('登入失敗：' + (e.code || '') + ' ' + (e.message || e));
          });
        };
        auth.onAuthStateChanged(function (u) {
          $('out').hidden = !u;
          if (!u) { busy(false); return; }
          if (started) return; started = true; busy(true);
          say('已登入：' + (u.email || '') + '，正在確認權限…');
          firebase.database().ref('mathPreview/key').get().then(function (s) {
            if (!s.exists() || typeof s.val() !== 'string') throw { code: 'no-key' };
            return openGame(s.val());
          }).catch(function (e) {
            var c = (e && (e.code || e.message)) || String(e);
            var denied = /permission|PERMISSION_DENIED|no-key/i.test(c);
            err(denied ? '這個帳號沒有權限。' : '打不開：' + c);
            say(''); started = false;
            if (denied) auth.signOut();
            else busy(false);
          });
        });
      }).catch(function (e) { err('登入元件載入失敗，請確認網路後重新整理。（' + (e.message || e) + '）'); busy(true); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
