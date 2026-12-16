// Décor du Sanctuaire : vitraux, rosace, nef, poussière et éclats de verre. Tout est dessiné ici, sans image.

/** Verres de chaque élément, et métal de chaque rareté (clair, moyen, sombre). */
export const VERRE = { feu: ['#d9402c', '#f29a2e', '#9c1b2b'], eau: ['#1f78d6', '#46c3e6', '#1a3f9e'], nature: ['#1f9b58', '#9ccc45', '#0f6448'], lumiere: ['#f0b62f', '#fff0b4', '#cf7a26'], ombre: ['#7d43d6', '#c956cf', '#3a2a8a'] };
const METAL = { SSR: ['#fff3c4', '#eeb02c', '#84500e'], SR: ['#f3e2ff', '#b883e2', '#56307f'], R: ['#dceefa', '#7aa9cb', '#31516c'] };
// Verre du cadre : il dit la rareté. R : acier sobre, SR : améthyste, SSR : or. L'élément se lit dans l'image et les effets.
const CADRE = { SSR: ['#f5b52e', '#ffe9a0', '#d27a12'], SR: ['#8a3fe0', '#c98bff', '#55209c'], R: ['#5b7182', '#7f97a8', '#43586a'] };
const PLOMB = '#04080a';

const rvb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const meler = (a, b, k) => `#${rvb(a).map((v, i) => Math.round(v * (1 - k) + rvb(b)[i] * k).toString(16).padStart(2, '0')).join('')}`;
/** Hasard à graine : le même vitrail a toujours les mêmes nuances. */
const hasard = (g) => () => { g = (g + 0x6d2b79f5) | 0; let t = Math.imul(g ^ (g >>> 15), 1 | g); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const nuance = (c, r) => { const k = r() * 0.5 - 0.22; return k > 0 ? meler(c, '#ffffff', k) : meler(c, '#000000', -k * 1.6); };
const n1 = (x) => Math.round(x * 10) / 10;

// ── Vitraux : fenêtres en ogive. h : haute, b : basse (combat). r : rayon des arcs.
const FORMATS = { h: { w: 200, h: 290, r: 140, bord: 17 }, b: { w: 200, h: 206, r: 124, bord: 14 } };
/** Géométrie d'une ogive rentrée de i. */
function ogive(f, i) {
  const c = f.r - f.w / 2, montee = (R) => Math.sqrt(R * R - c * c), s = montee(f.r - 3) + 3;
  return { i, R: f.r - i, s, haut: s - montee(f.r - i), c };
}
function tracer(f, i, sx = 1, sy = 1) {
  const { R, s, haut } = ogive(f, i), p = (x, y) => `${(x / sx).toFixed(4)},${(y / sy).toFixed(4)}`;
  return `M${p(i, f.h - i)}L${p(i, s)}A${p(R, R)} 0 0 1 ${p(f.w / 2, haut)}A${p(R, R)} 0 0 1 ${p(f.w - i, s)}L${p(f.w - i, f.h - i)}Z`;
}
/** Point du bord gauche, de bas (0) en haut (1), à la profondeur i. */
function point(f, i, t, part) {
  const o = ogive(f, i);
  if (t <= part) return [i, f.h - i + (o.s - f.h + i) * (t / part)];
  const fin = Math.acos(o.c / o.R), a = fin * ((t - part) / (1 - part)); // angle depuis l'horizontale
  return [f.r - o.R * Math.cos(a), o.s - o.R * Math.sin(a)];
}
/** Pierre taillée sertie sur le cadre. */
const gemme = (x, y, n, c) => `<g stroke="${PLOMB}" stroke-width="2" stroke-linejoin="round"><path d="M${x},${y - n * 1.25}L${x + n},${y}L${x},${y + n * 1.25}L${x - n},${y}Z" fill="${c[0]}"/><path d="M${x},${y - n * 1.25}L${x + n},${y}L${x},${y}Z" fill="${c[1]}" stroke="none"/><path d="M${x},${y + n * 1.25}L${x - n},${y}L${x},${y}Z" fill="${c[2]}" stroke="none"/></g>`;
function cadre(nom, rarete, eteint = false) {
  const couleurs = eteint ? CADRE[rarete].map((x) => meler(x, '#14242b', 0.78)) : CADRE[rarete], metal = eteint ? METAL[rarete].map((x) => meler(x, '#1a2c33', 0.72)) : METAL[rarete], fort = { SSR: 2, SR: 1, R: 0 }[rarete];
  const f = FORMATS[nom], r = hasard(couleurs.join('').length * 97 + metal[1].charCodeAt(2) * 31 + f.h), a = 5, b = f.bord;
  const droite = f.h - b - ogive(f, b).s, arc = f.r * Math.acos(ogive(f, 0).c / f.r), part = droite / (droite + arc), pas = Math.round((droite + arc) / 21);
  const morceau = (pts, c) => `<path d="M${pts.map((p) => p.map(n1).join(',')).join('L')}Z" fill="${nuance(c, r)}"/>`;
  let verre = '';
  for (let k = 0; k < pas; k++) {
    const t = [k / pas, (k + 0.5) / pas, (k + 1) / pas], pts = [...t.map((x) => point(f, a, x, part)), ...t.reverse().map((x) => point(f, b, x, part))];
    const c = couleurs[k % 4 === 1 ? 1 : k % 2 ? 2 : 0];
    verre += morceau(pts, c) + morceau(pts.map(([x, y]) => [f.w - x, y]), c);
  }
  for (let k = 0, m = 8, x0 = b, l = (f.w - 2 * b) / m; k < m; k++) verre += morceau([[x0 + k * l, f.h - b], [x0 + (k + 1) * l, f.h - b], [x0 + (k + 1) * l, f.h - a], [x0 + k * l, f.h - a]], couleurs[k % 4 === 1 || k % 4 === 2 ? 0 : 1]);
  // SR : une pierre au sommet. SSR : un gros rubis au sommet et quatre autour.
  const rubis = eteint ? couleurs : ['#e02848', '#ff9aa8', '#8a0f2a'], ame = eteint ? couleurs : ['#b060ff', '#f0d8ff', '#5a1fa8'], s = ogive(f, 0).s;
  const pierres = fort === 2 ? gemme(f.w / 2, 15, 11, rubis) + [[9.5, s], [f.w - 9.5, s], [9.5, f.h - 9.5], [f.w - 9.5, f.h - 9.5]].map(([x, y]) => gemme(x, y, 7, rubis)).join('') : fort ? gemme(f.w / 2, 12, 8, ame) : '';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${f.w} ${f.h}"><defs><linearGradient id="m" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${metal[0]}"/><stop offset=".45" stop-color="${metal[1]}"/><stop offset="1" stop-color="${metal[2]}"/></linearGradient></defs>`
    + `<g stroke="${PLOMB}" stroke-width="2.4" stroke-linejoin="round">${verre}</g><path d="${tracer(f, b)}" fill="none" stroke="${PLOMB}" stroke-width="5"/><path d="${tracer(f, b)}" fill="none" stroke="url(#m)" stroke-width="${1.6 + fort * 0.9}"/>`
    + `<path d="${tracer(f, 3)}" fill="none" stroke="${PLOMB}" stroke-width="6"/><path d="${tracer(f, 3)}" fill="none" stroke="url(#m)" stroke-width="${2.6 + fort * 1.3}"/>${pierres}</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

/** Installe les découpes et les cadres dans la page. */
export function preparer() {
  const defs = Object.entries(FORMATS).map(([k, f]) => `<clipPath id="og-${k}" clipPathUnits="objectBoundingBox"><path d="${tracer(f, f.bord, f.w, f.h)}"/></clipPath><clipPath id="oge-${k}" clipPathUnits="objectBoundingBox"><path d="${tracer(f, 2, f.w, f.h)}"/></clipPath>`).join('');
  document.body.insertAdjacentHTML('afterbegin', `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>${defs}</defs></svg>`);
  const s = document.createElement('style');
  s.textContent = Object.keys(FORMATS).flatMap((k) => Object.keys(METAL).flatMap((r) => [`.vit.${k}.m${r}::after{background-image:${cadre(k, r)}}`, `.vit.${k}.eteint.m${r}::after{background-image:${cadre(k, r, true)}}`])).join('\n');
  document.head.append(s);
  $('fond').innerHTML = nef();
}
const $ = (id) => document.getElementById(id);

/** Un personnage en vitrail. img : attributs de l'image. */
export const vitrail = (p, img, { format = 'h', eteint = false } = {}) => `<span class="vit ${format} ${p.element} m${p.rarete}${eteint ? ' eteint' : ''}"><img ${img} alt=""><i class="rar">${p.rarete}</i></span>`;

// ── Rosace. Les 80 verres du tour comptent les invocations sans SSR.
const polaire = (r, a) => { const x = ((a - 90) * Math.PI) / 180; return `${n1(r * Math.cos(x))},${n1(r * Math.sin(x))}`; };
const secteur = (r1, r2, a1, a2) => `M${polaire(r1, a1)}L${polaire(r2, a1)}A${r2},${r2} 0 0 1 ${polaire(r2, a2)}L${polaire(r1, a2)}A${r1},${r1} 0 0 0 ${polaire(r1, a1)}Z`;
export function rosace(allumes = 0) {
  const r = hasard(7), RUBIS = '#c9283f', COBALT = '#1f5fc4', EMERAUDE = '#1c9560', AMBRE = '#f2ab2c', CIEL = '#58b9e6', VIOLET = '#7b40c4';
  const p = (d, c, cl = '') => `<path d="${d}" fill="${nuance(c, r)}"${cl && ` class="${cl}"`}/>`;
  let tour = '', roue = '', coeur = '';
  for (let i = 0; i < 80; i++) {
    const col = Math.floor(i / 10) * 5 + (i % 5), rang = Math.floor((i % 10) / 5), a = col * 9;
    tour += p(secteur(rang ? 197 : 216, rang ? 216 : 236, a, a + 9), i < allumes ? (i % 3 ? '#ffc445' : '#ffe9a3') : '#173038', i < allumes ? 'on' : '');
  }
  for (let i = 0; i < 32; i++) roue += p(secteur(146, 193, i * 11.25, (i + 1) * 11.25), i % 2 ? '#14397c' : '#1b4fa3');
  for (let i = 0; i < 16; i++) {
    const [x, y] = polaire(170, i * 22.5 + 11.25).split(','), c = [RUBIS, AMBRE, EMERAUDE, CIEL][i % 4];
    roue += `<circle cx="${x}" cy="${y}" r="19" fill="${nuance(c, r)}"/><circle cx="${x}" cy="${y}" r="8" fill="${nuance(i % 2 ? '#fff0c0' : COBALT, r)}"/>`;
  }
  for (let i = 0; i < 8; i++) {
    const a = i * 45, c = i % 2 ? COBALT : RUBIS;
    coeur += p(secteur(58, 144, a, a + 45), i % 2 ? VIOLET : EMERAUDE);
    for (const s of [-1, 1]) coeur += p(`M${polaire(54, a + 22.5)}Q${polaire(98, a + 22.5 + s * 22)} ${polaire(112, a + 22.5 + s * 14)}Q${polaire(134, a + 22.5 + s * 9)} ${polaire(142, a + 22.5)}Z`, c);
    const [x, y] = polaire(108, a + 22.5).split(',');
    coeur += `<circle cx="${x}" cy="${y}" r="10" fill="${nuance(AMBRE, r)}"/>`;
  }
  for (let i = 0; i < 16; i++) coeur += p(secteur(26, 56, i * 22.5, (i + 1) * 22.5), i % 2 ? AMBRE : '#ffe7a0');
  return `<svg class="ros" viewBox="-250 -250 500 500" aria-hidden="true"><circle r="246" fill="#20363e"/><circle r="241" fill="${PLOMB}"/>
<g stroke="${PLOMB}" stroke-width="3" stroke-linejoin="round"><g class="r1">${tour}</g><circle r="195" fill="none" stroke="#3d5b64" stroke-width="3"/><g class="r2">${roue}</g><circle r="145" fill="none" stroke="#3d5b64" stroke-width="3"/><g class="r3">${coeur}<circle r="25" fill="#fffbe6"/></g></g></svg>`;
}

// ── La nef : des arcs qui s'éloignent, un dallage et une rosace au fond
function nef() {
  const cx = 800, cy = 430, r = hasard(3);
  let arcs = '';
  const arche = (l, h, pied) => { const s = cy + (pied - cy) * 0 - h * 0.28, R = l * 1.35; return `M${cx - l},${pied}L${cx - l},${s}A${R},${R} 0 0 1 ${cx},${s - Math.sqrt(R * R - (R - l) ** 2)}A${R},${R} 0 0 1 ${cx + l},${s}L${cx + l},${pied}`; };
  for (let k = 0; k < 6; k++) { // du fond vers l'avant : les arcs proches recouvrent les autres
    const e = 0.17 * 1.52 ** k, l = 620 * e, h = 560 * e, pied = cy + 330 * e, c = meler('#31545c', '#0a1417', Math.min(1, 0.12 + k * 0.17));
    arcs += `<path fill-rule="evenodd" fill="${c}" d="M-200,-900H1800V1400H-200Z${arche(l, h, 1400)}Z"/><path d="${arche(l * 1.035, h, pied)}" fill="none" stroke="${meler(c, '#9fc6c4', 0.22)}" stroke-width="${n1(9 * e + 1)}"/><path d="${arche(l * 1.1, h, pied)}" fill="none" stroke="${meler(c, '#000000', 0.45)}" stroke-width="${n1(16 * e + 1)}"/>`;
  }
  let sol = '';
  const fuite = cy + 56;
  for (let i = -14; i <= 14; i++) sol += `<path d="M${cx + i * 9},${fuite}L${cx + i * 190},900" stroke="#3a5d63" stroke-opacity=".5" stroke-width="1.5"/>`;
  for (let i = 1; i < 10; i++) { const y = fuite + (900 - fuite) * (i / 9) ** 2; sol += `<path d="M0,${n1(y)}H1600" stroke="#3a5d63" stroke-opacity=".5" stroke-width="1.5"/>`; }
  const taches = ['#d9402c', '#1f78d6', '#f0b62f', '#1f9b58', '#7d43d6', '#46c3e6'].map((c, i) => `<ellipse cx="${560 + i * 96 + r() * 30}" cy="${640 + (i % 3) * 62}" rx="${92 + r() * 40}" ry="22" fill="${c}" opacity=".3"/>`).join('');
  return `<svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><linearGradient id="sol" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#2b4a51"/><stop offset=".5" stop-color="#12242a"/><stop offset="1" stop-color="#081114"/></linearGradient><filter id="flou" x="-20%" y="-80%" width="140%" height="260%"><feGaussianBlur stdDeviation="16 7"/></filter><radialGradient id="loin"><stop stop-color="#58898c"/><stop offset="1" stop-color="#2c5158"/></radialGradient></defs>
<rect width="1600" height="900" fill="url(#loin)"/>${arcs}<g><path d="M0,900L${cx - 92},${fuite}H${cx + 92}L1600,900Z" fill="url(#sol)"/><g clip-path="url(#dal)">${sol}</g><g filter="url(#flou)">${taches}</g></g><clipPath id="dal"><path d="M-60,900L${cx - 92},${fuite}H${cx + 92}L1660,900Z"/></clipPath></svg>`;
}

// ── Éclats de verre
/** Ramène un point (en %) dans l'ogive, pour qu'aucun éclat ne dépasse du cadre une fois en place. */
function dedans(f, [x, y]) {
  const { i, R, s } = ogive(f, f.bord), px = Math.min(f.w - i, Math.max(i, (x / 100) * f.w)), d = px > f.w / 2 ? f.w - px : px;
  const toit = s - Math.sqrt(Math.max(0, R * R - (f.r - d) ** 2));
  return [(px / f.w) * 100, (Math.min(f.h - i, Math.max(toit, (y / 100) * f.h)) / f.h) * 100];
}
/** Découpe un vitrail en éclats irréguliers : [polygone CSS, centre x, centre y] en %. */
function eclats(f, col, lig) {
  const pts = Array.from({ length: lig + 1 }, (_, j) => Array.from({ length: col + 1 }, (_, i) => [i % col ? (i + Math.random() * 0.7 - 0.35) * (100 / col) : i * (100 / col), j % lig ? (j + Math.random() * 0.7 - 0.35) * (100 / lig) : j * (100 / lig)]).map((p) => dedans(f, p)));
  const l = [];
  for (let j = 0; j < lig; j++) for (let i = 0; i < col; i++) {
    const [a, b, c, d] = [pts[j][i], pts[j][i + 1], pts[j + 1][i + 1], pts[j + 1][i]];
    for (const t of Math.random() < 0.5 ? [[a, b, c], [a, c, d]] : [[a, b, d], [b, c, d]]) l.push([`polygon(${t.map(([x, y]) => `${n1(x)}% ${n1(y)}%`).join(',')})`, t.reduce((s, p) => s + p[0], 0) / 3, t.reduce((s, p) => s + p[1], 0) / 3]);
  }
  return l;
}
/** Fait voler un vitrail en éclats, ou (sens = 1) le reforme à partir d'éclats. Renvoie une promesse. */
export async function eclater(vit, { sens = -1, duree = 750, col = 4, lig = 5 } = {}) {
  const zone = document.createElement('span');
  zone.className = 'eclats';
  const anims = eclats(FORMATS[vit.classList.contains('h') ? 'h' : 'b'], col, lig).map(([poly, x, y]) => {
    const e = vit.querySelector('img').cloneNode();
    e.style.clipPath = poly;
    zone.append(e);
    const dx = (x - 50) * (sens > 0 ? 6 : 1.6) + (Math.random() - 0.5) * 60, dy = sens > 0 ? (y - 50) * 5 - 60 + Math.random() * 120 : 90 + Math.random() * 150, tr = `translate(${dx}px,${dy}px) rotate(${(Math.random() - 0.5) * 320}deg) scale(${sens > 0 ? 0.5 : 0.7})`;
    const loin = { transform: tr, opacity: 0, filter: 'brightness(2.6)' }, pose = { transform: 'none', opacity: 1, filter: 'brightness(1)' };
    return [e, sens > 0 ? [loin, { ...pose, filter: 'brightness(1.8)', offset: 0.85 }, pose] : [pose, { transform: `translate(${dx * 0.3}px,${-12 - Math.random() * 16}px)`, opacity: 1, filter: 'brightness(2.2)', offset: 0.2 }, loin], Math.random() * duree * 0.25];
  });
  vit.append(zone);
  vit.classList.add('en-eclats');
  await Promise.all(anims.map(([e, cles, delay]) => e.animate(cles, { duration: duree, delay, easing: sens > 0 ? 'cubic-bezier(.2,.8,.3,1)' : 'ease-in', fill: 'both' }).finished.catch(() => {})));
  zone.remove();
  vit.classList.remove('en-eclats');
}

// ── Poussière dans la lumière
export function poussiere(calme) {
  const c = $('poussiere'), x = c.getContext('2d');
  let w = 0, h = 0, grains = [], avant = 0;
  const taille = () => { w = c.width = innerWidth; h = c.height = innerHeight; grains = Array.from({ length: Math.min(46, Math.round(w / 26)) }, () => ({ x: Math.random() * w, y: Math.random() * h, r: 0.6 + Math.random() * 1.7, v: 4 + Math.random() * 11, p: Math.random() * 6.3 })); };
  const pas = (t) => {
    requestAnimationFrame(pas);
    if (document.hidden || calme.matches || t - avant < 32) return;
    const dt = Math.min(0.1, (t - avant) / 1000); avant = t;
    x.clearRect(0, 0, w, h);
    x.fillStyle = getComputedStyle(document.body).getPropertyValue('--lum') || '#ffe2a0';
    for (const g of grains) {
      g.y -= g.v * dt; g.x += Math.sin(t / 1800 + g.p) * 7 * dt;
      if (g.y < -4) { g.y = h + 4; g.x = Math.random() * w; }
      x.globalAlpha = 0.25 + 0.4 * Math.abs(Math.sin(t / 1300 + g.p));
      x.beginPath(); x.arc(g.x, g.y, g.r, 0, 6.3); x.fill();
    }
  };
  taille();
  addEventListener('resize', taille);
  requestAnimationFrame(pas);
}
