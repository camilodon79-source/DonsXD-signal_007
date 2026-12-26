// Connexion à Pocket Option (API websocket non officielle)
const WebSocket = require('ws');
const data = {}, market = {};
let ws, ready = false, waiters = [], skew = 0, err = '';
const get = a => data[a] ||= { ticks: new Map(), c: {} };
const offset = ts => { skew = Math.round((ts - Date.now() / 1000) / 1800) * 1800; };

function tick(d, t, p) {
  d.ticks.set(t, p);
  if (d.ticks.size > 20000) d.ticks.delete(d.ticks.keys().next().value);
}
function take(j) {
  if (Array.isArray(j)) {
    if (Array.isArray(j[0]) && typeof j[0][0] === 'number' && typeof j[0][1] === 'string') { // liste des marchés et payouts
      for (const e of j) if (typeof e[1] === 'string' && e[1].endsWith('_otc') && typeof e[5] === 'number') market[e[1]] = { s: e[1], n: e[2], t: e[3], p: e[5], o: e[14] !== false };
      return;
    }
    for (const t of j) if (Array.isArray(t) && typeof t[0] === 'string') { tick(get(t[0]), t[1], t[2]); offset(t[1]); }
    return;
  }
  if (!j || !j.asset) return;
  const d = get(j.asset), tf = j.period;
  for (const [t, p] of j.history || []) tick(d, t, p);
  if (j.history?.length) offset(j.history[j.history.length - 1][0]);
  const m = d.c[tf] ||= new Map();
  for (const k of j.candles || j.data || []) {
    const c = Array.isArray(k) ? { time: k[0], open: k[1], close: k[2], high: k[3], low: k[4] } : k;
    if (c.open != null && c.close != null) m.set(Math.floor(c.time / tf) * tf, c);
  }
  waiters = waiters.filter(w => w.a !== j.asset || (w.ok(), false));
}
function connect() {
  const ssid = (process.env.SSID || '').trim();
  if (!ssid) { err = 'Variable SSID manquante'; return; }
  const host = /"isDemo":\s*1/.test(ssid) ? 'wss://demo-api-eu.po.market' : 'wss://api-eu.po.market';
  ws = new WebSocket(process.env.PO_URL || host + '/socket.io/?EIO=4&transport=websocket',
    { headers: { Origin: 'https://pocketoption.com', 'User-Agent': 'Mozilla/5.0' } });
  ws.on('message', (raw, binary) => {
    const s = raw.toString();
    try {
      if (binary) return take(JSON.parse(s));
      if (s[0] === '0') ws.send('40');
      else if (s === '2') ws.send('3');
      else if (s.startsWith('40')) ws.send(ssid);
      else if (s.startsWith('41') || s.includes('NotAuthorized')) err = 'SSID refusé ou expiré';
      else if (s.includes('successauth')) { ready = true; err = ''; console.log('Pocket Option connecté'); }
      else if (s.startsWith('42')) take(JSON.parse(s.slice(2))[1]);
    } catch (e) { console.log('Message ignoré :', e.message); }
  });
  ws.on('error', e => { err = e.message; console.log(e.message); });
  ws.on('close', () => { ready = false; setTimeout(connect, 5000); });
}
setInterval(() => { if (ready && ws.readyState === 1) ws.send('42["ps"]'); }, 20000);

// Redemande l'historique réel d'un actif
function refresh(a, tf) {
  return new Promise((ok, ko) => {
    if (!ready) return ko(Error(err || 'Pocket Option non connecté'));
    const w = { a, ok: () => { clearTimeout(timer); ok(); } };
    const timer = setTimeout(() => { waiters = waiters.filter(x => x !== w); ko(Error('Pas de données pour ' + a)); }, 4000);
    waiters.push(w);
    ws.send('42' + JSON.stringify(['changeSymbol', { asset: a, period: tf }]));
    ws.send('42' + JSON.stringify(['subfor', a]));
  });
}
function candles(a, tf) {
  const d = get(a), m = new Map(d.c[tf]), built = new Map();
  for (const [t, p] of [...d.ticks].sort((x, y) => x[0] - y[0])) {
    const k = Math.floor(t / tf) * tf, c = built.get(k);
    if (!c) built.set(k, { time: k, open: p, high: p, low: p, close: p });
    else { c.close = p; c.high = Math.max(c.high, p); c.low = Math.min(c.low, p); }
  }
  const current = Math.floor(now() / tf) * tf;
  for (const [k, c] of built) if (!m.has(k) || k >= current) m.set(k, c);
  return [...m.values()].map(c => ({ ...c, time: Math.floor(c.time / tf) * tf })).sort((x, y) => x.time - y.time);
}
const now = () => Date.now() / 1000 + skew;
module.exports = { markets: () => Object.values(market).filter(m => m.o && m.p > 0).sort((a, b) => b.p - a.p), connect, refresh, candles, now, toMs: t => (t - skew) * 1000, status: () => ({ online: ready, error: err }) };
