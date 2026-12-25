// Effets du combat, dessinés sur un calque au-dessus de l'arène. Chaque élément a sa matière : flammes, glace, feuilles, lumière, ombre.
// Deux familles : les grains (étincelles, éclats, feuilles…) et les tracés (entailles, rayons, ronces…) qui durent un temps donné.
import { VERRE } from './decor.js';
import { moderne } from './style.js';

const alea = (a, b) => a + Math.random() * (b - a);
const un = (l) => l[Math.floor(Math.random() * l.length)];
const sortie = (k) => 1 - (1 - k) ** 3, borne = (k) => Math.min(1, Math.max(0, k)), TAU = Math.PI * 2;
const MAX = 520; // grains en même temps

let toile = null, x = null, grains = [], traces = [], avant = 0, marche = false, gel = 0, allure = 1;

const lueurs = new Map();
/** Halo flou d'une couleur, dessiné une seule fois. */
function lueur(c) {
  if (!lueurs.has(c)) {
    const t = document.createElement('canvas'), y = t.getContext('2d'), g = y.createRadialGradient(32, 32, 0, 32, 32, 32);
    t.width = t.height = 64;
    g.addColorStop(0, c); g.addColorStop(0.35, `${c}99`); g.addColorStop(1, `${c}00`);
    y.fillStyle = g; y.fillRect(0, 0, 64, 64);
    lueurs.set(c, t);
  }
  return lueurs.get(c);
}

// Partagé avec signatures.js
export { x, alea, un, sortie, borne, TAU, tracer, grain, halo };

export function ouvrir(el) {
  fermer();
  toile = document.createElement('canvas');
  toile.className = 'effets'; toile.setAttribute('aria-hidden', 'true');
  el.append(toile); x = toile.getContext('2d');
}
export function fermer() { toile?.remove(); toile = x = null; grains = []; traces = []; marche = false; gel = 0; }
export function regler(v) { allure = v; }
/** Arrêt sur image au moment d'un gros choc. */
export function geler(ms) { gel = ms; }

function lancer() {
  if (marche || !toile) return;
  const e = Math.min(1.5, devicePixelRatio || 1);
  if (toile.width !== Math.round(innerWidth * e) || toile.height !== Math.round(innerHeight * e)) { toile.width = Math.round(innerWidth * e); toile.height = Math.round(innerHeight * e); }
  x.setTransform(e, 0, 0, e, 0, 0);
  marche = true; avant = performance.now();
  requestAnimationFrame(image);
}
function image(t) {
  if (!toile) return;
  const reel = Math.min(40, Math.max(0, t - avant)); avant = t;
  let dt = (reel * allure) / 1000;
  if (gel > 0) { gel -= reel * allure; dt *= 0.04; }
  x.clearRect(0, 0, innerWidth, innerHeight);
  grains = grains.filter((g) => {
    if (g.attente > 0) { g.attente -= dt; return true; }
    g.t += dt;
    const f = Math.exp(-g.frein * dt);
    g.vx *= f; g.vy = g.vy * f + g.poids * dt; g.x += g.vx * dt; g.y += g.vy * dt; g.a += g.va * dt;
    return g.t < g.d;
  });
  // La matière d'abord, la lumière par-dessus
  for (const g of grains) if (!(g.attente > 0) && MATIERE[g.f]) MATIERE[g.f](g, g.t / g.d);
  x.globalCompositeOperation = 'lighter';
  for (const g of grains) if (!(g.attente > 0) && LUMIERE[g.f]) LUMIERE[g.f](g, g.t / g.d);
  x.globalCompositeOperation = 'source-over';
  traces = traces.filter((o) => {
    if (o.attente > 0) { o.attente -= dt; return true; }
    o.t += dt;
    const k = borne(o.t / o.d);
    x.save(); x.globalCompositeOperation = o.mat ? 'source-over' : 'lighter'; o.f(k); x.restore();
    return k < 1;
  });
  x.globalAlpha = 1;
  if (grains.length || traces.length) requestAnimationFrame(image); else marche = false;
}

