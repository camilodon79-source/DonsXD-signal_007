// Moteur DonsXD (traduction de engine.py). "conf" = score par points, pas une probabilité de gain.
const ema = (v, n) => { const k = 2 / (n + 1); let e = v[0]; return v.map((x, i) => i ? (e = x * k + e * (1 - k)) : e); };
const mean = v => v.reduce((a, b) => a + b, 0) / v.length;

const rsi = (c, n = 14) => {
  if (c.length < n + 1) return null;
  let g = 0, l = 0;
  for (let i = 1; i <= n; i++) { const d = c[i] - c[i - 1]; g += Math.max(d, 0); l += Math.max(-d, 0); }
  g /= n; l /= n;
  for (let i = n + 1; i < c.length; i++) { const d = c[i] - c[i - 1]; g = (g * (n - 1) + Math.max(d, 0)) / n; l = (l * (n - 1) + Math.max(-d, 0)) / n; }
  if (l === 0) return g > 0 ? 100 : 50;
  return 100 - 100 / (1 + g / l);
};

const atr = (C, n = 14) => {
  const t = C.slice(1).map((x, i) => Math.max(x.high - x.low, Math.abs(x.high - C[i].close), Math.abs(x.low - C[i].close))).slice(-n);
  return t.length ? mean(t) : 0;
};

const score = C => {
  if (C.length < 40) return null;
  const c = C.map(x => x.close), price = c.at(-1), a = atr(C), last = C.at(-1), prev = C.at(-2);
  if (a <= 0 || price <= 0 || a / price < 1e-7) return null; // marché plat
  const rng = last.high - last.low;
  if (rng > 3.5 * a) return null; // mouvement trop brutal

  const e5 = ema(c, 5), e13 = ema(c, 13), e34 = ema(c, 34), trend = (e5.at(-1) - e34.at(-1)) / a;
  const w = c.slice(-20), sma = mean(w), sd = Math.sqrt(mean(w.map(x => (x - sma) ** 2)));
  const up = sma + 2 * sd, lo = sma - 2 * sd, pb = up > lo ? (price - lo) / (up - lo) : 0.5;
  const r14 = rsi(c, 14), r7 = rsi(c, 7);
  const e26 = ema(c, 26), m = ema(c, 12).map((x, i) => x - e26[i]), sg = ema(m, 9);
  const hist = m.at(-1) - sg.at(-1), histP = m.at(-2) - sg.at(-2);
  const lw = Math.min(last.open, last.close) - last.low, uw = last.high - Math.max(last.open, last.close);
  const bullEng = prev.close < prev.open && last.close > last.open && last.open <= prev.close && last.close >= prev.open;
  const bearEng = prev.close > prev.open && last.close < last.open && last.open >= prev.close && last.close <= prev.open;
  let dn = 0, ups = 0;
  for (let i = c.length - 1; i > 0; i--) {
    if (c[i] < c[i - 1] && ups === 0) dn++;
    else if (c[i] > c[i - 1] && dn === 0) ups++;
    else break;
  }

  let b = 0, s = 0; const rb = [], rs = [];
  const B = (p, t) => { b += p; rb.push(t); }, S = (p, t) => { s += p; rs.push(t); };

  if (pb <= 0.05) B(22, 'Prix sous la bande de Bollinger basse'); else if (pb <= 0.15) B(10, 'Prix proche de la bande basse');
  if (pb >= 0.95) S(22, 'Prix au-dessus de la bande de Bollinger haute'); else if (pb >= 0.85) S(10, 'Prix proche de la bande haute');
  if (r7 !== null && r14 !== null) {
    if (r7 < 20) B(18, 'RSI(7) en survente extrême'); else if (r14 < 32) B(10, 'RSI(14) en survente');
    if (r7 > 80) S(18, 'RSI(7) en surachat extrême'); else if (r14 > 68) S(10, 'RSI(14) en surachat');
  }
  if (rng > 0 && pb < 0.35 && lw >= 0.5 * rng) B(14, 'Rejet haussier (longue mèche basse)');
  if (rng > 0 && pb > 0.65 && uw >= 0.5 * rng) S(14, 'Rejet baissier (longue mèche haute)');
  if (bullEng && pb < 0.5) B(10, 'Englobante haussière');
  if (bearEng && pb > 0.5) S(10, 'Englobante baissière');
  if (dn >= 4) B(8, `${dn} bougies baissières d’affilée (épuisement)`);
  if (ups >= 4) S(8, `${ups} bougies haussières d’affilée (épuisement)`);

  if (r14 !== null) {
    const near = Math.abs(price - e13.at(-1)) <= 0.5 * a;
    if (e5.at(-1) > e13.at(-1) && e13.at(-1) > e34.at(-1) && trend > 0.8 && near && r14 >= 40 && r14 <= 62) B(20, 'Reprise de tendance haussière après repli');
    if (e5.at(-1) < e13.at(-1) && e13.at(-1) < e34.at(-1) && trend < -0.8 && near && r14 >= 38 && r14 <= 60) S(20, 'Reprise de tendance baissière après rebond');
  }
  if (trend > 1.5 && s) s = Math.max(0, s - 15);
  if (trend < -1.5 && b) b = Math.max(0, b - 15);
  if (hist > histP && hist < 0) B(8, 'MACD : momentum baissier qui s’essouffle');
  if (hist < histP && hist > 0) S(8, 'MACD : momentum haussier qui s’essouffle');

  if (b === s) return null;
  const reasons = b > s ? rb : rs;
  if (reasons.length < 2 || Math.max(b, s) < 32) return null;
  return { dir: b > s ? 'ACHETER' : 'VENDRE', conf: Math.floor(Math.min(92, 52 + Math.abs(b - s) * 0.5)), reasons };
};

// Test de scénario (bougies inventées, pas le marché) : le signal tient-il si ça part contre lui ?
const stress = (C, dir, steps = 3, thr = 65) => {
  const cur = [...C], a = atr(C), out = [];
  for (let i = 0; i < steps; i++) {
    const last = cur.at(-1), open = last.close, close = open + (dir === 'ACHETER' ? -0.8 : 0.8) * a;
    cur.push({ time: last.time + 1, open, high: Math.max(open, close) + 0.1 * a, low: Math.min(open, close) - 0.1 * a, close });
    const r = score(cur);
    out.push(!!r && r.dir === dir && r.conf >= thr);
  }
  return out;
};

const analyse = C => { const r = score(C); return r && { ...r, stress: stress(C, r.dir) }; };

module.exports = analyse;
module.exports.trend = C => Math.sign(ema(C.map(x => x.close), 9).at(-1) - ema(C.map(x => x.close), 21).at(-1));
