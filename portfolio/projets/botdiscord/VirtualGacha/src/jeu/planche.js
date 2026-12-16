// Planche de l'invocation x10 : 10 cartes (5 × 2) en GIF animé, générée à la volée.
// Chaque carte : décor de l'élément et personnage (ou illustration), cadre dessiné de la rareté (cadres/<R|SR|SSR>.png),
// médaillon d'élément, étoiles de rareté, pastille NEW ou éveil « +N », nom sur la plaque et rareté dans la case du bas.
// Les SR et SSR ont un halo derrière le personnage ; les SSR ont des rayons et des scintillements.
import { readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { calque, gif, png, agrandir, rampe, hex, mix, EL, graine, hasard, lirePng } from './dessin.js';
import { ECO, RARETES, eveil } from './regles.js';

const IMAGES = 8, DELAI = 12, ECHELLE = 3;
// Case d'une carte (pixels de base) : dessin 40 × 40 en (A0, AY), place au-dessus pour la couronne du cadre SSR.
const CW = 48, CH = 78, A0 = 4, AY = 8, GAP = 3, PAD = 4, COLS = 5;
const SPRITE = { N: 40, k: 1.15, sol: 39, images: IMAGES };
export const CADRES = { R: '#5dade2', SR: '#a77fc8', SSR: '#f2b640' };
const NOIR = hex('#0b0714'), BLANC = hex('#ffffff');

// Police 3×5 et étoile 9×9
export const LETTRES = Object.fromEntries(Object.entries({
  A: '010 101 111 101 101', B: '110 101 110 101 110', C: '011 100 100 100 011', D: '110 101 101 101 110',
  E: '111 100 110 100 111', F: '111 100 110 100 100', G: '011 100 101 101 011', H: '101 101 111 101 101',
  I: '111 010 010 010 111', J: '001 001 001 101 010', K: '101 101 110 101 101', L: '100 100 100 100 111',
  M: '101 111 101 101 101', N: '110 101 101 101 101', O: '010 101 101 101 010', P: '110 101 110 100 100',
  Q: '010 101 101 110 011', R: '110 101 110 101 101', S: '011 100 010 001 110', T: '111 010 010 010 010',
  U: '101 101 101 101 111', V: '101 101 101 101 010', W: '101 101 101 111 101', X: '101 101 010 101 101',
  Y: '101 101 010 010 010', Z: '111 001 010 100 111', ' ': '000 000 000 000 000', '+': '000 010 111 010 000',
  0: '111 101 101 101 111', 1: '010 110 010 010 111', 2: '110 001 010 100 111', 3: '110 001 010 001 110', 4: '101 101 111 001 001',
  5: '111 100 110 001 110', 6: '011 100 111 101 111', 7: '111 001 010 010 010', 8: '111 101 111 101 111', 9: '111 101 111 001 110',
  '-': '000 000 111 000 000', '!': '010 010 010 000 010', '.': '000 000 000 000 010', '\'': '010 010 000 000 000', '%': '101 001 010 100 101',
}).map(([k, v]) => [k, v.split(' ')]));
/** Nom court en majuscules sans accents : « Valka l'Embrasée » → VALKA, « Sœur Alba » → SOEUR ALBA. */
export const nomCourt = (nom) => nom.split(/,| l'| le | la /)[0].replace(/œ/g, 'oe').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z ]/g, '').slice(0, 10);
export const ICONES = { // 7 × 7, agrandies ×2 dans le médaillon
  feu: ['0001000', '0001100', '0101110', '0111111', '1111111', '1110111', '0111110'],
  eau: ['0001000', '0001000', '0011100', '0111110', '1111111', '1111111', '0111110'],
  nature: ['0000111', '0011111', '0111111', '1111110', '1111100', '0111000', '1000000'],
  lumiere: ['1001001', '0011100', '0111110', '1111111', '0111110', '0011100', '1001001'],
  ombre: ['0011110', '0111000', '1110000', '1110000', '1110000', '0111000', '0011110'],
};
const ETOILE9 = ['000010000', '000111000', '000111000', '111111111', '011111110', '001111100', '001111100', '011101110', '011000110'];

// Vignettes d'illustration (images/cartes/<id>.png, 120 × 120, faites par npm run illustrations).
const CARTES = path.join(import.meta.dirname, '..', '..', 'images', 'cartes');
const ART = 40 * ECHELLE;
const vignettes = new Map();
export function vignette(id) {
  if (!vignettes.has(id)) {
    const f = path.join(CARTES, `${id}.png`);
    let v = null;
    try { if (existsSync(f)) { const img = lirePng(readFileSync(f)); if (img.w === ART && img.h === ART) v = img; } } catch (e) { console.error(`Vignette ${id} :`, e.message); }
    vignettes.set(id, v);
  }
  return vignettes.get(id);
}

// Décors par élément (cases du dessin, 40 × 40 : ciel, lointain, sol en perspective, particules).
// u, v : position dans la case ; horizon en v = HZ.
const HZ = 30;
const bruit = (a, b, s = 0) => { let n = Math.imul(a, 374761393) + Math.imul(b, 668265263) + Math.imul(s, 1442695041) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
const SCENES = Object.fromEntries(Object.entries({
  feu: { ciel: ['#1e0605', '#6a1e0e', '#c8521e'], loin: '#2e0c08', sol: ['#2c1610', '#4e281a'], joint: '#140604', accent: '#ffa040' },
  eau: { ciel: ['#04142e', '#12507e', '#4aa2cc'], loin: '#0c3456', sol: ['#155276', '#2a7aa2'], joint: '#0a3050', accent: '#c8f4ff' },
  nature: { ciel: ['#0a2214', '#235a32', '#76b45a'], loin: '#123420', sol: ['#24501c', '#3e7e2c'], joint: '#183a12', accent: '#e0ff9a' },
  lumiere: { ciel: ['#4a3016', '#a8783a', '#f2d08e'], loin: '#8a6838', sol: ['#7a6248', '#b49c78'], joint: '#5a4430', accent: '#fff6c8' },
  ombre: { ciel: ['#08051a', '#22104a', '#4c2e7e'], loin: '#120a24', sol: ['#1c1430', '#30264a'], joint: '#0c0818', accent: '#d8b8ff' },
}).map(([k, s]) => [k, { ...Object.fromEntries(Object.entries(s).map(([n, c]) => [n, Array.isArray(c) ? c.map(hex) : hex(c)])) }]));
const ARBRES = [[3, 21, 6], [12, 19, 5], [29, 20, 7], [38, 22, 5]];
const NUAGES = [[7, 8, 7, 2.5], [30, 12, 8, 2.5], [20, 4, 5, 2]];

/** Couleur du décor de l'élément en (u, v), image f. */
function decor(el, u, v, f) {
  const S = SCENES[el], t = (f / IMAGES) * Math.PI * 2;
  if (v < HZ) { // ciel
    const k = v / HZ;
    let c = k < 0.6 ? mix(S.ciel[0], S.ciel[1], k / 0.6) : mix(S.ciel[1], S.ciel[2], (k - 0.6) / 0.4);
    if (el === 'feu') { // volcan qui rougeoie
      const hv = Math.max(0, 13 - Math.abs(u - 28) * 0.95) + 2 * bruit(u >> 2, 1);
      if (v > HZ - hv) c = v < HZ - hv + 2 && Math.abs(u - 28) < 3 ? mix(S.accent, S.loin, 0.35 + 0.25 * Math.sin(t)) : S.loin;
    } else if (el === 'eau') { // mer au loin qui scintille
      if (v >= HZ - 5) { c = mix(S.loin, S.ciel[2], (v - (HZ - 5)) / 8); if (bruit(u >> 1, v, f >> 1) < 0.07) c = S.accent; }
    } else if (el === 'nature') { // arbres
      for (const [ax, ay, r] of ARBRES) {
        if (((u - ax) / r) ** 2 + ((v - ay) / (r * 0.85)) ** 2 < 1) c = mix(S.loin, S.ciel[1], (v - ay + r) < 2 ? 0.3 : 0);
        else if (Math.abs(u - ax) < 1 && v > ay) c = mix(S.loin, S.joint, 0.5);
      }
    } else if (el === 'lumiere') { // nuages et rayons
      for (const [nx, ny, rx, ry] of NUAGES) if (((u - nx) / rx) ** 2 + ((v - ny) / ry) ** 2 < 1) c = mix(c, hex('#fff2d6'), v < ny ? 0.75 : 0.5);
      if (Math.floor((u + v * 0.7 + f * 0.5) / 4) % 3 === 0) c = mix(c, S.accent, 0.13);
    } else if (el === 'ombre') { // lune, étoiles et flèches lointaines
      const dl = Math.hypot(u - 31, v - 7);
      if (dl < 4 && Math.hypot(u - 29.5, v - 6) >= 3.6) c = mix(S.accent, hex('#ffffff'), 0.4);
      else if (v < 20 && bruit(u, v, 7) < 0.03 && Math.sin(t + bruit(u, v, 9) * 6) > 0) c = S.accent;
      for (const [sx, sh] of [[5, 12], [9, 8], [16, 5], [34, 10], [38, 6]]) if (v > HZ - sh - (Math.abs(u - sx) < 1 ? 3 : 0) && Math.abs(u - sx) < 2) c = S.loin;
    }
    return c;
  }
  // Sol en perspective
  const p = (v - HZ) / (40 - HZ), c0 = mix(S.sol[0], S.sol[1], p);
  if (el === 'eau') { // eau peu profonde, reflets qui glissent
    if (bruit((u + f) >> 2, v, 3) < 0.18 && (v + f) % 3 === 0) return mix(c0, S.accent, 0.45);
    return c0;
  }
  if (el === 'nature') { // herbe
    const n = bruit(u, v, 5);
    if (v === HZ && n < 0.5) return S.ciel[2];
    return n < 0.2 ? mix(c0, S.accent, 0.25) : n > 0.85 ? S.joint : c0;
  }
  // Dalles : rangées de plus en plus hautes, joints qui fuient vers le centre
  const rang = v < HZ + 2 ? 0 : v < HZ + 5 ? 1 : 2, bord = v === HZ + 2 || v === HZ + 5 || v === HZ;
  const larg = 4 + rang * 3, ju = ((u - 20 + (rang % 2) * larg / 2) / larg) % 1;
  let c = c0;
  if (bord || Math.abs(ju) < 0.08 || Math.abs(ju) > 0.92) c = el === 'feu' ? mix(S.joint, S.accent, 0.45 + 0.35 * Math.sin(t + u * 0.3)) : S.joint;
  else if (bruit(u, v, 11) < 0.08) c = mix(c0, S.joint, 0.4);
  if (el === 'ombre') c = mix(c, S.accent, Math.max(0, Math.sin(u * 0.35 + t + v * 0.8)) * 0.18); // brume
  return c;
}

/** Particules d'ambiance de l'élément (4 à 6, cycle de IMAGES images). */
function particules(el, set, id, f) {
  const r = hasard(graine(id + el)), S = SCENES[el];
  for (let i = 0; i < 6; i++) {
    const x0 = 3 + Math.floor(r() * 34), y0 = 6 + Math.floor(r() * 26), dec = Math.floor(r() * IMAGES), vie = (f + dec) % IMAGES;
    if (vie >= 6) continue;
    const [dx, dy] = { feu: [vie % 2, -vie], eau: [0, -vie], nature: [vie > 2 ? 1 : 0, vie], lumiere: [0, -(vie >> 1)], ombre: [vie >> 1, -(vie >> 1)] }[el];
    const c = vie === 0 || vie === 5 ? mix(S.accent, S.ciel[1], 0.5) : S.accent;
    set(2 + x0 + dx, 2 + y0 + dy, el === 'nature' && vie % 2 ? mix(S.accent, S.sol[1], 0.5) : c);
  }
}

// Images du personnage seul, gardées en mémoire (elles ne dépendent que du personnage).
const cache = new Map();
function sprites(p) {
  if (!cache.has(p.id)) cache.set(p.id, Array.from({ length: IMAGES }, (_, f) => calque(p, SPRITE, f, p.rarete)));
  return cache.get(p.id);
}

// Cadres dessinés (cadres/<rareté>.png) : fond vert pur autour de la carte, fenêtre magenta pur pour le dessin.
// Mesures dans l'image source (848 × 1264, même mise en page pour les trois raretés) :
const SRC = { fenetre: [133, 148, 582], nom: 920.5, case: [423.5, 1022.5] };
const DIR_CADRES = path.join(import.meta.dirname, '..', '..', 'cadres');
const cadres = new Map();
/** Cadre réduit à la taille finale d'une case (CW·3 × CH·3), en RGBA (null = transparent). */
function cadreImage(rarete) {
  if (!cadres.has(rarete)) {
    let C = null;
    try {
      const f = path.join(DIR_CADRES, `${rarete}.png`);
      if (existsSync(f)) {
        const im = lirePng(readFileSync(f)), s = ART / SRC.fenetre[2], FW = CW * ECHELLE, FH = CH * ECHELLE;
        const cle = ([r, g, b]) => (g - Math.max(r, b) > 80) || (r - g > 80 && b - g > 80 && Math.abs(r - b) < 70);
        C = new Array(FW * FH).fill(null);
        for (let j = 0; j < FH; j++) for (let i = 0; i < FW; i++) {
          const x0 = SRC.fenetre[0] + (i - A0 * ECHELLE) / s, y0 = SRC.fenetre[1] + (j - AY * ECHELLE) / s;
          let n = 0, k = 0; const somme = [0, 0, 0];
          for (let y = Math.floor(y0); y < y0 + 1 / s; y++) for (let x = Math.floor(x0); x < x0 + 1 / s; x++) {
            n++;
            if (x < 0 || y < 0 || x >= im.w || y >= im.h) continue;
            const c = im.get(x, y);
            if (cle(c)) continue;
            k++; somme[0] += c[0]; somme[1] += c[1]; somme[2] += c[2];
          }
          if (k / n >= 0.5) C[j * FW + i] = somme.map((v) => Math.round(v / k));
        }
      }
    } catch (e) { console.error(`Cadre ${rarete} :`, e.message); }
    cadres.set(rarete, C);
  }
  return cadres.get(rarete);
}
// Position (taille finale, dans la case) d'un point de l'image source
const versCase = (sx, sy) => { const s = ART / SRC.fenetre[2]; return [A0 * ECHELLE + (sx - SRC.fenetre[0]) * s, AY * ECHELLE + (sy - SRC.fenetre[1]) * s]; };

/**
 * Une carte. Calques : B = dessous (décor, personnage) et O = dessus (scintillements, bandeau), en pixels de base ;
 * V = voile sombre (0 à 1), appliqué aussi aux illustrations ; T = textes et étoiles à la taille finale.
 */
function carte(B, O, V, T, W, ox, oy, x, f) {
  const p = x.perso, el = EL[p.element], aura = hex(el.aura), t = (f / IMAGES) * Math.PI * 2, ssr = p.rarete === 'SSR';
  const dans = (px, py) => px >= 0 && py >= 0 && px < CW && py < CH;
  const set = (px, py, c) => { if (c && dans(px, py)) B[(oy + py) * W + ox + px] = c; };
  const haut = (px, py, c) => { if (c && dans(px, py)) O[(oy + py) * W + ox + px] = c; };
  const voile = (px, py, k) => { if (dans(px, py)) V[(oy + py) * W + ox + px] = Math.max(V[(oy + py) * W + ox + px], k); };
  const X1 = A0 + 40, Y1 = AY + 40;

  // Dessin : décor, halo (SR, SSR), rayons (SSR), voile pour la lisibilité des étoiles
  for (let y = AY; y < Y1; y++) for (let X = A0; X < X1; X++) {
    const u = X - A0, v = y - AY;
    let c = decor(p.element, u, v, f);
    if (p.rarete !== 'R') c = mix(c, aura, Math.max(0, 1 - Math.hypot(u - 20, (v - 18) * 1.1) / 18) * (ssr ? 0.4 : 0.22));
    if (ssr) {
      const a = Math.atan2(v - 18, u - 20) + (f / IMAGES) * (Math.PI / 4);
      if (Math.floor(((a + Math.PI * 4) % (Math.PI * 2)) / (Math.PI / 6)) % 2 === 0) c = mix(c, hex(el.clair), 0.12);
    }
    set(X, y, c);
    voile(X, y, x.inconnu ? 0.8 : v >= 31 ? (v - 30) * 0.06 : 0); // inconnu (collection) : dessin dans l'ombre
  }
  for (let X = A0 + 7; X < X1 - 7; X++) for (let y = Y1 - 4; y < Y1; y++) if (((X - A0 - 20) / 9) ** 2 + ((y - (Y1 - 1.5)) / 1.6) ** 2 < 1) set(X, y, mix(B[(oy + y) * W + ox + X], NOIR, 0.5));
  particules(p.element, (px, py, c) => set(px + A0 - 2, py + AY - 2, c), p.id, f);
  const S = vignette(p.id) ? [] : sprites(p)[f];
  if (S.length) for (let y = 0; y < SPRITE.N; y++) for (let X = 0; X < SPRITE.N; X++) set(X + A0, y + AY, S[y * SPRITE.N + X]);
  if (ssr && !x.inconnu) { // scintillements
    const r = hasard(graine(p.id));
    for (let i = 0; i < 5; i++) {
      const sx = A0 + 3 + Math.floor(r() * 34), sy = AY + 4 + Math.floor(r() * 26), k = Math.sin(t + i * 1.7);
      if (k < 0.3) continue;
      haut(sx, sy, BLANC);
      if (k > 0.7) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) haut(sx + dx, sy + dy, rampe(el.part).h);
    }
  }
  // Sans image de cadre : simple bordure de la couleur de la rareté
  if (!cadreImage(p.rarete)) {
    const c = rampe(CADRES[p.rarete]);
    for (let y = AY - 2; y < CH - 2; y++) for (let X = A0 - 2; X < X1 + 2; X++) {
      const bord = Math.min(X - (A0 - 2), y - (AY - 2), X1 + 1 - X, CH - 3 - y);
      if (bord < 2) haut(X, y, bord === 0 ? c.o : c.b);
      else if (y >= Y1) haut(X, y, mix(c.o, NOIR, 0.4));
    }
  }

  const cadre = rampe(CADRES[p.rarete]);

  // Textes à la taille finale, sur la plaque du nom et dans la case du dessous
  const FX = ox * ECHELLE, FY = oy * ECHELLE;
  const ecrire = (mot, cx, cy, z, couleur) => {
    const w = (mot.length * 4 - 1) * z, x0 = Math.round(FX + cx - w / 2), y0 = Math.round(FY + cy - 2.5 * z);
    for (const [d, c] of [[1, () => NOIR], [0, couleur]]) texte((px, py, _) => {
      for (let a = 0; a < z; a++) for (let b = 0; b < z; b++) T.set(`${x0 + (px - x0) * z + a + d},${y0 + (py - y0) * z + b + d}`, c(py - y0));
    }, mot, x0, y0, null);
  };
  const [nx, ny] = versCase(SRC.fenetre[0] + SRC.fenetre[2] / 2, SRC.nom), [rx, ry] = versCase(...SRC.case);
  if (x.inconnu) { // grand point d'interrogation au centre du dessin (pas encore obtenu)
    const q = ['01110', '11011', '00011', '00110', '00100', '00000', '00100'];
    const z = 4, qx = FX + (A0 + 20) * ECHELLE - Math.round(2.5 * z), qy = FY + (AY + 17) * ECHELLE - Math.round(3.5 * z), plein = (a, b) => a >= 0 && b >= 0 && q[Math.floor(b / z)]?.[Math.floor(a / z)] === '1';
    for (let b = -2; b < 7 * z + 2; b++) for (let a = -2; a < 5 * z + 2; a++) {
      if (plein(a, b)) T.set(`${qx + a},${qy + b}`, b < 3 * z ? hex('#f4eeff') : hex('#c8bce8'));
      else if ([[2, 0], [-2, 0], [0, 2], [0, -2], [1, 1], [-1, -1], [1, -1], [-1, 1], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([u, v]) => plein(a + u, b + v))) T.set(`${qx + a},${qy + b}`, NOIR);
    }
  }
  ecrire(nomCourt(p.nom), nx, ny, 2, () => (p.rarete === 'R' ? mix(cadre.h, BLANC, 0.7) : mix(cadre.h, BLANC, 0.35)));
  ecrire(p.rarete, rx, ry, 3, (j) => (j < 2 ? mix(cadre.h, BLANC, 0.3) : j < 4 ? cadre.h : cadre.l));

  const put = (X, Y, c) => T.set(`${X},${Y}`, c);
  const wx = FX + A0 * ECHELLE, wy = FY + AY * ECHELLE; // coin haut gauche de la fenêtre (taille finale)

  // Médaillon d'élément en haut à gauche : anneau de métal (couleur du cadre), disque en dégradé, icône, éclat qui tourne
  {
    const R = 13, cx = wx + R + 3, cy = wy + R + 3, pe = rampe(el.aura), clair = hex(el.clair), ang = t;
    for (let dy = -R - 1; dy <= R + 1; dy++) for (let dx = -R - 1; dx <= R + 1; dx++) {
      const d = Math.hypot(dx + 0.5, dy + 0.5);
      if (d > R + 0.6) continue;
      let c;
      if (d > R - 0.6) c = NOIR;
      else if (d > R - 3) { // anneau : clair en haut à gauche, sombre en bas à droite, éclat qui tourne
        const k = (-(dx + dy) / (2 * R) + 1) / 2;
        c = k > 0.62 ? cadre.h : k > 0.42 ? cadre.l : k > 0.28 ? cadre.b : cadre.s;
        const da = Math.abs(((Math.atan2(dy, dx) - ang + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
        if (da < 0.35) c = mix(c, BLANC, 0.7);
      } else if (d > R - 3.6) c = mix(NOIR, pe.o, 0.4);
      else c = mix(mix(pe.l, pe.s, Math.min(1, Math.hypot(dx + 4, dy + 4) / 14)), pe.o, Math.max(0, (dx + dy) / (2 * R)) * 0.8);
      put(cx + dx, cy + dy, c);
    }
    const ic = ICONES[p.element], z = 2, i0 = cx - 7, j0 = cy - 7;
    const pix = (a, b) => a >= 0 && b >= 0 && ic[Math.floor(b / z)]?.[Math.floor(a / z)] === '1';
    for (let b = -1; b <= 14; b++) for (let a = -1; a <= 14; a++) {
      if (pix(a, b)) put(i0 + a, j0 + b, b < 7 ? BLANC : clair);
      else if ([[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]].some(([u, v]) => pix(a + u, b + v))) put(i0 + a, j0 + b, mix(pe.o, NOIR, 0.55));
    }
  }

  // Pastille en haut à droite, bordée d'or, texte dégradé, reflet, léger rebond :
  // NEW (rouge, avec une petite étoile qui scintille) pour un nouveau personnage, sinon « +N » (violet) pour son éveil.
  const niv = eveil(x.cristaux ? ECO.etoilesMax : x.etoiles ?? 1);
  const pastille = x.inconnu ? null : x.nouveau ? ['NEW', { h: hex('#ff6b6b'), b: hex('#e3263a'), s: hex('#a3122a') }]
    : niv > 0 ? [`+${niv}`, { h: hex('#b48cff'), b: hex('#7a46e0'), s: hex('#4a2398') }] : null;
  if (pastille) {
    const [mot, rouge] = pastille, lt = (mot.length * 4 - 1) * 2;
    const L = lt + 10, Hh = 16, bx = wx + ART - L - 3, by = wy + 4 + (f % 4 === 1 ? -1 : 0);
    const or = { h: hex('#fff1a8'), b: hex('#f2b640'), s: hex('#b07a1a') };
    for (let y = 0; y < Hh; y++) for (let X = 0; X < L; X++) {
      const coin = Math.min(X, L - 1 - X), vy = Math.min(y, Hh - 1 - y);
      if (coin + vy < 2) continue; // coins arrondis
      const bord = coin === 0 || vy === 0 || coin + vy === 2;
      const bord2 = !bord && (coin === 1 || vy === 1 || coin + vy === 3);
      let c = bord ? NOIR : bord2 ? (y < Hh / 2 ? or.h : or.s) : y < 4 ? rouge.h : y < 11 ? rouge.b : rouge.s;
      if (!bord && !bord2 && y === 3 && coin > 3) c = mix(rouge.h, BLANC, 0.45); // reflet
      put(bx + X, by + y, c);
    }
    const tx = bx + Math.round((L - lt) / 2), ty = by + 3;
    for (const [d, couleur] of [[1, () => rouge.s], [0, (j) => (j < 2 ? BLANC : j < 4 ? hex('#fff6c8') : or.h)]])
      texte((px, py) => { for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) put(tx + (px - tx) * 2 + a + d, ty + (py - ty) * 2 + b + d, couleur(py - ty)); }, mot, tx, ty, null);
    const k = Math.sin(t * 2); // étoile scintillante au coin (NEW)
    if (x.nouveau && k > -0.2) {
      const sx = bx + L - 2, sy = by + 1, n = k > 0.6 ? 3 : 2;
      for (let i = -n; i <= n; i++) { put(sx + i, sy, i === 0 ? BLANC : or.h); put(sx, sy + i, i === 0 ? BLANC : or.h); }
    }
  }

  // Étoiles de RARETÉ (R 3, SR 4, SSR 5 ; taille finale, cases de 2 px) : or en relief, contour sombre, reflet qui passe
  const nb = RARETES[p.rarete].etoiles, or = { h: hex('#fff3a0'), b: hex('#ffd23a'), s: hex('#e9a81e') }, z = 2, pas = 9 * z + 4;
  const sx0 = Math.round(FX + A0 * ECHELLE + (ART - (nb * pas - 4)) / 2), sy0 = FY + AY * ECHELLE + ART - 9 * z - 5;
  const dedans = (a, b) => a >= 0 && b >= 0 && ETOILE9[Math.floor(b / z)]?.[Math.floor(a / z)] === '1';
  for (let s = 0; s < nb; s++) {
    const reflet = f === s + 1;
    for (let b = -1; b <= 9 * z; b++) for (let a = -1; a <= 9 * z; a++) {
      const cle = `${sx0 + s * pas + a},${sy0 + b}`;
      if (!dedans(a, b)) {
        if ([[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]].some(([dx, dy]) => dedans(a + dx, b + dy))) T.set(cle, NOIR);
        continue;
      }
      const i = Math.floor(a / z), j = Math.floor(b / z);
      let c = j >= 6 || (i >= 5 && j >= 4) ? or.s : i + j < 6 ? or.h : or.b;
      if ((i === 4 && j === 1) || (i === 3 && j === 3 && a % z === 0 && b % z === 0)) c = BLANC;
      if (reflet) c = mix(c, BLANC, 0.55);
      T.set(cle, c);
    }
  }
}

function texte(set, mot, x, y, c) {
  [...mot].forEach((ch, n) => LETTRES[ch]?.forEach((l, j) => [...l].forEach((b, i) => { if (b === '1') set(x + n * 4 + i, y + j, c); })));
}

/** GIF de la planche pour un résultat d'invocation (liste de { perso, nouveau, etoiles, cristaux }). */
export function plancheInvocation(res, { anime = true, brut = false } = {}) {
  const lignes = Math.ceil(res.length / COLS), cols = Math.min(COLS, res.length);
  const W = PAD * 2 + cols * CW + (cols - 1) * GAP, H = PAD * 2 + lignes * CH + (lignes - 1) * GAP;
  const haut = hex('#140c24'), bas = hex('#2a1a44'), etoile = hex('#5a4a80');
  const r = hasard(42), points = Array.from({ length: 40 }, () => [Math.floor(r() * W), Math.floor(r() * H), r()]);
  const pos = res.map((_, i) => [PAD + (i % COLS) * (CW + GAP), PAD + Math.floor(i / COLS) * (CH + GAP)]);
  // Couverture de chaque pixel final : illustration (indice de carte) et cadre.
  const FW = W * ECHELLE, FH = H * ECHELLE, art = new Int16Array(FW * FH).fill(-1), cadre = new Array(FW * FH).fill(null);
  res.forEach((x, i) => {
    const [ox, oy] = pos[i], C = cadreImage(x.perso.rarete), cw = CW * ECHELLE;
    if (vignette(x.perso.id)) {
      const X0 = (ox + A0) * ECHELLE, Y0 = (oy + AY) * ECHELLE;
      for (let y = 0; y < ART; y++) for (let X = 0; X < ART; X++) art[(Y0 + y) * FW + X0 + X] = i;
    }
    if (C) for (let j = 0; j < CH * ECHELLE; j++) for (let k = 0; k < cw; k++) if (C[j * cw + k]) cadre[(oy * ECHELLE + j) * FW + ox * ECHELLE + k] = C[j * cw + k];
  });
  const images = Array.from({ length: anime ? IMAGES : 1 }, (_, f) => {
    const B = Array.from({ length: W * H }, (_, i) => mix(haut, bas, Math.floor(i / W) / H));
    const O = new Array(W * H).fill(null), V = new Float32Array(W * H), T = new Map();
    for (const [x, y, ph] of points) if (Math.sin((f / IMAGES) * Math.PI * 2 + ph * 6) > 0.2) B[y * W + x] = etoile;
    res.forEach((x, i) => carte(B, O, V, T, W, pos[i][0], pos[i][1], x, f));
    // Composition à la taille finale : textes > dessus > cadre > illustration ou dessous (avec voile).
    const F = new Array(FW * FH);
    for (let y = 0; y < FH; y++) for (let X = 0; X < FW; X++) {
      const n = Math.floor(y / ECHELLE) * W + Math.floor(X / ECHELLE), k = y * FW + X, a = art[k], t = T.get(`${X},${y}`);
      if (t) { F[k] = t; continue; }
      if (O[n]) { F[k] = O[n]; continue; }
      if (cadre[k]) { F[k] = cadre[k]; continue; }
      let c = B[n];
      if (brut) { // carte seule : rien autour du cadre
        const u = Math.floor(X / ECHELLE) - PAD - A0, v = Math.floor(y / ECHELLE) - PAD - AY;
        if (u < 0 || v < 0 || u >= 40 || v >= 40) { F[k] = null; continue; }
      }
      if (a >= 0) { const [ox, oy] = pos[a]; c = vignette(res[a].perso.id).get(X - (ox + A0) * ECHELLE, y - (oy + AY) * ECHELLE); }
      F[k] = V[n] ? mix(c, NOIR, V[n]) : c;
    }
    return F;
  });
  if (brut) return { w: FW, h: FH, pixels: images[0] };
  return anime ? gif(images, FW, FH, 1, DELAI) : png(FW, FH, agrandir(images[0], FW, FH, 1));
}

/**
 * Planche fixe (PNG) d'une page de collection : liste de { perso, etoiles, inconnu }.
 * inconnu = pas encore obtenu : dessin dans l'ombre et « ? ».
 */
export const plancheCollection = (cartes) => plancheInvocation(cartes.map((x) => ({ nouveau: false, ...x })), { anime: false });

const dessins = new Map();
/** Illustration 120 × 120 d'un personnage, { get(x, y) } : sa vignette, sinon son dessin en code. */
export function portraitCarte(perso) {
  const v = vignette(perso.id);
  if (v) return v;
  if (!dessins.has(perso.id)) {
    const n = CW * CH, B = Array.from({ length: n }, () => NOIR);
    carte(B, new Array(n).fill(null), new Float32Array(n), new Map(), CW, 0, 0, { perso, etoiles: 1, nouveau: false }, 0);
    dessins.set(perso.id, { w: ART, h: ART, get: (x, y) => B[(AY + Math.floor(y / ECHELLE)) * CW + A0 + Math.floor(x / ECHELLE)] });
  }
  return dessins.get(perso.id);
}

// Cartes seules déjà dessinées (elles ne dépendent que du personnage et de son éveil).
const seules = new Map();
/** Une carte seule : { w, h, marge, pixels } (null = transparent). marge : bord vide autour de la carte. */
export function carteSeule(perso, etoiles) {
  const cle = `${perso.id}:${etoiles}`;
  if (!seules.has(cle)) seules.set(cle, { ...plancheInvocation([{ perso, etoiles, nouveau: false }], { anime: false, brut: true }), marge: PAD * ECHELLE });
  return seules.get(cle);
}
