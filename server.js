const http = require('http'), fs = require('fs'), path = require('path');
const po = require('./po'), analyse = require('./analyse');
po.connect();
let queue = Promise.resolve(); // une seule demande à la fois vers Pocket Option
const serial = f => { const r = queue.then(f); queue = r.catch(() => {}); return r; };

async function signal(assets, tf, min) {
  let best, none = 'Aucune position fiable pour le moment';
  const t0 = Date.now();
  for (const asset of assets) {
    if (Date.now() - t0 > 20000) break; // on ne dépasse pas 20 s d'analyse
    try {
      await po.refresh(asset, tf);
      let C = po.candles(asset, tf);
      const last = C.at(-1), t = po.now();
      if (C.length < 40 || t - last.time > 2 * tf + 10 || last.time - C.at(-35).time > 45 * tf) { none = 'Pas assez de vraies données'; continue; }
      if (t - last.time < 0.6 * tf) C = C.slice(0, -1); // bougie trop jeune
      const r = analyse(C.slice(-100));
      if (!r || r.conf < min || (best && r.conf <= best.conf)) continue;
      const HT = { 5: 30, 15: 60, 30: 300, 60: 300 }[tf]; // la tendance du timeframe supérieur doit aller dans le même sens
      if (HT) {
        await po.refresh(asset, HT);
        const H = po.candles(asset, HT);
        if (H.length >= 25 && analyse.trend(H.slice(-60)) !== (r.dir === 'ACHETER' ? 1 : -1)) { none = 'Signal refusé : tendance contraire'; continue; }
      }
      best = { asset, ...r };
    } catch (e) { none = e.message; }
  }
  if (!best) return { none };
  const entry = Math.floor(po.now() / tf) * tf + tf; // toujours la bougie suivante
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
    const tf = Number(q.get('tf'));
    if (![5, 15, 30, 60, 300].includes(tf)) return send(400, {});
    try {
      if (u.pathname === '/api/signal') return send(200, await serial(() => signal((q.get('assets') || '').split(',').slice(0, 30), tf, Number(q.get('min')) || 75)));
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
