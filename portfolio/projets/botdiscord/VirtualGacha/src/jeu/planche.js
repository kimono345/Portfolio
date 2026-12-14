// Planche de l'invocation x10 : 10 cartes (5 × 2) en GIF animé, générée à la volée.
// Chaque carte : le personnage qui respire, cadre de sa rareté, pastille d'élément, étoiles, nom, bandeau NEW / UP / MAX.
// Les SSR scintillent et un éclat fait le tour de leur cadre doré.
import { calque, gif, rampe, hex, mix, EL, graine, hasard } from './dessin.js';
import { ECO } from './regles.js';

const IMAGES = 8, DELAI = 12, ECHELLE = 3;
const CW = 44, CH = 58, GAP = 3, PAD = 5, COLS = 5;
const SPRITE = { N: 40, k: 1, sol: 39, images: IMAGES };
const CADRES = { R: '#5dade2', SR: '#a77fc8', SSR: '#f2b640' };
const NOIR = hex('#0b0714'), BLANC = hex('#ffffff');

// Police 3×5 et étoile 5×5
const LETTRES = Object.fromEntries(Object.entries({
  A: '010 101 111 101 101', B: '110 101 110 101 110', C: '011 100 100 100 011', D: '110 101 101 101 110',
  E: '111 100 110 100 111', F: '111 100 110 100 100', G: '011 100 101 101 011', H: '101 101 111 101 101',
  I: '111 010 010 010 111', J: '001 001 001 101 010', K: '101 101 110 101 101', L: '100 100 100 100 111',
  M: '101 111 101 101 101', N: '110 101 101 101 101', O: '010 101 101 101 010', P: '110 101 110 100 100',
  Q: '010 101 101 110 011', R: '110 101 110 101 101', S: '011 100 010 001 110', T: '111 010 010 010 010',
  U: '101 101 101 101 111', V: '101 101 101 101 010', W: '101 101 101 111 101', X: '101 101 010 101 101',
  Y: '101 101 010 010 010', Z: '111 001 010 100 111', ' ': '000 000 000 000 000',
}).map(([k, v]) => [k, v.split(' ')]));
/** Nom court en majuscules sans accents : « Valka l'Embrasée » → VALKA, « Sœur Alba » → SOEUR ALBA. */
const nomCourt = (nom) => nom.split(/,| l'| le | la /)[0].replace(/œ/g, 'oe').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z ]/g, '').slice(0, 10);
const ETOILE = ['00100', '01110', '11111', '01110', '01010'];

// Images du personnage seul, gardées en mémoire (elles ne dépendent que du personnage).
const cache = new Map();
function sprites(p) {
  if (!cache.has(p.id)) cache.set(p.id, Array.from({ length: IMAGES }, (_, f) => calque(p, SPRITE, f, p.rarete)));
  return cache.get(p.id);
}

function carte(B, W, ox, oy, x, f) {
  const p = x.perso, el = EL[p.element], cadre = rampe(CADRES[p.rarete]), aura = hex(el.aura);
  const [f0, f1] = el.fond.map(hex);
  const set = (px, py, c) => { if (c && px >= 0 && py >= 0 && px < CW && py < CH) B[(oy + py) * W + ox + px] = c; };
  // Fond : dégradé de l'élément, halo derrière le personnage (SR, SSR)
  for (let y = 2; y < CH - 2; y++) for (let X = 2; X < CW - 2; X++) {
    let c = mix(f0, f1, (y - 2) / 40);
    if (p.rarete !== 'R' && y < 42) c = mix(c, aura, Math.max(0, 1 - Math.hypot(X - CW / 2, (y - 20) * 1.1) / 18) * (p.rarete === 'SSR' ? 0.5 : 0.3));
    if (p.rarete === 'SSR' && y < 42) { // rayons qui tournent
      const a = Math.atan2(y - 20, X - CW / 2) + (f / IMAGES) * (Math.PI / 4);
      if (Math.floor(((a + Math.PI * 4) % (Math.PI * 2)) / (Math.PI / 6)) % 2 === 0) c = mix(c, hex(el.clair), 0.12);
    }
    if (y >= 42) c = mix(cadre.o, NOIR, 0.35); // bandeau du bas
    set(X, y, c);
  }
  // Ombre au sol et personnage
  for (let X = 8; X < CW - 8; X++) for (let y = 38; y < 42; y++) if (((X - CW / 2) / 9) ** 2 + ((y - 40.5) / 1.6) ** 2 < 1) set(X, y, mix(B[(oy + y) * W + ox + X], NOIR, 0.5));
  const S = sprites(p)[f];
  for (let y = 0; y < SPRITE.N; y++) for (let X = 0; X < SPRITE.N; X++) if (y + 2 < 42) set(X + 2, y + 2, S[y * SPRITE.N + X]);
  // Scintillements (SSR)
  if (p.rarete === 'SSR') {
    const r = hasard(graine(p.id));
    for (let i = 0; i < 5; i++) {
      const sx = 4 + Math.floor(r() * (CW - 8)), sy = 4 + Math.floor(r() * 34), k = Math.sin((f / IMAGES) * Math.PI * 2 + i * 1.7);
      if (k < 0.3) continue;
      const c = rampe(el.part).h;
      set(sx, sy, BLANC);
      if (k > 0.7) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) set(sx + dx, sy + dy, c);
    }
  }
  // Cadre
  for (let i = 0; i < CW; i++) { set(i, 0, cadre.o); set(i, 1, cadre.l); set(i, CH - 1, cadre.o); set(i, CH - 2, cadre.s); }
  for (let i = 0; i < CH; i++) { set(0, i, cadre.o); set(1, i, cadre.l); set(CW - 1, i, cadre.o); set(CW - 2, i, cadre.s); }
  for (let i = 2; i < CW - 2; i++) set(i, 42, cadre.b);
  if (p.rarete === 'SSR') { // éclat qui fait le tour du cadre
    const per = 2 * (CW + CH - 2), k = Math.floor((f / IMAGES) * per);
    const [gx, gy] = k < CW ? [k, 1] : k < CW + CH - 1 ? [CW - 2, k - CW] : k < 2 * CW + CH - 2 ? [CW - 1 - (k - CW - CH + 1), CH - 2] : [1, CH - 1 - (k - 2 * CW - CH + 2)];
    for (const [dx, dy, c] of [[0, 0, BLANC], [1, 0, cadre.h], [-1, 0, cadre.h], [0, 1, cadre.h], [0, -1, cadre.h]]) set(gx + dx, gy + dy, c);
  }
  // Pastille d'élément (losange) en haut à gauche
  const pe = rampe(el.aura);
  for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
    const d = Math.abs(dx) + Math.abs(dy);
    if (d <= 3) set(6 + dx, 6 + dy, d === 3 ? NOIR : dx + dy < -1 ? pe.h : dx + dy > 1 ? pe.s : pe.b);
  }
  // Étoiles (après le tirage) et rareté
  const nbEtoiles = x.cristaux ? ECO.etoilesMax : x.etoiles ?? 1, or = rampe('#ffd84a'), vide = mix(cadre.o, NOIR, 0.1);
  const x0 = Math.floor((CW - (5 * 5 + 4)) / 2);
  for (let s = 0; s < 5; s++) ETOILE.forEach((l, j) => [...l].forEach((b, i) => { if (b === '1') set(x0 + s * 6 + i, 44 + j, s < nbEtoiles ? (j < 2 ? or.h : or.b) : vide); }));
  const nom = nomCourt(p.nom);
  texte(set, nom, Math.floor((CW - (nom.length * 4 - 1)) / 2), 51, p.rarete === 'R' ? mix(cadre.h, BLANC, 0.4) : cadre.h);
  // Bandeau : nouveau, éveil ou déjà au maximum
  const [mot, fondB] = x.nouveau ? ['NEW', '#e0303a'] : x.cristaux ? ['MAX', '#2a9ad8'] : ['UP', '#2fae4f'];
  const larg = mot.length * 4 + 3, bx = CW - 3 - larg, by = 3, rb = rampe(fondB);
  for (let y = 0; y < 7; y++) for (let X = 0; X < larg; X++) {
    const bord = X === 0 || y === 0 || X === larg - 1 || y === 6;
    if ((X === 0 || X === larg - 1) && (y === 0 || y === 6)) continue;
    set(bx + X, by + y, bord ? rb.o : y < 3 ? rb.l : rb.b);
  }
  texte(set, mot, bx + 2, by + 1, BLANC);
}

