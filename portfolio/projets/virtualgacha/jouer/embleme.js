// Emblème de l'entraînement, dessiné pixel par pixel : deux épées croisées devant un blason hexagonal.
export const COTE = 80;
const C = (COTE - 1) / 2, NOIR = '#05070f';
const LAMES = [
  { sens: 1, clair: '#ffd0ea', vif: '#ff6cb8', moyen: '#e0338c', ombre: '#8a1a62' },
  { sens: -1, clair: '#d6f6ff', vif: '#58c8ff', moyen: '#2f7df0', ombre: '#1c3f9e' },
];
/** Couleur de l'épée à cet endroit, null en dehors. a : le long de l'épée (la pointe est en haut), b : en travers. */
function epee(a, b, c) {
  const l = Math.abs(b);
  if (a >= -20 && a <= 76 && l <= 6 && l <= (76 - a) / 2) return l <= 1 && a < 56 ? c.ombre : b < 0 ? (l >= 5 ? c.clair : c.vif) : l >= 5 ? c.ombre : c.moyen;
  if (Math.abs(a + 25) + l <= 6) return a + 25 + l > 2 ? '#1fa8c8' : b < 0 ? '#e8ffff' : '#46e6ff';
  const courbe = a + 25 - (l > 10 ? (l - 10) * 0.9 : 0);
  if (l <= 17 && Math.abs(courbe) <= 4) return courbe > 2 ? '#fff0a8' : courbe > -2 ? '#ffc93d' : '#b8701c';
  if (a < -29 && a >= -46 && l <= 4) return ((a + b * 0.5 + 200) % 8) < 3 ? '#8a5a34' : b < 0 ? '#5a3524' : '#3a2018';
  if (Math.abs(a + 51) + l <= 8) return b < -1 ? '#fff0a8' : a + 51 > -3 ? '#ffc93d' : '#b8701c';
  return null;
}
/** Le blason : un bord de néon, un fond bleu nuit et des rayons qui partent du centre. */
function blason(x, y) {
  const r = Math.max(Math.abs(x), Math.abs(x) / 2 + Math.abs(y) * 0.866), haut = y < 0;
  if (r > 31) return null;
  if (r > 29.6) return NOIR;
  if (r > 26.4) return r > 28.4 ? (haut ? '#d6ffff' : '#2aa9d6') : haut ? '#46e6ff' : '#1b6fae';
  if (r > 24.8) return NOIR;
  if (r > 23.4) return '#3b4fa8';
  const rayon = Math.floor(((Math.atan2(y, x) + Math.PI) / Math.PI) * 8 + 0.5) % 2, trame = (Math.round(x + C) + Math.round(y + C)) % 2;
  return r + trame * 4 < 13 ? (rayon ? '#5a45c8' : '#4433a0') : r + trame * 4 < 20 ? (rayon ? '#33318a' : '#262a70') : rayon ? '#20265e' : '#161b46';
}
/** Tableau de COTE × COTE couleurs, null pour un pixel vide. */
export function pixels() {
  const vide = () => Array(COTE * COTE).fill(null), g = vide();
  const poser = (f, contour) => {
    const n = vide();
    for (let y = 0; y < COTE; y++) for (let x = 0; x < COTE; x++) n[y * COTE + x] = f(x - C, y - C);
    for (let y = 0; y < COTE; y++) for (let x = 0; x < COTE; x++) {
      const i = y * COTE + x;
      if (n[i]) g[i] = n[i];
      else if (contour && [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]].some(([u, v]) => x + u >= 0 && x + u < COTE && n[(y + v) * COTE + x + u])) g[i] = NOIR;
    }
  };
  poser(blason);
  for (const c of LAMES) poser((x, y) => epee(Math.round(x * c.sens - y), Math.round(x * c.sens + y) * c.sens, c), true);
  // L'éclat, là où les lames se croisent
  poser((x, y) => { const u = Math.abs(x), v = Math.abs(y), d = Math.min(u, v) * 3.2 + Math.max(u, v); return d < 6 ? '#ffffff' : d < 10 ? '#fff6c0' : d < 13 ? '#ffd23d' : null; });
  return g;
}
let image = null;
/** L'emblème en image, dessiné une seule fois. */
export function embleme() {
  if (image) return image;
  const t = document.createElement('canvas'); t.width = t.height = COTE;
  const d = t.getContext('2d');
  pixels().forEach((c, i) => { if (c) { d.fillStyle = c; d.fillRect(i % COTE, Math.floor(i / COTE), 1, 1); } });
  return (image = t.toDataURL());
}