// ── Grains
const poser = (g, dessin) => { x.save(); x.translate(g.x, g.y); x.rotate(g.a); dessin(); x.restore(); };
const MATIERE = {
  pixel(g, k) { if (moderne()) { x.globalAlpha = 1 - k ** 2; x.fillStyle = g.c; x.beginPath(); x.arc(g.x, g.y, Math.max(1, g.n * (1 - k * 0.7) * 0.4), 0, TAU); x.fill(); return; } const n = Math.max(4, Math.round((g.n * (1 - k * 0.7)) / 4) * 4); x.globalAlpha = k > 0.8 ? 0.5 : 1; x.fillStyle = g.c; x.fillRect(Math.round((g.x - n / 2) / 4) * 4, Math.round((g.y - n / 2) / 4) * 4, n, n); },
  fumee(g, k) { const t = g.n * (1 + k * 1.6); x.globalAlpha = 0.6 * (1 - k); x.drawImage(lueur(g.c), g.x - t, g.y - t, t * 2, t * 2); },
  eclat(g, k) { x.globalAlpha = 1 - k ** 3; poser(g, () => { const n = g.n; x.scale(1, 0.35 + 0.65 * Math.abs(Math.cos(g.a * 1.7))); x.beginPath(); x.moveTo(-n, n * 0.7); x.lineTo(n * 0.2, -n); x.lineTo(n, n * 0.5); x.closePath(); x.fillStyle = g.c; x.fill(); x.lineWidth = 1.2; x.strokeStyle = '#ffffffaa'; x.stroke(); }); },
  feuille(g, k) { x.globalAlpha = 1 - k ** 4; poser(g, () => { const n = g.n; x.scale(1, 0.4 + 0.6 * Math.abs(Math.sin(g.t * 7 + g.n))); x.beginPath(); x.moveTo(-n, 0); x.quadraticCurveTo(0, -n * 0.9, n, 0); x.quadraticCurveTo(0, n * 0.9, -n, 0); x.fillStyle = g.c; x.fill(); x.beginPath(); x.moveTo(-n, 0); x.lineTo(n * 0.7, 0); x.lineWidth = 1; x.strokeStyle = '#06301c'; x.stroke(); }); },
};
const LUMIERE = {
  halo(g, k) { const t = g.n * (1 - k * 0.75); x.globalAlpha = Math.min(1, (1 - k) * 1.5); x.drawImage(lueur(g.c), g.x - t, g.y - t, t * 2, t * 2); },
  trait(g, k) { const v = Math.hypot(g.vx, g.vy) || 1, l = Math.min(34, v * 0.045) + 2; x.globalAlpha = 1 - k; x.beginPath(); x.moveTo(g.x, g.y); x.lineTo(g.x - (g.vx / v) * l, g.y - (g.vy / v) * l); x.lineWidth = g.n; x.lineCap = 'round'; x.strokeStyle = g.c; x.stroke(); },
  etoile(g, k) { const n = g.n * Math.sin(Math.PI * borne(k * 1.1)); x.globalAlpha = 1; x.fillStyle = g.c; branche(g.x, g.y, n, n * 0.16, g.a); },
};
function grain(f, px, py, c, o = {}) {
  if (!toile || grains.length >= MAX) return;
  const a = o.angle ?? alea(0, TAU), v = o.v ?? 0;
  grains.push({ f, x: px, y: py, vx: Math.cos(a) * v, vy: Math.sin(a) * v, c, n: o.n ?? 6, d: o.d ?? 0.5, t: 0, frein: o.frein ?? 2.5, poids: o.poids ?? 0, a: alea(0, TAU), va: o.va ?? alea(-9, 9), attente: o.attente ?? 0 });
  lancer();
}
const tracer = (d, f, attente = 0, mat = false) => { if (toile) { traces.push({ d, f, t: 0, attente, mat }); lancer(); } };

/** Étoile à quatre branches. */
function branche(px, py, l, e, a = 0) {
  x.save(); x.translate(px, py); x.rotate(a); x.beginPath();
  for (let i = 0; i < 8; i++) { const r = i % 2 ? e : l * (i % 4 ? 0.6 : 1), b = (i * Math.PI) / 4; x[i ? 'lineTo' : 'moveTo'](Math.cos(b) * r, Math.sin(b) * r); }
  x.closePath(); x.fill(); x.restore();
}
const halo = (px, py, n, c, a) => { x.globalAlpha = borne(a); x.drawImage(lueur(c), px - n, py - n, n * 2, n * 2); };

