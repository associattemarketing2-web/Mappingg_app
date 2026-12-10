// Scripts injected into the website panels the app shows in a WebView
// (super-admin /dashboard/s-admin, developer /dashboard/developer, the map
// editor and the projects intake). The panels themselves are the website's own
// pages — every option and every server rule is the same — this file only:
//   1. signs the WebView in with the app's session (bootHtml),
//   2. restyles the page so it feels like an app (the website header, tab row
//      and account menu are replaced by the app's own bars), and
//   3. bridges browser-only features to the phone: file downloads/exports,
//      copy to clipboard, share, new-window links.
//
// Messages to the app are JSON strings: { type: 'shell' | 'download' | 'open' |
// 'clipboard' | 'share' | 'boot' | 'nopay' | 'error', ... } — see PanelWebView.tsx.

import { SESSION_COOKIE } from './session';

export type PanelMode = 'shell' | 'frame';

const js = (v: unknown) => JSON.stringify(v).replace(/</g, '\\u003c').replace(/[\u2028\u2029]/g, '');

/**
 * First page loaded in every panel WebView (served as if from the website's
 * origin). It stores the session cookie, makes sure the WebView's cookie jar
 * belongs to THIS account (an older account's cookie is signed out), then
 * opens the panel.
 */
export function bootHtml(opts: { token: string; email: string; target: string; secure: boolean }): string {
  const cfg = {
    cookie: `${SESSION_COOKIE}=${opts.token}; Path=/; Max-Age=5184000; SameSite=Lax${opts.secure ? '; Secure' : ''}`,
    consent: `mg_cookie_consent=essential; Path=/; Max-Age=31536000; SameSite=Lax${opts.secure ? '; Secure' : ''}`,
    email: opts.email.trim().toLowerCase(),
    target: opts.target,
  };
  return `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1">
<style>html,body{margin:0;height:100%;background:#f4f6f4;font-family:-apple-system,Roboto,sans-serif}
.w{height:100%;display:flex;align-items:center;justify-content:center;flex-direction:column;gap:14px;color:#5f6964;font-size:14px}
.s{width:30px;height:30px;border:3px solid #e6f0ec;border-top-color:#0f5c47;border-radius:50%;animation:r .8s linear infinite}
@keyframes r{to{transform:rotate(360deg)}}</style></head>
<body><div class="w"><div class="s"></div><div>Opening…</div></div>
<script>
(function(){
  var C = ${js(cfg)};
  function post(o){ try { window.ReactNativeWebView.postMessage(JSON.stringify(o)); } catch (e) {} }
  function set(){ document.cookie = C.cookie; document.cookie = C.consent; }
  function who(){
    return fetch('/api/auth/session', { credentials: 'same-origin', cache: 'no-store' })
      .then(function(r){ return r.json(); })
      .then(function(j){ return (j && j.session && j.session.user && String(j.session.user.email || '').toLowerCase()) || ''; });
  }
  function go(){ location.replace(C.target); }
  set();
  who().then(function(email){
    if (email === C.email) return go();
    // Another account's (or an expired) cookie is still in the WebView: end it, then retry once.
    return fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin' })
      .catch(function(){})
      .then(function(){ set(); return who(); })
      .then(function(again){
        if (again === C.email) go();
        else post({ type: 'boot', ok: false });
      });
  }).catch(function(){ post({ type: 'error', message: 'offline' }); });
})();
</script></body></html>`;
}

