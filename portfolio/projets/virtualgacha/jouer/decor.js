// Décor du Nexus : cadres en coins coupés, portail de données, ville de nuit, particules et désagrégation en pixels.
// Tout est dessiné ici, sans image.

/** Couleurs de chaque élément (vive, claire, sombre). Utilisées par les effets de combat. */
export const VERRE = { feu: ['#ff5a3c', '#ffb347', '#a3202e'], eau: ['#2f8cff', '#5ff0ff', '#1b3fa8'], nature: ['#2fd27a', '#b6f25a', '#0f7a52'], lumiere: ['#ffc83d', '#fff3b8', '#d6862a'], ombre: ['#9a52ff', '#ff5ad8', '#3a1f8f'] };
// Couleur du cadre : elle dit la rareté. R : acier bleu, SR : violet, SSR : or.
const CADRE = { SSR: ['#f5b52e', '#fff0a8', '#8a500c'], SR: ['#9a4dff', '#e2b8ff', '#3f1a85'], R: ['#4f86c6', '#a8d8ff', '#1f3558'] };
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
  const c = eteint ? CADRE[rarete].map((x) => meler(x, '#141c33', 0.7)) : CADRE[rarete], f = FORMATS[nom], b = f.bord, fort = { SSR: 2, SR: 1, R: 0 }[rarete];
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
  s.textContent = Object.keys(FORMATS).flatMap((k) => Object.keys(CADRE).flatMap((r) => [`.vit.${k}.m${r}::after{background-image:${cadre(k, r)}}`, `.vit.${k}.eteint.m${r}::after{background-image:${cadre(k, r, true)}}`])).join('\n');
  document.head.append(s);
  $('fond').innerHTML = ville();
}
const $ = (id) => document.getElementById(id);

/** Un personnage dans son cadre. img : attributs de l'image. */
export const vitrail = (p, img, { format = 'h', eteint = false } = {}) => `<span class="vit ${format} ${p.element} m${p.rarete}${eteint ? ' eteint' : ''}"><img ${img} alt=""><i class="rar">${p.rarete}</i></span>`;

// ── Portail de données. Les 80 segments du tour comptent les invocations sans SSR.
/** Point à la fraction t du tour d'un hexagone de rayon R (rot : angle du premier sommet). */
function hexa(R, t, rot = -90) {
  const e = Math.floor(t * 6) % 6, u = t * 6 - Math.floor(t * 6), a = ((e * 60 + rot) * Math.PI) / 180, b = (((e + 1) * 60 + rot) * Math.PI) / 180;
  return [R * Math.cos(a) * (1 - u) + R * Math.cos(b) * u, R * Math.sin(a) * (1 - u) + R * Math.sin(b) * u];
}
const pt = ([x, y], dx = 0, dy = 0) => `${n1(x + dx)},${n1(y + dy)}`;
/** Hexagone plein de rayon R. */
const hexagone = (R, rot = -90, dx = 0, dy = 0) => `M${[0, 1, 2, 3, 4, 5].map((k) => pt(hexa(R, k / 6, rot), dx, dy)).join('L')}Z`;
/** Morceau d'anneau hexagonal entre les rayons r1 et r2, de t1 à t2. */
const morceau = (r1, r2, t1, t2, rot) => `M${pt(hexa(r1, t1, rot))}L${pt(hexa(r2, t1, rot))}L${pt(hexa(r2, t2, rot))}L${pt(hexa(r1, t2, rot))}Z`;
export function rosace(allumes = 0) {
  let tour = '', roue = '', coeur = '';
  for (let i = 0; i < 80; i++) {
    const on = i < allumes;
    tour += `<path d="${morceau(204, 234, i / 80 + 0.0015, (i + 1) / 80 - 0.0015)}" fill="${on ? (i % 10 === 9 ? '#ffffff' : i % 2 ? CYAN : '#a8f6ff') : '#121c38'}"${on ? ' class="on"' : ''}/>`;
  }
  for (let i = 0; i < 36; i++) roue += `<path d="${morceau(154, 188, i / 36 + 0.004, (i + 1) / 36 - 0.004, -60)}" fill="${i % 6 === 0 ? '#ff4fa3' : i % 2 ? '#1a2a58' : '#22397a'}"/>`;
  for (let i = 0; i < 6; i++) {
    const [x, y] = hexa(171, i / 6 + 1 / 12, -60);
    roue += `<rect x="${n1(x - 8)}" y="${n1(y - 8)}" width="16" height="16" fill="${i % 2 ? CYAN : '#ffd36a'}"/>`;
  }
  for (let i = 0; i < 6; i++) {
    const [ax, ay] = hexa(140, i / 6), [bx, by] = hexa(140, (i + 1) / 6), [mx, my] = hexa(106, i / 6 + 1 / 12);
    coeur += `<path d="M0,0L${n1(ax)},${n1(ay)}L${n1(bx)},${n1(by)}Z" fill="${i % 2 ? '#0e1838' : '#152a5e'}"/><rect x="${n1(mx - 7)}" y="${n1(my - 7)}" width="14" height="14" fill="${i % 2 ? '#ff4fa3' : CYAN}"/>`;
  }
  coeur += `<path d="${hexagone(66, -60)}" fill="none" stroke="${CYAN}" stroke-width="14"/><path d="${hexagone(42, -60)}" fill="#e8fdff"/>`;
  return `<svg class="ros" viewBox="-250 -250 500 500" aria-hidden="true"><path d="${hexagone(247)}" fill="#1d2d57"/><path d="${hexagone(240)}" fill="${NOIR}"/>
<g stroke="${NOIR}" stroke-width="3" stroke-linejoin="miter"><g class="r1">${tour}</g><g class="r2">${roue}</g><g class="r3">${coeur}</g></g></svg>`;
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
