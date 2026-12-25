// Décor du Nexus : cadres en coins coupés, portail de données, ville de nuit, particules et désagrégation en pixels.
// Tout est dessiné ici, sans image.

import { moderne, cristalLisse } from './style.js';

/** Couleurs de chaque élément (vive, claire, sombre). Utilisées par les effets de combat. */
export const VERRE = { feu: ['#ff5a3c', '#ffb347', '#a3202e'], eau: ['#2f8cff', '#5ff0ff', '#1b3fa8'], nature: ['#2fd27a', '#b6f25a', '#0f7a52'], lumiere: ['#ffc83d', '#fff3b8', '#d6862a'], ombre: ['#9a52ff', '#ff5ad8', '#3a1f8f'] };
// Couleur du cadre : elle dit la rareté. R : acier bleu, SR : violet, SSR : or.
const CADRE = { SSR: ['#f5b52e', '#fff0a8', '#8a500c'], SR: ['#9a4dff', '#e2b8ff', '#3f1a85'], R: ['#4f86c6', '#a8d8ff', '#1f3558'], BOSS: ['#e8263f', '#ff9aa6', '#6e0a18'] };
const NOIR = '#05070f', CYAN = '#46e6ff';

const rvb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const meler = (a, b, k) => `#${rvb(a).map((v, i) => Math.round(v * (1 - k) + rvb(b)[i] * k).toString(16).padStart(2, '0')).join('')}`;
/** Hasard à graine : le même décor revient à chaque visite. */
const hasard = (g) => () => { g = (g + 0x6d2b79f5) | 0; let t = Math.imul(g ^ (g >>> 15), 1 | g); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const n1 = (x) => Math.round(x * 10) / 10;

// ── Cadres : rectangles aux coins haut-gauche et bas-droit coupés en escalier. h : haut, b : bas (combat).
const FORMATS = { h: { w: 200, h: 290, c: 34, bord: 13 }, b: { w: 200, h: 206, c: 28, bord: 11 } };
/** Diagonale en marches de pixels, de (x1,y1) à (x2,y2). */
function marches(x1, y1, x2, y2, n) {
  const l = [];
  for (let k = 1; k <= n; k++) { const x = x1 + ((x2 - x1) * k) / n, ya = y1 + ((y2 - y1) * (k - 1)) / n, yb = y1 + ((y2 - y1) * k) / n; l.push([x, ya], [x, yb]); }
  return l;
}
/** Contour rentré de i, en points. */
function contour(f, i) {
  const c = Math.max(8, f.c - i * 0.45), n = Math.max(2, Math.round(c / 6));
  return [[i, f.h - i], [i, i + c], ...marches(i, i + c, i + c, i, n), [f.w - i, i], [f.w - i, f.h - i - c], ...marches(f.w - i, f.h - i - c, f.w - i - c, f.h - i, n)];
}
/** Chemin du contour. sx, sy : mise à l'échelle (pour les découpes en fraction). */
function tracer(f, i, sx = 1, sy = 1) {
  return `M${contour(f, i).map(([x, y]) => `${(x / sx).toFixed(4)},${(y / sy).toFixed(4)}`).join('L')}Z`;
}
function cadre(nom, rarete, eteint = false) {
  const c = eteint ? CADRE[rarete].map((x) => meler(x, '#141c33', 0.7)) : CADRE[rarete], f = FORMATS[nom], b = f.bord, fort = { SSR: 2, SR: 1, R: 0, BOSS: 2 }[rarete];
  const fond = meler(c[2], NOIR, 0.55), neon = eteint ? c[1] : meler(c[1], '#ffffff', 0.2);
  // Graduations sur le bord gauche, comme une règle d'interface
  let reglet = '';
  for (let y = f.c + 18, k = 0; y < f.h - 22; y += 12, k++) reglet += `<rect x="${Math.round(b / 2) - 2}" y="${y}" width="${k % 3 === 0 ? 6 : 3}" height="3" fill="${c[0]}" opacity=".85"/>`;
  // Repères de viseur aux deux coins restés carrés
  const L = 22, viseur = `<path d="M${f.w - 4 - L},4H${f.w - 4}V${4 + L}" fill="none" stroke="${neon}" stroke-width="4"/><path d="M4,${f.h - 4 - L}V${f.h - 4}H${4 + L}" fill="none" stroke="${neon}" stroke-width="4"/>`;
  // SR : une encoche lumineuse en haut. SSR : trois, et un losange au coin.
  const encoches = Array.from({ length: fort === 2 ? 3 : fort }, (_, k) => `<rect x="${(fort === 2 ? f.w / 2 - 34 : f.w / 2 - 8) + k * 26}" y="0" width="16" height="6" fill="${neon}"/>`).join('');
  const losange = fort === 2 ? `<path d="M${f.w - 20},${f.h - 34}l8,8-8,8-8-8z" fill="${c[1]}" stroke="${NOIR}" stroke-width="2"/>` : '';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${f.w} ${f.h}" shape-rendering="crispEdges">`
    + `<path fill-rule="evenodd" fill="${fond}" d="${tracer(f, 2)}${tracer(f, b)}"/>${reglet}`
    + `<path d="${tracer(f, 3)}" fill="none" stroke="${NOIR}" stroke-width="6"/><path d="${tracer(f, 3)}" fill="none" stroke="${c[0]}" stroke-width="${3 + fort}"/>`
    + `<path d="${tracer(f, b)}" fill="none" stroke="${NOIR}" stroke-width="4"/><path d="${tracer(f, b)}" fill="none" stroke="${c[1]}" stroke-width="1.6" opacity=".9"/>`
    + `${viseur}${encoches}${losange}</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

/** Installe les découpes et les cadres dans la page. */
export function preparer() {
  const defs = Object.entries(FORMATS).map(([k, f]) => `<clipPath id="og-${k}" clipPathUnits="objectBoundingBox"><path d="${tracer(f, f.bord, f.w, f.h)}"/></clipPath><clipPath id="oge-${k}" clipPathUnits="objectBoundingBox"><path d="${tracer(f, 2, f.w, f.h)}"/></clipPath>`).join('');
  document.body.insertAdjacentHTML('afterbegin', `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>${defs}</defs></svg>`);
  const s = document.createElement('style');
  s.textContent = Object.keys(FORMATS).flatMap((k) => Object.keys(CADRE).flatMap((r) => [`.vit.${k}.m${r}::after{background-image:${cadre(k, r)}}`, `.vit.${k}.eteint.m${r}::after{background-image:${cadre(k, r, true)}}`])).join('\n')
    + `\n:root{${['R', 'SR', 'SSR'].map((r) => `--cadre-${r}:${cadre('h', r)};--dos-${r}:${dosCarte(r)}`).join(';')}}`; // le dos des cartes d'invocation porte le même cadre
  document.head.append(s);
  $('fond').innerHTML = ville();
}
const $ = (id) => document.getElementById(id);

/** Un personnage dans son cadre. img : attributs de l'image. */
export const vitrail = (p, img, { format = 'h', eteint = false } = {}) => `<span class="vit ${format} ${p.element} m${p.rarete}${eteint ? ' eteint' : ''}"><img ${img} alt=""><i class="rar">${p.rarete}</i></span>`;

// ── Hexagones (anneaux de la ville)
/** Point à la fraction t du tour d'un hexagone de rayon R (rot : angle du premier sommet). */
function hexa(R, t, rot = -90) {
  const e = Math.floor(t * 6) % 6, u = t * 6 - Math.floor(t * 6), a = ((e * 60 + rot) * Math.PI) / 180, b = (((e + 1) * 60 + rot) * Math.PI) / 180;
  return [R * Math.cos(a) * (1 - u) + R * Math.cos(b) * u, R * Math.sin(a) * (1 - u) + R * Math.sin(b) * u];
}
const pt = ([x, y], dx = 0, dy = 0) => `${n1(x + dx)},${n1(y + dy)}`;
/** Hexagone plein de rayon R. */
const hexagone = (R, rot = -90, dx = 0, dy = 0) => `M${[0, 1, 2, 3, 4, 5].map((k) => pt(hexa(R, k / 6, rot), dx, dy)).join('L')}Z`;
// ── Cristal d'invocation, en pixel art (grille de 128 × 128) : un cristal taillé, ses deux anneaux, et un socle hexagonal vu de face.
// Les 20 cases du socle comptent les invocations sans SSR (4 segments sur 80 par case).
const px = (x, y, w, h, f, cls = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}"${cls ? ` class="${cls}"` : ''}/>`;
/** Petite toile de 128 × 128 : dessiner(point, forme, trait), puis l'image prête à poser dans le SVG. */
function calque(dessiner) {
  const t = document.createElement('canvas'), x = t.getContext('2d');
  t.width = t.height = 128;
  const point = (i, j, c, l = 1, h = 1) => { x.fillStyle = c; x.fillRect(i, j, l, h); };
  /** Polygone plein, sans lissage. c : une couleur, ou une fonction (x, y). */
  const forme = (p, c) => {
    for (let j = 0; j < 128; j++) for (let i = 0; i < 128; i++) {
      let dedans = false;
      for (let k = 0, q = p.length - 1; k < p.length; q = k++) { const [x1, y1] = p[k], [x2, y2] = p[q]; if ((y1 > j + 0.5) !== (y2 > j + 0.5) && i + 0.5 < ((x2 - x1) * (j + 0.5 - y1)) / (y2 - y1) + x1) dedans = !dedans; }
      if (dedans) point(i, j, typeof c === 'function' ? c(i, j) : c);
    }
  };
  const trait = (x1, y1, x2, y2, c, h = 1) => { const n = Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1)); for (let k = 0; k <= n; k++) point(Math.round(x1 + ((x2 - x1) * k) / (n || 1)), Math.round(y1 + ((y2 - y1) * k) / (n || 1)), c, 1, h); };
  dessiner(point, forme, trait);
  return `<image href="${t.toDataURL()}" width="128" height="128"/>`;
}
const NUIT = '#05070f';
const miroir = (p) => p.map(([x, y]) => [128 - x, y]);