// ---------------------------------------------------------------------------
// Phone fit for every panel page: nothing may be wider than the screen. Long
// words / emails / links wrap, media and form fields shrink to the screen, and
// grid / flex columns are allowed to get narrower than their content (CSS
// keeps them at their content's width by default, which pushes the page wider
// than the phone). Wide tables the website already scrolls keep scrolling.
const FIT_CSS = `
@media (max-width:760px){
html{overflow-x:hidden}
body{overflow-wrap:break-word;word-wrap:break-word}
img,video,iframe,embed,object{max-width:100%}
img,video{height:auto}
input,select,textarea{max-width:100%;min-width:0}
pre{white-space:pre-wrap;word-break:break-word}
td,th{overflow-wrap:normal;word-break:normal}
html .adm2 td,html .adm2 th{overflow-wrap:break-word;word-break:normal}
.adm-content,.adm-card,.ov,.ov-card,.bg-card,.pg-card,.crm2-main,.sc,.dvl-cards>*,.bl-cards>*{min-width:0;max-width:100%}
.ov-top>*,.ov-mid>*,.ov-side>*,.ov-bottom>*,.ov-kpis>*,.bg-body>*,.bg-side>*,.crm2-body>*,.crm2-side>*,.st-body>*,.st-grid>*,.sc-row>*,.wa-shell>*,.wa-two>*,.gsc-geo-body>*,.viz-grid2>*,.viz-tiles>*{min-width:0}
.crm-search,.adm-profile-main,.bk-hero-text{min-width:0;max-width:100%}
}
@media (max-width:400px){
.tm-roles-grid,.dvl-cards{grid-template-columns:minmax(0,1fr)!important}
}
`;

// Known website pieces that were laid out for desktop (admin.css). Phones only.
const PANEL_FIT_CSS = `
@media (max-width:760px){
.adm-content{padding:12px!important}
.adm-panel{padding:14px}
.adm-panel-head{flex-wrap:wrap}
.adm-panel-head>*{min-width:0;max-width:100%}
.lead-src{flex-wrap:wrap}
.lead-src button{padding:8px 12px;font-size:13px;max-width:100%}
.viz-tiles{grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:10px}
.viz-tiles>*{min-width:0}
.acs-search,.crm-select{max-width:100%;min-width:0}
.adm-btn{max-width:100%;white-space:normal}
.adm-table td,.adm-table th{min-width:0}
/* WhatsApp: chat list / conversation one at a time, everything inside the screen */
.wa-shell{grid-template-columns:minmax(0,1fr)!important;height:calc(100dvh - 150px)!important;min-height:420px!important}
.wa-list,.wa-chat,.wa-list-head,.wa-items,.wa-thread,.wa-compose{min-width:0;max-width:100%}
.wa-item{min-width:0;padding:10px 12px;gap:10px}
.wa-item-main{grid-template-columns:minmax(0,1fr)}
.wa-item-main>*,.wa-item-top>*,.wa-item-bottom>*{min-width:0}
.wa-item-tags{flex-wrap:wrap}
.wa-chat-head{flex-wrap:wrap;padding:8px 10px;gap:8px}
.wa-chat-who{grid-template-columns:minmax(0,1fr)}
.wa-chat-actions{flex-wrap:wrap;width:100%;justify-content:flex-end;gap:6px}
.wa-switch{max-width:100%}
.wa-thread{padding:10px 8px 6px}
.wa-bubble{max-width:88%}
.wa-menu{max-width:calc(100vw - 32px)}
.wa-note{flex-wrap:wrap}
.wa-note button{margin-left:0}
.wa-compose{padding:8px}
.wa-compose-row{min-width:0}
.wa-compose textarea{min-width:0;width:100%}
.wa-ai-btn{padding:0 10px}
.wa-ai-btn span{display:none}
.wa-two{grid-template-columns:minmax(0,1fr)!important}
.wa-split li{grid-template-columns:minmax(0,96px) minmax(0,1fr) 44px!important}
.wa-auto{flex-wrap:wrap;gap:10px}
.wa-auto>div{min-width:0;flex:1 1 160px}
.wa-cell-text{max-width:none;min-width:160px}
.wa-bulk-bar,.wa-file-row,.wa-times,.wa-repeat,.wa-log-tools{flex-wrap:wrap}
.wa-bulk-progress{min-width:0;flex:1 1 100%}
.wa-bulk-err{max-width:100%}
.wa-days{gap:2px}
.wa-day-col .v,.wa-day-col .d{font-size:9.5px}
.wa-setup{flex-wrap:wrap}
.wa-setup>div{min-width:0}
}
`;