/** Grains propres à chaque élément, projetés depuis un point. */
const GERBE = {
  feu(px, py, r, n) { for (let i = 0; i < n; i++) { grain('halo', px, py, un(['#ff5a1f', '#ff9a2e', '#ffd060']), { v: alea(60, r * 5), n: alea(r * 0.12, r * 0.34), d: alea(0.3, 0.7), poids: -420 }); if (i % 2) grain('trait', px, py, '#ffc36a', { v: alea(r * 3, r * 8), n: 2.4, d: alea(0.25, 0.55), poids: 260 }); } grain('fumee', px, py - r * 0.2, '#2a1512', { v: 20, n: r * 0.6, d: 0.7, poids: -120 }); },
  eau(px, py, r, n) { for (let i = 0; i < n; i++) { grain('eclat', px, py, un(['#9fe8ff', '#58b9f2', '#e8fbff']), { v: alea(r * 1.5, r * 5.5), n: alea(3, r * 0.15), d: alea(0.4, 0.8), poids: 620, frein: 1.5 }); if (i % 2) grain('halo', px, py, '#46b8ff', { v: alea(40, r * 4), n: alea(r * 0.08, r * 0.2), d: alea(0.3, 0.6), poids: 500 }); } },
  nature(px, py, r, n) { for (let i = 0; i < n; i++) grain('feuille', px, py, un(['#3fc46b', '#a5dd4e', '#1f9b58', '#d6f08a']), { v: alea(r * 1.5, r * 6), n: alea(r * 0.09, r * 0.2), d: alea(0.5, 1), poids: 160, frein: 3.4 }); for (let i = 0; i < n / 3; i++) grain('halo', px, py, '#8be04e', { v: alea(30, r * 3), n: r * 0.2, d: 0.45 }); },
  lumiere(px, py, r, n) { for (let i = 0; i < n; i++) { grain('etoile', px + alea(-r, r) * 0.7, py + alea(-r, r) * 0.7, un(['#fff6cf', '#ffd766']), { v: alea(0, r * 2), n: alea(r * 0.12, r * 0.4), d: alea(0.3, 0.7), va: alea(-2, 2), attente: alea(0, 0.12) }); grain('trait', px, py, '#ffe9a0', { v: alea(r * 3, r * 9), n: 2, d: alea(0.2, 0.45) }); } },
  ombre(px, py, r, n) { for (let i = 0; i < n; i++) { if (i % 2) grain('fumee', px, py, un(['#1a0a33', '#35125e']), { v: alea(20, r * 3), n: alea(r * 0.2, r * 0.45), d: alea(0.4, 0.9), poids: -90 }); grain('halo', px, py, un(['#a04bff', '#e05ae8', '#6a35e0']), { v: alea(40, r * 5), n: alea(r * 0.08, r * 0.24), d: alea(0.3, 0.65), frein: 4 }); } },
};

// ── Coups
/** Choc sur une carte. force : 1 normal, 1.4 capacité, 1.9 critique. */
export function impact({ x: px, y: py, r }, el, force = 1) {
  const c = VERRE[el][1], n = r * force;
  tracer(0.2, (k) => { halo(px, py, n * 1.5, '#ffffff', 0.65 * (1 - k)); halo(px, py, n * 2.1, VERRE[el][0], 0.9 * (1 - k)); x.globalAlpha = 1 - k; x.fillStyle = '#fff'; branche(px, py, n * (0.9 + k * 0.9), n * 0.1 * (1 - k), px % 1.3); });
  tracer(0.38, (k) => { x.globalAlpha = 1 - k; x.lineWidth = 9 * force * (1 - k) + 0.5; x.strokeStyle = c; x.beginPath(); x.arc(px, py, n * (0.3 + 1.25 * sortie(k)), 0, TAU); x.stroke(); });
  GERBE[el](px, py, r, Math.round(9 * force));
  for (let i = 0; i < 5 * force; i++) grain('eclat', px, py, un(VERRE[el]), { v: alea(r * 2, r * 6), n: alea(4, r * 0.15), d: alea(0.4, 0.8), poids: 700, frein: 1.6 });
  if (force > 1.6) { // critique : le verre se fend en étoile
    const l = Array.from({ length: 9 }, (_, i) => { const a = (i / 9) * TAU + alea(-0.25, 0.25), p = [[px, py]]; for (let j = 1; j < 5; j++) p.push([px + Math.cos(a + alea(-0.28, 0.28)) * r * 0.4 * j, py + Math.sin(a + alea(-0.28, 0.28)) * r * 0.4 * j]); return p; });
    tracer(0.42, (k) => { x.globalAlpha = 1 - k ** 2; x.strokeStyle = '#fffbe6'; x.lineWidth = 3.5 * (1 - k) + 0.6; x.lineJoin = 'miter'; for (const p of l) { x.beginPath(); p.slice(0, 2 + Math.floor(borne(k * 7) * 3)).forEach((q, i) => x[i ? 'lineTo' : 'moveTo'](...q)); x.stroke(); } });
  }
}

