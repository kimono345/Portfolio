// Illustrations des SSR (images faites à part, par ex. avec une IA) → images du bot.
//   Entrée  : illustrations/<id>.png (carré, n'importe quelle taille, souvent 1024 × 1024 en « faux » pixel art)
//   Sorties : images/<id>.gif          grand portrait animé (fiche, révélation) : grille nette, effet de
//                                       l'élément, cadre de la rareté avec éclat(s) qui en font le tour
//             images/cartes/<id>.png    vignette 120 × 120 pour la carte de la planche x10
//             images/plans/<id>.png     (SSR) gros plan 210 × 150 cases pour l'ultime, agrandi ×3 par animation.js
// Cadrage de la vignette : illustrations/cadrage.json → { "<id>": [x, y, taille] } en fraction de l'image,
//   ou { "<id>": { "cadrage": [x, y, taille], "grille": 256, "rogne": 6 } } (rogne : cases ôtées sur chaque bord)
// (0 à 1), par défaut [0.11, 0.14, 0.78]. Grille : { "<id>": { "grille": 256 } } (256 par défaut).
// Lancer : npm run illustrations [ids…]
import { readFileSync, writeFileSync, readdirSync, mkdirSync, existsSync } from 'node:fs';
import path from 'node:path';
import { PERSONNAGES } from '../src/jeu/personnages.js';
import { lirePng, gif, png, rampe, mix, hasard, graine, hex, EL } from '../src/jeu/dessin.js';

const racine = path.join(import.meta.dirname, '..');
const PLANS = path.join(racine, 'images', 'plans');
mkdirSync(PLANS, { recursive: true });
const SOURCES = path.join(racine, 'illustrations'), IMAGES = path.join(racine, 'images'), CARTES = path.join(IMAGES, 'cartes');
mkdirSync(CARTES, { recursive: true });
const config = existsSync(path.join(SOURCES, 'cadrage.json')) ? JSON.parse(readFileSync(path.join(SOURCES, 'cadrage.json'), 'utf8')) : {};
const NB = 12, DELAI = 8, E = 2, VIGNETTE = 120, EP = 5;

/** Ramène l'image sur une grille G×G nette : médiane du cœur de chaque case. */
function grille(img, G) {
  const pas = img.w / G;
  return Array.from({ length: G * G }, (_, i) => {
    const cx = (i % G) * pas, cy = Math.floor(i / G) * pas, v = [[], [], []];
    for (let dy = 0.25; dy < 0.8; dy += 0.25) for (let dx = 0.25; dx < 0.8; dx += 0.25) {
      const c = img.get(Math.min(img.w - 1, Math.floor(cx + dx * pas)), Math.min(img.h - 1, Math.floor(cy + dy * pas)));
      for (let k = 0; k < 3; k++) v[k].push(c[k]);
    }
    return v.map((l) => l.sort((a, b) => a - b)[l.length >> 1]);
  });
}

/** Vignette carrée : moyenne par zone sur l'image d'origine (cadrage en fraction de l'image). */
function vignette(img, [fx, fy, ft]) {
  const x0 = fx * img.w, y0 = fy * img.h, t = ft * img.w, pas = t / VIGNETTE, rgb = Buffer.alloc(VIGNETTE * VIGNETTE * 3);
  for (let y = 0; y < VIGNETTE; y++) for (let x = 0; x < VIGNETTE; x++) {
    const s = [0, 0, 0]; let n = 0;
    for (let yy = Math.floor(y0 + y * pas); yy < Math.floor(y0 + (y + 1) * pas); yy++) for (let xx = Math.floor(x0 + x * pas); xx < Math.floor(x0 + (x + 1) * pas); xx++) {
      const c = img.get(Math.max(0, Math.min(img.w - 1, xx)), Math.max(0, Math.min(img.h - 1, yy)));
      s[0] += c[0]; s[1] += c[1]; s[2] += c[2]; n++;
    }
    rgb.set(s.map((v) => Math.round(v / Math.max(1, n))), (y * VIGNETTE + x) * 3);
  }
  return png(VIGNETTE, VIGNETTE, rgb);
}