/**
 * Overflow guard for the panel pages (they are the website's own pages, with
 * many sections built for desktop). After every change to the page it finds
 * anything that runs past the screen's edge and makes it fit, one step at a
 * time: let it shrink → let its row wrap / its grid become one column → break
 * long text. Things the website scrolls on purpose (inside an overflow-x
 * scroller) are left alone, and so are maps and off-screen drawers.
 */
const FIT_JS = `
(function(){
var MAX_W = 760, steps = new WeakMap(), timer = 0, running = false;
var SKIP = '.maplibregl-map,.mapboxgl-map,.leaflet-container,.gm-style,svg,canvas,video,.ov-map-canvas';
function scroller(el, cache){
  for (var p = el.parentElement; p && p !== document.body; p = p.parentElement) {
    var v = cache.get(p);
    if (v === undefined) { var o = getComputedStyle(p).overflowX; v = o === 'auto' || o === 'scroll'; cache.set(p, v); }
    if (v) return true;
  }
  return false;
}
function fixed(el){
  for (var p = el; p && p !== document.body; p = p.parentElement) {
    var pos = getComputedStyle(p).position;
    if (pos === 'fixed' || pos === 'sticky') return p;
  }
  return null;
}
function pass(){
  var vw = document.documentElement.clientWidth;
  if (!vw || vw > MAX_W || !document.body) return 0;
  var all = document.body.getElementsByTagName('*'), out = [], spill = [], cache = new Map(), i, el, r, pr;
  for (i = 0; i < all.length; i++) {
    el = all[i];
    if (el.closest && el.closest(SKIP) && !el.matches('svg,canvas,video')) continue;
    r = el.getBoundingClientRect();
    if (!r.width || !r.height) continue;
    if (r.right <= vw + 1 && r.left >= -1) {
      // The box fits, but its text / content runs out of it (and past the screen).
      if (el.scrollWidth > el.clientWidth + 1 && r.left + el.scrollWidth > vw + 1 && el.clientWidth && spills(el) && !scroller(el, cache)) {
        // Inside a table: the whole table scrolls sideways instead of breaking its cells.
        var t = el.tagName === 'TABLE' ? el : el.closest('table');
        if (t) { if (out.indexOf(t) < 0) out.push(t); } else spill.push(el);
      }
      continue;
    }
    if (r.left >= vw || r.right <= 0) continue; // parked off-screen (drawers, hidden menus)
    var p = el.parentElement;
    if (p && p !== document.body && (steps.get(p) || 0) < 3) { pr = p.getBoundingClientRect(); if (pr.width && (pr.right > vw + 1 || pr.left < -1)) continue; } // the outermost first; its insides once it can't do more
    if (scroller(el, cache)) continue;
    var tb = el.tagName !== 'TABLE' && el.closest('table');
    if (tb) { if (out.indexOf(tb) < 0) out.push(tb); continue; }
    out.push(el);
  }
  for (i = 0; i < out.length; i++) fix(out[i], vw);
  // Only the innermost spilling element: its parents spill because of it.
  spill = spill.filter(function(a){ for (var j = 0; j < spill.length; j++) if (spill[j] !== a && a.contains(spill[j])) return false; return true; });
  for (i = 0; i < spill.length; i++) unspill(spill[i]);
  return out.length + spill.length;
}
function spills(el){
  var cs = getComputedStyle(el);
  if (cs.overflowX !== 'visible' || cs.textOverflow === 'ellipsis') return false;
  if (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT' || el.tagName === 'SELECT') return false;
  return (steps.get(el) || 0) < 9;
}
function unspill(el){
  var n = (steps.get(el) || 0); steps.set(el, n < 6 ? 6 : n + 1); n = steps.get(el);
  var s = el.style, p = el.parentElement, kids = el.children, i;
  if (el.tagName === 'TABLE') { s.display = 'block'; s.overflowX = 'auto'; s.maxWidth = '100%'; return; }
  if (n === 6) {
    // A row of buttons / chips: let it wrap.
    var cs = getComputedStyle(el);
    if (/flex/.test(cs.display) && cs.flexWrap === 'nowrap' && cs.flexDirection.indexOf('row') === 0) { s.flexWrap = 'wrap'; return; }
    if (/grid/.test(cs.display)) { s.gridTemplateColumns = 'minmax(0,1fr)'; for (i = 0; i < kids.length; i++) { kids[i].style.gridColumn = 'auto'; kids[i].style.minWidth = '0'; } return; }
    for (i = 0; i < kids.length; i++) { kids[i].style.minWidth = '0'; kids[i].style.maxWidth = '100%'; }
    if (p && /flex/.test(getComputedStyle(p).display) && getComputedStyle(p).flexWrap === 'nowrap' && getComputedStyle(p).flexDirection.indexOf('row') === 0) p.style.flexWrap = 'wrap';
    return;
  }
  // Long words, emails, links: break them.
  s.whiteSpace = 'normal'; s.overflowWrap = 'anywhere'; s.wordBreak = 'break-word';
}
function fix(el, vw){
  var n = (steps.get(el) || 0) + 1; steps.set(el, n);
  var cs = getComputedStyle(el), s = el.style, tag = el.tagName, p = el.parentElement;
  if (tag === 'IMG' || tag === 'VIDEO' || tag === 'IFRAME' || tag === 'svg' || tag === 'CANVAS') {
    s.maxWidth = '100%'; if (tag === 'IMG' || tag === 'VIDEO') s.height = 'auto'; return;
  }
  if (tag === 'TABLE') { s.display = 'block'; s.overflowX = 'auto'; s.maxWidth = '100%'; s.webkitOverflowScrolling = 'touch'; return; }
  if (tag === 'PRE' || tag === 'CODE') { s.whiteSpace = 'pre-wrap'; s.overflowWrap = 'anywhere'; s.maxWidth = '100%'; return; }
  var f = fixed(el);
  if (f && (cs.position === 'fixed' || cs.position === 'absolute')) {
    // Popups / menus: no wider than the screen, and pulled back inside it.
    s.maxWidth = (vw - 16) + 'px'; s.boxSizing = 'border-box';
    var r = el.getBoundingClientRect();
    if (r.right > vw) s.transform = (s.transform || '') + ' translateX(' + Math.round(vw - 8 - r.right) + 'px)';
    else if (r.left < 0) s.transform = (s.transform || '') + ' translateX(' + Math.round(8 - r.left) + 'px)';
    return;
  }
  if (n === 1) {
    s.minWidth = '0'; s.maxWidth = '100%'; s.boxSizing = 'border-box';
    if (cs.display === 'inline') s.display = 'inline-block';
    if (cs.flexShrink === '0' && p && /flex/.test(getComputedStyle(p).display)) s.flexShrink = '1';
    return;
  }
  if (n === 2 && p) {
    var ps = getComputedStyle(p), d = ps.display;
    if (/flex/.test(d) && ps.flexWrap === 'nowrap' && ps.flexDirection.indexOf('row') === 0) { p.style.flexWrap = 'wrap'; return; }
    if (/grid/.test(d)) { p.style.gridTemplateColumns = 'minmax(0,1fr)'; s.gridColumn = 'auto'; return; }
  }
  if (n <= 3) {
    s.whiteSpace = 'normal'; s.overflowWrap = 'anywhere'; s.wordBreak = 'break-word';
    if (cs.width && /px/.test(s.width || '')) s.width = 'auto';
    return;
  }
  if (n === 4) { s.width = 'auto'; s.flexBasis = 'auto'; s.left = 'auto'; s.marginLeft = '0'; s.marginRight = '0'; }
}
function run(){
  timer = 0; if (running) return; running = true;
  try { for (var k = 0; k < 5; k++) if (!pass()) break; } catch (e) {}
  running = false;
}
function later(){ if (!timer) timer = setTimeout(run, 250); }
function start(){
  try { new MutationObserver(later).observe(document.body, { childList: true, subtree: true, characterData: true }); } catch (e) {}
  window.addEventListener('resize', later); window.addEventListener('load', later);
  later();
}
window.__mgFit = run;
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
`;