/** Cristal : couronne et pointe, trois facettes de chaque côté, ceinture en V. La lumière vient de la gauche, la ville renvoie du rose à droite. */
function gemme(point, forme, trait) {
  const H = [64, 5], B = [64, 86], g = [38, 40], d = [90, 40], c = [64, 49], gm = [51, 46], dm = [77, 46];
  forme([[64, 1], [94, 40], [64, 90], [34, 40]], NUIT);
  // tramage léger : une facette passe doucement d'une couleur à l'autre
  const fondu = (c1, c2, y1, y2) => (i, j) => ((j - y1) / (y2 - y1) > [0.5, 0.58, 0.66, 0.54][(j % 2) * 2 + (i % 2)] ? c2 : c1);
  forme([H, g, gm], fondu('#dffcff', '#9cecff', 8, 46)); forme([H, gm, c], fondu('#ffffff', '#c9f8ff', 10, 50));
  forme([H, c, dm], fondu('#8debff', '#46e6ff', 8, 50)); forme([H, dm, d], fondu('#46d0f5', '#259fd8', 10, 46));
  forme([g, gm, B], fondu('#5fdcf8', '#2b9fdb', 42, 84)); forme([gm, c, B], fondu('#46e6ff', '#2391d4', 46, 86));
  forme([c, dm, B], fondu('#2385cc', '#1a5fa8', 46, 86)); forme([dm, d, B], fondu('#1c5fa8', '#173f86', 42, 82));
  // Arêtes
  trait(64, 6, 64, 48, '#ffffff'); trait(63, 8, 51, 45, '#ffffff'); trait(65, 10, 77, 45, '#c9f8ff');
  trait(63, 50, 63, 82, '#a8f6ff'); trait(51, 47, 62, 82, '#8debff'); trait(77, 47, 66, 80, '#2f7fc8');
  trait(38, 40, 51, 46, '#ffffff'); trait(51, 46, 64, 50, '#ffffff'); trait(64, 50, 77, 46, '#dffcff'); trait(77, 46, 89, 40, '#8debff');
  trait(62, 7, 38, 39, '#ffffff'); trait(88, 43, 68, 78, '#ff6fc0'); trait(87, 43, 69, 74, '#8a4fc0');
  // Reflets : une vitre claire sur la couronne, un éclat sur la ceinture
  trait(57, 22, 50, 36, '#ffffff'); trait(58, 23, 52, 36, '#ffffff'); trait(44, 47, 52, 62, '#c9f8ff');
  point(47, 42, '#ffffff', 9, 1); point(51, 38, '#ffffff', 1, 9); point(49, 41, '#ffffff', 5, 3);
  // Cœur lumineux
  for (let j = -5; j <= 5; j++) { const l = 5 - Math.abs(j); point(64 - l, 60 + j, l > 2 ? '#a8f6ff' : '#e8fdff', 2 * l + 1); }
  for (let j = -2; j <= 2; j++) { const l = 2 - Math.abs(j); point(64 - l, 60 + j, '#ffffff', 2 * l + 1); }
}