/** Dégâts partagés : un simple frisson sur la carte. */
export function effleure({ x: px, y: py, r }, el) {
  tracer(0.3, (k) => halo(px, py, r * (0.8 + k * 0.5), VERRE[el][1], 0.5 * (1 - k)));
  for (let i = 0; i < 4; i++) grain('trait', px, py, VERRE[el][1], { v: alea(r * 3, r * 6), n: 2, d: 0.25 });
}

/** Entaille en croissant laissée par une arme. */
export function taillade({ x: px, y: py, r }, el, angle, taille = 1) {
  const L = r * 1.75 * taille, e = r * 0.34 * taille, arc = r * 0.5 * taille;
  const forme = (de, a, ep) => { const p = [], N = 18; for (let i = 0; i <= N; i++) { const u = de + (a - de) * (i / N); p.push([(u * 2 - 1) * L, -arc * (1 - (u * 2 - 1) ** 2), Math.sin(Math.PI * (i / N) ** 0.6) * ep]); } x.beginPath(); p.forEach(([a1, b, h], i) => x[i ? 'lineTo' : 'moveTo'](a1, b - h)); for (const [a1, b, h] of p.reverse()) x.lineTo(a1, b + h * 0.25); x.closePath(); x.fill(); };
  tracer(0.3, (k) => {
    const tete = sortie(borne(k * 2.4)), queue = borne((k - 0.3) / 0.7) ** 1.6;
    x.translate(px, py); x.rotate(angle);
    x.globalAlpha = 0.75; x.fillStyle = VERRE[el][0]; forme(queue, tete, e * 1.5);
    x.globalAlpha = 0.9; x.fillStyle = VERRE[el][1]; forme(queue, tete, e);
    x.globalAlpha = 1; x.fillStyle = '#fff'; forme(queue, tete, e * 0.45);
  });
}

