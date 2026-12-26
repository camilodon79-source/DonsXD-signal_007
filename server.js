const http = require('http'), fs = require('fs'), path = require('path');
const po = require('./po'), analyse = require('./analyse');
po.connect();
let queue = Promise.resolve(); // une seule demande à la fois vers Pocket Option
const serial = f => { const r = queue.then(f); queue = r.catch(() => {}); return r; };

const HTF = { 5: 30, 15: 60, 30: 120, 60: 300 }; // timeframe supérieur utilisé pour le contexte
async function signal(assets, tf, min, lead) {
  let best, none = 'Aucune position fiable pour le moment';
  const t0 = Date.now(), budget = tf <= 30 ? 12000 : 20000;
  for (const asset of assets) {
    if (Date.now() - t0 > budget) break;
    try {
      // 1. D'abord le contexte : la tendance du timeframe supérieur
      let ctx = 0;
      if (HTF[tf]) {
        await po.refresh(asset, HTF[tf]);
        const H = po.candles(asset, HTF[tf]);
        if (H.length >= 25) ctx = analyse.trend(H.slice(-60));
      }
      // 2. Ensuite seulement, une entrée dans le sens de ce contexte
      await po.refresh(asset, tf);
      let C = po.candles(asset, tf);
      const last = C.at(-1), t = po.now();
      if (C.length < 40 || t - last.time > 2 * tf + 10 || last.time - C.at(-35).time > 45 * tf) { none = 'Pas assez de vraies données'; continue; }
      if (t - last.time < 0.6 * tf) C = C.slice(0, -1);
      const r = analyse(C.slice(-100), ctx);
      if (r && r.conf >= min && (!best || r.conf > best.conf)) best = { asset, ...r };
      if (best && best.conf >= 90) break;
    } catch (e) { none = e.message; }
  }
  if (!best) return { none };
  const entry = Math.floor(po.now() / tf) * tf + tf; // toujours la bougie suivante
  if (entry - po.now() < lead) return { none: 'Trop tard pour entrer, prochain scan' };
  return { ...best, tf, entry, entryMs: po.toMs(entry) };
}
// Entrée, puis MG1 à +2 bougies, MG2 à +4, MG3 à +6
async function result(asset, tf, entry, dir) {
  const done = [0, 1, 2, 3].map(k => entry + 2 * tf * k).filter(t => po.now() >= t + tf + 1);
  if (!done.length) return { step: 0 };
  await po.refresh(asset, tf);
  const C = po.candles(asset, tf);
  for (let k = 0; k < done.length; k++) {
    const c = C.find(x => x.time === done[k]);
    if (!c) return { unknown: true };
    if (dir === 'ACHETER' ? c.close > c.open : c.close < c.open) return { won: true, step: k };
  }
  return done.length === 4 ? { won: false, step: 3 } : { step: done.length };
}
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml' };
http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x'), q = u.searchParams;
  const send = (code, o) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(o)); };
  if (u.pathname.startsWith('/api/')) {
    if (process.env.CODE_ACCES && req.headers['x-code'] !== encodeURIComponent(process.env.CODE_ACCES)) return send(401, {});
    if (u.pathname === '/api/status') return send(200, po.status());
    if (u.pathname === '/api/markets') return send(200, po.markets());
    const tf = Number(q.get('tf'));
    if (![5, 15, 30, 60, 300].includes(tf)) return send(400, {});
    try {
      if (u.pathname === '/api/signal') return send(200, await serial(() => signal((q.get('assets') || '').split(',').slice(0, 30), tf, Number(q.get('min')) || 75, Number(q.get('lead')) || 0)));
      if (u.pathname === '/api/result') return send(200, await serial(() => result(q.get('asset'), tf, Number(q.get('entry')), q.get('dir'))));
    } catch (e) { return send(200, { none: e.message, unknown: true }); }
    return send(404, {});
  }
  const file = path.join(__dirname, 'public', u.pathname === '/' ? 'index.html' : path.normalize(u.pathname));
  fs.readFile(file, (e, body) => {
    res.writeHead(e ? 404 : 200, { 'Content-Type': types[path.extname(file)] || 'text/plain' });
    res.end(e ? 'Introuvable' : body);
  });
}).listen(process.env.PORT || 3000, () => console.log('DonsXD Signal en ligne'));