// App look for the website's panel shell (admin.css: .adm2 / .adm2-top / .adm2-tabs).
const SHELL_CSS = `
html{-webkit-text-size-adjust:100%;text-size-adjust:100%}
body{overscroll-behavior-y:none;-webkit-tap-highlight-color:transparent}
.adm2-tabs{display:none!important}
.adm2-top-right>a.adm-chip,.adm2-top-right>button.adm-chip:not(.nb-bell),.adm2-menu{display:none!important}
.adm2-brand{display:flex!important;align-items:center;flex:0 0 auto;margin-right:10px;padding:6px 2px}
.adm2-brand>span:not(.mark){display:none!important}
.adm2-brand .mark{width:28px!important;height:38px!important}
.adm2-user,.adm2-viewsite,.adm2-date,.adm2-zoom,.adm2-dd{display:none!important}
.adm2-top-right{gap:6px!important}
.adm2-top{height:56px!important;padding:0 10px 0 16px!important;box-shadow:0 1px 0 rgba(0,0,0,.04)}
#mg-title{flex:1;min-width:0;font:700 18px/1.2 Inter,system-ui,sans-serif;color:#1d2b26;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;letter-spacing:-.2px}
.adm-frame{height:calc(100vh - 56px)!important;height:calc(100dvh - 56px)!important}
.adm-content{padding-bottom:28px!important}
button[aria-label="Install Mappingg app"],.mg-cookie{display:none!important}
`;

