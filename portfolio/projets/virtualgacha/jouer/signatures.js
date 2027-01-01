// Attaques des SSR : chacun a la sienne, en gros pixels. Ici seulement le spectacle, les dégâts viennent du moteur.
// signature() lance l'attaque et rend le temps (en ms) avant le premier choc. salve() montre chaque coup de ceux qui frappent plusieurs fois.
import { lutin, aImage } from './lutins.js';
import { VERRE } from './decor.js';
import { moderne } from './style.js';
import { x, tracer, grain, halo, alea, un, borne, sortie, TAU } from './effets.js';

const P = 4; // côté d'un gros pixel
// Style Moderne : mêmes attaques, sans la grille de gros pixels ni les mouvements par crans.
const cran = (v) => (moderne() ? v : Math.round(v / P) * P), pas = (k, n) => (moderne() ? k : Math.floor(k * n) / n);
const moy = (l, c) => l.reduce((s, g) => s + g[c], 0) / l.length;
/** Centre, largeur et bas d'un groupe de cartes. */
const groupe = (l) => ({ x: moy(l, 'x'), y: moy(l, 'y'), r: moy(l, 'r'), g: Math.min(...l.map((c) => c.x - c.r)), d: Math.max(...l.map((c) => c.x + c.r)), bas: Math.max(...l.map((c) => c.bas)) });
/** Taille d'un grand dessin, en demi-cartes, sans dépasser l'écran. */
const grand = (z, n) => Math.min(z.r * n, innerWidth * 0.86, innerHeight * 0.46);
/** Opacité qui s'éteint par crans après le moment d. */
const fondu = (k, d, n = 4) => (k > d ? 1 - pas((k - d) / (1 - d), n) : 1);
/** Image du héros si elle est chargée, sinon le dessin en code. */
const im = (id, nom) => (aImage(id) ? id : nom);

/** Pose un dessin, centré. o : a angle, al opacité, sx/sy étirement, blanc (silhouette). */
function pose(nom, px, py, taille, o = {}) {
  const i = lutin(nom, o.blanc), r = taille / Math.max(i.width, i.height), e = i.image ? r : Math.max(1, Math.round(r * 2) / 2);
  x.save(); x.globalCompositeOperation = 'source-over'; x.imageSmoothingEnabled = i.image && e < 1; x.imageSmoothingQuality = 'high';
  x.translate(Math.round(px), Math.round(py)); if (o.a) x.rotate(o.a); x.scale(e * (o.sx ?? 1), e * (o.sy ?? 1));
  x.globalAlpha = borne(o.al ?? 1); x.drawImage(i, -i.width / 2, -i.height / 2); x.restore();
}
const carre = (px, py, n, c) => { x.fillStyle = c; if (moderne()) { x.beginPath(); x.arc(px, py, Math.max(2.4, n * 0.42), 0, TAU); x.fill(); return; } x.fillRect(cran(px - n / 2), cran(py - n / 2), n, n); };
/** Anneau fait de carrés. */
function anneau(px, py, rx, ry, c, n = P * 2) { if (moderne()) { x.strokeStyle = c; x.lineWidth = n * 0.6; x.beginPath(); x.ellipse(px, py, Math.max(0, rx), Math.max(0, ry), 0, 0, TAU); x.stroke(); return; } const q = Math.max(12, Math.round((TAU * Math.max(rx, ry)) / (n * 1.5))); for (let i = 0; i < q; i++) carre(px + Math.cos((i / q) * TAU) * rx, py + Math.sin((i / q) * TAU) * ry, n, c); }
const onde = (g, c, n = 3, t = 0, d = 0.5) => tracer(d, (k) => { x.globalAlpha = 1 - k; const R = g.r * n * sortie(k); anneau(g.x, g.y, R, R * 0.6, c, k < 0.4 ? P * 3 : P * 2); }, t, true);
/** Éclats carrés projetés au moment t. */
const miettes = (g, cs, n, t = 0, poids = 500) => { for (let i = 0; i < n; i++) grain('pixel', g.x + alea(-g.r, g.r) * 0.5, g.y + alea(-g.r, g.r) * 0.5, un(cs), { v: alea(g.r * 2, g.r * 7), n: un([4, 8, 8, 12]), d: alea(0.35, 0.7), poids, attente: t }); };
/** Pixels qui montent autour de chaque carte. */
const monte = (l, cs, t = 0) => { for (const g of l) for (let i = 0; i < 9; i++) grain('pixel', g.x + alea(-g.r, g.r), g.bas - alea(0, g.r), un(cs), { angle: -Math.PI / 2, v: alea(g.r, g.r * 3), n: un([4, 8]), d: alea(0.45, 0.9), frein: 1, attente: t + alea(0, 0.25) }); };
const ecran = (c, al) => { x.globalAlpha = al; x.fillStyle = c; x.fillRect(0, 0, innerWidth, innerHeight); };
const flash = (c, al, t, d = 0.22) => tracer(d, (k) => ecran(c, al * 0.55 * (1 - k)), t, true);
const nuit = (c, al, d) => tracer(d, (k) => ecran(c, al * Math.min(1, k * 7, (1 - k) * 5)), 0, true);