/** Anneau hexagonal vu de biais, moitié arrière ou avant, avec un joyau à chaque angle. */
const anneau = (cy, rx, ry, avant, vif, eteint) => (point, forme, trait) => {
  const s = avant ? 1 : -1, p = [[64 - rx, cy], [64 - rx / 2, cy + s * ry], [64 + rx / 2, cy + s * ry], [64 + rx, cy]];
  for (let k = 0; k < 3; k++) { const [x1, y1] = p[k], [x2, y2] = p[k + 1]; trait(x1, y1 - 1, x2, y2 - 1, NUIT, 4); }
  for (let k = 0; k < 3; k++) { const [x1, y1] = p[k], [x2, y2] = p[k + 1]; trait(x1, y1, x2, y2, avant ? vif : eteint, avant ? 2 : 1); }
  for (const [x, y] of p) if (avant || (x !== p[0][0] && x !== p[3][0])) { point(x - 2, y - 1, NUIT, 5, 4); point(x - 1, y - 1, avant ? '#ffffff' : vif, 3, 3); }
};

/** Socle : une grande marche, une estrade gravée d'un hexagone, la façade de la jauge et quatre griffes. */
function socle(point, forme, trait) {
  const prisme = (y, x0, x1, ry, h, dessus, face, cote, bord) => {
    // x0 : pointe de côté, x1 : angle de devant ; ry : demi-profondeur ; h : hauteur
    forme([[x0 - 2, y - 1], [x1 - 2, y - ry - 2], [130 - x1, y - ry - 2], [130 - x0, y - 1], [130 - x0, y + h + 1], [130 - x1, y + ry + h + 2], [x1 - 2, y + ry + h + 2], [x0 - 2, y + h + 1]], NUIT);
    const c = [[x0, y], [x1, y + ry], [x1, y + ry + h], [x0, y + h]];
    forme(c, cote[0]); forme(miroir(c), cote[1]);
    forme([[x1, y + ry], [128 - x1, y + ry], [128 - x1, y + ry + h], [x1, y + ry + h]], (i, j) => (j < y + ry + 2 ? face[0] : (i + j * 2) % 9 === 0 ? face[2] : face[1]));
    forme([[x0, y], [x1, y - ry], [128 - x1, y - ry], [128 - x0, y], [128 - x1, y + ry], [x1, y + ry]], dessus);
    trait(x0, y, x1, y + ry, bord[0]); trait(127 - x0, y, 127 - x1, y + ry, bord[0]); trait(x1, y + ry, 127 - x1, y + ry, bord[0]);
    trait(x0, y, x1, y - ry, bord[1]); trait(127 - x0, y, 127 - x1, y - ry, bord[1]); trait(x1, y - ry, 127 - x1, y - ry, bord[1]);
  };
  const damier = (c1, c2) => (i, j) => ((i >> 1) + j) % 4 ? c1 : c2;
  prisme(113, 5, 24, 6, 6, damier('#101b3e', '#15244f'), ['#2a478c', '#0e1838', '#132147'], ['#122046', '#0a1230'], ['#46e6ff', '#28508f']);
  // Voyants roses et prises sur la marche
  for (const x of [28, 32, 95, 99]) { point(x, 122, '#ff4fa3', 2, 2); point(x, 122, '#ffb3d8', 1, 1); }
  point(42, 122, '#2a478c', 44, 1); point(42, 123, '#1a2f63', 44, 1);
  prisme(97, 17, 31, 6, 11, damier('#1b2f66', '#223b7d'), ['#4a70c8', '#16244c', '#1b2d5e'], ['#1d3266', '#101b3e'], ['#8df2ff', '#3a6cc0']);
  // Hexagone gravé et sa lumière sur l'estrade
  for (const [rx, ry, c] of [[34, 4, '#46e6ff'], [24, 3, '#2f8fd6']]) { const p = [[64 - rx, 97], [64 - rx * 0.6, 97 - ry], [64 + rx * 0.6, 97 - ry], [64 + rx, 97], [64 + rx * 0.6, 97 + ry], [64 - rx * 0.6, 97 + ry]]; p.forEach(([x, y], k) => { const [u, v] = p[(k + 1) % 6]; trait(x, y, u, v, c); }); }
  for (let j = -2; j <= 2; j++) point(64 - (15 - Math.abs(j) * 4), 97 + j, Math.abs(j) < 1 ? '#ffffff' : Math.abs(j) < 2 ? '#c9f8ff' : '#46e6ff', 2 * (15 - Math.abs(j) * 4));
  // Façade : l'écran de la jauge
  point(32, 106, NUIT, 64, 8); point(32, 106, '#2f8fd6', 1, 8); point(95, 106, '#2f8fd6', 1, 8);
  // Griffes : deux montants de chaque côté, tournés vers le cristal, une lumière au bout
  for (const m of [(p) => p, miroir]) {
    forme(m([[18, 100], [12, 88], [13, 76], [21, 68], [23, 70], [19, 78], [19, 87], [28, 98]]), NUIT);
    forme(m([[19, 98], [14, 88], [15, 77], [20, 71], [17, 79], [17, 88], [24, 97]]), (i, j) => (j < 78 ? '#6f97e0' : j < 90 ? '#3f63b4' : '#28427f'));
    const [[gx]] = m([[22, 0]]); for (let j = -3; j <= 3; j++) { const l = 3 - Math.abs(j); point(Math.round(gx) - l - (m === miroir ? 1 : 0), 67 + j, l > 1 ? '#46e6ff' : '#e8fdff', 2 * l + 1); }
  }
}