/** Effet animé de l'élément, en boucle parfaite sur NB images. */
function effet(p, B, G, f) {
  const ph = (f / NB) * Math.PI * 2, r = hasard(graine(p.id + 'illu')), el = EL[p.element], part = rampe(el.part);
  const set = (x, y, c) => { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < G && y < G) B[y * G + x] = c; };
  if (p.element === 'feu') { // les flammes vives scintillent par petites taches (pas de bandes sur les fonds orangés)
    for (let i = 0; i < G * G; i++) {
      const [R, V, Bl] = B[i];
      if (!(R > 225 && V > 90 && V < 215 && Bl < 90 && R - Bl > 160)) continue;
      const x = i % G, y = Math.floor(i / G), tache = graine(`${x >> 2},${y >> 2}`) % 1000 / 1000;
      const k = Math.sin(ph * 2 + tache * Math.PI * 2);
      if (k > 0.7) B[i] = mix(B[i], [255, 240, 170], 0.28); else if (k < -0.75) B[i] = mix(B[i], [200, 60, 20], 0.15);
    }
  }
  for (let i = 0; i < 26; i++) {
    const x0 = r() * G, y0 = r() * G, v = 1 + Math.floor(r() * 2), q = r() * 6;
    if (p.element === 'feu') { const y = (y0 - (f / NB) * G * v + G * 4) % G; set(x0 + Math.sin(ph + q) * 3, y, [255, 220, 120]); if (v > 1) set(x0 + Math.sin(ph + q) * 3, y + 1, [255, 150, 50]); }
    if (p.element === 'eau') { const y = (y0 - (f / NB) * G * v * 0.5 + G * 4) % G, x = x0 + Math.sin(ph * 2 + q) * 2; set(x, y, part.h); if (i % 3 === 0) { set(x - 1, y, part.l); set(x + 1, y, part.l); set(x, y - 1, part.l); set(x, y + 1, part.s); } }
    if (p.element === 'nature') { const y = (y0 + (f / NB) * G * 0.5 * v) % G, x = x0 + Math.sin(ph * 2 + q) * 4; const c = i % 4 ? rampe('#8ad06a').b : rampe('#ff9ac0').l; set(x, y, c); set(x + 1, y, c); set(x, y + 1, mix(c, [0, 0, 0], 0.3)); }
    if (p.element === 'lumiere') { const k = Math.sin(ph * v + q); if (k > 0.3) { set(x0, y0, [255, 255, 255]); if (k > 0.75) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [2, 0], [-2, 0], [0, 2], [0, -2]]) set(x0 + dx, y0 + dy, Math.abs(dx) + Math.abs(dy) > 1 ? part.l : part.h); } }
    if (p.element === 'ombre') { const y = (y0 - (f / NB) * G * 0.5 * v + G * 4) % G, x = x0 + Math.sin(ph + q + y * 0.05) * 3; set(x, y, part.b); set(x, y + 1, part.s); set(x + 1, y + 2, mix(part.s, hex(el.fond[1]), 0.5)); }
  }
}

// Cadre de la rareté (mêmes couleurs que les cartes du x10) ; éclats : 2 en SSR, 1 en SR, aucun en R.
const CADRES = { R: ['#5dade2', 0], SR: ['#a77fc8', 1], SSR: ['#f2b640', 2] };
function cadre(B, G, f, rarete) {
  const [teinte, nbEclats] = CADRES[rarete], or = rampe(teinte);
  const set = (x, y, c) => { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < G && y < G) B[y * G + x] = c; };
  for (let i = 0; i < G; i++) for (let k = 0; k < EP; k++) {
    const c = k === 0 || k === EP - 1 ? or.o : k === 1 ? or.l : k === 2 ? or.b : or.s;
    set(i, k, c); set(k, i, c); set(i, G - 1 - k, c); set(G - 1 - k, i, c);
  }
  const L = G - EP, per = L * 4, m = EP / 2;
  for (const dec of [0, per / 2].slice(0, nbEclats)) {
    const k = Math.floor(((f / NB) * per + dec) % per);
    const [x, y] = k < L ? [m + k, m] : k < 2 * L ? [G - m, m + k - L] : k < 3 * L ? [G - m - (k - 2 * L), G - m] : [m, G - m - (k - 3 * L)];
    for (const [dx, dy, c] of [[0, 0, [255, 255, 255]], [1, 0, or.h], [-1, 0, or.h], [0, 1, or.h], [0, -1, or.h], [2, 0, or.l], [-2, 0, or.l], [0, 2, or.l], [0, -2, or.l]]) set(x + dx, y + dy, c);
  }
}

const demandes = process.argv.slice(2);
const fichiers = existsSync(SOURCES) ? readdirSync(SOURCES).filter((f) => f.endsWith('.png')) : [];
let n = 0;
for (const f of fichiers) {
  const id = f.slice(0, -4), p = PERSONNAGES.find((x) => x.id === id);
  if (!p) { console.warn(`⚠️ ${f} : aucun personnage avec l'id « ${id} »`); continue; }
  if (demandes.length && !demandes.includes(id)) continue;
  const img = lirePng(readFileSync(path.join(SOURCES, f)));
  const c = config[id] ?? {}, G0 = c.grille ?? 256, cadrage = Array.isArray(c) ? c : c.cadrage ?? [0.11, 0.14, 0.78];
  // rogne : cases retirées sur chaque bord (image livrée avec sa propre bordure)
  const r = c.rogne ?? 0, G = G0 - 2 * r, brut = grille(img, G0);
  const base = Array.from({ length: G * G }, (_, i) => brut[(Math.floor(i / G) + r) * G0 + (i % G) + r]);
  const images = Array.from({ length: NB }, (_, k) => { const B = base.map((x) => x.slice()); effet(p, B, G, k); cadre(B, G, k, p.rarete); return B; });
  writeFileSync(path.join(IMAGES, `${id}.gif`), gif(images, G, G, E, DELAI));
  writeFileSync(path.join(CARTES, `${id}.png`), vignette(img, cadrage));
  if (p.rarete === 'SSR') { // gros plan : le haut du corps, sur la grille d'origine (cadrage « plan » : [x, y] de la première case)
    const [px, py] = c.plan ?? [23, 26], rgb = Buffer.alloc(210 * 150 * 3);
    for (let y = 0; y < 150; y++) for (let x = 0; x < 210; x++) rgb.set(brut[(y + py) * G0 + x + px], (y * 210 + x) * 3);
    writeFileSync(path.join(PLANS, `${id}.png`), png(210, 150, rgb));
  }
  console.log(`✅ ${p.nom} : portrait ${G * E} px + vignette`);
  n++;
}
console.log(`${n} illustration(s) traitée(s). Redémarre le bot pour les vignettes du x10.`);