// The legacy map editor / intake pages: only hide website-only extras.
const FRAME_CSS = `
html{-webkit-text-size-adjust:100%;text-size-adjust:100%}
body{-webkit-tap-highlight-color:transparent}
button[aria-label="Install Mappingg app"],.mg-cookie{display:none!important}
`;

/** Runs at the start of every page in a panel WebView. */
export function bridgeScript(mode: PanelMode): string {
  const css = (mode === 'shell' ? SHELL_CSS : FRAME_CSS) + FIT_CSS + PANEL_FIT_CSS;
  return `(function(){
if (window.__mgApp) return; window.__mgApp = true;
var MODE = ${js(mode)};
function post(o){ try { window.ReactNativeWebView.postMessage(JSON.stringify(o)); } catch (e) {} }

// ---- app styles ---------------------------------------------------------
function addCss(){
  if (document.getElementById('mg-app-css')) return;
  var st = document.createElement('style'); st.id = 'mg-app-css'; st.textContent = ${js(css)};
  (document.head || document.documentElement).appendChild(st);
}
addCss(); document.addEventListener('DOMContentLoaded', addCss);

// ---- no payments in the app (Google Play payments policy) ---------------
// The website opens Razorpay Checkout as a script + iframe, which the app's
// navigation filter can't stop on Android. Its loader uses window.Razorpay when
// it is already there, so a locked stand-in means checkout never loads or opens.
try {
  var NoPay = function(){};
  NoPay.prototype.open = function(){ post({ type: 'nopay' }); };
  NoPay.prototype.on = function(){};
  NoPay.prototype.close = function(){};
  Object.defineProperty(window, 'Razorpay', { value: NoPay, writable: false, configurable: false });
} catch (e) {}

// ---- downloads (CSV exports, backups, map image) ------------------------
function sendBlob(blob, name){
  var r = new FileReader();
  r.onload = function(){
    var s = String(r.result || ''); var i = s.indexOf(',');
    post({ type: 'download', name: name || 'download', mime: blob.type || 'application/octet-stream', base64: i >= 0 ? s.slice(i + 1) : '' });
  };
  r.onerror = function(){ post({ type: 'error', message: 'download' }); };
  r.readAsDataURL(blob);
}
function nameFrom(res, url, fallback){
  var cd = res.headers.get('content-disposition') || '';
  var m = /filename\\*=UTF-8''([^;]+)/i.exec(cd) || /filename="?([^";]+)"?/i.exec(cd);
  if (m) { try { return decodeURIComponent(m[1]); } catch (e) { return m[1]; } }
  if (fallback) return fallback;
  try { return decodeURIComponent(new URL(url, location.href).pathname.split('/').pop() || 'download'); } catch (e) { return 'download'; }
}
function download(url, name){
  post({ type: 'downloading' });
  fetch(url, { credentials: 'same-origin' })
    .then(function(res){ if (!res.ok) throw new Error(String(res.status)); return res.blob().then(function(b){ sendBlob(b, nameFrom(res, url, name)); }); })
    .catch(function(){ post({ type: 'error', message: 'download' }); });
}
function isDownload(a){
  if (!a || !a.href) return false;
  if (a.hasAttribute('download')) return true;
  return /^(blob|data):/i.test(a.href) || /[?&]download=/.test(a.href);
}
function isHome(href){
  try { var u = new URL(href, location.href); return u.origin === location.origin && (u.pathname === '/' || u.pathname === ''); } catch (e) { return false; }
}
var realClick = HTMLAnchorElement.prototype.click;
HTMLAnchorElement.prototype.click = function(){
  if (this.href && isHome(this.href)) { post({ type: 'home' }); return; }
  if (isDownload(this)) { download(this.href, this.getAttribute('download') || ''); return; }
  if (this.target === '_blank' && this.href) { post({ type: 'open', url: this.href }); return; }
  return realClick.apply(this, arguments);
};
document.addEventListener('click', function(e){
  var a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
  if (!a) return;
  // The logo / any link to the website's home page: go to the app's own home instead.
  if (isHome(a.href)) { e.preventDefault(); e.stopPropagation(); post({ type: 'home' }); return; }
  if (isDownload(a)) { e.preventDefault(); e.stopPropagation(); download(a.href, a.getAttribute('download') || ''); return; }
  if (a.target === '_blank') { e.preventDefault(); e.stopPropagation(); post({ type: 'open', url: a.href }); }
}, true);
window.open = function(url){ if (url) post({ type: 'open', url: new URL(String(url), location.href).href }); return null; };

// ---- clipboard & share --------------------------------------------------
try {
  var clip = { writeText: function(t){ post({ type: 'clipboard', text: String(t) }); return Promise.resolve(); } };
  Object.defineProperty(navigator, 'clipboard', { value: clip, configurable: true });
} catch (e) {}
try {
  navigator.share = function(d){ post({ type: 'share', text: (d && (d.text || '')) + (d && d.url ? ' ' + d.url : ''), title: d && d.title }); return Promise.resolve(); };
} catch (e) {}

// ---- phone fit: nothing wider than the screen ---------------------------
${FIT_JS}

if (MODE !== 'shell') return;

// ---- panel sections: reported to the app, driven by the app's bottom bar --
// Two layouts are supported:
//  - plain tabs (developer panel): every .adm2-tab is one section;
//  - grouped tabs (super admin): a .adm2-tab with aria-haspopup="menu" opens a
//    dropdown (.adm2-dd) of sections. The app reads each group's sections once
//    (the dropdown is hidden by the app's CSS) and lists them as real sections.
function clean(s){ return String(s || '').replace(/\\s+/g, ' ').trim(); }
function label(btn){
  var t = '';
  for (var i = 0; i < btn.childNodes.length; i++) {
    var n = btn.childNodes[i];
    if (n.nodeType === 3) t += n.textContent;
    else if (n.nodeType === 1 && !/tab-badge/.test(n.className || '') && n.tagName !== 'I') t += n.textContent;
  }
  return clean(t);
}
function badgeOf(el){ var b = el && el.querySelector('.tab-badge'); return b ? clean(b.textContent) : ''; }
function groups(){ return Array.prototype.slice.call(document.querySelectorAll('.adm2-tabs .adm2-tab')); }
function isGroup(b){ return b.getAttribute('aria-haspopup') === 'menu'; }
function ddItems(){ return Array.prototype.slice.call(document.querySelectorAll('.adm2-dd button')); }
function ddLabel(it){ var b = it.querySelector('b'); return clean(b ? b.textContent : it.textContent); }
function acctBtn(){ return document.querySelector('.adm2-top-right > button.adm2-user, .adm2-top-right > button.adm-chip:not(.nb-bell)'); }

var sub = {};        // group label -> [{ label, badge }]
var subSig = {};     // group label -> group badge when it was read
var activeSub = {};  // group label -> open section label
var busy = false;    // reading / driving a dropdown: ignore page changes meanwhile
var lastKey = null;  // ?tab= of the open section

// Opens group g's dropdown, waits for its items and hands them to cb. cb returns
// true when it clicked an item (the page then closes the dropdown itself).
// The group button is looked up again each time: the page may re-render it.
function groupNamed(gl){ return groups().filter(function(b){ return label(b) === gl; })[0]; }
function isOpen(gl){ var b = groupNamed(gl); return !!b && b.classList.contains('open'); }
function closeGroup(gl){ var b = groupNamed(gl); if (b && b.classList.contains('open')) b.click(); }
function withGroup(g, cb){
  var gl = label(g);
  if (!g.classList.contains('open')) g.click();
  var n = 0;
  (function wait(){
    var items = ddItems();
    if (items.length && isOpen(gl)) {
      var keep = cb(items);
      if (!keep) closeGroup(gl);
      return done();
    }
    if (++n > 40) { closeGroup(gl); cb([]); return done(); }
    setTimeout(wait, 25);
  })();
  function done(){ busy = false; setTimeout(function(){ report(true); }, 40); }
}
function readGroup(g){
  var gl = label(g);
  busy = true;
  withGroup(g, function(items){
    if (!items.length) return false;
    sub[gl] = items.map(function(it){ return { label: ddLabel(it), badge: badgeOf(it) }; });
    subSig[gl] = badgeOf(g);
    var on = items.filter(function(it){ return it.classList.contains('on'); })[0];
    activeSub[gl] = on ? ddLabel(on) : '';
    return false;
  });
}
// Reads the next group whose sections are unknown or whose badge changed; true if busy.
function readPending(){
  if (busy) return true;
  var gs = groups().filter(isGroup);
  for (var i = 0; i < gs.length; i++) {
    var gl = label(gs[i]);
    if (!sub[gl] || subSig[gl] !== badgeOf(gs[i])) { readGroup(gs[i]); return true; }
  }
  return false;
}

var menuItems = null;
function probeMenu(){
  if (menuItems || busy) return;
  var chip = acctBtn();
  if (!chip) return;
  busy = true;
  chip.click();
  setTimeout(function(){
    var items = Array.prototype.slice.call(document.querySelectorAll('.adm2-menu button'));
    menuItems = items.map(function(b){ return clean(b.textContent); })
      .filter(function(t){ return t && !/^(sign out|lock|unlock)/i.test(t); });
    if (document.querySelector('.adm2-menu')) chip.click();
    busy = false;
    report(true);
  }, 80);
}

var activeMenu = '';
var last = '';
function report(force){
  if (busy) return;
  var top = document.querySelector('.adm2-top');
  if (!top) return;
  var key = null;
  try { key = new URLSearchParams(location.search).get('tab'); } catch (e) {}
  var list = [];
  var activeLabel = '';
  var gs = groups();
  for (var i = 0; i < gs.length; i++) {
    var g = gs[i];
    var on = g.classList.contains('active');
    if (!isGroup(g)) {
      var l = label(g);
      list.push({ label: l, badge: badgeOf(g), active: on });
      if (on) activeLabel = l;
      continue;
    }
    var gl = label(g);
    var items = sub[gl];
    if (!items) continue; // read shortly
    // The open section changed inside the page (e.g. a dashboard shortcut): read which one.
    if (on && key !== null && key !== lastKey && lastKey !== null) { lastKey = key; readGroup(g); return; }
    for (var j = 0; j < items.length; j++) {
      var a = on && activeSub[gl] === items[j].label;
      list.push({ label: items[j].label, badge: items[j].badge, active: a });
      if (a) activeLabel = items[j].label;
    }
  }
  if (key !== null) lastKey = key;
  if (activeLabel) activeMenu = '';
  var title = activeLabel || activeMenu || 'Profile';
  var tEl = document.getElementById('mg-title');
  if (!tEl) {
    tEl = document.createElement('div'); tEl.id = 'mg-title';
    // Logo first (tapping it opens the app's home), then the section title.
    var brand = top.querySelector('.adm2-brand');
    top.insertBefore(tEl, brand ? brand.nextSibling : top.firstChild);
  }
  if (tEl.textContent !== title) tEl.textContent = title;
  var who = document.querySelector('.adm2-top-right .who');
  var img = who && who.querySelector('img');
  var nameEl = document.querySelector('.adm2-top-right .who-meta b');
  // "Edit all details" opens one project in Projects Intake by giving the embedded
  // intake its own address (/intake#/review/<id>?from=pin&t=...). The app shows
  // Intake in its own view, so it is told which screen the panel asked for.
  var fr = document.querySelector('iframe[src^="/intake"]');
  var fsrc = fr ? String(fr.getAttribute('src') || '') : '';
  var hashAt = fsrc.indexOf('#');
  var msg = { type: 'shell', tabs: list, menu: menuItems || [], active: activeLabel || activeMenu,
    name: nameEl ? clean(nameEl.textContent) : '', avatar: img ? img.src : '',
    intake: hashAt >= 0 ? fsrc.slice(hashAt) : '' };
  var s = JSON.stringify(msg);
  if (force || s !== last) { last = s; post(msg); }
}

// Called by the app: open a section (or a menu page such as Profile / Settings).
// Retries for a few seconds while the panel is still loading, so an early tap isn't lost.
function again(name, tries){ setTimeout(function(){ window.__mgGo(name, tries + 1); }, 150); }
window.__mgGo = function(name, tries){
  tries = tries || 0;
  if (busy || !groups().length) { if (tries < 60) again(name, tries); return true; }
  var gs = groups();
  var plain = gs.filter(function(g){ return !isGroup(g) && label(g) === name; })[0];
  if (plain) { plain.click(); activeMenu = ''; window.scrollTo(0, 0); setTimeout(function(){ report(true); }, 30); return true; }
  for (var i = 0; i < gs.length; i++) {
    var g = gs[i];
    if (!isGroup(g)) continue;
    var gl = label(g);
    if (!sub[gl]) { if (tries < 60) { readPending(); again(name, tries); } return true; }
    var has = false;
    for (var j = 0; j < sub[gl].length; j++) if (sub[gl][j].label === name) has = true;
    if (!has) continue;
    busy = true;
    (function(g, gl){
      withGroup(g, function(items){
        var it = items.filter(function(x){ return ddLabel(x) === name; })[0];
        if (!it) return false;
        it.click(); activeSub[gl] = name; activeMenu = ''; window.scrollTo(0, 0);
        return true;
      });
    })(g, gl);
    return true;
  }
  var chip = acctBtn();
  if (!chip) return false;
  busy = true;
  if (!document.querySelector('.adm2-menu')) chip.click();
  setTimeout(function(){
    var item = Array.prototype.slice.call(document.querySelectorAll('.adm2-menu button'))
      .filter(function(x){ return clean(x.textContent) === name; })[0];
    if (item) { item.click(); activeMenu = name; window.scrollTo(0, 0); }
    else if (document.querySelector('.adm2-menu')) chip.click();
    busy = false;
    setTimeout(function(){ report(true); }, 30);
  }, 60);
  return true;
};
var queued = false;
function schedule(){
  if (queued) return; queued = true;
  setTimeout(function(){
    queued = false;
    if (busy) return schedule();
    if (!readPending()) { report(false); probeMenu(); }
  }, 150);
}
function watch(){
  try { new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['class'] }); } catch (e) {}
  schedule();
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', watch); else watch();
})(); true;`;
}

/** JS the app runs to open a page of the website in this WebView (a hash-only change doesn't reload). */
export const goToPath = (url: string) => `location.href = ${js(url)}; true;`;

/** JS the app runs to switch the panel to a tab / menu page by its label. */
export const goToTab = (name: string) => `window.__mgGo && window.__mgGo(${js(name)}); true;`;