/** Éclat : une petite aiguille taillée. */
const eclat = (cx, cy, h) => (point, forme) => {
  const l = Math.round(h * 0.55), m = cy - Math.round(h * 0.2);
  forme([[cx, cy - h - 2], [cx + l + 2, m], [cx, cy + h + 2], [cx - l - 2, m]], NUIT);
  forme([[cx, cy - h], [cx, m + 1], [cx - l, m]], '#ffffff'); forme([[cx, cy - h], [cx + l, m], [cx, m + 1]], '#8debff');
  forme([[cx - l, m], [cx, m + 1], [cx, cy + h]], '#46e6ff'); forme([[cx, m + 1], [cx + l, m], [cx, cy + h]], '#1f7cc4');
};
let calques = null;
export function cristal(allumes = 0) {
  if (moderne()) return cristalLisse(allumes);
  calques ??= {
    gemme: calque(gemme), socle: calque(socle),
    arriere: calque((...o) => { anneau(38, 46, 7, false, '#46e6ff', '#2f7fc8')(...o); anneau(66, 34, 5, false, '#ff4fa3', '#8a3a86')(...o); }),
    avant: calque((...o) => { anneau(38, 46, 7, true, '#46e6ff')(...o); anneau(66, 34, 5, true, '#ff4fa3')(...o); }),
    eclats: [[25, 22, 8], [103, 17, 6], [12, 50, 5], [115, 52, 8], [31, 54, 4], [98, 78, 5]].map((e) => calque(eclat(...e))),
  };
  const cases = Math.floor(allumes / 4), k = calques;
  const etincelles = [[14, 18], [116, 36], [44, 10], [84, 8], [6, 66], [122, 74], [38, 24], [92, 26]].map(([x, y], i) => (i % 2 ? px(x, y, 1, 1, '#e8fdff', 'et') : `<path class="et" fill="#e8fdff" d="M${x} ${y - 1}h1v1h1v1h-1v1h-1v-1h-1v-1h1z"/>`)).join('');
  // Lumière à la sortie (invisible au repos), rayons en croix
  const jet = `<g class="jet">${px(60, 0, 8, 128, 'var(--c, #46e6ff)')}${px(0, 48, 128, 6, 'var(--c, #46e6ff)')}${px(40, 20, 48, 64, 'var(--c, #46e6ff)')}${px(52, 8, 24, 88, '#ffffff')}</g>`;
  let jauge = '';
  for (let i = 0; i < 20; i++) { const on = i < cases; jauge += px(34 + i * 3, 108, 2, 4, on ? (i % 5 === 4 ? '#ffffff' : '#46e6ff') : '#13214a', on ? 'on' : ''); }
  // Colonne de lumière, avec des grains qui montent vers le cristal
  const colonne = `<g class="col"><path d="M50 97L58 80h12L78 97z" fill="#46e6ff" opacity=".22"/><path d="M56 97L61 78h6L72 97z" fill="#8df2ff" opacity=".4"/></g>${[[54, 94], [60, 96], [67, 95], [73, 93]].map(([x, y]) => px(x, y, 1, 2, '#ffffff', 'mo')).join('')}`;
  return `<svg class="ros cristal" viewBox="0 0 128 128" shape-rendering="crispEdges" aria-hidden="true">${jet}${etincelles}<g class="so">${k.socle}${jauge}</g>${colonne}<g class="an">${k.arriere}</g><g class="cr">${k.gemme}</g><g class="an">${k.avant}</g>${k.eclats.map((e, i) => `<g class="ec e${i}">${e}</g>`).join('')}</svg>`;
}

