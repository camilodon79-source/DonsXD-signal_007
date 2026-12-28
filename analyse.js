// Indicateurs + figures de bougies. "conf" = degré d'accord, pas une probabilité de gain.
const ema = (v, n) => { let e = v[0]; return v.map(x => e += (x - e) * 2 / (n + 1)); };
const avg = v => v.reduce((a, b) => a + b, 0) / v.length;

const analyse = (C, ctx = 0) => {
  const c = C.map(x => x.close), L = C.at(-1), P = C.at(-2), Q = C.at(-3), price = L.close;
  const mean = avg(c.slice(-20)), sd = Math.sqrt(avg(c.slice(-20).map(x => (x - mean) ** 2)));
  if (!sd) return null; // marché plat
  const e26 = ema(c, 26), macd = ema(c, 12).map((x, i) => x - e26[i]);
  let up = 0, down = 0;
  for (let i = c.length - 14; i < c.length; i++) { const d = c[i] - c[i - 1]; d > 0 ? up += d : down -= d; }
  const rsi = 100 * up / (up + down || 1);
  const k = i => { const w = C.slice(i - 13, i + 1), lo = Math.min(...w.map(x => x.low)), hi = Math.max(...w.map(x => x.high)); return (C[i].close - lo) / (hi - lo || 1) * 100; };
  const n = C.length - 1, stoch = k(n), stochD = avg([k(n), k(n - 1), k(n - 2)]);

  const body = x => x.close - x.open;
  const low = Math.min(L.open, L.close) - L.low, high = L.high - Math.max(L.open, L.close), size = Math.abs(body(L));
  let pattern = 0, figure = 'aucune';
  if (body(P) < 0 && body(L) > 0 && L.close >= P.open && L.open <= P.close) [pattern, figure] = [1, 'avalement haussier'];
  else if (body(P) > 0 && body(L) < 0 && L.close <= P.open && L.open >= P.close) [pattern, figure] = [-1, 'avalement baissier'];
  else if (low > 2 * size && high < size) [pattern, figure] = [1, 'marteau'];
  else if (high > 2 * size && low < size) [pattern, figure] = [-1, 'étoile filante'];
  else if ([Q, P, L].every(x => body(x) > 0)) [pattern, figure] = [1, 'trois soldats blancs'];
  else if ([Q, P, L].every(x => body(x) < 0)) [pattern, figure] = [-1, 'trois corbeaux noirs'];

  let score = 2 * Math.sign(ema(c, 9).at(-1) - ema(c, 21).at(-1))
    + 2 * Math.sign(macd.at(-1) - ema(macd, 9).at(-1))
    + Math.sign(rsi - 50) + Math.sign(stoch - stochD) + Math.sign(price - mean) + 2 * pattern;
  // Essoufflement : on évite d'acheter trop haut ou de vendre trop bas
  if (score > 0 && (rsi > 75 || price > mean + 2 * sd)) score -= 2;
  if (score < 0 && (rsi < 25 || price < mean - 2 * sd)) score += 2;
  // Filtres : marché sans direction, bougie folle, ou signal à contre-tendance = pas de signal
  const w = c.slice(-11); let path = 0;
  for (let i = 1; i < w.length; i++) path += Math.abs(w[i] - w[i - 1]);
  if (Math.abs(w.at(-1) - w[0]) / (path || 1) < 0.2) return null;
  if (L.high - L.low > 3 * avg(C.slice(-15, -1).map(x => x.high - x.low))) return null;
  const tr = Math.sign(ema(c, 9).at(-1) - ema(c, 21).at(-1));
  // Pas de vente au pied d'un support, ni d'achat sous une résistance (40 dernières bougies)
  const rg = C.slice(-40), lo = Math.min(...rg.map(x => x.low)), hi = Math.max(...rg.map(x => x.high)), pos = (price - lo) / (hi - lo || 1);
  if ((score < 0 && pos < 0.15) || (score > 0 && pos > 0.85)) return null;
  // Marché mort (bougies minuscules) ou tendance trop récente = pas de signal
  const rangeAvg = a => avg(a.map(x => x.high - x.low));
  if (C.length >= 50 && rangeAvg(C.slice(-5)) < 0.4 * rangeAvg(C.slice(-50))) return null;
  const e9 = ema(c, 9), e21 = ema(c, 21);
  if (![1, 2, 3].every(i => Math.sign(e9.at(-i) - e21.at(-i)) === tr)) return null;
  if (!score || Math.sign(score) !== tr || (ctx && Math.sign(score) !== ctx)) return null;
  return { dir: score > 0 ? 'ACHETER' : 'VENDRE', conf: Math.min(95, Math.round(50 + 5 * Math.abs(score))), figure };
};

module.exports = analyse;
module.exports.trend = C => Math.sign(ema(C.map(x => x.close), 9).at(-1) - ema(C.map(x => x.close), 21).at(-1));
