const MARKETS = {
  Devises: ['EURUSD', 'GBPUSD', 'USDJPY', 'USDCHF', 'AUDUSD', 'AUDCAD', 'EURJPY', 'GBPJPY', 'USDCAD', 'NZDUSD', 'EURGBP', 'EURCHF', 'EURNZD', 'CADCHF', 'CHFJPY', 'AEDCNY', 'NGNUSD', 'KESUSD', 'ZARUSD', 'USDBDT', 'USDBRL', 'USDCLP', 'USDCOP', 'USDEGP', 'USDMXN', 'USDMYR', 'USDPHP', 'USDRUB', 'USDVND'],
  Indices: ['SP500', 'NASUSD', 'DJI30', 'JPN225', 'D30EUR', 'F40EUR', '100GBP', 'AUS200'],
  Actions: ['#AAPL', '#MSFT', '#TSLA', 'AMZN', '#FB', 'NFLX', '#INTC', '#BA']
};
for (const k in MARKETS) MARKETS[k] = MARKETS[k].map(a => a + '_otc');
const TF = { 5: '5s', 15: '15s', 30: '30s', 60: '1m', 300: '5m' };
const $ = id => document.getElementById(id);
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const cfg = { theme: 'agent', son: true, voix: true, min: 85, watch: MARKETS.Devises.slice(0, 8), ...load('cfg', {}) };
let hist = load('hist', []), list = load('list', []);
let page = -1, cat = 'Devises', asset = MARKETS.Devises[0], tf = 60, radar = false, scanned, scanning, msg = {}, link = {}, audio;
const save = () => { try { localStorage.cfg = JSON.stringify(cfg); localStorage.hist = JSON.stringify(hist.slice(0, 300)); localStorage.list = JSON.stringify(list.slice(-20)); } catch {} };
const name = a => a.replace('_otc', ' OTC').replace('#', '').replace(/^([A-Z]{3})([A-Z]{3}) /, '$1/$2 ');
const hm = (ms, s) => new Date(ms).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', ...(s && { second: '2-digit' }) });
const lg = t => `<span class="lg">${t.icon}${t.logo ? `<img src="${t.logo}" alt="" hidden onload="this.hidden=false;this.previousElementSibling.remove()" onerror="this.remove()">` : ''}</span>`;
const fond = () => { const t = theme(), f = t.fonds ? t.fonds[page + 1] : t.fond; return f ? `<img class="fond" src="${f}" alt="" onerror="this.remove()">` : ''; };
const theme = () => THEMES[cfg.theme] || THEMES.agent;
const btn = (act, label, sel, cls = '') => `<button data-a="${act}" class="${sel ? 'sel' : ''} ${cls}" aria-pressed="${!!sel}">${label}</button>`;
const row = (a, b) => `<div class="row"><span>${a}</span><span>${b}</span></div>`;

