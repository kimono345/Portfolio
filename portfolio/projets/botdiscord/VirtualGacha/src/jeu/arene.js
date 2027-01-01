// Arène d'un combat en cours : image PNG fixe, ennemis en haut et équipe du joueur en bas.
// Chaque camp est sur une seule ligne. Dessinée à la taille finale dans un tampon RVB.
import { png, hex, mix, rampe, EL } from './dessin.js';
import { CADRES, LETTRES, ICONES, nomCourt, portraitCarte } from './planche.js';
import { REGLES } from './battle.js';

const ART = 120, B = 5, CW = ART + 2 * B, CH = 177, GAP = 20, MARGE = 24, HAUT = 18;
export const W = MARGE * 2 + 4 * CW + 3 * GAP, RANG = HAUT + CH, H = RANG * 2 + 48, CARTE = { w: CW, h: CH, art: B + ART / 2 };
const NOIR = hex('#0b0714'), BLANC = hex('#ffffff');
const COL = {
  vie: ['#4ade5b', '#1f8f3a'], vieMoyenne: ['#f5c542', '#b07a14'], vieBasse: ['#f2554a', '#9c1f24'], energie: ['#5cc8ff', '#1f6fc0'],
  pleine: ['#fff1a0', '#f2b640'], tour: ['#f3ecff', '#b79cff'], bouclier: '#dff3ff', degats: '#ff6a5c', crit: '#ffd84a', soin: '#7df08a', or: '#ffd84a',
};

// Étiquettes d'état : type d'effet → [texte, couleur]
const ETATS = {
  provoc: ['PROV', '#d8902a'], brulure: ['FEU', '#e2571e'], atkMoins: ['ATK-', '#b03040'], defMoins: ['DEF-', '#b03040'], lent: ['VIT-', '#b03040'], vitPlus: ['VIT+', '#2f8f4a'],
  antisoin: ['SOIN-', '#8a2f8a'], atkPlus: ['ATK+', '#2f8f4a'], defPlus: ['DEF+', '#2f8f4a'], critPlus: ['CRIT+', '#2f8f4a'], regen: ['REGEN', '#2f8f4a'], pvPlus: ['PV+', '#2f8f4a'],
  fragile: ['FRAGILE', '#b03040'], reduc: ['GARDE', '#3a6ab0'], renvoi: ['RENVOI', '#6a4ac0'], braise: ['BRAISE', '#e2571e'],
  immortel: ['IMMORTEL', '#c8901c'], immunite: ['IMMUNE', '#2f8f4a'], cauchemar: ['CAUCHEMAR', '#6a2a8a'], silence: ['SILENCE', '#8a6a10'], noyade: ['NOYADE', '#0f5a7a'], camouflage: ['BRUME', '#3a7ab0'],
};

const bruit = (a, b) => { let n = Math.imul(a, 374761393) + Math.imul(b, 668265263) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };

const ecrirePixel = (buf, x, y, c) => {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 3; buf[i] = c[0]; buf[i + 1] = c[1]; buf[i + 2] = c[2];
};
export const rect = (buf, x, y, w, h, c) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) ecrirePixel(buf, x + i, y + j, c); };
export const largeur = (mot, z) => (mot.length * 4 - 1) * z;

/** Texte centré en cx (police 3×5 agrandie z fois), avec contour noir. */
export function texte(buf, mot, cx, y, z, c, contour = 1) {
  const x0 = Math.round(cx - largeur(mot, z) / 2);
  const passe = (d, coul) => [...mot].forEach((ch, n) => LETTRES[ch]?.forEach((l, j) => [...l].forEach((b, i) => {
    if (b === '1') rect(buf, x0 + (n * 4 + i) * z - d, y + j * z - d, z + 2 * d, z + 2 * d, coul);
  })));
  if (contour) passe(contour, NOIR);
  passe(0, c);
}

// Sol de l'arène : dalles en quinconce, reflet rouge côté ennemi et bleu côté joueur, ligne de lumière au centre. Gardé en mémoire.
let fond = null;
export function decor() {
  if (fond) return fond;
  fond = Buffer.alloc(W * H * 3);
  const [s0, s1, joint, rouge, bleu] = ['#2b2440', '#3a3154', '#1a1428', '#7a2438', '#22508a'].map(hex), cote = 3, dw = 18, dh = 10;
  for (let y = 0; y < H; y += cote) for (let x = 0; x < W; x += cote) {
    const u = x / cote, v = y / cote, rang = Math.floor(v / dh), uu = u + (rang % 2) * (dw / 2), dalle = Math.floor(uu / dw);
    let c = mix(s0, s1, bruit(dalle, rang));
    if (v % dh === 0 || Math.floor(uu) % dw === 0) c = joint;
    else if (v % dh === 1) c = mix(c, BLANC, 0.06);
    else if (bruit(u, v) < 0.05) c = mix(c, joint, 0.5);
    const d = (y - H / 2) / (H / 2);
    c = mix(c, d < 0 ? rouge : bleu, Math.min(0.38, Math.abs(d) * 0.42));
    const lueur = Math.max(0, 1 - Math.abs(y - H / 2) / 16);
    c = mix(c, hex('#f2d8a0'), lueur * 0.35);
    c = mix(c, NOIR, Math.min(0.5, Math.max(0, Math.hypot((x - W / 2) / (W / 2), d) - 0.75) * 0.9));
    rect(fond, x, y, cote, cote, c);
  }
  return fond;
}