/** Grand dessin qui surgit en blanc, reste, puis s'efface. f(k) le fait bouger. */
const geant = (nom, px, py, taille, d, el, f = () => ({}), t = 0) => tracer(d, (k) => {
  const o = f(k), n = k < 0.14 ? 1.5 - pas(k / 0.14, 4) * 0.5 : 1, al = fondu(k, 0.78, 5), X = px + (o.x ?? 0), Y = py + (o.y ?? 0);
  x.save(); x.globalCompositeOperation = 'lighter'; halo(X, Y, taille * 0.85, VERRE[el][0], 0.5 * al); x.restore();
  pose(nom, X, Y, taille * n, { ...o, al, blanc: k < 0.1 });
}, t, true);
/** Arme qui tombe, pointe en avant, et se plante au bout de T secondes. */
function chute(nom, g, taille, T, { a = 0, t = 0, reste = 0.42, loin = 6 } = {}) {
  const img = aImage(nom); // une image garde sa traînée en couleur
  const dx = -Math.sin(a), dy = Math.cos(a), cx = g.x - dx * taille * 0.36, cy = g.y + g.r * 0.25 - dy * taille * 0.36;
  tracer(T, (k) => { for (const [r, al] of [[0.16, 0.2], [0.08, 0.4], [0, 1]]) { const l = g.r * loin * (1 - borne(k - r) ** 2.2); pose(nom, cx - dx * l, cy - dy * l, taille, { a, al, blanc: r > 0 && !img }); } }, t, true);
  tracer(reste, (k) => pose(nom, cx + (k < 0.4 ? un([-2, 0, 2]) : 0), cy, taille, { a, blanc: k < (img ? 0.05 : 0.14), al: fondu(k, 0.6) }), t + T, true);
}
/** Dessin qui sort du sol, coupé au ras du sol. large : il s'élargit aussi en poussant. */
function surgit(nom, px, bas, taille, m, al, blanc, large = false) {
  const i = lutin(nom, blanc), e = taille / i.height, h = Math.round(i.height * m), l = i.width * e * (large ? 0.4 + 0.6 * m : 1);
  if (h < 1) return;
  x.imageSmoothingEnabled = !!i.image; x.imageSmoothingQuality = 'high'; x.globalAlpha = al;
  x.drawImage(i, 0, 0, i.width, h, Math.round(px - l / 2), Math.round(bas - h * e), l, h * e);
}
const pousse = (nom, g, taille, t, d = 0.75) => tracer(d, (k) => surgit(nom, g.x, g.bas + 6, taille, pas(sortie(borne(k * 6)), 6), fondu(k, 0.75), k < 0.1), t, true);
/** Dessin qui vole d'une carte à l'autre, en arc. */
const vole = (nom, de, vers, taille, d, t = 0, arc = 0.2, tourne = 0) => { const dx = vers.x - de.x, dy = vers.y - de.y, c = arc * un([-1, 1]); tracer(d, (k) => { const s = Math.sin(Math.PI * k) * c; pose(nom, de.x + dx * k - dy * s, de.y + dy * k + dx * s, taille, { a: tourne * k, al: k * 8 }); }, t, true); };
/** Carrés de couleur aspirés d'une carte vers une autre. */
const vol = (de, vers, cs, n, t, d = 0.45) => { for (let i = 0; i < n; i++) tracer(d, (k) => { const u = k ** 1.5; carre(de.x + (vers.x - de.x) * u + Math.sin(k * 6 + i * 2) * 16, de.y + (vers.y - de.y) * u, i % 2 ? 8 : 12, cs[i % cs.length]); }, t + i * 0.04, true); };
/** Colonne de lumière en gros pixels sur une carte. */
const colonne = (g, cs, t = 0, d = 0.5, n = 1) => tracer(d, (k) => { const l = g.r * n * (k < 0.15 ? 0.25 : 1 - pas((k - 0.15) / 0.85, 7)); [[1, 0.35], [0.66, 0.6], [0.3, 1]].forEach(([p, al], i) => { x.globalAlpha = al; x.fillStyle = cs[i]; x.fillRect(cran(g.x - l * p), 0, cran(l * p * 2), g.bas); }); }, t, true);
/** Entaille droite en escalier. */
const entaille = (x1, y1, x2, y2, ep, cs, t = 0, d = 0.34) => tracer(d, (k) => {
  const n = Math.ceil(Math.hypot(x2 - x1, y2 - y1) / P), tete = sortie(borne(k * 3.4)), queue = borne((k - 0.35) / 0.65), debout = Math.abs(y2 - y1) > Math.abs(x2 - x1);
  cs.forEach((c, q) => { x.fillStyle = c; for (let i = Math.floor(n * queue); i < n * tete; i++) { const u = i / n, h = cran(ep * Math.sin(Math.PI * u) * (1 - q * 0.33) * (1 - queue * 0.6)), X = x1 + (x2 - x1) * u, Y = y1 + (y2 - y1) * u; if (h > 0) debout ? x.fillRect(cran(X - h / 2), cran(Y), h, P * 2) : x.fillRect(cran(X), cran(Y - h / 2), P * 2, h); } });
}, t, true);
/** Croissant d'une faux qui balaie toute la rangée. */
const fauche = (z, cs, t, d) => tracer(d, (k) => { const l = (z.d - z.g) / 2 + z.r, tete = sortie(borne(k * 2.6)), queue = borne((k - 0.3) / 0.7); cs.forEach((c, q) => { x.fillStyle = c; for (let X = -l; X < l; X += P) { const u = (X + l) / (2 * l), s = Math.sin(Math.PI * u), h = cran(z.r * 1.2 * s * (1 - q * 0.32)); if (u >= queue && u <= tete) x.fillRect(cran(z.x + X), cran(z.y + z.r * 1.1 * s - h), P, h); } }); }, t, true);
/** Dessins en cercle autour d'une carte, qui se referment dessus au bout de T. */
const cerne = (nom, g, n, taille, T) => { for (let i = 0; i < n; i++) { const a = (i / n) * TAU + 0.4; tracer(T + 0.16, (k) => { const s = (k * (T + 0.16)) / T, l = g.r * (2.9 - 2.4 * borne((s - 0.55) / 0.45) ** 2); pose(nom, g.x + Math.cos(a) * l, g.y + Math.sin(a) * l, taille, { a: a + Math.PI / 2, al: s > 1 ? 0.6 : s * 6, blanc: s < 0.12 }); }, 0, true); } };
/** Pluie de petits dessins sur une zone. */
const pluie = (nom, z, n, taille, t) => { for (let i = 0; i < n; i++) { const px = alea(z.g, z.d), py = z.y + alea(-z.r, z.r), a = alea(-0.8, 0.8); tracer(alea(0.5, 0.8), (k) => pose(nom, px + Math.sin(k * 7 + i) * 12, py - z.r * 2.4 * (1 - k), taille, { a: a + Math.sin(k * 6) * 0.4, al: Math.min(k * 5, (1 - k) * 4) }), t + alea(0, 0.4), true); } };

const FEU = ['#ff5a1f', '#ff9a2e', '#ffd76a', '#ffffff'], EAU = ['#2f8cff', '#5ff0ff', '#dff8ff', '#ffffff'], NAT = ['#0f7a52', '#2fd27a', '#b6f25a', '#f4ffd8'];
const LUM = ['#d6862a', '#ffc83d', '#fff3b8', '#ffffff'], OMB = ['#5b2ab8', '#9a52ff', '#ff5ad8', '#ffe0ff'], SANG = ['#5a0f2a', '#c81e4a', '#ff6a8a', '#ffffff'];