function texte(set, mot, x, y, c) {
  [...mot].forEach((ch, n) => LETTRES[ch]?.forEach((l, j) => [...l].forEach((b, i) => { if (b === '1') set(x + n * 4 + i, y + j, c); })));
}

/** GIF de la planche pour un résultat d'invocation (liste de { perso, nouveau, etoiles, cristaux }). */
export function plancheInvocation(res) {
  const lignes = Math.ceil(res.length / COLS), cols = Math.min(COLS, res.length);
  const W = PAD * 2 + cols * CW + (cols - 1) * GAP, H = PAD * 2 + lignes * CH + (lignes - 1) * GAP;
  const haut = hex('#140c24'), bas = hex('#2a1a44'), etoile = hex('#5a4a80');
  const r = hasard(42), points = Array.from({ length: 40 }, () => [Math.floor(r() * W), Math.floor(r() * H), r()]);
  const images = Array.from({ length: IMAGES }, (_, f) => {
    const B = Array.from({ length: W * H }, (_, i) => mix(haut, bas, Math.floor(i / W) / H));
    for (const [x, y, ph] of points) if (Math.sin((f / IMAGES) * Math.PI * 2 + ph * 6) > 0.2) B[y * W + x] = etoile;
    res.forEach((x, i) => carte(B, W, PAD + (i % COLS) * (CW + GAP), PAD + Math.floor(i / COLS) * (CH + GAP), x, f));
    return B;
  });
  return gif(images, W, H, ECHELLE, DELAI);
}
