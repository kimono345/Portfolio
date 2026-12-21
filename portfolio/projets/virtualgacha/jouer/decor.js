// Décor du Nexus : cadres en coins coupés, portail de données, ville de nuit, particules et désagrégation en pixels.
// Tout est dessiné ici, sans image.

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
// ── Cristal d'invocation, en pixel art (grille de 128 × 128) : un cristal qui flotte au-dessus d'un socle.
// Les 20 cases du socle comptent les invocations sans SSR (4 segments sur 80 par case).
const px = (x, y, w, h, f, cls = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}"${cls ? ` class="${cls}"` : ''}/>`;
/** Petit losange de pixels centré en (x, y), de demi-taille t. */
const losange = (x, y, t, c1, c2) => { let r = ''; for (let i = -t; i < t; i += 2) { const w = (t - Math.abs(i + 1)) * 2 + 2; r += px(x - w / 2, y + i, w / 2, 2, c1) + px(x, y + i, w / 2, 2, c2); } return r; };
export function cristal(allumes = 0) {
  const cases = Math.floor(allumes / 4), H = 22, haut = 12, milieu = 50, bas = 88;
  // Cristal : octaèdre en rangées de 2 px, quatre facettes, un contour sombre et un cœur lumineux
  let contour = '', faces = '';
  for (let y = haut; y < bas; y += 2) {
    const k = y < milieu ? (y + 1 - haut) / (milieu - haut) : (bas - y - 1) / (bas - milieu), w = Math.max(2, Math.round(k * H / 2) * 2);
    contour += px(64 - w - 2, y - 2, (w + 2) * 2, 4, '#05070f');
    const [g, d] = y < milieu ? ['#a8f6ff', '#46e6ff'] : ['#1fa8d8', '#1a5fa0'];
    faces += px(64 - w, y, w, 2, g) + px(64, y, w, 2, d);
    if (y < milieu) faces += px(64 - w + 2, y, 2, 2, '#e8fdff'); // arête éclairée
  }
  faces += px(62, haut + 2, 2, milieu - haut - 4, '#ffffff') + px(64, milieu - 2, 2, 2, '#ffffff') + px(54, milieu - 2, 20, 2, '#e8fdff'); // arête centrale et ceinture
  faces += px(58, 40, 4, 4, '#ffffff') + px(60, 34, 2, 2, '#ffffff'); // reflets
  // Éclats autour, à des hauteurs différentes
  const eclats = [[30, 30, 6], [100, 24, 4], [22, 62, 4], [106, 58, 6], [38, 84, 4], [92, 80, 4]].map(([x, y, t], i) => `<g class="ec e${i}">${losange(x, y, t, i % 2 ? '#a8f6ff' : '#e8fdff', i % 2 ? '#46e6ff' : '#a8f6ff')}</g>`).join('');
  const etincelles = [[14, 18], [116, 40], [48, 8], [82, 14], [10, 46], [120, 76], [26, 100], [104, 98]].map(([x, y]) => px(x, y, 2, 2, '#e8fdff', 'et')).join('');
  // Halo de la rareté (invisible au repos), rayons en croix
  const jet = `<g class="jet">${px(60, 0, 8, 128, 'var(--c, #46e6ff)')}${px(0, 48, 128, 6, 'var(--c, #46e6ff)')}${px(40, 20, 48, 64, 'var(--c, #46e6ff)')}${px(52, 8, 24, 88, '#ffffff')}</g>`;
  // Socle : trois marches, liseré néon, jauge en façade
  let socle = px(30, 98, 68, 4, '#05070f') + px(32, 100, 64, 2, '#2c4a94') + px(22, 102, 84, 16, '#05070f') + px(24, 104, 80, 12, '#16244c') + px(24, 104, 80, 2, '#3a5cb0') + px(14, 118, 100, 8, '#05070f') + px(16, 118, 96, 6, '#0e1838')
    + px(16, 118, 96, 2, '#46e6ff', 'on') + px(32, 98, 64, 2, '#46e6ff', 'on') + px(18, 120, 4, 2, '#ff4fa3') + px(106, 120, 4, 2, '#ff4fa3');
  for (let i = 0; i < 20; i++) { const on = i < cases; socle += px(25 + i * 4, 108, 3, 5, on ? (i % 5 === 4 ? '#ffffff' : '#46e6ff') : '#0a1230', on ? 'on' : ''); }
  // Colonne de lumière entre le socle et le cristal
  const colonne = px(54, 90, 20, 8, '#46e6ff33') + px(58, 86, 12, 12, '#46e6ff55') + px(62, 84, 4, 14, '#a8f6ffaa');
  return `<svg class="ros cristal" viewBox="0 0 128 128" shape-rendering="crispEdges" aria-hidden="true">${jet}${etincelles}<g class="so">${socle}${colonne}</g><g class="cr">${contour}${faces}</g>${eclats}</svg>`;
}