// c : moi (celui qui attaque), cibles, equipe (les siens), ennemis, z et e (groupes des cibles et des siens). Chacune rend le moment du choc, en secondes.
const SIGNATURES = {
  // ── Feu
  valka: () => 0.02,
  /** Le phénix s'élève au-dessus de l'équipe. */
  pyros(c) { const n = grand(c.e, 6); geant(im('pyros', 'phenix'), c.e.x, c.e.y, n, 1.15, 'feu', (k) => ({ y: n * 0.55 * (1 - 1.5 * sortie(k)), sx: 1 - 0.12 * Math.abs(Math.sin(k * 14)) })); monte(c.equipe, FEU, 0.25); for (const g of c.equipe) colonne(g, FEU, 0.42, 0.45, 0.8); return 0.55; },
  /** Tête de dragon et souffle qui balaie la rangée. */
  ashkar(c) {
    const n = grand(c.z, 4.4), s = c.moi.y > c.z.y ? 1 : -1, px = n * 0.16, py = c.z.y + s * c.z.r * 1.9, bx = px + n * 0.42;
    geant(im('ashkar', 'dragon'), px, py, n, 1.25, 'feu', (k) => ({ x: -n * 0.5 * (1 - sortie(borne(k * 5))) + (k > 0.3 && k < 0.8 ? un([-3, 0, 3]) : 0), a: -0.25 * s }));
    for (let i = 0; i < 230; i++) { const g = c.cibles[i % c.cibles.length], a = Math.atan2(g.y - py, g.x - bx) + alea(-0.16, 0.16), l = Math.hypot(g.x - bx, g.y - py); grain('pixel', bx, py, un(FEU), { angle: a, v: l * alea(2.1, 2.9), n: un([12, 16, 20, 28]), d: alea(0.4, 0.6), frein: 0.6, poids: -60, attente: 0.3 + (i / 230) * 0.5 }); }
    for (const g of c.cibles) pousse('flamme', g, g.r * 2.4, 0.72, 0.6);
    return 0.68;
  },
  /** Des flammes s'allument une à une autour de l'équipe. */
  hestia(c) { const e = c.e, rx = (e.d - e.g) / 2 + e.r * 0.3; for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU - 1.57; pousse(im('hestia', 'flamme'), { x: e.x + Math.cos(a) * rx, bas: e.y + e.r * 0.5 + Math.sin(a) * e.r * 1.5 }, e.r * 1.5, i * 0.03, 1.1 - i * 0.03); } onde(c.moi, FEU[2], 5, 0.45); monte(c.equipe, FEU, 0.4); return 0.6; },
  /** Le feu du foyer donne un écu à chacun. */
  liora(c) { geant(im('liora', 'flamme'), c.e.x, c.e.y, grand(c.e, 4.6), 0.75, 'feu', (k) => ({ sx: 1 + 0.08 * Math.sin(k * 30), sy: 1 - 0.05 * Math.sin(k * 30) })); c.equipe.forEach((g, i) => { vole('flamme', c.e, g, g.r * 0.8, 0.24, 0.4); geant(im('liora', 'ecu'), g.x, g.y, g.r * 2.1, 0.75, 'feu', undefined, 0.62 + i * 0.05); }); return 0.66; },
  /** Le marteau du juge s'abat. */
  roderic(c) { chute(im('roderic', 'marteau'), { ...c.z, y: c.z.y + c.z.r * 0.3 }, grand(c.z, 4.8), 0.5, { loin: 4, reste: 0.6 }); flash('#ffb347', 0.4, 0.5); onde(c.z, FEU[2], 7, 0.5, 0.6); for (const g of c.cibles) pousse('flamme', g, g.r * 2.2, 0.56, 0.6); miettes({ ...c.z, r: c.z.r * 1.6 }, FEU, 40, 0.5); return 0.52; },
  // ── Eau
  /** Une vague traverse tout l'écran. */
  ondine(c) {
    if (aImage('ondine')) {
      const z = c.z, H = z.r * 4.6, i = lutin('ondine'), Lg = (H * i.width) / i.height, bas = z.bas + z.r * 0.5;
      tracer(1.15, (k) => { const X = -Lg / 2 + (innerWidth + Lg) * k; pose('ondine', X, bas - H / 2 + Math.sin(k * 20) * 4, Math.max(Lg, H), { al: Math.min(1, (1 - k) * 6) }); if (alea(0, 1) < 0.6) grain('pixel', X + Lg * 0.3, bas - H * 0.85, un(EAU), { v: alea(60, 260), angle: alea(-1.9, -0.6), n: un([4, 8, 12]), d: 0.45, poids: 700 }); }, 0, true);
      monte(c.equipe, EAU, 0.7);
      return 0.46;
    }
    const z = c.z, H = z.r * 4, G = -z.r, bas = z.bas + z.r * 0.5, L = innerWidth + z.r * 8;
    tracer(1.15, (k) => {
      const f = G + L * k;
      for (let px = 0; px < innerWidth; px += P * 2) {
        const v = (f - px) / (z.r * 6); if (v < 0 || v > 1.5) continue;
        const h = cran(H * (v < 0.16 ? 1.02 - ((0.16 - v) / 0.16) ** 2 * 0.75 : Math.max(0, 1 - (v - 0.16) / 1.34) ** 1.2) + Math.sin(px * 0.05 + k * 30) * 6); if (h < P) continue;
        x.globalAlpha = 0.86; for (const [cl, part] of [['#1b57b8', 1], ['#2f8cff', 0.62], ['#5ff0ff', 0.24]]) { x.fillStyle = cl; x.fillRect(px, bas - h, P * 2, cran(h * part)); }
        x.globalAlpha = 1; x.fillStyle = '#fff'; x.fillRect(px, bas - h, P * 2, v < 0.3 ? P * 4 : P * 2);
        if (v < 0.14) grain('pixel', px, bas - h, un(EAU), { v: alea(60, 260), angle: alea(-1.9, -0.6), n: un([4, 8, 12]), d: 0.45, poids: 700 });
      }
    }, 0, true);
    monte(c.equipe, EAU, 0.7);
    return 0.46;
  },
  /** Un chapeau géant distribue ses cartes. */
  mirabelle(c) {
    const n = grand(c.e, 3.4), h = { x: c.e.x, y: c.e.y - n * 0.3, r: c.e.r };
    geant(im('mirabelle', 'chapeau'), c.e.x, c.e.y + n * 0.1, n, 1.05, 'eau', (k) => ({ a: k > 0.25 && k < 0.5 ? un([-0.06, 0.06]) : 0 }));
    c.equipe.forEach((g, i) => { for (let j = 0; j < 3; j++) vole('carte', h, { x: g.x + (j - 1) * g.r * 0.5, y: g.y }, g.r * 0.85, 0.42, 0.3 + j * 0.07 + i * 0.03, 0.45, TAU); });
    for (let i = 0; i < 46; i++) grain('pixel', h.x, h.y, un(['#5ff0ff', '#ffc83d', '#ff5ad8', '#b6f25a', '#fff']), { angle: alea(-2.6, -0.5), v: alea(200, 560), n: un([4, 8]), d: alea(0.6, 1.1), poids: 620, attente: 0.3 + alea(0, 0.2) });
    return 0.68;
  },
  /** Une goutte tombe, la source s'étend. */
  naia(c) {
    const e = c.e, n = grand(e, 2.6);
    if (aImage('naia')) pousse('naia', { x: e.x, bas: e.bas + e.r * 0.5 }, grand(e, 4.4), 0.12, 0.95); else tracer(0.36, (k) => pose('goutte', e.x, e.y - e.r * 6 * (1 - k ** 2), n), 0, true);
    for (let i = 0; i < 4; i++) tracer(0.8, (k) => { x.globalAlpha = 1 - k; const R = (e.d - e.g) * 0.75 * sortie(k); anneau(e.x, e.y, R, R * 0.4, EAU[i % 3], i < 2 ? 12 : 8); }, 0.36 + i * 0.11, true);
    miettes(e, EAU, 30, 0.36);
    for (const g of c.equipe) for (let i = 0; i < 3; i++) tracer(0.6, (k) => pose('goutte', g.x + (i - 1) * g.r * 0.6, g.bas - g.r * 2 * k, g.r * 0.55, { al: (1 - k) * 2 }), 0.5 + i * 0.08, true);
    return 0.55;
  },
  /** Flocon géant, puis la glace perce le sol. */
  skadi(c) { if (!aImage('skadi')) geant('flocon', c.z.x, c.z.y, grand(c.z, 4.6), 0.7, 'eau', (k) => ({ a: pas(k * 1.2, 14) })); c.cibles.forEach((g, i) => { pousse(im('skadi', 'glace'), g, g.r * 3.1, 0.44 + i * 0.05, 0.95); miettes(g, EAU, 10, 0.5); }); flash('#9fe8ff', 0.3, 0.46); onde(c.moi, EAU[1], 2.4, 0.5); return 0.5; },
  /** Tout devient noir, une seule ligne, puis la coupe. */
  jin(c) {
    const z = c.z, pente = z.r * 0.6; nuit('#03040b', 0.86, 0.72);
    tracer(0.34, (k) => { const l = innerWidth * sortie(borne(k * 2.4)); x.fillStyle = '#fff'; x.fillRect(0, cran(z.y), l, P); x.fillStyle = '#5ff0ff'; x.fillRect(l - 60, cran(z.y) - P, 60, P * 3); }, 0.24, true);
    if (aImage('jin')) tracer(0.45, (k) => pose('jin', z.x, z.y, innerWidth * 0.95, { a: -0.08, sx: Math.min(1, 0.3 + k * 5), al: fondu(k, 0.5), blanc: k < 0.08 }), 0.6, true); else entaille(-20, z.y + pente, innerWidth + 20, z.y - pente, z.r * 0.9, [EAU[0], EAU[1], '#fff'], 0.6, 0.45); flash('#dff8ff', 0.45, 0.6);
    for (let i = 0; i < 40; i++) grain('pixel', alea(0, innerWidth), z.y + alea(-20, 20), un(EAU), { angle: un([-1.57, 1.57]) + alea(-0.4, 0.4), v: alea(60, 300), n: un([4, 8]), d: alea(0.4, 0.8), attente: 0.62 });
    return 0.64;
  },
  /** Un tourbillon sous chaque ennemi, puis l'ancre. */
  maera(c) {
    const z = c.z;
    for (const g of c.cibles) tracer(1.05, (k) => { for (let i = 0; i < 48; i++) { const b = i % 3, v = i / 48, a = v * 4.4 + (b * TAU) / 3 + k * 11, R = g.r * 1.7 * (1 - v) * Math.min(1, k * 5, (1 - k) * 4); carre(g.x + Math.cos(a) * R, g.y + Math.sin(a) * R * 0.7, v < 0.3 ? 12 : 8, EAU[b]); } }, 0, true);
    chute(im('maera', 'ancre'), z, grand(z, 4.4), 0.4, { t: 0.16, loin: 5, reste: 0.5 }); onde(z, EAU[2], 7, 0.56); miettes(z, EAU, 24, 0.56);
    return 0.58;
  },
  // ── Nature
  /** Un arbre pousse derrière l'équipe. */
  sylvaris(c) { const e = c.e, n = grand(e, 6); tracer(1.25, (k) => { const al = fondu(k, 0.8); x.save(); x.globalCompositeOperation = 'lighter'; halo(e.x, e.y, n * 0.8, '#2fd27a', 0.4 * al); x.restore(); surgit(im('sylvaris', 'arbre'), e.x, e.bas + 10, n, pas(sortie(borne(k * 3)), 9), al * 0.92, k < 0.06, true); }, 0, true); pluie('seve', e, 10, e.r * 0.4, 0.4); monte(c.equipe, NAT, 0.45); return 0.62; },
  /** Le poing de pierre fait sortir les roches. */
  grondhal(c) { chute(im('grondhal', 'poing'), { ...c.z, y: c.z.y + c.z.r * 0.4 }, grand(c.z, 4.6), 0.46, { loin: 5, reste: 0.38 }); flash('#b6f25a', 0.25, 0.46); for (const g of c.cibles) { pousse(im('grondhal-roche', 'roche'), g, g.r * 2.7, 0.5 + Math.abs(g.x - c.z.x) * 0.0006, 0.8); miettes(g, ['#5f7559', '#8ba67f', '#38443a', '#b6f25a'], 14, 0.52, 900); } onde({ ...c.z, y: c.z.bas }, '#8ba67f', 8, 0.46); return 0.5; },
  /** Une fleur s'ouvre, une goutte de sève pour chacun. */
  elwyn(c) { geant(im('elwyn', 'fleur'), c.e.x, c.e.y, grand(c.e, 4.8), 0.95, 'nature', (k) => { const s = Math.min(1, 0.2 + k * 3.4); return { a: k * 0.9, sx: s, sy: s }; }); c.equipe.forEach((g, i) => { tracer(0.3, (k) => pose('seve', g.x, g.y - g.r * 3 * (1 - k ** 2), g.r * 1.1), 0.36 + i * 0.05, true); onde(g, NAT[2], 1.8, 0.66); }); return 0.66; },
  /** Les ronces se referment, une rose éclot. */
  belladone(c) { const img = aImage('belladone'); c.cibles.forEach((g, i) => { if (img) geant('belladone', g.x, g.y, g.r * 2.8, 1, 'nature', (k) => { const v = Math.min(1, 0.3 + k * 3); return { sx: v, sy: v, a: (1 - v) * 1.5 }; }, i * 0.04); else for (const s of [-1, 1]) tracer(1, (k) => pose('ronce', g.x + s * g.r * (2.6 - 1.75 * sortie(borne(k * 3))), g.y, g.r * 2.7, { sx: s, al: fondu(k, 0.78), blanc: k < 0.06 }), i * 0.04, true); if (!img) geant('rose', g.x, g.y, g.r * 1.5, 0.6, 'nature', undefined, 0.46 + i * 0.04); miettes(g, ['#d81e62', '#ff6aa0', '#2fd27a'], 8, 0.5); }); return 0.5; },
  /** Neuf queues se déploient, elle vole, puis griffe. */
  rielle(c) {
    const m = c.moi, haut = m.y > c.z.y, g = c.z;
    if (aImage('rielle')) geant('rielle', m.x, m.y + (haut ? -1 : 1) * m.r * 0.9, m.r * 3.6, 0.85, 'nature', (k) => { const o = sortie(borne(k * 4)); return { sx: o, sy: o, a: haut ? 0 : Math.PI }; });
    else for (let i = 0; i < 9; i++) tracer(0.85, (k) => { const o = sortie(borne(k * 4 - i * 0.05)), b = ((i - 4) / 4) * 1.35 * o + Math.sin(k * 9 + i) * 0.06, l = m.r * 1.9 * o; pose('queue', m.x + Math.sin(b) * l, m.y - Math.cos(b) * l * (haut ? 1 : -1), m.r * 2.6, { a: haut ? b : Math.PI - b, al: (1 - k) * 5, blanc: k < 0.08 }); }, 0, true);
    for (const v of c.ennemis) vol(v, m, ['#fff', '#b6f25a'], 3, 0.1, 0.32);
    for (let i = 0; i < 3; i++) entaille(g.x - g.r * 1.7 + i * g.r * 0.8, g.y - g.r * 2, g.x - g.r * 0.2 + i * g.r * 0.8, g.y + g.r * 2, g.r * 0.5, [NAT[1], NAT[2], '#fff'], 0.56 + i * 0.05, 0.4);
    return 0.6;
  },
  // ── Lumière
  /** Le soleil se lève et tire un rayon sur chacun. */
  solenne(c) { const z = c.z, n = grand(z, 4.8); geant(im('solenne', 'soleil'), z.x, Math.max(n * 0.3, z.y - z.r * 1.4), n, 1.15, 'lumiere', (k) => ({ a: pas(k * 0.8, 20), y: n * 0.5 * (1 - sortie(borne(k * 2.6))) })); c.cibles.forEach((g, i) => { colonne(g, LUM.slice(1), 0.54 + i * 0.04, 0.55, 0.95); miettes(g, LUM, 12, 0.56 + i * 0.04); }); flash('#fff3b8', 0.4, 0.54); return 0.56; },
  /** Un effet par Voie : le sabre de lumière, les écus, ou la lumière partagée. */
  kaelen(c) {
    const m = c.moi;
    if (c.nom === 'Voie du Rempart') { onde(m, '#5ff0ff', 6, 0.1, 0.7); c.equipe.forEach((g, i) => { geant('kaelen-rempart', g.x, g.y, g.r * 2.2, 0.85, 'eau', undefined, 0.2 + i * 0.06); }); monte(c.equipe, EAU, 0.4); return 0.6; }
    if (c.nom === 'Voie du Guide') { for (const g of c.equipe) { if (g.x !== m.x) vol(m, g, ['#b6f25a', '#fff3b8'], 6, 0.15, 0.4); onde(g, NAT[2], 1.9, 0.55); } colonne(m, ['#2fd27a', '#b6f25a', '#ffffff'], 0.05, 0.6, 0.9); if (aImage('kaelen-guide')) geant('kaelen-guide', m.x, m.y - m.r * 0.4, m.r * 3.4, 0.8, 'nature', (k) => ({ y: -k * m.r * 0.6 })); monte(c.equipe, NAT, 0.5); return 0.6; }
    const g = c.principale; for (let i = 0; i < 3; i++) tracer(0.4, (k) => { const a = (i / 3) * TAU + k * 7, l = m.r * 1.9 * (1 - k * 0.8); carre(m.x + Math.cos(a) * l, m.y + Math.sin(a) * l, 16, ['#ff5a3c', '#5ff0ff', '#b6f25a'][i]); }, 0, true);
    chute('kaelen-sabre', g, g.r * 4, 0.24, { t: 0.32, a: 0.35, reste: 0.4 }); entaille(g.x - g.r * 2, g.y + g.r * 1.6, g.x + g.r * 2, g.y - g.r * 1.6, g.r * 0.7, [LUM[0], LUM[1], '#fff'], 0.55, 0.4); miettes(g, LUM, 26, 0.56);
    return 0.56;
  },
  /** Une étoile au zénith, puis la lame tombe à la verticale. */
  /** L'épée dorée plonge sur la cible dans ses rubans de lumière. */
  dorian(c) { const g = c.z; nuit('#140d04', 0.5, 0.55); chute(im('dorian', 'epee'), g, grand(g, 4.2), 0.18, { a: -0.6, t: 0.2, reste: 0.45 }); colonne(g, LUM.slice(1), 0.4, 0.45, 1); miettes(g, ['#ffd76a', '#fff3c0', '#ffffff'], 24, 0.42); return 0.5; },
  kaira(c) {
    const g = c.z, y = Math.max(40, g.y - g.r * 3.2); nuit('#0a0714', 0.6, 0.6);
    tracer(0.44, (k) => { const l = g.r * 2.4 * sortie(k); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (let i = 0; i < l; i += P) carre(g.x + a * i, y + b * i, cran(16 * (1 - i / l)) + P, i < l * 0.3 ? '#fff' : '#ffc83d'); }, 0, true);
    if (aImage('kaira')) chute('kaira', g, grand(g, 4.6), 0.18, { t: 0.28, loin: 5, reste: 0.5 }); else entaille(g.x + g.r * 0.5, -30, g.x - g.r * 0.5, g.bas + g.r * 2.5, g.r, [LUM[0], LUM[1], '#fff'], 0.42, 0.5); colonne(g, LUM.slice(1), 0.46, 0.5, 1.1); flash('#fff', 0.45, 0.46); miettes(g, LUM, 34, 0.48);
    return 0.48;
  },
  /** La faux moissonne la rangée, la lumière revient aux alliés. */
  isaure(c) {
    const z = c.z, n = grand(z, 4), l = z.d - z.g + z.r * 2;
    tracer(0.75, (k) => { const v = sortie(borne((k - 0.25) / 0.5)); pose(im('isaure', 'faux'), z.g - z.r + l * v, z.y - z.r * 0.4, n, { a: 1.2 - 2.6 * v, sx: -1, al: fondu(k, 0.82), blanc: k < 0.1 }); }, 0, true);
    fauche(z, [LUM[0], LUM[1], '#fff'], 0.32, 0.5); for (const g of c.cibles) vol(g, un(c.equipe), ['#ffc83d', '#fff3b8'], 5, 0.6, 0.5);
    return 0.46;
  },
  /** Une portée ondule sur l'équipe, les notes glissent dessus. */
  orphea(c) {
    const e = c.e, G = e.g - e.r * 0.4, L = e.d - e.g + e.r * 0.8, haut = (px, k) => e.y + Math.sin(px * 0.016 + k * 7) * e.r * 0.5;
    tracer(1.25, (k) => { const av = sortie(borne(k * 2.4)); x.globalAlpha = Math.min(1, (1 - k) * 4); for (let j = -2; j <= 2; j++) { x.fillStyle = j ? '#ffc83d' : '#fff3b8'; for (let i = 0; i < L * av; i += P * 2) x.fillRect(cran(G + i), cran(haut(i, k) + j * e.r * 0.28), P * 2, P); } }, 0, true);
    for (let i = 0; i < 9; i++) tracer(1, (k) => { const px = L * borne(k * 1.1 - i * 0.02); pose('note', G + px, haut(px, k) - e.r * 0.3 + ((i % 3) - 1) * e.r * 0.4, e.r * 0.95, { al: Math.min(k * 6, (1 - k) * 5) }); }, i * 0.08, true);
    if (aImage('orphea')) geant('orphea', e.x, e.y - e.r * 0.6, grand(e, 3.6), 1.2, 'lumiere', (k) => ({ y: Math.sin(k * 8) * 4 }));
    for (const g of c.equipe) onde(g, LUM[2], 1.8, 0.66);
    return 0.68;
  },
  /** Une lune se lève, les papillons convergent. */
  ysolde(c) {
    nuit('#1a0f38', 0.5, 1); geant(im('ysolde-lune', 'lune2'), c.z.x, c.z.y, grand(c.z, 4.6), 0.95, 'lumiere', (k) => ({ a: -0.3 + k * 0.4 }));
    for (let i = 0; i < 12; i++) { const g = c.cibles[i % c.cibles.length], a = alea(0, TAU); tracer(0.6, (k) => { const l = g.r * 3 * (1 - k); pose(im('ysolde', 'papillon'), g.x + Math.cos(a + k * 3) * l, g.y + Math.sin(a + k * 3) * l, g.r * 0.95, { sx: Math.floor(k * 12) % 2 ? 0.45 : 1, al: k * 6 }); }, i * 0.02, true); }
    monte(c.equipe, LUM, 0.2);
    return 0.6;
  },
  /** Le sablier se retourne, les horloges s'arrêtent. */
  celestia(c) {
    geant(im('celestia', 'sablier'), c.z.x, c.z.y, grand(c.z, 4.8), 1.15, 'lumiere', (k) => ({ a: k < 0.42 ? pas(sortie(k / 0.42), 8) * Math.PI : 0 }));
    for (const g of c.cibles) tracer(1.1, (k) => { const s = sortie(borne(k / 0.5)), R = g.r * 1.45; x.globalAlpha = Math.min(1, k * 8, (1 - k) * 5); anneau(g.x, g.y, R, R, '#ffc83d'); for (let i = 0; i < 12; i++) carre(g.x + Math.cos((i / 12) * TAU) * R * 0.82, g.y + Math.sin((i / 12) * TAU) * R * 0.82, i % 3 ? 4 : 8, '#fff3b8'); for (const [v, l, e] of [[TAU * 2, 0.75, 4], [2.6, 0.5, 8]]) for (let i = 0; i < R * l; i += P) carre(g.x + Math.cos(v * s - 1.57) * i, g.y + Math.sin(v * s - 1.57) * i, e, '#fff'); }, 0, true);
    flash('#dfe6ff', 0.4, 0.55, 0.35);
    return 0.56;
  },
  /** La balance oscille, puis les glaives tombent (salve). */
  themis(c) { geant(im('themis', 'balance'), c.z.x, c.z.y, grand(c.z, 5.4), 1, 'lumiere', (k) => ({ a: Math.sin(k * 16) * 0.12 * (1 - k) })); return 0.34; },
  // ── Ombre
  /** La lune noire se lève, un miroir tourne autour de lui. */
  vaelor(c) { const z = c.z; nuit('#0d0524', 0.72, 1.15); geant(im('vaelor', 'lune'), z.x, z.y, grand(z, 5), 1.1, 'ombre', (k) => ({ y: z.r * 1.6 * (1 - sortie(borne(k * 2.5))) })); for (let i = 0; i < 3; i++) tracer(0.9, (k) => { x.globalAlpha = Math.min(1, (1 - k) * 4); const R = c.moi.r * (1.35 + i * 0.28); anneau(c.moi.x, c.moi.y, R, R * Math.abs(Math.cos(k * 4 + i)), OMB[i]); }, 0.3, true); onde(c.moi, OMB[2], 5, 0.5); return 0.62; },
  /** Une nuée de corbeaux traverse et rapporte l'énergie. */
  morvaine(c) { const z = c.z; for (let i = 0; i < 26; i++) { const y = z.y + alea(-1.7, 1.7) * z.r, n = z.r * alea(0.8, 1.5), a = alea(20, 60); tracer(alea(0.6, 0.85), (k) => (aImage('morvaine') ? pose('morvaine', -n + (innerWidth + n * 2) * k, y + Math.sin(k * 5 + i) * a, n * 1.25, { sy: Math.floor(k * 14 + i) % 2 ? 0.75 : 1 }) : pose(Math.floor(k * 14 + i) % 2 ? 'corbeau' : 'corbeau2', -n + (innerWidth + n * 2) * k, y + Math.sin(k * 5 + i) * a, n)), i * 0.022, true); } for (const g of c.ennemis) vol(g, un(c.equipe), [OMB[1], OMB[2]], 4, 0.55); return 0.62; },
  /** Huit dagues d'ombre encerclent la cible et la transpercent. */
  malrik(c) { nuit('#0d0524', 0.6, 0.75); const g = c.principale; cerne(im('malrik', 'dague'), g, 8, g.r * 1.5, 0.52); miettes(g, OMB, 26, 0.54); onde(g, OMB[2], 3, 0.52); for (const v of c.cibles) if (v !== g) chute(im('malrik', 'dague'), v, v.r * 1.8, 0.24, { t: 0.3, a: 0.5 }); return 0.54; },
  nerissa(c) { // le grand bouclier d'eau s'ouvre devant l'équipe, puis chacun reçoit le sien
    const e = c.e;
    onde(c.moi, EAU[2], 4, 0, 0.5);
    geant(im('nerissa', 'ecu'), e.x, e.y, grand(e, 4.4), 0.8, 'eau', (k) => ({ sx: 1 + 0.04 * Math.sin(k * 18), sy: 1 + 0.04 * Math.sin(k * 18) }));
    c.equipe.forEach((g, i) => { geant(im('nerissa', 'ecu'), g.x, g.y, g.r * 2.3, 0.7, 'eau', undefined, 0.55 + i * 0.05); onde(g, EAU[2], 2, 0.6 + i * 0.05); });
    monte(c.equipe, EAU, 0.6);
    return 0.62;
  },
  ombo(c) { // un grand coup de hache dorée balaie toute la rangée, des feuilles de laurier volent
    const z = c.z, n = grand(z, 4.4), l = z.d - z.g + z.r * 2, O = ['#1f8a4c', '#ffcf4d', '#fff6d0'];
    onde(c.moi, O[1], 3, 0, 0.5);
    if (aImage('ombo')) tracer(0.6, (k) => { const v = sortie(borne((k - 0.1) / 0.55)); pose('ombo', z.g - z.r + l * v, z.y, n, { a: -0.5 + v, al: Math.min(k * 9, (1 - k) * 3.5) }); }, 0.16, true);
    fauche(z, O, 0.34, 0.5);
    c.cibles.forEach((g, i) => { onde(g, O[1], 2.1, 0.46 + i * 0.05); miettes(g, O, 14, 0.46 + i * 0.05); });
    flash(O[1], 0.4, 0.48);
    return 0.5;
  },
  kobalt(c) { // sa main de cartes part en éventail et coupe tous les ennemis ; à 1 ou 2 cartes, il en repioche une
    const m = c.moi, z = c.z, n = grand(z, 4), dir = Math.atan2(z.y - m.y, z.x - m.x), B = ['#0b1230', '#1f4fb0', '#4f9bff', '#dcebff'];
    nuit('#050816', 0.55, 1);
    onde(m, B[2], 3, 0, 0.5); onde(m, B[1], 4.2, 0.08, 0.55);
    if (aImage('kobalt')) tracer(0.62, (k) => { const q = Math.min(1, k * 1.8) ** 1.4; pose('kobalt', m.x + (z.x - m.x) * q, m.y + (z.y - m.y) * q, n * (0.5 + 0.5 * q), { a: dir + Math.PI / 2, al: Math.min(k * 8, (1 - k) * 3.5) }); }, 0.12, true);
    else c.cibles.forEach((g, i) => tracer(0.42, (k) => { // sans image : une carte par ennemi
      const q = k ** 1.4, l = g.r * 0.5; x.save(); x.globalAlpha = Math.min(k * 8, (1 - k) * 5); x.translate(m.x + (g.x - m.x) * q, m.y + (g.y - m.y) * q); x.rotate(k * 9 + i);
      x.fillStyle = B[0]; x.strokeStyle = B[2]; x.lineWidth = 3; x.beginPath(); x.roundRect(-l / 2, -l * 0.7, l, l * 1.4, l * 0.12); x.fill(); x.stroke();
      x.fillStyle = B[3]; x.beginPath(); x.moveTo(0, -l * 0.3); x.lineTo(l * 0.2, 0); x.lineTo(0, l * 0.3); x.lineTo(-l * 0.2, 0); x.fill(); x.restore();
    }, 0.14 + i * 0.04, true));
    c.cibles.forEach((g, i) => { onde(g, B[2], 2.2, 0.5 + i * 0.04); miettes(g, B.slice(1), 14, 0.5 + i * 0.04); });
    flash('#4f9bff', 0.35, 0.5);
    return 0.54;
  },
  lorelei(c) { // son chant part en vague rouge et traverse tous les ennemis (image : le front de la vague est en bas à gauche)
    const m = c.moi, z = c.z, n = grand(z, 4.6), dir = Math.atan2(z.y - m.y, z.x - m.x), R = ['#8f1f2a', '#d8323f', '#ff8a7a', '#ffe0d8'];
    nuit('#06141f', 0.5, 1.05);
    for (let i = 0; i < 3; i++) onde(m, i % 2 ? EAU[2] : R[1], 3 + i, i * 0.1, 0.55);
    if (aImage('lorelei')) tracer(0.7, (k) => { const q = Math.min(1, k * 1.7) ** 1.3; pose('lorelei', m.x + (z.x - m.x) * q, m.y + (z.y - m.y) * q, n * (0.5 + 0.5 * q), { a: dir - (Math.PI * 3) / 4, al: Math.min(k * 8, (1 - k) * 3.5) }); }, 0.12, true);
    else for (let i = 0; i < 4; i++) tracer(0.6, (k) => { x.globalAlpha = Math.min(k * 6, (1 - k) * 2); x.strokeStyle = R[i]; x.lineWidth = 7 - i; x.lineCap = 'round'; const L = Math.hypot(z.x - m.x, z.y - m.y) * sortie(k) + i * 12; x.beginPath(); x.arc(m.x, m.y, L, dir - 0.55, dir + 0.55); x.stroke(); }, 0.12 + i * 0.05, true);
    c.cibles.forEach((g, i) => { onde(g, R[1], 2.4, 0.5 + i * 0.04); miettes(g, R, 14, 0.5 + i * 0.04); });
    flash('#d8323f', 0.35, 0.5);
    return 0.54;
  },
  drakaia(c) { // son sang embrase chaque allié
    const m = c.moi; nuit('#2a0a05', 0.4, 0.95); colonne(m, FEU, 0.05, 0.5, 0.9);
    for (const g of c.equipe) { if (g.x !== m.x) vol(m, g, ['#ff5a1f', '#ffd76a'], 8, 0.18, 0.4); pousse('flamme', g, g.r * 2.1, 0.5, 0.75); onde(g, FEU[2], 2.2, 0.55, 0.5); }
    monte(c.equipe, FEU, 0.6);
    return 0.62;
  },
  'drakaia-dragon'(c) { // attaque de base en dragon : une boule de feu qui embrase tous les ennemis (image : tête du feu en bas à droite)
    const m = c.moi, z = c.z, n = grand(z, 4.4), dir = Math.atan2(z.y - m.y, z.x - m.x);
    nuit('#2a0a05', 0.45, 0.9);
    if (aImage('drakaia')) tracer(0.6, (k) => { const q = Math.min(1, k * 1.9) ** 1.4; pose('drakaia', m.x + (z.x - m.x) * q, m.y + (z.y - m.y) * q, n * (0.5 + 0.5 * q), { a: dir - Math.PI / 4, al: Math.min(k * 8, (1 - k) * 3.5) }); }, 0, true);
    c.cibles.forEach((g, i) => { pousse('flamme', g, g.r * 2.4, 0.34 + i * 0.05, 0.6); miettes(g, FEU, 14, 0.36 + i * 0.05); });
    flash('#ff9a2e', 0.4, 0.34);
    return 0.4;
  },
  orsane(c) { // un coup de patte par ennemi touché
    nuit('#0f2415', 0.5, 0.85);
    c.cibles.slice(0, 2).forEach((g, j) => {
      const t = 0.3 + j * 0.14;
      if (aImage('orsane')) tracer(0.5, (k) => { const s = Math.min(1, k * 2); pose('orsane', g.x - g.r * (1.3 - 1.5 * s), g.y - g.r * (1.3 - 1.5 * s), g.r * 3.4, { al: Math.min(k * 8, (1 - k) * 4) }); }, t - 0.16, true);
      else for (let i = 0; i < 4; i++) entaille(g.x + g.r * (1.5 - i * 0.55), g.y - g.r * 1.6, g.x + g.r * (0.2 - i * 0.55), g.y + g.r * 1.6, g.r * 0.42, [NAT[1], NAT[2], '#fff'], t + i * 0.02, 0.42);
      miettes(g, [NAT[1], NAT[2], '#8a5a34'], 18, t);
    });
    return 0.3;
  },
  cendrelune(c) {
    const g = c.z; nuit('#160a1f', 0.55, 0.7);
    if (aImage('cendrelune')) tracer(0.55, (k) => pose('cendrelune', g.x + g.r * (1.6 - 3.2 * Math.min(1, k * 1.8)), g.y - g.r * (1.2 - 2.4 * Math.min(1, k * 1.8)), g.r * 3.4, { a: -0.5, al: Math.min(k * 8, (1 - k) * 4) }), 0.18, true);
    miettes(g, ['#b48cff', '#7a5c9e', '#cfc8d6'], 26, 0.5);
    return 0.55;
  },
  /** Les chauves-souris arrivent, les crocs se referment. */
  dragan(c) {
    const g = c.z; nuit('#2a0412', 0.55, 0.9);
    for (let i = 0; i < 14; i++) { const a = alea(0, TAU); vole('chauve', { x: g.x + Math.cos(a) * g.r * 6, y: g.y + Math.sin(a) * g.r * 6 }, g, g.r * alea(0.7, 1.2), alea(0.3, 0.42), i * 0.014, 0.3); }
    if (aImage('dragan')) tracer(0.62, (k) => { const m = k < 0.42 ? 1 : k < 0.56 ? 1 - ((k - 0.42) / 0.14) ** 2 : 0; pose('dragan', g.x, g.y, g.r * 3.4, { sy: 0.4 + 0.6 * m, al: Math.min(k * 7, (1 - k) * 5), blanc: k > 0.54 && k < 0.6 }); }, 0.22, true);
    else for (const s of [-1, 1]) tracer(0.62, (k) => { const m = k < 0.42 ? 1 : k < 0.56 ? 1 - ((k - 0.42) / 0.14) ** 2 : 0; pose('crocs', g.x, g.y + s * g.r * (0.55 + 1.5 * m), g.r * 3.2, { sy: -s, al: Math.min(k * 7, (1 - k) * 5) }); }, 0.22, true);
    vol(g, c.moi, [SANG[1], SANG[2]], 12, 0.62); miettes(g, SANG, 26, 0.58);
    return 0.58;
  },
  zahra: () => 0.02,
  /** L'objet sort de la caisse, vole jusqu'à l'allié et s'y pose. */
  bramgar(c) {
    const m = c.moi, p = c.pour ?? m, t = { 'Livraison : Arme': ['bramgar-arme', 'marteau'], 'Livraison : Trousse de soin': ['bramgar-trousse', 'coeur'], 'Livraison : Jetpack': ['bramgar-jetpack', 'flamme'] }[c.nom];
    if (t) {
      const n = im(...t), haut = { x: m.x, y: m.y - m.r * 1.1 };
      geant(n, haut.x, haut.y, m.r * 2, 0.32, 'feu', (k) => ({ y: -k * m.r * 0.5 }));
      vole(n, haut, p, p.r * 1.7, 0.36, 0.3, 0.35, n === 'bramgar-arme' ? TAU : 0);
      geant(n, p.x, p.y - p.r * 0.1, p.r * 2.4, 0.75, 'feu', (k) => ({ y: k < 0.2 ? un([-2, 0, 2]) : 0 }), 0.66);
      onde(p, FEU[2], 2.2, 0.66); miettes(p, ['#ffd76a', '#c08a3a', '#ffffff'], 16, 0.68); monte([p], FEU, 0.7);
      return 0.68;
    }
    for (const g of c.equipe) if (g.x !== m.x) vol(m, g, FEU, 6, 0.1, 0.4);
    monte(c.equipe, FEU, 0.4); return 0.5;
  },
  /** Des feuilles tournent autour de Tilleul, puis la grande feuille se pose sur son Disciple. */
  tilleul(c) {
    const m = c.moi, p = c.pour ?? m, f = im('tilleul', 'seve');
    for (let i = 0; i < 6; i++) tracer(0.6, (k) => { const a = (i / 6) * TAU + k * 5, l = m.r * 1.5 * (1 - k * 0.3); pose(f, m.x + Math.cos(a) * l, m.y + Math.sin(a) * l * 0.55, m.r * 0.6, { a: a + Math.PI / 2, al: fondu(k, 0.7) }); }, 0, true);
    vol(m, p, NAT, 8, 0.32, 0.4);
    geant(f, p.x, p.y - p.r * 0.2, p.r * 2.6, 0.85, 'nature', (k) => ({ a: Math.sin(k * 6) * 0.2, y: -k * p.r * 0.4 }), 0.5);
    colonne(p, [NAT[0], NAT[1], NAT[3]], 0.55, 0.6, 1); onde(p, NAT[2], 2.2, 0.55); monte([p], NAT, 0.6);
    return 0.56;
  },
  /** L'étendard se plante au-dessus de l'escouade, chaque soldat s'élance, puis l'insigne se pose sur le soldat promu. */
  /** La bannière à l'étoile se dresse au-dessus de l'équipe, la lumière part vers chacun, puis éclat doré sur Bastien (entrée ou nouveau grade). */
  aeline(c) {
    const m = c.moi, e = im('aeline', 'rempart'), cx = c.equipe.reduce((a, g) => a + g.x, 0) / c.equipe.length, cy = Math.min(...c.equipe.map((g) => g.y)) - m.r * 1.3;
    geant(e, cx, cy, m.r * 2.6, 0.75, 'lumiere', (k) => ({ y: k < 0.15 ? -m.r * (1 - k / 0.15) : 0, a: Math.sin(k * 8) * 0.05 }));
    onde({ x: cx, y: cy + m.r, r: m.r }, LUM[2], 2.4, 0.12); flash(LUM[3], 0.3, 0.12);
    for (const g of c.equipe) if (g !== m) { vol(m, g, LUM, 6, 0.18, 0.35); monte([g], LUM, 0.3); }
    if (c.pour) { const p = c.pour; colonne(p, LUM.slice(1), 0.45, 0.5, 1.1); onde(p, '#ffd76a', 2.2, 0.5); miettes(p, ['#ffd76a', '#fff3c0', '#ffffff'], 18, 0.52); flash('#ffd76a', 0.35, 0.5); }
    return 0.58;
  },
  aldric(c) {
    const m = c.moi, e = im('aldric', 'rempart'), sol = c.equipe.filter((g) => g.x !== m.x || g.y !== m.y);
    const cx = sol.length ? sol.reduce((a, g) => a + g.x, 0) / sol.length : m.x, cy = Math.min(...(sol.length ? sol : [m]).map((g) => g.y)) - m.r * 1.2;
    geant(e, cx, cy, m.r * 2.6, 0.7, 'nature', (k) => ({ y: k < 0.15 ? -m.r * (1 - k / 0.15) : 0, a: Math.sin(k * 9) * 0.06 }));
    onde({ x: cx, y: cy + m.r, r: m.r }, NAT[2], 2.4, 0.12); flash(NAT[3], 0.3, 0.12);
    for (const g of sol) { vol(m, g, NAT, 6, 0.18, 0.35); monte([g], NAT, 0.3); }
    if (c.pour) {
      const p = c.pour, i = im('aldric-promotion', 'coeur');
      geant(i, p.x, p.y - p.r * 0.2, p.r * 1.9, 0.6, 'lumiere', (k) => ({ y: -k * p.r * 0.5 }), 0.5);
      onde(p, '#ffd76a', 2, 0.55); miettes(p, ['#ffd76a', '#c08a3a', '#ffffff'], 14, 0.56); flash('#ffd76a', 0.35, 0.55);
    }
    return 0.55;
  },
  /** Des plaques de verre violet enferment la cible, puis tout se fend. */
  varr(c) {
    const g = c.principale, R = g.r * 1.9; nuit('#0d0524', 0.6, 0.95);
    const plaque = (a, l, al) => { const X = g.x + Math.cos(a) * l, Y = g.y + Math.sin(a) * l; x.save(); x.translate(Math.round(X), Math.round(Y)); x.rotate(a); x.globalAlpha = al; x.fillStyle = '#3a1f8f'; x.fillRect(-g.r * 0.2, -g.r * 0.95, g.r * 0.4, g.r * 1.9); x.fillStyle = '#9a52ff'; x.fillRect(-g.r * 0.2, -g.r * 0.95, 8, g.r * 1.9); x.fillStyle = '#ffd8ff'; x.fillRect(-g.r * 0.2 + 12, -g.r * 0.7, 4, g.r * 0.9); x.restore(); };
    if (aImage('varr')) geant('varr', g.x, g.y - g.r * 0.2, g.r * 3.5, 1.0, 'ombre', (k) => ({ x: k > 0.44 && k < 0.6 ? un([-3, 0, 3]) : 0 }));
    else tracer(1.05, (k) => { const m = sortie(borne(k * 2.6)), al = 0.85 * fondu(k, 0.8); for (let i = 0; i < 6; i++) plaque((i / 6) * TAU + 0.52 + (1 - m) * 1.4, R * (2.6 - 1.6 * m), al); }, 0, true);
    const fentes = Array.from({ length: 7 }, (_, i) => { const p = [[g.x, g.y]]; let a = (i / 7) * TAU; for (let j = 1; j < 6; j++) { a += alea(-0.5, 0.5); p.push([p.at(-1)[0] + Math.cos(a) * R * 0.24, p.at(-1)[1] + Math.sin(a) * R * 0.24]); } return p; });
    tracer(0.55, (k) => { const n = 1 + Math.floor(borne(k * 4) * 4.99); x.globalAlpha = fondu(k, 0.6); for (const p of fentes) for (let j = 1; j <= n; j++) { const [a, b] = [p[j - 1], p[j]]; for (let u = 0; u < 1; u += 0.12) carre(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, j < 3 ? 8 : 4, k < 0.3 ? '#fff' : '#ffb0ff'); } }, 0.44, true);
    flash('#c9a0ff', 0.6, 0.46); miettes(g, OMB, 24, 0.48);
    return 0.48;
  },
  /** Le grimoire s'ouvre, les runes partent vers les alliés. */
  sybil(c) { geant(im('sybil', 'livre'), c.e.x, c.e.y, grand(c.e, 4.6), 1.1, 'ombre', (k) => ({ sx: Math.min(1, 0.15 + k * 4), y: Math.sin(k * 9) * 5 })); for (let i = 0; i < 12; i++) vole('rune', c.e, c.equipe[i % c.equipe.length], c.e.r * 0.8, 0.42, 0.28 + i * 0.04, 0.5); return 0.7; },
  /** Le glas sonne. */
  severine(c) { const z = c.z; nuit('#0d0524', 0.45, 1.1); geant(im('severine', 'cloche'), z.x, z.y, grand(z, 4.6), 1.15, 'ombre', (k) => ({ a: Math.sin(k * 15) * 0.34 * (1 - k * 0.6) })); [0.2, 0.42, 0.62].forEach((t, i) => tracer(0.6, (k) => { x.globalAlpha = 1 - k; const R = ((z.d - z.g) / 2 + z.r) * (0.3 + sortie(k)); anneau(z.x, z.y, R, R * 0.5, OMB[1 + (i % 2)], 12); }, t, true)); return 0.6; },
  /** Le cœur d'obsidienne boit la vie des ennemis. */
  evanne(c) { const m = c.e; geant(im('evanne', 'coeur'), m.x, m.y, grand(m, 3.8), 1.2, 'ombre', (k) => { const b = 1 + 0.13 * Math.max(0, Math.sin(k * 22)); return { sx: b, sy: b }; }); for (const g of c.ennemis) vol(g, m, ['#c81e4a', '#ff5ad8'], 7, 0); for (const g of c.equipe) onde(g, OMB[2], 1.9, 0.6); monte(c.equipe, OMB, 0.55); return 0.64; },
};
/** Un dessin par coup, qui touche au bout de 0,17 s. */
const SALVES = {
  valka(g, k) { chute(im('valka', 'epee'), g, g.r * 3.4, 0.17, { a: k % 2 ? 0.5 : -0.5, reste: 0.34 }); pousse('flamme', g, g.r * 2, 0.17, 0.4); },
  themis(g, k) { colonne(g, LUM.slice(1), 0.17, 0.3, 0.6); chute(im('themis-glaive', 'glaive'), g, g.r * 3, 0.17, { a: [0, 0.3, -0.3][k % 3], reste: 0.32 }); },
  zahra(g, k) { for (let i = 0; i < 4; i++) chute(im('zahra', 'dard'), { ...g, x: g.x + alea(-0.8, 0.8) * g.r, y: g.y + alea(-0.6, 0.6) * g.r }, g.r * 1.45, 0.13, { a: (k % 2 ? -1 : 1) * 0.6, t: i * 0.02, reste: 0.26 }); },
  ysolde(g, k) { geant(im('ysolde', 'papillon'), g.x, g.y, g.r * 1.9, 0.36, 'lumiere', (v) => ({ sx: Math.floor(v * 9) % 2 ? 0.5 : 1, a: (k - 1) * 0.3 }), 0.1); },
};
const SONS = { severine: 'glas', varr: 'bris', kaelen: 'lame', grondhal: 'pierre', roderic: 'pierre', maera: 'pierre', jin: 'tranche', kaira: 'tranche', rielle: 'tranche', kobalt: 'tranche', ombo: 'tranche', isaure: 'lame', celestia: 'charge', orphea: 'charge', themis: 'charge' };

