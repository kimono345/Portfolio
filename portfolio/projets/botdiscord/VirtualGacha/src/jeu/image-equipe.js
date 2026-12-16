// Image de l'équipe (/equipe) : les 4 cartes avec leurs stats, dans l'ordre des boutons de place. La place choisie est entourée d'or.
import { png, hex, mix, rampe } from './dessin.js';
import { CADRES, LETTRES, carteSeule } from './planche.js';
import { statsDe } from './battle.js';
import { personnage } from './personnages.js';

const CW = 144, CH = 234, GAP = 16, MARGE = 14, PAD = 12, TITRE = 34, PH = 92; // carte, écarts, panneau de stats
const ZW = PAD * 2 + CW * 4 + GAP * 3, ZH = TITRE + CH + 8 + PH + PAD;
const W = MARGE * 2 + ZW, H = MARGE * 2 + ZH;
const [NOIR, BLANC, OR, SOMBRE, GRIS] = ['#0b0714', '#ffffff', '#ffd84a', '#17112a', '#8d84a8'].map(hex);
const ZONE = { titre: 'EQUIPE', couleur: hex('#5cb4f0'), fond: hex('#162a4a') };
const ROLE = { dps: ['DPS', '#f08a5c'], debuffer: ['DEBUFF', '#c08cff'], controller: ['CONTROL', '#7fb2e8'], support: ['SUPPORT', '#ffd06a'], healer: ['HEALER', '#7df08a'] };
const ICONES = { // 7 × 7
  pv: ['0110110', '1111111', '1111111', '1111111', '0111110', '0011100', '0001000'],
  atk: ['0000011', '0000111', '0001110', '1011100', '0111000', '0110000', '1001000'],
  def: ['1111111', '1111111', '1111111', '1111111', '0111110', '0011100', '0001000'],
  vit: ['0001110', '0011100', '0111000', '1111111', '0001110', '0011100', '0111000'],
  crit: ['0011100', '0100010', '1001001', '1011101', '1001001', '0100010', '0011100'],
};
const COULEURS = { pv: '#ff6a6a', atk: '#ffb04a', def: '#6ab8ff', vit: '#7df0c0', crit: '#ff8ad0' };

const buf = Buffer.alloc(W * H * 3);
const pixel = (x, y, c) => { if (x < 0 || y < 0 || x >= W || y >= H) return; const i = (y * W + x) * 3; buf[i] = c[0]; buf[i + 1] = c[1]; buf[i + 2] = c[2]; };
const rect = (x, y, w, h, c) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) pixel(x + i, y + j, c); };
/** Rectangle aux coins coupés. */
const bloc = (x, y, w, h, c, k = 2) => { for (let j = 0; j < h; j++) { const r = Math.max(0, k - Math.min(j, h - 1 - j)); rect(x + r, y + j, w - 2 * r, 1, c); } };
const motif = (grille, x, y, z, c) => grille.forEach((l, j) => [...l].forEach((b, i) => { if (b === '1') rect(x + i * z, y + j * z, z, z, c); }));
const largeur = (mot, z) => (mot.length * 4 - 1) * z;
function texte(mot, x, y, z, c) {
  for (const [d, coul] of [[1, NOIR], [0, c]]) [...mot].forEach((ch, n) => LETTRES[ch]?.forEach((l, j) => [...l].forEach((b, i) => {
    if (b === '1') rect(x + (n * 4 + i) * z - d, y + j * z - d, z + 2 * d, z + 2 * d, coul);
  })));
}

