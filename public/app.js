const MARKETS = {
  Devises: ['EURUSD', 'GBPUSD', 'USDJPY', 'USDCHF', 'AUDUSD', 'AUDCAD', 'EURJPY', 'GBPJPY', 'USDCAD', 'NZDUSD', 'EURGBP', 'EURCHF', 'EURNZD', 'CADCHF', 'CHFJPY', 'AUDJPY', 'AUDCHF', 'AUDNZD', 'CADJPY', 'EURAUD', 'EURCAD', 'GBPAUD', 'GBPCHF', 'NZDJPY', 'AEDCNY', 'NGNUSD', 'KESUSD', 'ZARUSD', 'USDBDT', 'USDBRL', 'USDCLP', 'USDCOP', 'USDEGP', 'USDMXN', 'USDMYR', 'USDPHP', 'USDRUB', 'USDVND'],
  Crypto: ['BTCUSD', 'ETHUSD', 'LTCUSD'],
  'Matières': ['XAUUSD', 'XAGUSD', 'UKBrent', 'USCrude', 'XNGUSD'],
  Indices: ['SP500', 'NASUSD', 'DJI30', 'JPN225', 'D30EUR', 'F40EUR', '100GBP', 'AUS200'],
  Actions: ['#AAPL', '#MSFT', '#TSLA', 'AMZN', '#FB', 'NFLX', '#INTC', '#BA', '#JNJ', '#PFE', '#XOM', '#AXP', '#CSCO', '#MCD']
};
for (const k in MARKETS) MARKETS[k] = MARKETS[k].map(a => a + '_otc');
const TF = { 5: '5s', 15: '15s', 30: '30s', 60: '1m', 300: '5m' };
const $ = id => document.getElementById(id);
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const cfg = { theme: 'agent', son: true, voix: true, min: 65, rtf: 60, auto: true, cb: 2, watch: MARKETS.Devises.slice(0, 8), ...load('cfg', {}) };
let hist = load('hist', []), list = load('list', []), paused = load('pause', {});
let auth = { required: false, ok: true, device: '', err: '' }, page = -1, qcat = 'Devises', cat = 'Devises', asset = MARKETS.Devises[0], tf = 60, radar = false, scanned, scanning, msg = {}, link = {}, audio;
if (![55, 60, 65, 70, 75].includes(cfg.min)) cfg.min = 65; // nouvelle échelle du moteur
const save = () => { try { localStorage.cfg = JSON.stringify(cfg); localStorage.hist = JSON.stringify(hist.slice(0, 300)); localStorage.list = JSON.stringify(list.slice(-20).map(({ mgBusy, ...x }) => x)); localStorage.pause = JSON.stringify(paused); } catch {} };
const nm = {};
const name = a => nm[a] || a.replace('_otc', ' OTC').replace('#', '').replace(/^([A-Z]{3})([A-Z]{3}) /, '$1/$2 ');
const TYPES = { currency: 'Devises', cryptocurrency: 'Crypto', commodity: 'Matières', index: 'Indices', stock: 'Actions' };
let MK = null, mkAt = 0;
const cats = () => { if (!MK) return MARKETS; const o = {}; for (const k of ['Devises', 'Crypto', 'Matières', 'Indices', 'Actions']) o[k] = []; for (const m of MK) (o[TYPES[m.t] || 'Autres'] ||= []).push(m.s); for (const k in o) if (!o[k].length) delete o[k]; return o; };
const pay = a => MK?.find(m => m.s === a)?.p;
const live = a => !(paused[a] > Date.now());
const top10 = () => MK ? MK.filter(m => live(m.s)).slice(0, 10).map(m => m.s) : cfg.watch;
const watchList = () => (cfg.auto ? top10() : cfg.watch).filter(live);
async function ensureMarkets() { if (Date.now() - mkAt < 120000) return; mkAt = Date.now(); try { const r = await api('markets'); if (Array.isArray(r) && r.length) { MK = r; r.forEach(m => nm[m.s] = m.n); render(); } } catch {} }