/** Projectile vers une cible, avec sa traînée. Arrive au bout de d secondes. */
export function projectile(de, vers, el, d = 0.3, attente = 0, doux = false) {
  const courbe = alea(0.1, 0.24) * un([-1, 1]), dx = vers.x - de.x, dy = vers.y - de.y, n = de.r * (doux ? 0.22 : 0.3);
  const pos = (k) => { const s = Math.sin(Math.PI * k) * courbe; return [de.x + dx * k - dy * s, de.y + dy * k + dx * s]; };
  tracer(d, (k) => {
    const u = k ** 1.5, [px, py] = pos(u), [ax, ay] = pos(Math.max(0, u - 0.06)), a = Math.atan2(py - ay, px - ax);
    for (let i = 0; i < 2; i++) {
      const gx = px + alea(-n, n) * 0.4, gy = py + alea(-n, n) * 0.4;
      if (doux || el === 'lumiere') grain(i ? 'etoile' : 'halo', gx, gy, '#ffe08a', { n: n * alea(0.4, 0.9), d: 0.35, v: 20 });
      else if (el === 'feu') grain('halo', gx, gy, un(['#ff5a1f', '#ffae3d']), { n: n * alea(0.6, 1.2), d: 0.34, v: 40, poids: -200 });
      else if (el === 'eau') grain(i ? 'eclat' : 'halo', gx, gy, '#8fdcff', { n: n * alea(0.25, 0.7), d: 0.36, v: 50, poids: 300 });
      else if (el === 'nature') grain('feuille', gx, gy, un(['#3fc46b', '#a5dd4e']), { n: n * alea(0.4, 0.75), d: 0.5, v: 70 });
      else grain(i ? 'fumee' : 'halo', gx, gy, i ? '#250d47' : '#b04dff', { n: n * alea(0.6, 1.1), d: 0.4, v: 30 });
    }
    halo(px, py, n * 2.6, VERRE[el][0], 0.9); halo(px, py, n * 1.2, '#ffffff', 1);
    x.globalAlpha = 1; x.translate(px, py); x.rotate(a);
    if (el === 'eau' || el === 'lumiere') { const l = n * (el === 'eau' ? 2 : 3.4); x.fillStyle = el === 'eau' ? '#c9f1ff' : '#fff8d8'; x.beginPath(); x.moveTo(l * 0.6, 0); x.lineTo(-l * 0.1, n * 0.34); x.lineTo(-l, 0); x.lineTo(-l * 0.1, -n * 0.34); x.fill(); }
    if (el === 'ombre') { x.globalCompositeOperation = 'source-over'; x.fillStyle = '#12051f'; x.beginPath(); x.arc(0, 0, n * 0.62, 0, TAU); x.fill(); x.lineWidth = 2.5; x.strokeStyle = '#d57bff'; x.stroke(); }
  }, attente);
}

// ── Capacités
/** Cercle de vitrail autour de celui qui prépare sa capacité, avec la lumière qui se rassemble. */
export function incantation({ x: px, y: py, r }, el, d = 0.5) {
  const [c1, c2, c3] = VERRE[el];
  tracer(d + 0.2, (k) => {
    const o = sortie(borne(k * 2.6)), f = 1 - borne((k - 0.75) / 0.25), R = r * 1.55 * o * (1 + (1 - f) * 0.5);
    halo(px, py, R * 1.5, c1, 0.55 * f);
    x.translate(px, py); x.globalAlpha = 0.85 * f;
    for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU + k * 2.2; x.beginPath(); x.arc(0, 0, R, a + 0.03, a + TAU / 16 - 0.03); x.lineWidth = r * 0.17; x.strokeStyle = [c1, c2, c3][i % 3]; x.stroke(); }
    x.lineWidth = 2; x.strokeStyle = '#fff6d8'; x.beginPath(); x.arc(0, 0, R * 1.11, 0, TAU); x.stroke();
    for (let i = 0; i < 8; i++) { x.save(); x.rotate((i / 8) * TAU - k * 3); x.beginPath(); x.moveTo(R * 1.16, 0); x.quadraticCurveTo(R * 1.26, r * 0.12, R * 1.42, 0); x.quadraticCurveTo(R * 1.26, -r * 0.12, R * 1.16, 0); x.fillStyle = c2; x.fill(); x.restore(); }
  });
  for (let i = 0; i < 26; i++) { const a = alea(0, TAU), l = r * alea(1.7, 2.8), t = alea(0.28, 0.45); grain('trait', px + Math.cos(a) * l, py + Math.sin(a) * l, un([c1, c2, '#fff']), { angle: a + Math.PI, v: l / t, n: 2.6, d: t, frein: 0, attente: alea(0, d * 0.6) }); }
}