function barre(buf, x, y, w, h, part, [clair, fonce], bouclier = 0) {
  rect(buf, x, y, w, h, NOIR);
  const n = Math.round((w - 2) * Math.max(0, Math.min(1, part)));
  rect(buf, x + 1, y + 1, w - 2, h - 2, hex('#2a2338'));
  if (n > 0) { rect(buf, x + 1, y + 1, n, h - 2, hex(fonce)); rect(buf, x + 1, y + 1, n, Math.ceil((h - 2) / 2), hex(clair)); }
  if (bouclier > 0) rect(buf, x + 1, y + 1, Math.max(2, Math.round((w - 2) * Math.min(1, bouclier))), 3, hex(COL.bouclier));
}

/** Jauge de tour d'une carte : place de son intérieur, par rapport au coin de la carte. */
export const JAUGE = { x: B + 2, y: B + ART + 41, w: ART - 4, h: 5, pleine: COL.tour };

export function carte(buf, u, x, y, { jauge = null, actif = false, degats = 0, soins = 0, crit = false }) {
  const ko = u.pv <= 0, cadre = rampe(CADRES[u.def.rarete]), gris = (c) => { const g = Math.round((c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11) * 0.45); return [g, g, Math.round(g * 1.15)]; };
  const cx = x + CW / 2;
  // Ombre, halo doré du personnage qui joue, cadre
  rect(buf, x + 4, y + 5, CW, CH, mix(NOIR, hex('#2b2440'), 0.25));
  if (actif) [[6, 0.35], [4, 0.7], [2, 1]].forEach(([d, k]) => rect(buf, x - d, y - d, CW + 2 * d, CH + 2 * d, mix(hex('#5a3a10'), hex(COL.or), k)));
  rect(buf, x, y, CW, CH, NOIR);
  const bords = ko ? ['#4a4656', '#35313f'].map(hex) : [cadre.l, cadre.b];
  rect(buf, x + 1, y + 1, CW - 2, CH - 2, bords[0]);
  rect(buf, x + 3, y + 3, CW - 4, CH - 4, bords[1]);
  rect(buf, x + 4, y + 4, CW - 8, CH - 8, hex('#17112a'));
  // Illustration
  const img = portraitCarte(u.def);
  for (let j = 0; j < ART; j++) for (let i = 0; i < ART; i++) {
    const c = img.get(i, j);
    ecrirePixel(buf, x + B + i, y + B + j, ko ? gris(c) : c);
  }
  // Élément, en haut à droite
  const ex = x + B + ART - 13, ey = y + B + 12, pe = rampe(EL[u.element].aura), ic = ICONES[u.element];
  for (let j = -11; j <= 11; j++) for (let i = -11; i <= 11; i++) {
    const d = Math.hypot(i, j);
    if (d <= 11.2) ecrirePixel(buf, ex + i, ey + j, d > 10 ? NOIR : d > 8.6 ? (ko ? bords[0] : cadre.h) : ko ? gris(pe.s) : mix(pe.b, pe.o, (j + 9) / 18));
  }
  ic.forEach((l, j) => [...l].forEach((b, i) => { if (b === '1') rect(buf, ex - 7 + i * 2, ey - 7 + j * 2, 2, 2, ko ? gris(BLANC) : BLANC); }));
  // États actifs, empilés à gauche
  if (!ko) {
    const types = [...new Set(u.effets.filter((e) => e.fin > u.n).map((e) => e.type))].filter((k) => ETATS[k]).map((k) => ETATS[k]);
    if (u.c.etourdi > 0) types.unshift(['ETOURDI', '#8a6a10']);
    if (u.c.fracture) types.unshift([`FRACTURE ${u.c.fracture}`, '#7a2fa8']);
    if (u.c.analyse) types.unshift([`ANALYSE ${u.c.analyse}`, '#5a3ab0']);
    if (u.c.posture) types.unshift([u.c.harmonie ? 'HARMONIE' : ['', 'OFFENSE', 'DEFENSE', 'SOUTIEN'][u.c.posture], u.c.harmonie ? '#b8892a' : ['', '#b03a2a', '#1f6fc0', '#2f8f4a'][u.c.posture]]);
    if (u.c.rage) types.unshift([`RAGE ${u.c.rage}`, '#a8442a']);
    if (u.c.ourse) types.unshift(['OURSE', '#6b4a2a']);
    if (u.c.sang >= 0.01) types.unshift([`SANG ${Math.floor(u.c.sang * 100)}`, '#8f1f2a']);
    if (u.c.dragon) types.unshift(['DRAGON', '#c0392b']);
    if (u.c.elan && u.pv > 0) types.unshift([`VIT+${u.c.elan}`, '#2f8f4a']);
    if (u.c.cartes && u.pv > 0) types.unshift([`CARTE ${u.c.cartes}`, '#1f4fb0']);
    if (u.c.ombres) types.unshift([`OMBRE ${u.c.ombres}`, '#6a3ab0']);
    if (u.c.queues) types.unshift([`QUEUE ${u.c.queues}`, '#3f8f3a']);
    if (u.c.tourment >= 1) types.unshift([`GLAS ${Math.floor(u.c.tourment)}`, '#8a1f2a']);
    if (u.c.flux) types.unshift([`FLUX ${u.c.flux}`, '#2a8fa0']);
    if (u.c.sauvegarde) types.unshift([`SAUVE ${u.c.sauvegarde}`, '#5a3ab0']);
    if (u.c.double) types.unshift(['DOUBLE', '#1f8fb0']);
    if (u.c.maree) types.unshift([`MAREE ${u.c.maree}`, '#1f6fc0']);
    if (u.c.songe) types.unshift([`SONGE ${u.c.songe}`, '#b8892a']);
    if (u.c.venin) types.unshift([`VENIN ${u.c.venin}`, '#7a2fa8']);
    if (u.c.serment) types.unshift(['SERMENT', '#b8892a']);
    if (u.c.dette >= 0.01) types.unshift([`DETTE ${Math.min(100, Math.floor(u.c.dette / 0.015))} %`, '#2f8f4a']);
    if (u.c.faute) types.unshift([`FAUTE ${u.c.faute}`, '#a86a10']);
    if (u.c.givre) types.unshift([u.c.gel ? 'GELE' : `GIVRE ${u.c.givre}`, '#2f8fc8']);
    [...new Map(types.map((t) => [t[0], t])).values()].slice(0, 5).forEach(([mot, coul], k) => {
      const w = largeur(mot, 2) + 6, px = x + B + 2, py = y + B + 2 + k * 16;
      rect(buf, px, py, w, 15, NOIR); rect(buf, px + 1, py + 1, w - 2, 13, hex(coul));
      texte(buf, mot, px + w / 2, py + 3, 2, BLANC, 0);
    });
  }
  // Nom, vie (avec les boucliers), énergie et jauge de tour
  texte(buf, nomCourt(u.nom), cx, y + B + ART + 4, 2, ko ? hex('#7a7488') : BLANC);
  const part = u.pv / u.pvMax, bouclier = u.boucliers.filter((b) => b.fin > u.n).reduce((a, b) => a + b.montant, 0) / u.pvMax;
  barre(buf, x + B + 1, y + B + ART + 18, ART - 2, 11, part, part > 0.5 ? COL.vie : part > 0.25 ? COL.vieMoyenne : COL.vieBasse, ko ? 0 : bouclier);
  barre(buf, x + B + 1, y + B + ART + 31, ART - 2, 6, ko ? 0 : u.energie / REGLES.energieMax, u.energie >= REGLES.energieMax ? COL.pleine : COL.energie);
  barre(buf, x + JAUGE.x - 1, y + JAUGE.y - 1, JAUGE.w + 2, JAUGE.h + 2, ko || jauge === null ? 0 : jauge / REGLES.jauge, COL.tour);
  // Dégâts et soins depuis la dernière image, ou K.O.
  const bas = y + B + ART;
  if (ko) texte(buf, 'K.O.', cx, y + B + 50, 5, hex('#ff5a5a'), 3);
  else {
    if (degats) texte(buf, `-${degats}${crit ? '!' : ''}`, cx, bas - 28, 4, hex(crit ? COL.crit : COL.degats), 2);
    if (soins) texte(buf, `+${soins}`, cx, bas - (degats ? 50 : 28), degats ? 3 : 4, hex(COL.soin), 2);
  }
  // Flèche au-dessus du personnage qui joue
  if (actif) for (let k = 0; k < 8; k++) { rect(buf, cx - 9 + k, y - 17 + k, 18 - 2 * k, 1, hex(COL.or)); }
}

/** Coin haut gauche de la carte d'une unité. */
export function place(u) {
  return [MARGE + u.pos * (CW + GAP), u.camp === 'B' ? HAUT : H - RANG];
}

/**
 * Image de l'arène. unites : celles du moteur ; actif : uid du personnage qui joue (ou null) ;
 * evts : dégâts et soins depuis la dernière image.
 */
export function imageArene({ unites, actif = null, evts = [] }) {
  const buf = Buffer.from(decor());
  for (const u of unites) {
    const [x, y] = place(u);
    const miens = evts.filter((e) => e.uid === u.uid);
    const total = (soin) => miens.filter((e) => !!e.soin === soin).reduce((a, e) => a + e.n, 0);
    carte(buf, u, x, y, { jauge: u.jauge, actif: u.uid === actif, degats: total(false), soins: total(true), crit: miens.some((e) => e.crit) });
  }
  return png(W, H, buf);
}