// ── La ville du Nexus : ciel en bandes, étoiles, immeubles allumés, et un sol quadrillé de néon
function ville() {
  const W = 1600, H = 900, hz = 560, r = hasard(5), cx = 800, P = 6; // P : taille d'un « gros pixel » du décor
  const px = (v) => Math.round(v / P) * P;
  // Ciel : bandes du noir bleuté au violet, puis une brume rose près de l'horizon
  const bandes = ['#04050c', '#060816', '#080b1f', '#0b0e29', '#100f33', '#170f3c', '#221046', '#2e1250', '#3d1558', '#4e1a5e', '#621f63'];
  const ciel = bandes.map((c, i) => { const y0 = Math.round((hz * i) / bandes.length), y1 = Math.round((hz * (i + 1)) / bandes.length); return `<rect y="${y0}" width="${W}" height="${y1 - y0 + 1}" fill="${c}"/>`; }).join('');
  // Étoiles ; une sur cinq scintille
  let etoiles = '';
  for (let i = 0; i < 170; i++) {
    const t = r() < 0.15 ? 4 : 2, sc = r() < 0.2;
    etoiles += `<rect${sc ? ` class="scint" style="animation-delay:-${n1(r() * 4)}s"` : ''} x="${Math.round(r() * W)}" y="${Math.round(r() * (hz - 200))}" width="${t}" height="${t}" fill="${r() < 0.2 ? '#a8f6ff' : '#ffffff'}" opacity="${n1(0.25 + r() * 0.6)}"/>`;
  }
  const filante = '<g class="filante"><rect x="0" y="0" width="90" height="2" fill="#ffffff" opacity=".9"/><rect x="-60" y="0" width="60" height="2" fill="#a8f6ff" opacity=".4"/></g>';
  // Grand soleil rayé, à moitié caché par l'horizon : du jaune au rose, des rayures de plus en plus larges vers le bas
  const R = 216, sy = hz - 70, couleurs = ['#ffe27a', '#ffc65a', '#ffa14d', '#ff7a55', '#ff5a78', '#f2418f', '#d23599'];
  let soleil = '';
  for (let y = sy - R; y < hz; y += P) {
    const d = (y + P / 2 - sy) / R, l = px(Math.sqrt(Math.max(0, 1 - d * d)) * R);
    if (!l) continue;
    const bas = y - (sy - 24); // rayures sous le centre du soleil
    if (bas > 0 && (bas / P) % Math.max(2, 7 - Math.floor(bas / 30)) === 0) continue;
    const c = couleurs[Math.min(couleurs.length - 1, Math.floor(((y - (sy - R)) / (hz - (sy - R))) * couleurs.length))];
    soleil += `<rect x="${cx - l}" y="${y}" width="${2 * l}" height="${P}" fill="${c}"/>`;
  }
  const halo = [[R + 70, 0.07], [R + 36, 0.1], [R + 12, 0.14]].map(([rr, o]) => `<circle cx="${cx}" cy="${sy}" r="${rr}" fill="#ff5aa0" opacity="${o}"/>`).join('');
  // Deux grands hexagones de lumière dans le ciel, écho du portail
  const anneaux = `<path d="${hexagone(300, -90, cx, 330)}" fill="none" stroke="#5a3fb0" stroke-width="6" opacity=".28"/><path d="${hexagone(225, -90, cx, 330)}" fill="none" stroke="#46e6ff" stroke-width="3" opacity=".12"/>`;
  // Montagnes lointaines en marches de pixels, avec une crête claire
  const montagnes = (c, crete, haut, decal) => {
    let h = 40, d = '', bord = '';
    for (let x = -P; x < W + P; x += P) {
      h += (r() - 0.5 + (Math.abs(x - cx) < 300 ? -0.12 : 0.05)) * 14; h = Math.max(12, Math.min(haut, h));
      const y = px(hz - decal - h);
      d += `<rect x="${x}" y="${y}" width="${P}" height="${hz - y}" fill="${c}"/>`; bord += `<rect x="${x}" y="${y}" width="${P}" height="3" fill="${crete}"/>`;
    }
    return d + bord;
  };
  // Trois rangs d'immeubles, du plus loin au plus proche. Plus bas au centre, pour laisser voir le soleil.
  let immeubles = '';
  const neons = ['#46e6ff', '#ff4fa3', '#ffd36a', '#7b6cff'];
  [['#140f34', 0.55, 60, 190], ['#0d0b26', 0.75, 90, 150], ['#07081a', 1, 120, 110]].forEach(([c, k, hmin, larg], rang) => {
    for (let x = -40; x < W + 40;) {
      const l = px(larg * (0.5 + r())), h = px((hmin + r() * 170) * k * (Math.abs(x + l / 2 - cx) < 300 ? 0.45 : 1)), y = hz - h;
      immeubles += `<rect x="${x}" y="${y}" width="${l}" height="${h + 2}" fill="${c}"/>`;
      // Toit : un rebord clair, parfois un étage en retrait ou une antenne avec un feu rouge qui clignote
      immeubles += `<rect x="${x}" y="${y}" width="${l}" height="2" fill="#2a2466" opacity="${0.5 + rang * 0.2}"/>`;
      if (r() < 0.35 && l > 40) { const w2 = px(l * 0.5); immeubles += `<rect x="${x + px((l - w2) / 2)}" y="${y - 18}" width="${w2}" height="20" fill="${c}"/>`; }
      if (r() < 0.3) { const ax = x + px(l * (0.2 + r() * 0.6)), ah = 24 + px(r() * 40); immeubles += `<rect x="${ax}" y="${y - ah}" width="2" height="${ah}" fill="${c}"/><rect class="feu" style="animation-delay:-${n1(r() * 2)}s" x="${ax - 1}" y="${y - ah - 4}" width="4" height="4" fill="#ff3b5c"/>`; }
      // Fenêtres allumées ; quelques-unes clignotent
      for (let fy = y + 10; fy < hz - 8; fy += 14) for (let fx = x + 8; fx < x + l - 8; fx += 12) if (r() < 0.16 + rang * 0.04) immeubles += `<rect${r() < 0.06 ? ` class="scint" style="animation-delay:-${n1(r() * 4)}s"` : ''} x="${fx}" y="${fy}" width="4" height="6" fill="${neons[Math.floor(r() * 4)]}" opacity="${n1(0.35 + r() * 0.5)}"/>`;
      // Enseigne néon verticale sur les immeubles proches
      if (rang === 2 && h > 120 && r() < 0.35) { const nc = neons[Math.floor(r() * 2)], ny = y + 20 + px(r() * 30), nh = px(40 + r() * 50); immeubles += `<rect x="${x + l - 10}" y="${ny - 3}" width="10" height="${nh + 6}" fill="${nc}" opacity=".18"/><rect class="neon" style="animation-delay:-${n1(r() * 6)}s" x="${x + l - 7}" y="${ny}" width="4" height="${nh}" fill="${nc}"/>`; }
      x += l + px(r() * 14);
    }
  });
  // Brume rose qui monte de l'horizon, par-dessus la ville
  const brume = [[60, 0.05], [36, 0.08], [18, 0.12]].map(([h, o]) => `<rect y="${hz - h}" width="${W}" height="${h}" fill="#ff4fa3" opacity="${o}"/>`).join('');
  // Sol : fond, reflet du soleil, lignes qui fuient vers l'horizon et lignes qui avancent vers nous
  let sol = `<rect y="${hz}" width="${W}" height="${H - hz}" fill="#05060f"/>`;
  for (let y = hz, j = 0; y < hz + 140; y += P, j++) { const l = px((R - j * 12) * 0.9); if (l > 0 && j % 2 === 0) sol += `<rect x="${cx - l}" y="${y}" width="${2 * l}" height="${P}" fill="#ff4fa3" opacity="${n1(0.16 - j * 0.006)}"/>`; }
  for (let i = -24; i <= 24; i++) sol += `<path d="M${cx + i * 14},${hz}L${cx + i * 150},${H}" stroke="${Math.abs(i) < 3 ? '#ff4fa3' : '#2a5cff'}" stroke-opacity=".45" stroke-width="2"/>`;
  for (let i = 1; i < 12; i++) sol += `<rect y="${Math.round(hz + (H - hz) * (i / 11) ** 2.2)}" width="${W}" height="2" fill="#2a5cff" opacity="${n1(0.08 + i * 0.015)}"/>`;
  for (let i = 0; i < 10; i++) sol += `<rect class="avance" style="animation-delay:-${n1(i * 0.8)}s" y="${hz}" width="${W}" height="2" fill="#2a5cff"/>`;
  const lueur = `<rect y="${hz - 6}" width="${W}" height="6" fill="#ff4fa3" opacity=".45"/><rect y="${hz - 2}" width="${W}" height="4" fill="${CYAN}" opacity=".85"/>`;
  return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" shape-rendering="crispEdges" aria-hidden="true">${ciel}${etoiles}${filante}${halo}${soleil}${anneaux}${montagnes('#1d1146', '#5a2a8a', 150, 30)}${montagnes('#150c36', '#7a3aa0', 90, 0)}${immeubles}${brume}${sol}${lueur}</svg>`;
}