/** Frappe de capacité sur une cible : le choc tombe au bout de 0,38 s. */
export function zone({ x: px, y: py, r, bas }, el, attente = 0) {
  const T = 0.38;
  if (el === 'feu') {
    tracer(0.95, (k) => {
      const f = Math.sin(Math.PI * borne(k * 1.02)) ** 0.6, m = borne((k - 0.15) / 0.25), h = r * 3.4 * sortie(m), l = r * 0.85 * f;
      x.globalAlpha = 0.8 * f; x.save(); x.translate(px, bas); x.scale(1, 0.25); x.drawImage(lueur('#ff5a1f'), -r * 1.7, -r * 1.7, r * 3.4, r * 3.4); x.restore();
      if (h > 1) { const g = x.createLinearGradient(0, bas, 0, bas - h); g.addColorStop(0, '#ff6a1fcc'); g.addColorStop(0.5, '#ff9a2e88'); g.addColorStop(1, '#ffd06000'); x.fillStyle = g; x.beginPath(); x.moveTo(px - l, bas); x.quadraticCurveTo(px - l * 0.4, bas - h * 0.5, px, bas - h); x.quadraticCurveTo(px + l * 0.4, bas - h * 0.5, px + l, bas); x.fill(); }
      if (k > 0.2 && k < 0.8) for (let i = 0; i < 3; i++) grain('halo', px + alea(-l, l), bas - alea(0, r * 0.5), un(['#ff4a1a', '#ff8a2a', '#ffd060']), { angle: -Math.PI / 2 + alea(-0.2, 0.2), v: alea(r * 4, r * 8), n: alea(r * 0.18, r * 0.42), d: alea(0.25, 0.5), frein: 1.4 });
    }, attente);
  } else if (el === 'eau') {
    for (let i = 0; i < 5; i++) {
      const dx = (i - 2) * r * 0.42, l = r * alea(1, 1.6), a0 = dx * 0.004, t = T - 0.06 + Math.abs(i - 2) * 0.05;
      tracer(t, (k) => { const py2 = py + r * 0.4 - (1 - k ** 2.2) * r * 7; halo(px + dx, py2 - l * 0.5, l * 0.7, '#46b8ff', 0.6); x.globalAlpha = 1; x.translate(px + dx, py2); x.rotate(a0); const g = x.createLinearGradient(0, 0, 0, -l); g.addColorStop(0, '#ffffff'); g.addColorStop(0.5, '#7fd4ff'); g.addColorStop(1, '#1f78d600'); x.fillStyle = g; x.beginPath(); x.moveTo(0, 0); x.lineTo(r * 0.16, -l * 0.6); x.lineTo(0, -l); x.lineTo(-r * 0.16, -l * 0.6); x.fill(); }, attente);
      tracer(0.5, (k) => { x.globalAlpha = (1 - k) * 0.9; x.fillStyle = i % 2 ? '#9fe8ff' : '#58b9f2'; const h = r * (1.5 - Math.abs(i - 2) * 0.35) * sortie(borne(k * 4)); x.beginPath(); x.moveTo(px + dx - r * 0.14, bas); x.lineTo(px + dx * 1.35, bas - h); x.lineTo(px + dx + r * 0.14, bas); x.fill(); }, attente + T);
    }
  } else if (el === 'nature') {
    for (let i = 0; i < 6; i++) {
      const s = i % 2 ? 1 : -1, x0 = px + s * r * alea(0.5, 1.2), c1 = px - s * r * alea(0.6, 1.3), c2 = px + s * r * alea(0.5, 1.4), x1 = px - s * r * alea(0, 0.6), y1 = bas - r * alea(1.3, 2.5), N = 22;
      const pt = (u) => { const v = 1 - u, y0 = bas + r * 0.1; return [v ** 3 * x0 + 3 * v * v * u * c1 + 3 * v * u * u * c2 + u ** 3 * x1, v ** 3 * y0 + 3 * v * v * u * (bas - r * 0.7) + 3 * v * u * u * (bas - r * 1.3) + u ** 3 * y1]; };
      tracer(1, (k) => {
        const n = Math.round(N * sortie(borne(k * 2.6))), f = 1 - borne((k - 0.7) / 0.3); if (n < 2) return;
        x.globalAlpha = f; x.lineCap = 'round';
        for (let j = 1; j <= n; j++) { const a = pt((j - 1) / N), b = pt(j / N), e = r * 0.11 * (1 - (j / N) * 0.75); for (const [c, l] of [['#072015', e + 4], [i % 3 ? '#1f8a4d' : '#57b544', e]]) { x.strokeStyle = c; x.lineWidth = l; x.beginPath(); x.moveTo(...a); x.lineTo(...b); x.stroke(); } if (j % 4 === 2) { const t = Math.atan2(b[1] - a[1], b[0] - a[0]) + (j % 8 === 2 ? 1.2 : -1.2); x.fillStyle = '#d6f08a'; x.beginPath(); x.moveTo(a[0], a[1]); x.lineTo(b[0], b[1]); x.lineTo(b[0] + Math.cos(t) * r * 0.2, b[1] + Math.sin(t) * r * 0.2); x.fill(); } }
      }, attente + i * 0.03, true);
    }
  } else if (el === 'lumiere') {
    tracer(0.85, (k) => {
      const arrive = borne(k / 0.42), l = r * (arrive < 1 ? 0.07 + 0.1 * arrive : 1.05 * (1 - borne((k - 0.42) / 0.58)) ** 1.5), a = arrive < 1 ? 0.8 : 1;
      const g = x.createLinearGradient(px - l, 0, px + l, 0); g.addColorStop(0, '#f0b62f00'); g.addColorStop(0.3, '#ffd766bb'); g.addColorStop(0.5, '#ffffff'); g.addColorStop(0.7, '#ffd766bb'); g.addColorStop(1, '#f0b62f00');
      x.globalAlpha = a; x.fillStyle = g; x.fillRect(px - l, 0, l * 2, bas);
      x.save(); x.translate(px, bas); x.scale(1, 0.22); x.globalAlpha = a * 0.9; const n = r * (0.5 + arrive * 1.2); x.drawImage(lueur('#ffd766'), -n, -n, n * 2, n * 2); x.restore();
    }, attente);
  } else {
    for (let i = 0; i < 22; i++) { const a = alea(0, TAU), l = r * alea(1.4, 2.4); grain('halo', px + Math.cos(a) * l, py + Math.sin(a) * l, un(['#a04bff', '#e05ae8']), { angle: a + Math.PI * 0.78, v: l / 0.34, n: r * alea(0.1, 0.22), d: 0.36, frein: 0.4, attente: attente + alea(0, 0.08) }); }
    tracer(0.8, (k) => {
      const m = k < 0.47 ? sortie(k / 0.47) : 1 - borne((k - 0.47) / 0.2), R = r * 1.15 * m; if (R < 1) return;
      x.globalAlpha = 0.92; x.fillStyle = '#0a0314'; x.beginPath(); x.arc(px, py, R, 0, TAU); x.fill();
      x.globalCompositeOperation = 'lighter'; x.lineWidth = 4; x.translate(px, py); x.rotate(k * 9);
      for (let i = 0; i < 4; i++) { x.rotate(TAU / 4); x.strokeStyle = i % 2 ? '#e05ae8' : '#8a45ff'; x.beginPath(); for (let j = 0; j < 14; j++) { const b = j * 0.15, q = R * (1.3 - j * 0.075); x[j ? 'lineTo' : 'moveTo'](Math.cos(b) * q, Math.sin(b) * q); } x.stroke(); }
    }, attente, true);
    for (let i = 0; i < 4; i++) { const a = alea(0, Math.PI); tracer(0.3, (k) => { x.translate(px, py); x.rotate(a); const l = r * 2.1 * sortie(borne(k * 3)), e = r * 0.13 * (1 - k); x.globalAlpha = 1 - k; x.fillStyle = i % 2 ? '#c956ff' : '#ffffff'; x.beginPath(); x.moveTo(-l, 0); x.lineTo(0, -e); x.lineTo(l, 0); x.lineTo(0, e); x.fill(); }, attente + T + i * 0.04); }
  }
}