// ── La ville du Nexus : ciel en bandes, étoiles, immeubles allumés, et un sol quadrillé de néon
function ville() {
  const W = 1600, H = 900, hz = 560, r = hasard(5), cx = 800;
  const bandes = ['#04050c', '#060816', '#080b1f', '#0b0e29', '#100f33', '#170f3c', '#221046', '#2e1250', '#3d1558'];
  const ciel = bandes.map((c, i) => { const y0 = Math.round((hz * i) / bandes.length), y1 = Math.round((hz * (i + 1)) / bandes.length); return `<rect y="${y0}" width="${W}" height="${y1 - y0 + 1}" fill="${c}"/>`; }).join('');
  let etoiles = '';
  for (let i = 0; i < 140; i++) { const t = r() < 0.15 ? 4 : 2; etoiles += `<rect x="${Math.round(r() * W)}" y="${Math.round(r() * (hz - 120))}" width="${t}" height="${t}" fill="${r() < 0.2 ? '#a8f6ff' : '#ffffff'}" opacity="${n1(0.25 + r() * 0.6)}"/>`; }
  // Deux grands hexagones de lumière dans le ciel, écho du portail
  const anneaux = `<path d="${hexagone(300, -90, cx, 330)}" fill="none" stroke="#5a3fb0" stroke-width="6" opacity=".35"/><path d="${hexagone(225, -90, cx, 330)}" fill="none" stroke="#46e6ff" stroke-width="3" opacity=".15"/>`;
  // Trois rangs d'immeubles, du plus loin au plus proche. Plus bas au centre, pour laisser voir l'horizon.
  let immeubles = '';
  [['#100f2e', 0.55, 60, 190], ['#0b0b22', 0.75, 90, 150], ['#07081a', 1, 120, 110]].forEach(([c, k, hmin, larg], rang) => {
    for (let x = -40; x < W + 40;) {
      const l = Math.round(larg * (0.5 + r())), h = Math.round((hmin + r() * 170) * k * (Math.abs(x + l / 2 - cx) < 280 ? 0.5 : 1));
      immeubles += `<rect x="${x}" y="${hz - h}" width="${l}" height="${h + 2}" fill="${c}"/>`;
      for (let fy = hz - h + 10; fy < hz - 8; fy += 14) for (let fx = x + 8; fx < x + l - 8; fx += 12) if (r() < 0.16 + rang * 0.04) immeubles += `<rect x="${fx}" y="${fy}" width="4" height="6" fill="${['#46e6ff', '#ff4fa3', '#ffd36a', '#7b6cff'][Math.floor(r() * 4)]}" opacity="${n1(0.35 + r() * 0.5)}"/>`;
      x += l + Math.round(r() * 14);
    }
  });
  // Sol : lignes qui fuient vers l'horizon et lignes de plus en plus serrées
  let sol = `<rect y="${hz}" width="${W}" height="${H - hz}" fill="#05060f"/>`;
  for (let i = -24; i <= 24; i++) sol += `<path d="M${cx + i * 14},${hz}L${cx + i * 150},${H}" stroke="#2a5cff" stroke-opacity=".45" stroke-width="2"/>`;
  for (let i = 1; i < 12; i++) sol += `<rect y="${Math.round(hz + (H - hz) * (i / 11) ** 2.2)}" width="${W}" height="2" fill="#2a5cff" opacity="${n1(0.2 + i * 0.03)}"/>`;
  const lueur = `<rect y="${hz - 6}" width="${W}" height="6" fill="#ff4fa3" opacity=".35"/><rect y="${hz - 2}" width="${W}" height="4" fill="${CYAN}" opacity=".8"/>`;
  return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" shape-rendering="crispEdges" aria-hidden="true">${ciel}${etoiles}${anneaux}${immeubles}${sol}${lueur}</svg>`;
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
      x.fillRect(Math.round(g.x / 2) * 2, Math.round(g.y / 2) * 2, g.r, g.r);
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