// ── Désagrégation en pixels
/** Découpe un cadre en carrés : [découpe CSS, centre x, centre y] en %. */
function carres(col, lig) {
  const l = [];
  for (let j = 0; j < lig; j++) for (let i = 0; i < col; i++) {
    const x1 = (i * 100) / col, x2 = ((i + 1) * 100) / col, y1 = (j * 100) / lig, y2 = ((j + 1) * 100) / lig;
    l.push([`inset(${n1(y1)}% ${n1(100 - x2)}% ${n1(100 - y2)}% ${n1(x1)}%)`, (x1 + x2) / 2, (y1 + y2) / 2]);
  }
  return l;
}
/** Fait partir un cadre en pixels, ou (sens = 1) le reforme à partir de pixels. Renvoie une promesse. */
export async function eclater(vit, { sens = -1, duree = 750, col = 4, lig = 5 } = {}) {
  if (moderne()) { // style Moderne : l'image s'efface ou revient en lumière, sans carrés
    const parti = { opacity: 0, filter: 'brightness(2.2) saturate(.2)', transform: 'scale(1.05)' }, la = { opacity: 1, filter: 'none', transform: 'none' };
    const a = vit.querySelector('img').animate(sens > 0 ? [parti, la] : [la, parti], { duration: duree * 0.8, easing: 'ease-out', fill: 'both' });
    await a.finished.catch(() => {});
    a.cancel();
    return;
  }
  const zone = document.createElement('span');
  zone.className = 'eclats';
  const saut = (v) => Math.round(v / 6) * 6; // les pixels bougent par sauts de 6 px
  const anims = carres(col * 2, lig * 2).map(([decoupe, x, y]) => {
    const e = vit.querySelector('img').cloneNode();
    e.style.clipPath = decoupe;
    zone.append(e);
    const dx = saut((x - 50) * (sens > 0 ? 4 : 0.8) + (Math.random() - 0.5) * 50), dy = saut(sens > 0 ? (y - 50) * 3 - 40 + Math.random() * 80 : -30 - Math.random() * 90);
    const loin = { transform: `translate(${dx}px,${dy}px)`, opacity: 0, filter: 'brightness(2.4) saturate(.4)' }, pose = { transform: 'none', opacity: 1, filter: 'brightness(1)' };
    const cles = sens > 0 ? [loin, { ...pose, filter: 'brightness(1.8)', offset: 0.8 }, pose] : [pose, { ...pose, filter: 'brightness(2.6) saturate(.2)', offset: 0.25 }, loin];
    // Au K.O., le haut part en premier ; à la reformation, le bas se pose en premier
    const delai = Math.random() * duree * 0.3 + (sens > 0 ? ((100 - y) / 100) * duree * 0.25 : (y / 100) * duree * 0.25);
    return [e, cles, delai];
  });
  vit.append(zone);
  vit.classList.add('en-eclats');
  await Promise.all(anims.map(([e, cles, delay]) => e.animate(cles, { duration: duree * 0.7, delay, easing: 'steps(6, end)', fill: 'both' }).finished.catch(() => {})));
  zone.remove();
  vit.classList.remove('en-eclats');
}