/** Onde qui part de celui qui aide son équipe. */
export function onde({ x: px, y: py, r }, el) {
  for (let i = 0; i < 3; i++) tracer(0.7, (k) => { x.globalAlpha = (1 - k) * 0.8; x.lineWidth = 12 * (1 - k) + 1; x.strokeStyle = VERRE[el][i % 2]; x.beginPath(); x.ellipse(px, py, r * (1 + 7 * sortie(k)), r * (0.6 + 2.6 * sortie(k)), 0, 0, TAU); x.stroke(); }, i * 0.1);
}
export function soin({ x: px, y: py, r, bas }) {
  tracer(0.7, (k) => { const f = Math.sin(Math.PI * k); halo(px, py, r * 1.5, '#3fc46b', 0.5 * f); x.globalAlpha = f; x.lineWidth = 4; x.strokeStyle = '#c9ffd2'; x.beginPath(); x.ellipse(px, bas - r * 2 * k, r * 1.05, r * 0.28, 0, 0, TAU); x.stroke(); });
  for (let i = 0; i < 14; i++) grain(i % 3 ? 'halo' : 'etoile', px + alea(-r, r), bas - alea(0, r * 0.6), un(['#9df2ab', '#e6ffd0', '#5fdc8a']), { angle: -Math.PI / 2, v: alea(r * 1.5, r * 3), n: alea(r * 0.09, r * 0.2), d: alea(0.5, 0.9), frein: 1, attente: alea(0, 0.2), va: 0 });
}
/** Bonus : des chevrons montent. Malus : ils descendent. */
export function aura({ x: px, y: py, r }, bien) {
  const s = bien ? -1 : 1, c = bien ? '#ffe08a' : '#ff5f7d';
  for (let i = 0; i < 4; i++) tracer(0.6, (k) => { x.globalAlpha = Math.sin(Math.PI * k); x.lineWidth = r * 0.1; x.lineJoin = 'miter'; x.strokeStyle = c; const cx = px + (i - 1.5) * r * 0.46, cy = py + s * r * (k * 1.5 - 0.7), l = r * 0.16; x.beginPath(); x.moveTo(cx - l, cy - s * l); x.lineTo(cx, cy); x.lineTo(cx + l, cy - s * l); x.stroke(); }, i * 0.06);
}
/** Bouclier : une paroi de verre se forme devant la carte. */
export function bouclier({ x: px, y: py, r }) {
  tracer(0.65, (k) => {
    const o = sortie(borne(k * 3)), f = 1 - borne((k - 0.5) / 0.5), R = r * 1.25 * (0.6 + 0.4 * o);
    x.translate(px, py); x.globalAlpha = 0.3 * f;
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + 0.52, b = a + TAU / 6; x.beginPath(); x.moveTo(0, 0); x.lineTo(Math.cos(a) * R, Math.sin(a) * R); x.lineTo(Math.cos(b) * R, Math.sin(b) * R); x.closePath(); x.globalAlpha = (0.16 + 0.14 * (i % 3)) * f; x.fillStyle = '#9fe0ff'; x.fill(); x.globalAlpha = f; x.lineWidth = 3; x.strokeStyle = '#e6f8ff'; x.stroke(); }
  });
}
/** Vitrail brisé : les débris s'ajoutent aux morceaux de l'image. */
export function debris({ x: px, y: py, r }, el) {
  tracer(0.5, (k) => { halo(px, py, r * 2.6, VERRE[el][0], 0.9 * (1 - k)); x.globalAlpha = 1 - k; x.lineWidth = 14 * (1 - k) + 1; x.strokeStyle = '#fff'; x.beginPath(); x.arc(px, py, r * (0.5 + 2.2 * sortie(k)), 0, TAU); x.stroke(); });
  for (let i = 0; i < 34; i++) grain('eclat', px + alea(-r, r) * 0.6, py + alea(-r, r) * 0.6, un([...VERRE[el], '#dff4ff']), { v: alea(r * 2, r * 9), n: alea(4, r * 0.24), d: alea(0.6, 1.3), poids: 900, frein: 1.3 });
}
/** Victoire : les vitraux encore debout s'illuminent. */
export function triomphe({ x: px, y: py, r, bas }, el, attente = 0) {
  tracer(0.9, (k) => { const f = Math.sin(Math.PI * k), l = r * 0.9; const g = x.createLinearGradient(0, bas, 0, bas - r * 6); g.addColorStop(0, `${VERRE[el][1]}cc`); g.addColorStop(1, `${VERRE[el][1]}00`); x.globalAlpha = f * 0.8; x.fillStyle = g; x.beginPath(); x.moveTo(px - l, bas); x.lineTo(px - l * 1.8, bas - r * 6); x.lineTo(px + l * 1.8, bas - r * 6); x.lineTo(px + l, bas); x.fill(); }, attente);
  for (let i = 0; i < 12; i++) grain('etoile', px + alea(-r, r), py + alea(-r, r), un(['#fff6cf', VERRE[el][1]]), { angle: -Math.PI / 2, v: alea(20, r * 2), n: alea(r * 0.12, r * 0.3), d: alea(0.5, 0.9), va: 1, attente: attente + alea(0, 0.3) });
}