const hm = (ms, s) => new Date(ms).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', ...(s && { second: '2-digit' }) });
const lg = t => `<span class="lg">${t.icon}${t.logo ? `<img src="${t.logo}" alt="" hidden onload="this.hidden=false;this.previousElementSibling.remove()" onerror="this.remove()">` : ''}</span>`;
const fond = () => { const t = theme(), f = t.fonds ? t.fonds[page + 1] : t.fond; return f ? `<img class="fond" src="${f}" alt="" onerror="this.remove()">` : ''; };
const theme = () => THEMES[cfg.theme] || THEMES.agent;
const btn = (act, label, sel, cls = '') => `<button data-a="${act}" class="${sel ? 'sel' : ''} ${cls}" aria-pressed="${!!sel}">${label}</button>`;
const row = (a, b) => `<div class="row"><span>${a}</span><span>${b}</span></div>`;

async function api(path, params = {}) {
  const r = await fetch(`/api/${path}?` + new URLSearchParams(params), { headers: { 'x-code': encodeURIComponent(localStorage.code || '') } });
  if (r.status === 401) { auth = { ...auth, ok: false, err: '' }; page = -1; render(); return { none: 'Code d’accès refusé' }; }
  return r.json();
}
function alerte(s) {
  if (cfg.son && audio) { const o = audio.createOscillator(); o.connect(audio.destination); o.frequency.value = s.dir === 'ACHETER' ? 880 : 440; o.start(); o.stop(audio.currentTime + .35); }
  if (cfg.voix && window.speechSynthesis) { const u = new SpeechSynthesisUtterance(`${s.dir}, ${name(s.asset)}, entrée à ${hm(s.entryMs)}`); u.lang = 'fr-FR'; speechSynthesis.speak(u); }
}
async function ask(src) {
  const radarMode = src === 'radar';
  msg[src] = 'Analyse en cours…'; render();
  try {
    const r = await api('signal', { assets: radarMode ? watchList().join(',') : asset, tf: radarMode ? cfg.rtf : tf, min: cfg.min, lead: radarMode ? (cfg.rtf === 30 ? 6 : 10) : 0 });
    if (radarMode && !radar) return;
    if (r.dir) { list.push({ ...r, src, step: 0 }); msg[src] = ''; alerte(r); save(); }
    else msg[src] = r.none || 'Aucun signal';
  } catch { msg[src] = 'Serveur injoignable'; }
  render();
}
function card(src) {
  const t = theme(), s = list.filter(x => x.src === src).at(-1);
  const info = msg[src] ? `<section class="card center">${msg[src]}</section>` : '';
  if (!s) return info;
  const at = k => s.entryMs + 2 * k * s.tf * 1000;
  const state = s.done ? (s.won == null ? '<b>Non vérifié (données manquantes)</b>' : s.won ? `<h2 class="green">${t.win}${s.step ? ' en MG' + s.step : ''}</h2>` : `<h2 class="red">${t.lose}</h2>`)
    : `<div class="ring" data-end="${s.entryMs}" data-len="${s.tf}"></div>`;
  return info + `<section class="card center"><small>${t.ordre}</small><div><span class="stamp ${s.dir}">${s.dir}</span></div><b>${name(s.asset)}, ${TF[s.tf]}</b>${state}
  ${row('Entrée', hm(s.entryMs, 1))}${row('MG1 ' + hm(at(1), s.tf < 60), 'MG2 ' + hm(at(2), s.tf < 60))}${row('MG3 ' + hm(at(3), s.tf < 60), '')}${row('Raisons', (s.reasons || []).join('<br>'))}${row('Test MG', (s.stress || []).map((v, i) => 'MG' + (i + 1) + (v ? ' ✓' : ' ✗')).join(' '))}${row('Confiance', s.conf + ' %')}
  <div class="dots">${['Entrée', 'MG1', 'MG2', 'MG3'].map((l, k) => `<i class="${k < s.step ? 'past' : k === s.step && !s.done ? 'on' : ''}">${l}</i>`).join('')}</div>${s.mg && !s.done ? mgRow(s) : ''}</section>`;
}
const pages = [
  t => `<section class="card"><div class="seg">${Object.keys(cats()).map(k => btn('cat:' + k, k, k === cat)).join('')}</div>
    ${row(t.cible, `<select id="asset" aria-label="${t.cible}">${(cats()[cat] || []).map(a => `<option value="${a}" ${a === asset ? 'selected' : ''}>${name(a)}${pay(a) ? ' · ' + pay(a) + '%' : ''}</option>`).join('')}</select>`)}
    <div class="seg">${Object.entries(TF).map(([v, l]) => btn('tf:' + v, l, +v === tf)).join('')}</div></section>${btn('go', t.go, 0, 'cta')}${card('mission')}`,
  t => `<section class="card center ${radar ? 'live' : ''}">${row('Signaux ' + (cfg.rtf === 30 ? '30 secondes' : '1 minute'), radar ? '<span class="green">● En chasse</span>' : 'À l’arrêt')}<div class="seg">${btn('rtf:60', '1m', cfg.rtf !== 30)}${btn('rtf:30', '30s', cfg.rtf === 30)}</div>${t.visual}<small>${watchList().length} marchés surveillés. Garde cette page ouverte.</small></section>
    ${card('radar')}${btn('radar', radar ? t.off : t.on, 0, 'cta')}`,
  t => { const w = hist.filter(h => h.won).length, n = hist.length, f = hist.filter(h => h.won && !h.step).length;
    return `<section class="card center"><div class="score">${w} - ${n - w}</div><small>Gagnés contre perdus, ${n ? Math.round(100 * w / n) : 0} % de réussite</small><br><small>Du 1er coup : ${f} sur ${n} (${n ? Math.round(100 * f / n) : 0} %)</small></section>`
      + statsHtml()
      + (n ? hist.map(h => `<section class="card row"><span>${name(h.asset)}<br><small>${h.dir}, ${hm(h.t)}</small></span><b class="${h.won ? 'green' : 'red'}">${h.won ? t.win + (h.step ? ' en MG' + h.step : '') : t.lose}</b></section>`).join('') : '<section class="card center">Aucun résultat pour l’instant. Lance un signal.</section>'); },
  () => `<section class="card">Thème<div class="seg">${Object.entries(THEMES).map(([k, v]) => btn('theme:' + k, v.nom, k === cfg.theme)).join('')}</div>
    ${row('Son d’alerte', btn('son', cfg.son ? 'Activé' : 'Coupé', cfg.son))}${row('Voix', btn('voix', cfg.voix ? 'Activée' : 'Coupée', cfg.voix))}
    ${row('Confiance minimale', `<select id="min" aria-label="Confiance minimale">${[55, 60, 65, 70, 75].map(v => `<option ${v === cfg.min ? 'selected' : ''} value="${v}">${v} %</option>`).join('')}</select>`)}</section>
    <section class="card">${row('Disjoncteur (séries perdues)', `<select id="cb" aria-label="Disjoncteur">${[0, 2, 3].map(v => `<option value="${v}" ${v === cfg.cb ? 'selected' : ''}>${v ? v + ' de suite' : 'Désactivé'}</option>`).join('')}</select>`)}${row('10 meilleurs payouts auto', btn('auto', cfg.auto ? 'Activé' : 'Coupé', cfg.auto))}<div class="seg">${Object.keys(cats()).map(k => btn('qcat:' + k, k, k === qcat)).join('')}</div><div class="seg">${(cats()[qcat] || []).map(a => btn('watch:' + a, name(a).replace(' OTC', '') + (pay(a) ? ' ' + pay(a) + '%' : ''), watchList().includes(a))).join('')}</div></section>
    ${pausedHtml()}<section class="card">${row('Liaison Pocket Option', link.online ? '<span class="green">En ligne</span>' : '<span class="red">Hors ligne</span>')}<small>${link.error || 'Sans vraies données, aucun signal.'}</small></section>`
];
function render() {
  const t = theme();
  document.documentElement.dataset.theme = cfg.theme;
  if (page < 0) {
    $('nav').innerHTML = '';
    $('app').innerHTML = fond() + `<div class="access">${lg(t)}<h1>DonsXD Signal</h1><small>Accès réservé à l’agent</small><div class="finger">${svg([12, 24, 36, 48, 60, 72].map(r => `<path d="M${90 - r} 150V90a${r} ${r} 0 0 1 ${2 * r} 0v40"/>`).join(''), '', '0 0 180 160')}</div><p><small>Pose ton doigt pour t’identifier</small></p>${auth.required && !auth.ok ? loginBox() : '<br>'}${btn('enter', 'Entrer', 0, 'cta')}</div>`;
  } else {
    $('app').innerHTML = fond() + `<header>${lg(t)}<div><h1>${t.titles[page]}</h1><small class="sub">DonsXD Signal</small></div></header>${pages[page](t)}`;
    $('nav').innerHTML = t.tabs.map((l, i) => btn('page:' + i, l, i === page)).join('');
  }
  timers();
}
function timers() {
  for (const e of document.querySelectorAll('.ring')) {
    const left = Math.max(0, Math.ceil((+e.dataset.end - Date.now()) / 1000));
    e.textContent = left ? `${String(left / 60 | 0).padStart(2, '0')}:${String(left % 60).padStart(2, '0')}` : 'En cours';
    e.style.setProperty('--p', Math.min(100, left / +e.dataset.len * 100) + '%');
  }
}
const streak = () => { let n = 0; for (const h of hist) { if (h.src !== 'radar') continue; if (h.t <= (cfg.cbAt || 0) || h.won) break; n++; } return n; };
function breaker(s) { if (s.src === 'radar' && cfg.cb && streak() >= cfg.cb) { radar = false; msg.radar = `Disjoncteur : ${cfg.cb} séries perdues de suite. Fais une pause, puis relance le radar.`; } }
function pauseMarket(a, ms) { paused[a] = Date.now() + ms; }
function mgAlert(s) { if (cfg.voix && window.speechSynthesis && s.mg) { const u = new SpeechSynthesisUtterance(`Martingale ${s.step}, ${s.mg.dir ? s.mg.dir + (s.mg.dir === s.dir ? ', confirmé' : ', inversé') : 'aucun signal fiable'}`); u.lang = 'fr-FR'; speechSynthesis.speak(u); } }
const mgRow = s => `<p style="margin-top:10px"><small>Nouvelle analyse MG${s.step}</small><br><b class="${s.mg.dir ? (s.mg.dir === s.dir ? 'green' : 'red') : ''}">${s.mg.dir ? s.mg.dir + (s.mg.dir === s.dir ? ' (confirmé)' : ' (inversé)') + ' · ' + s.mg.conf + ' %' : s.mg.wait ? 'Analyse en cours…' : 'Aucun signal fiable : mieux vaut ne pas entrer'}</b></p>`;
const loginBox = () => `<input id="code" type="password" autocomplete="off" placeholder="Code d’accès" aria-label="Code d’accès" style="width:100%;padding:12px;margin:10px 0 4px;border-radius:5px 16px;border:1px solid #e8c46c55;background:#140c0c;color:inherit;font:inherit;text-align:center"><p><small>Identifiant de cet appareil : <b>${auth.device}</b></small></p>${auth.err ? `<p class="red">${auth.err}</p>` : ''}`;
async function enter() {
  try { audio ||= new AudioContext(); } catch {}
  if (auth.required && !auth.ok) {
    const c = ($('code')?.value || '').trim(); localStorage.code = c;
    try { auth = await (await fetch('/api/auth', { headers: { 'x-code': encodeURIComponent(c) } })).json(); } catch {}
    if (!auth.ok) { auth.err = 'Code refusé ou appareil non autorisé'; return render(); }
  }
  page = 0; ensureMarkets(); render();
}
const statsHtml = () => {
  const by = {}; for (const h of hist) { const v = by[h.asset] ||= { n: 0, f: 0 }; v.n++; if (h.won && !h.step) v.f++; }
  const rows = Object.entries(by).filter(([, v]) => v.n >= 3).sort((a, b) => b[1].n - a[1].n).slice(0, 8);
  return rows.length ? `<section class="card">Par marché (gagnés du 1er coup)${rows.map(([a, v]) => row(name(a), `${v.f}/${v.n} · ${Math.round(100 * v.f / v.n)} %`)).join('')}</section>` : '';
};
const pausedHtml = () => { const p = Object.entries(paused).filter(([, t]) => t > Date.now()); return p.length ? `<section class="card">Marchés en pause (séries perdues)${p.map(([a, t]) => row(name(a), Math.ceil((t - Date.now()) / 60000) + ' min')).join('')}${btn('unpause', 'Tout réactiver')}</section>` : ''; };
// Analyse de la martingale : part toute seule juste avant l'heure du MG, et réessaie jusqu'à cette heure
async function mgScan(s) {
  if (s.done || s.mgBusy || !s.step || s.mg?.dir || Date.now() < (s.mgNext || 0)) return;
  const step = s.step, left = s.entryMs + 2 * step * s.tf * 1000 - Date.now();
  if (left <= 0 || left > Math.min(10000, s.tf * 800)) return;
  s.mgBusy = true; s.mg = { wait: true }; render();
  let res;
  try { const m = await api('mg', { asset: s.asset, tf: s.tf, min: 1 }); res = m.dir ? { dir: m.dir, conf: m.conf } : { none: m.none }; }
  catch { res = { none: 'Serveur injoignable' }; }
  if (s.step === step) { s.mg = res; if (res.dir) mgAlert(s); save(); render(); }
  s.mgBusy = false; s.mgNext = Date.now() + 2000;
}
async function check(s) {
  if (s.done || s.busy || Date.now() < s.entryMs + s.tf * 1000 + 1500 || Date.now() < (s.next || 0)) return;
  s.busy = true;
  try {
    const r = await api('result', { asset: s.asset, tf: s.tf, entry: s.entry, dir: s.dir });
    const before = s.step;
    if (r.step != null) s.step = r.step;
    if (r.won == null && s.step > before && s.step <= 3) { // nouvelle analyse avant chaque martingale
      s.mg = null; s.mgNext = 0;
    }
    if (r.won != null) { s.done = true; s.won = r.won; hist.unshift({ asset: s.asset, dir: s.dir, t: s.entryMs, won: r.won, step: r.step, tf: s.tf, conf: s.conf, src: s.src }); if (!r.won) pauseMarket(s.asset, 3600000); breaker(s); }
    else if (r.unknown && Date.now() > s.entryMs + s.tf * 7000 + 60000) s.done = true;
    if (s.done || s.step !== before) { save(); render(); }
  } catch {}
  s.busy = false; s.next = Date.now() + 3000;
}
async function scan() {
  const tf = cfg.rtf, p = (Date.now() / 1000) % tf, slot = Math.floor(Date.now() / 1000 / tf);
  if (!radar || scanning || p < tf * 0.4 || p > tf * 0.75 || scanned === slot || list.some(s => s.src === 'radar' && !s.done)) return;
  scanning = true; scanned = slot;
  mkAt = 0; await ensureMarkets(); // payouts à jour avant chaque scan
  await ask('radar'); scanning = false;
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-a]'); if (!b) return;
  const [a, v] = b.dataset.a.split(':');
  if (a === 'enter') return enter();
  if (a === 'page') { page = +v; ensureMarkets(); if (page === 3) api('status').then(r => { link = r; render(); }); }
  if (a === 'cat') { cat = v; asset = (cats()[v] || [])[0]; }
  if (a === 'tf') tf = +v;
  if (a === 'qcat') qcat = v;
  if (a === 'unpause') paused = {};
  if (a === 'auto') cfg.auto = !cfg.auto;
  if (a === 'rtf') { cfg.rtf = +v; scanned = null; }
  if (a === 'go') return ask('mission');
  if (a === 'radar') { radar = !radar; if (radar) cfg.cbAt = Date.now(); msg.radar = radar ? 'Recherche d’une bonne position…' : ''; scanned = null; }
  if (a === 'theme') cfg.theme = v;
  if (a === 'son' || a === 'voix') cfg[a] = !cfg[a];
  if (a === 'watch') { if (cfg.auto) { cfg.watch = top10(); cfg.auto = false; } cfg.watch = cfg.watch.includes(v) ? cfg.watch.filter(x => x !== v) : [...cfg.watch, v]; }
  save(); render();
});
document.addEventListener('change', e => { if (e.target.id === 'asset') asset = e.target.value; if (e.target.id === 'cb') { cfg.cb = +e.target.value; save(); } if (e.target.id === 'min') { cfg.min = +e.target.value; save(); } });
list.forEach(s => s.busy = false);
setInterval(() => { timers(); list.forEach(check); list.forEach(mgScan); scan(); }, 1000);
fetch('/api/auth', { headers: { 'x-code': encodeURIComponent(localStorage.code || '') } }).then(r => r.json()).then(a => { auth = a; render(); }).catch(() => {});
render();