async function api(path, params = {}) {
  const r = await fetch(`/api/${path}?` + new URLSearchParams(params), { headers: { 'x-code': encodeURIComponent(localStorage.code || '') } });
  if (r.status === 401) { const c = prompt('Code d’accès'); if (c) { localStorage.code = c; return api(path, params); } return { none: 'Code d’accès refusé' }; }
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
    const r = await api('signal', { assets: radarMode ? cfg.watch.join(',') : asset, tf: radarMode ? 60 : tf, min: cfg.min });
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
  ${row('Entrée', hm(s.entryMs, 1))}${row('MG1 ' + hm(at(1), s.tf < 60), 'MG2 ' + hm(at(2), s.tf < 60))}${row('MG3 ' + hm(at(3), s.tf < 60), '')}${row('Figure', s.figure)}${row('Confiance', s.conf + ' %')}
  <div class="dots">${['Entrée', 'MG1', 'MG2', 'MG3'].map((l, k) => `<i class="${k < s.step ? 'past' : k === s.step && !s.done ? 'on' : ''}">${l}</i>`).join('')}</div></section>`;
}
const pages = [
  t => `<section class="card"><div class="seg">${Object.keys(MARKETS).map(k => btn('cat:' + k, k, k === cat)).join('')}</div>
    ${row(t.cible, `<select id="asset" aria-label="${t.cible}">${MARKETS[cat].map(a => `<option value="${a}" ${a === asset ? 'selected' : ''}>${name(a)}</option>`).join('')}</select>`)}
    <div class="seg">${Object.entries(TF).map(([v, l]) => btn('tf:' + v, l, +v === tf)).join('')}</div></section>${btn('go', t.go, 0, 'cta')}${card('mission')}`,
  t => `<section class="card center ${radar ? 'live' : ''}">${row('Signaux 1 minute', radar ? '<span class="green">● En chasse</span>' : 'À l’arrêt')}${t.visual}<small>${cfg.watch.length} marchés surveillés. Garde cette page ouverte.</small></section>
    ${card('radar')}${btn('radar', radar ? t.off : t.on, 0, 'cta')}`,
  t => { const w = hist.filter(h => h.won).length, n = hist.length, f = hist.filter(h => h.won && !h.step).length;
    return `<section class="card center"><div class="score">${w} - ${n - w}</div><small>Gagnés contre perdus, ${n ? Math.round(100 * w / n) : 0} % de réussite</small><br><small>Du 1er coup : ${f} sur ${n} (${n ? Math.round(100 * f / n) : 0} %)</small></section>`
      + (n ? hist.map(h => `<section class="card row"><span>${name(h.asset)}<br><small>${h.dir}, ${hm(h.t)}</small></span><b class="${h.won ? 'green' : 'red'}">${h.won ? t.win + (h.step ? ' en MG' + h.step : '') : t.lose}</b></section>`).join('') : '<section class="card center">Aucun résultat pour l’instant. Lance un signal.</section>'); },
  () => `<section class="card">Thème<div class="seg">${Object.entries(THEMES).map(([k, v]) => btn('theme:' + k, v.nom, k === cfg.theme)).join('')}</div>
    ${row('Son d’alerte', btn('son', cfg.son ? 'Activé' : 'Coupé', cfg.son))}${row('Voix', btn('voix', cfg.voix ? 'Activée' : 'Coupée', cfg.voix))}
    ${row('Confiance minimale', `<select id="min" aria-label="Confiance minimale">${[70, 75, 80, 85, 90].map(v => `<option ${v === cfg.min ? 'selected' : ''} value="${v}">${v} %</option>`).join('')}</select>`)}</section>
    <section class="card">Marchés surveillés par le radar${Object.entries(MARKETS).map(([k, l]) => `<p><small>${k}</small></p><div class="seg">${l.map(a => btn('watch:' + a, name(a).replace(' OTC', ''), cfg.watch.includes(a))).join('')}</div>`).join('')}</section>
    <section class="card">${row('Liaison Pocket Option', link.online ? '<span class="green">En ligne</span>' : '<span class="red">Hors ligne</span>')}<small>${link.error || 'Sans vraies données, aucun signal.'}</small></section>`
];
function render() {
  const t = theme();
  document.documentElement.dataset.theme = cfg.theme;
  if (page < 0) {
    $('nav').innerHTML = '';
    $('app').innerHTML = fond() + `<div class="access">${lg(t)}<h1>DonsXD Signal</h1><small>Accès réservé à l’agent</small><div class="finger">${svg([12, 24, 36, 48, 60, 72].map(r => `<path d="M${90 - r} 150V90a${r} ${r} 0 0 1 ${2 * r} 0v40"/>`).join(''), '', '0 0 180 160')}</div><p><small>Pose ton doigt pour t’identifier</small></p><br>${btn('enter', 'Entrer', 0, 'cta')}</div>`;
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
async function check(s) {
  if (s.done || s.busy || Date.now() < s.entryMs + s.tf * 1000 + 1500 || Date.now() < (s.next || 0)) return;
  s.busy = true;
  try {
    const r = await api('result', { asset: s.asset, tf: s.tf, entry: s.entry, dir: s.dir });
    const before = s.step;
    if (r.step != null) s.step = r.step;
    if (r.won != null) { s.done = true; s.won = r.won; hist.unshift({ asset: s.asset, dir: s.dir, t: s.entryMs, won: r.won, step: r.step }); }
    else if (r.unknown && Date.now() > s.entryMs + s.tf * 7000 + 60000) s.done = true;
    if (s.done || s.step !== before) { save(); render(); }
  } catch {}
  s.busy = false; s.next = Date.now() + 3000;
}
async function scan() {
  const sec = new Date().getSeconds(), minute = Date.now() / 60000 | 0;
  if (!radar || scanning || sec < 30 || sec > 45 || scanned === minute || list.some(s => s.src === 'radar' && !s.done)) return;
  scanning = true; scanned = minute; await ask('radar'); scanning = false;
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-a]'); if (!b) return;
  const [a, v] = b.dataset.a.split(':');
  if (a === 'enter') { page = 0; try { audio ||= new AudioContext(); } catch {} }
  if (a === 'page') { page = +v; if (page === 3) api('status').then(r => { link = r; render(); }); }
  if (a === 'cat') { cat = v; asset = MARKETS[v][0]; }
  if (a === 'tf') tf = +v;
  if (a === 'go') return ask('mission');
  if (a === 'radar') { radar = !radar; msg.radar = radar ? 'Recherche d’une bonne position…' : ''; scanned = null; }
  if (a === 'theme') cfg.theme = v;
  if (a === 'son' || a === 'voix') cfg[a] = !cfg[a];
  if (a === 'watch') cfg.watch = cfg.watch.includes(v) ? cfg.watch.filter(x => x !== v) : [...cfg.watch, v];
  save(); render();
});
document.addEventListener('change', e => { if (e.target.id === 'asset') asset = e.target.value; if (e.target.id === 'min') { cfg.min = +e.target.value; save(); } });
list.forEach(s => s.busy = false);
setInterval(() => { timers(); list.forEach(check); scan(); }, 1000);
render();