let fond = null;
/** Fond fixe : mur sombre, zone encadrée avec son titre. */
function decor() {
  if (fond) return fond;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const rang = Math.floor(y / 24), joint = y % 24 < 2 || (x + (rang % 2) * 24) % 48 < 2;
    pixel(x, y, mix(joint ? hex('#120c20') : hex('#231a38'), NOIR, y / H * 0.5));
  }
  {
    const z = ZONE, x = MARGE, y = MARGE;
    bloc(x - 2, y - 2, ZW + 4, ZH + 4, NOIR, 6);
    bloc(x, y, ZW, ZH, mix(z.couleur, NOIR, 0.35), 5);
    for (let j = 2; j < ZH - 2; j++) rect(x + 2 + Math.max(0, 4 - Math.min(j - 2, ZH - 3 - j)), y + j, ZW - 4 - 2 * Math.max(0, 4 - Math.min(j - 2, ZH - 3 - j)), 1, mix(z.fond, SOMBRE, j / ZH));
    const l = largeur(z.titre, 3), tx = Math.round(x + (ZW - l) / 2);
    texte(z.titre, tx, y + 11, 3, z.couleur);
    for (const [a, b] of [[x + 14, tx - 12], [tx + l + 12, x + ZW - 14]]) rect(a, y + 17, b - a, 2, mix(z.couleur, NOIR, 0.4));
  }
  return (fond = Buffer.from(buf));
}

function panneau(r, p, x, y) {
  const s = statsDe({ def: p, level: r.level, stars: r.stars }), cadre = rampe(CADRES[p.rarete]);
  bloc(x, y, CW, PH, NOIR, 3); bloc(x + 1, y + 1, CW - 2, PH - 2, cadre.b, 3); bloc(x + 3, y + 3, CW - 6, PH - 6, SOMBRE, 2);
  rect(x + 3, y + 5, CW - 6, 16, mix(cadre.s, SOMBRE, 0.45));
  const [role, teinte] = ROLE[p.role];
  texte(`NIV ${r.level}`, x + 8, y + 8, 2, OR);
  texte(role, x + CW - 8 - largeur(role, 2), y + 8, 2, hex(teinte));
  const stat = (cle, val, sx, sy) => { motif(ICONES[cle], sx + 1, sy + 1, 2, NOIR); motif(ICONES[cle], sx, sy, 2, hex(COULEURS[cle])); texte(String(val), sx + 19, sy, 3, BLANC); };
  stat('pv', Math.round(s.pv), x + 9, y + 26);
  stat('atk', Math.round(s.atk), x + 9, y + 47); stat('def', Math.round(s.def), x + 77, y + 47);
  stat('vit', Math.round(s.vit), x + 9, y + 68); stat('crit', `${Math.round(s.crit)}%`, x + 77, y + 68);
}

/** lignes : 4 exemplaires possédés (null = place vide), dans l'ordre des places ; choisie : place à entourer. */
export function imageEquipe(lignes, choisie = -1) {
  decor().copy(buf);
  lignes.forEach((r, i) => {
    const x = MARGE + PAD + i * (CW + GAP), y = MARGE + TITRE;
    if (i === choisie) [[6, 0.3], [4, 0.65], [2, 1]].forEach(([d, k]) => bloc(x - d, y + 10 - d, CW + 2 * d, CH + PH - 2 + 2 * d, mix(ZONE.fond, OR, k), 4));
    if (i === choisie) bloc(x, y + 10, CW, CH + PH - 2, SOMBRE, 3);
    const p = r && personnage(r.character_id);
    if (!p) { // place vide : cadre en pointillés et « + »
      for (let a = 0; a < CW; a++) if (a % 16 < 10) { rect(x + a, y + 20, 1, 3, GRIS); rect(x + a, y + CH + PH, 1, 3, GRIS); }
      for (let b = 20; b < CH + PH; b++) if (b % 16 < 10) { rect(x, y + b, 3, 1, GRIS); rect(x + CW - 3, y + b, 3, 1, GRIS); }
      rect(x + CW / 2 - 4, y + 140, 8, 40, GRIS); rect(x + CW / 2 - 20, y + 156, 40, 8, GRIS);
      texte('VIDE', Math.round(x + (CW - largeur('VIDE', 3)) / 2), y + 200, 3, GRIS);
      return;
    }
    const c = carteSeule(p, r.stars);
    for (let b = 0; b < CH; b++) for (let a = 0; a < CW; a++) { const px = c.pixels[(b + c.marge) * c.w + a + c.marge]; if (px) pixel(x + a, y + b, px); }
    panneau(r, p, x, y + CH + 8);
  });
  return png(W, H, buf);
}