// ── Particules de données qui montent lentement
export function poussiere(calme) {
  const c = $('poussiere'), x = c.getContext('2d');
  let w = 0, h = 0, grains = [], avant = 0;
  const taille = () => { w = c.width = innerWidth; h = c.height = innerHeight; grains = Array.from({ length: Math.min(46, Math.round(w / 26)) }, () => ({ x: Math.random() * w, y: Math.random() * h, r: Math.random() < 0.25 ? 4 : 2, v: 4 + Math.random() * 11, p: Math.random() * 6.3 })); };
  const pas = (t) => {
    requestAnimationFrame(pas);
    if (document.hidden || calme.matches || t - avant < 32) return;
    const dt = Math.min(0.1, (t - avant) / 1000); avant = t;
    x.clearRect(0, 0, w, h);
    x.fillStyle = getComputedStyle(document.body).getPropertyValue('--lum') || CYAN;
    for (const g of grains) {
      g.y -= g.v * dt; g.x += Math.sin(t / 1800 + g.p) * 7 * dt;
      if (g.y < -4) { g.y = h + 4; g.x = Math.random() * w; }
      x.globalAlpha = 0.25 + 0.45 * Math.abs(Math.sin(t / 1300 + g.p));
      if (moderne()) { x.globalAlpha *= 0.5; x.beginPath(); x.arc(g.x, g.y, g.r / 2.4, 0, 6.3); x.fill(); } else x.fillRect(Math.round(g.x / 2) * 2, Math.round(g.y / 2) * 2, g.r, g.r);
    }
  };
  taille();
  addEventListener('resize', taille);
  requestAnimationFrame(pas);
}