/** Choc en gros pixels sur une carte : étoile, anneau et éclats. Plus grand sur un critique. */
export function choc(g, el, crit) {
  const [a, b] = VERRE[el], n = g.r * (crit ? 1.5 : 0.95), pointes = crit ? 8 : 4;
  tracer(crit ? 0.3 : 0.22, (k) => { const l = n * (0.5 + 0.5 * sortie(k)); for (let p = 0; p < pointes; p++) { const v = (p / pointes) * TAU, m = p % 2 && crit ? 0.6 : 1; for (let i = l * k * 0.8; i < l * m; i += P) carre(g.x + Math.cos(v) * i, g.y + Math.sin(v) * i, cran(14 * (1 - i / l)) + P, i < l * 0.55 ? '#fff' : b); } }, 0, true);
  onde(g, b, crit ? 2.3 : 1.6, 0, 0.35);
  miettes(g, [a, b, '#ffffff'], crit ? 18 : 9);
}

export const aSignature = (id) => id in SIGNATURES;
/** Réglage du menu (bêta) : sans lui, les SSR reprennent les effets communs à tous. */
const CLE = 'virtualgacha-attaques-ssr';
let actives = true;
try { actives = localStorage.getItem(CLE) !== '0'; } catch { /* stockage bloqué */ }
export const attaquesSSR = () => actives;
export function reglerAttaquesSSR(v) { actives = v; try { localStorage.setItem(CLE, v ? '1' : '0'); } catch { /* stockage bloqué */ } }
/** Lance l'attaque (cartes données par leur place à l'écran). Rend le temps avant le choc en ms, et le son à jouer à ce moment. */
export function signature(id, moi, cibles, equipe, ennemis, nom = '', pour = null) {
  const l = cibles.length ? cibles : ennemis.length ? ennemis : [moi], e = equipe.length ? equipe : [moi];
  return { ms: SIGNATURES[id]({ moi, cibles: l, principale: l[0], equipe: e, ennemis, nom, pour, z: groupe(l), e: groupe(e) }) * 1000, son: SONS[id] };
}
/** Montre le coup numéro k sur ces cartes. Rend le temps avant qu'il touche, 0 si ce héros n'a pas de salve. */
export function salve(id, cartes, k) { if (!SALVES[id] || !cartes.length) return 0; for (const g of cartes) SALVES[id](g, k); return 170; }