// ── Dos des cartes d'invocation : le cristal du portail dans les hexagones du Nexus, dessiné pixel par pixel (80 x 116)
const DOS = { // nuit : du bord vers le centre ; neon : éteint, moyen, vif ; gemme : du sombre au clair
  R: { nuit: ['#070b1c', '#0a1129', '#0e1a3c', '#132654', '#1a3873'], neon: ['#1f3f7d', '#2f8fd6', '#46e6ff'], gemme: ['#1c5fa8', '#259fd8', '#46e6ff', '#c9f9ff'] },
  SR: { nuit: ['#0f071c', '#180b2c', '#251144', '#371963', '#4e2489'], neon: ['#54278f', '#9a45e8', '#dc9bff'], gemme: ['#6a22ad', '#a03fe6', '#d183ff', '#f7e2ff'] },
  SSR: { nuit: ['#1b0a06', '#2b1108', '#471c09', '#6b2d0a', '#97450d'], neon: ['#8a4a0c', '#f09a1c', '#ffe27a'], gemme: ['#c25a0c', '#f5981f', '#ffd24a', '#fff8d2'] },
};
function dosCarte(palier) {
  const W = 80, H = 116, { nuit, neon, gemme } = DOS[palier], t = document.createElement('canvas'), x = t.getContext('2d');
  t.width = W; t.height = H;
  const carre = (i, j, c, l = 1, h = 1) => { x.fillStyle = c; x.fillRect(i, j, l, h); };
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const dx = Math.abs(i - 39.5), dy = Math.abs(j - 57.5), d = Math.max(dx, dx / 2 + dy * 0.866); // distance en hexagone
    let c = nuit[d < 12 ? 4 : d < 18 ? 3 : d < 24 ? 2 : d < 36 ? 1 : 0];
    if (d >= 29 && d < 31) c = neon[2]; else if (d >= 27.5 && d < 29) c = neon[0]; else if (d >= 23 && d < 24) c = neon[0]; else if (d >= 35 && d < 36) c = neon[0]; else if (d >= 43 && d < 44) c = nuit[2];
    carre(i, j, c);
  }
  // Circuits : du sommet de l'hexagone vers le haut et le bas, et un angle lumineux dans chaque coin
  for (const [j, h] of [[8, 14], [94, 14]]) { carre(39, j, neon[1], 2, h); carre(37, j < 50 ? j : j + h - 2, neon[2], 6, 2); }
  for (const s of [-1, 1]) for (const v of [-1, 1]) for (let k = 0; k < 3; k++) {
    const px = (n) => Math.round(39.5 + s * n - 0.5), py = (n) => Math.round(57.5 + v * n - 0.5), n = 28 - k * 4;
    for (let q = 0; q < 6 - k; q++) carre(px(n - q), py(46 - q * 0 - k * 3), neon[k === 0 ? 1 : 0], 1, 1);
  }
  // Petits éclats autour du cristal, comme sur le portail
  for (const [i, j, r] of [[21, 44, 2], [58, 42, 2], [20, 68, 1], [59, 70, 2], [27, 80, 1], [53, 82, 1]]) for (let b = -r; b <= r; b++) { const l = r - Math.abs(b); carre(i - l, j + b, gemme[3], l + 1); if (l) carre(i + 1, j + b, gemme[2], l); }
  // Cristal : contour sombre, moitié gauche claire, moitié droite plus foncée, ceinture blanche
  for (let j = -23; j <= 23; j++) {
    const l = Math.floor((j < -3 ? (j + 24) * 0.62 : (24 - j) * 0.48) / 1), y = 58 + j;
    carre(38 - l, y, '#05070f', 2 * l + 4);
    if (l < 1) continue;
    const haut = j < -3;
    carre(40 - l, y, haut ? gemme[3] : gemme[1], l); carre(40, y, haut ? gemme[2] : gemme[0], l);
    if (haut && l > 4) carre(40 - Math.ceil(l * 0.45), y, '#ffffff', Math.ceil(l * 0.45) - 1);
    if (!haut && l > 4) carre(40 - Math.ceil(l * 0.4), y, gemme[2], Math.ceil(l * 0.4));
    if (j === -3 || j === -4) carre(40 - l, y, '#ffffff', Math.round(l * 1.7));
  }
  return `url(${t.toDataURL()})`;
}
