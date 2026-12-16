// Moteur de dessin des personnages : pixel art « chibi » en pied (grosse tête, petit corps).
//   R / SR : 42×42 (×7 = 294 px), respiration en 4 images. SR : halo, motif, cadre serti.
//   SSR    : 64×64 (×5 = 320 px), personnage ×1,5 plus détaillé, scène animée en 16 images, cadre doré.
// Le dessin se fait dans un repère « modèle » (pieds en (0, 0), tête vers y = -30) agrandi d'un facteur k :
// la même description sert aux portraits (scripts/portraits.mjs) et aux cartes de l'invocation x10 (planche.js).
// Sans dépendance (encodeurs PNG et GIF inclus).
import { deflateSync, inflateSync } from 'node:zlib';

export const FORMAT = {
  R: { N: 42, E: 7, k: 1, sol: 39, images: 4, delai: 24 },
  SR: { N: 42, E: 7, k: 1, sol: 39, images: 4, delai: 24 },
  SSR: { N: 64, E: 5, k: 1.5, sol: 58, images: 16, delai: 7 },
};

// ═════════════════════════════ Couleurs
export const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
export const borne = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * borne(t)));
const NOIR = hex('#0b0714'), BLANC = hex('#ffffff');
function versHsl([r, g, b]) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min, s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}
function depuisHsl(h, s, l) {
  const k = (n) => (n + h / 30) % 12, a = s * Math.min(l, 1 - l);
  const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1));
  return [f(0), f(8), f(4)].map((v) => Math.round(v * 255));
}
/** Rampe de tons à teinte décalée : ombres vers le violet, lumières vers le jaune. */
const RAMPES = new Map();
export function rampe(base) {
  if (RAMPES.has(base)) return RAMPES.get(base);
  const [h, s, l] = versHsl(hex(base));
  const vers = (cible, k) => Math.max(-16, Math.min(16, (((cible - h + 540) % 360) - 180) * k)); // décalage borné
  // Couleurs peu saturées (blancs, gris) : décalage de teinte et de saturation réduit, sinon les ombres virent au rouge.
  const kS = borne(s / 0.45, 0.15, 1);
  const ton = (dh, ds, dl) => depuisHsl((h + dh * kS + 360) % 360, borne(s + (ds > 0 ? ds * kS : ds)), borne(l + dl, 0.03, 0.97));
  const r = {
    o: ton(vers(255, 0.35), 0.1, -0.5), d: ton(vers(255, 0.25), 0.08, -0.3), s: ton(vers(255, 0.12), 0.04, -0.15),
    b: hex(base), l: ton(vers(55, 0.08), -0.02, 0.1), h: ton(vers(55, 0.15), -0.08, 0.21),
  };
  RAMPES.set(base, r);
  return r;
}
/** Rampe de peau : ombres douces (rose-brun), sans saturation criarde. */
function rampePeau(base) {
  const cle = 'peau' + base;
  if (RAMPES.has(cle)) return RAMPES.get(cle);
  const b = hex(base);
  const r = { h: mix(b, [255, 250, 240], 0.45), l: mix(b, [255, 242, 228], 0.22), b, s: mix(b, [168, 98, 108], 0.32), d: mix(b, [112, 58, 78], 0.5), o: mix(b, [58, 30, 48], 0.7) };
  RAMPES.set(cle, r);
  return r;
}
/** Ton d'une rampe selon t (0 = éclairé, 1 = ombre) : aplats francs, sans tramage. */
export const ton = (r, t) => (t < 0.1 ? r.h : t < 0.3 ? r.l : t < 0.62 ? r.b : t < 0.86 ? r.s : r.d);
/** Volume d'une forme ronde éclairée en haut à gauche. */
const vol = (cx, cy, rx, ry, biais = 0) => (x, y) => borne(0.42 + 0.45 * ((x - cx) / rx) + 0.3 * ((y - cy) / ry) + biais);
const plat = (t) => () => t;

// ═════════════════════════════ Formes (repère modèle)
const ell = (cx, cy, rx, ry) => (x, y) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1;
const rect = (x0, y0, x1, y1) => (x, y) => x >= x0 && x <= x1 && y >= y0 && y <= y1;
function poly(pts) {
  return (x, y) => {
    let d = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [xi, yi] = pts[i], [xj, yj] = pts[j];
      if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) d = !d;
    }
    return d;
  };
}
const ou = (...f) => (x, y) => f.some((g) => g(x, y));
const et = (...f) => (x, y) => f.every((g) => g(x, y));
const sauf = (a, b) => (x, y) => a(x, y) && !b(x, y);
/** Trait épais entre deux points. */
const trait = (ax, ay, bx, by, e) => (x, y) => {
  const dx = bx - ax, dy = by - ay, t = borne(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy));
  return Math.hypot(x - ax - t * dx, y - ay - t * dy) <= e;
};
const miroir = (f) => (x, y) => f(-x, y) || f(x, y);

// ═════════════════════════════ Toile du personnage
class Toile {
  constructor(N, k, cx, sol) {
    Object.assign(this, { N, k, cx, sol, couche: 0 });
    this.c = new Array(N * N).fill(null); this.r = new Array(N * N).fill(null);
    this.z = new Int32Array(N * N).fill(-1); this.g = new Array(N * N).fill(null); this.tr = new Uint8Array(N * N); this.l = new Array(N * N).fill('d');
  }
  X(mx) { return Math.floor(this.cx + mx * this.k); }
  Y(my) { return Math.floor(this.sol + my * this.k); }
  /** Peint les pixels dont le centre est dans la forme. r : rampe, ou fonction (x, y) → couleur. */
  peindre(dedans, r, { t = plat(0.45), groupe = null, trait = true, ligne = 'd' } = {}) {
    const z = this.couche++, { N, k, cx, sol } = this;
    for (let Y = 0; Y < N; Y++) for (let X = 0; X < N; X++) {
      const x = (X + 0.5 - cx) / k, y = (Y + 0.5 - sol) / k;
      if (!dedans(x, y)) continue;
      const i = Y * N + X;
      this.c[i] = typeof r === 'function' ? r(x, y) : ton(r, t(x, y));
      this.r[i] = typeof r === 'function' ? null : r; this.z[i] = z; this.g[i] = groupe; this.tr[i] = trait ? 1 : 0; this.l[i] = ligne;
    }
  }
  /** Pixel direct (coordonnées de la toile). */
  px(X, Y, c) { if (X >= 0 && Y >= 0 && X < this.N && Y < this.N && c) { const i = Y * this.N + X; this.c[i] = c; this.z[i] = 1e6; this.tr[i] = 0; } }
  get(X, Y) { return X < 0 || Y < 0 || X >= this.N || Y >= this.N ? null : this.c[Y * this.N + X]; }
  /** Respiration : tout ce qui est au-dessus des hanches descend de d pixels. */
  respirer(d, yCoupe) {
    if (!d) return;
    const { N } = this, cut = this.Y(yCoupe);
    for (let Y = cut - 1; Y >= 0; Y--) for (let X = 0; X < N; X++) {
      const a = Y * N + X, b = (Y + d) * N + X;
      if (Y + d >= N || (!this.c[a] && Y + d >= cut)) continue;
      this.c[b] = this.c[a]; this.r[b] = this.r[a]; this.z[b] = this.z[a]; this.g[b] = this.g[a]; this.tr[b] = this.tr[a]; this.l[b] = this.l[a];
      if (Y < d) { this.c[a] = null; this.z[a] = -1; }
    }
    for (let Y = 0; Y < d; Y++) for (let X = 0; X < N; X++) { this.c[Y * N + X] = null; this.z[Y * N + X] = -1; }
  }
  /** Traits intérieurs : là où une pièce en recouvre une autre, la pièce du dessous s'assombrit. */
  traits() {
    const { N } = this, copie = this.c.slice();
    for (let Y = 0; Y < N; Y++) for (let X = 0; X < N; X++) {
      const i = Y * N + X;
      if (!copie[i] || !this.r[i]) continue;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const x = X + dx, y = Y + dy;
        if (x < 0 || y < 0 || x >= N || y >= N) continue;
        const j = y * N + x;
        if (copie[j] && this.tr[j] && this.z[j] > this.z[i] && this.z[j] < 1e6 && (this.g[j] === null || this.g[j] !== this.g[i])) { this.c[i] = this.r[i][this.l[i]]; break; }
      }
    }
  }
}

// ═════════════════════════════ Éléments
export const EL = {
  feu: { aura: '#ff8a3a', fond: ['#1a0707', '#5a1a10'], sol: '#3a120c', part: '#ffc061', clair: '#ffe0a0' },
  eau: { aura: '#4fc3ff', fond: ['#050f24', '#154a78'], sol: '#0a2440', part: '#c9f2ff', clair: '#d8f6ff' },
  nature: { aura: '#86e07a', fond: ['#05160b', '#1d5a30'], sol: '#0e3018', part: '#c8f59a', clair: '#e2ffc8' },
  lumiere: { aura: '#ffe27a', fond: ['#201808', '#6e5822'], sol: '#3e3012', part: '#fff6c8', clair: '#fffbe6' },
  ombre: { aura: '#b57aff', fond: ['#080412', '#33195a'], sol: '#1a0e30', part: '#e2ccff', clair: '#efe4ff' },
};
const METAL = '#aeb8c6', OR = '#e8b442', BOIS = '#8a5a32', CUIR = '#6a4128';

// ═════════════════════════════ Fiches visuelles
// coiffure : court | long | carre | queue | pique | flamme | chauve · frange : droite | meche | zigzag | aucune
// tenue : armure | robe | tunique · carrure : normal | massif | golem · expr : sourire | fier | serieux | neutre
// arme : epee | grandeEpee | lance | trident | hache | dagues | baton | sceptre | livre | orbe | lanterne | eventails | bouclier | grandBouclier
// tete : heaume | bandeau | chapeau | capuche | voile | couronne | diademe | aureole | cornes | bois | casque
const D = (o) => ({ carrure: 'normal', expr: 'neutre', sourcils: 'calme', frange: 'droite', ...o });
const DESSINS = {
  // ── R
  brannoc: D({ peau: '#e8b08a', cheveux: '#c8382a', yeux: '#7a3010', coiffure: 'pique', frange: 'zigzag', tenue: 'armure', c1: '#9a3424', c2: '#d8a848', arme: 'epee', tete: ['bandeau'], expr: 'fier', sourcils: 'colere', barbe: true }),
  pique: D({ peau: '#f4cfac', cheveux: '#2a4f7a', yeux: '#2f8fe0', coiffure: 'queue', frange: 'meche', tenue: 'tunique', c1: '#2f6a9a', c2: '#e0d8c8', arme: 'lance', expr: 'fier' }),
  gorm: D({ peau: '#9ab070', cheveux: '#4a3a24', yeux: '#2a2010', coiffure: 'chauve', frange: 'aucune', tenue: 'armure', c1: '#6a5a3a', c2: '#8a9a4a', metal: '#8a7a5a', carrure: 'massif', arme: 'bouclierBois', expr: 'serieux', sourcils: 'colere', barbe: true, crocs: true }),
  fenna: D({ peau: '#f4d4b2', cheveux: '#6a9a3a', yeux: '#3fae4f', coiffure: 'long', tenue: 'robe', c1: '#3d6b35', c2: '#d8c07a', arme: 'baton', orne: 'feuille', expr: 'sourire', sourcils: 'doux', oreilles: true }),
  lysa: D({ peau: '#f7dac0', cheveux: '#86c8f2', yeux: '#2f6fb0', coiffure: 'long', tenue: 'robe', c1: '#eef6fc', c2: '#5aa8e0', arme: 'baton', orne: 'goutte', expr: 'sourire', sourcils: 'doux', joues: true }),
  alba: D({ peau: '#f4cfac', cheveux: '#f3e3b0', yeux: '#8a6a2a', coiffure: 'carre', tenue: 'robe', c1: '#3a3448', c2: '#f4ead2', arme: 'livre', tete: ['voile'], voile: '#f4f0e6', expr: 'sourire', sourcils: 'doux' }),
  ombrelin: D({ peau: '#dcc6b4', cheveux: '#2a1f3d', yeux: '#a46aea', coiffure: 'court', frange: 'meche', tenue: 'robe', c1: '#33264d', c2: '#8a5ad0', arme: 'orbe', tete: ['capuche'], capuche: '#2a2040', expr: 'fier', sourcils: 'colere' }),
  cendrine: D({ peau: '#f4cfac', cheveux: '#5a5a64', yeux: '#ff7a2a', coiffure: 'long', frange: 'zigzag', tenue: 'robe', c1: '#8a2a1a', c2: '#f07a2a', arme: 'baton', orne: 'flamme', tete: ['chapeau'], chapeau: '#3a2420', expr: 'neutre' }),
  torrek: D({ peau: '#c88c64', cheveux: '#8a2e1a', yeux: '#3a1a08', coiffure: 'chauve', frange: 'aucune', tenue: 'armure', c1: '#8a3a22', c2: '#c8a050', carrure: 'massif', arme: 'bouclierFeu', expr: 'serieux', sourcils: 'colere', barbe: true }),
  neree: D({ peau: '#ecc8aa', cheveux: '#5ac8cf', yeux: '#1d7a8a', coiffure: 'queue', tenue: 'tunique', c1: '#2a7a8a', c2: '#e0f4f8', arme: 'eventails', expr: 'sourire', sourcils: 'doux', joues: true }),
  bruyere: D({ peau: '#e4b08a', cheveux: '#8f5c8f', yeux: '#4a7a2a', coiffure: 'pique', frange: 'meche', tenue: 'tunique', c1: '#4f7030', c2: '#a87a4a', arme: 'hache', expr: 'fier', sourcils: 'colere', echarpe: '#c05a3a' }),
  lucan: D({ peau: '#f4cfac', cheveux: '#e8bc60', yeux: '#2f6fb0', coiffure: 'court', frange: 'meche', tenue: 'armure', c1: '#ece4cc', c2: '#d8a840', arme: 'epee', expr: 'serieux', cape: '#2f5a9a' }),
  aube: D({ peau: '#f7dac0', cheveux: '#ffd9a8', yeux: '#d8902a', coiffure: 'long', tenue: 'robe', c1: '#fff6e4', c2: '#f0b860', arme: 'baton', orne: 'soleil', expr: 'sourire', sourcils: 'doux', joues: true, fleur: '#ff9ab0' }),
  nox: D({ peau: '#ccac94', cheveux: '#1c1c2a', yeux: '#d0304a', coiffure: 'pique', frange: 'zigzag', tenue: 'tunique', c1: '#24203a', c2: '#6a2a4a', arme: 'dagues', expr: 'fier', sourcils: 'colere', cicatrice: true, echarpe: '#a0203a' }),
  morgue: D({ peau: '#d4cac0', cheveux: '#46305a', yeux: '#9a6ad0', coiffure: 'long', frange: 'meche', tenue: 'robe', c1: '#2c2240', c2: '#8a7aa0', arme: 'lanterne', tete: ['capuche'], capuche: '#3a2c50', expr: 'neutre' }),
  // ── SR
  ignara: D({ peau: '#f4cfac', cheveux: '#ff6a1c', yeux: '#ffb020', coiffure: 'flamme', frange: 'zigzag', tenue: 'robe', c1: '#8a1f14', c2: '#ffb020', arme: 'baton', orne: 'flamme', expr: 'fier', sourcils: 'colere', tete: ['diademe'] }),
  varn: D({ peau: '#dca47e', cheveux: '#2b4d6e', yeux: '#2f8fe0', coiffure: 'court', tenue: 'armure', c1: '#3a6a9a', c2: '#d8dee6', carrure: 'massif', arme: 'grandBouclier', tete: ['heaume'], expr: 'serieux', cape: '#1d3a5a' }),
  sylve: D({ peau: '#f4d4b2', cheveux: '#96d890', yeux: '#3f8a3a', coiffure: 'long', tenue: 'robe', c1: '#f0f8e8', c2: '#6fbf5a', arme: 'baton', orne: 'fleur', expr: 'sourire', sourcils: 'doux', oreilles: true, fleur: '#ff8ab0' }),
  kesh: D({ peau: '#e4b08a', cheveux: '#a0dcec', yeux: '#1d6a8a', coiffure: 'pique', frange: 'meche', tenue: 'tunique', c1: '#1d4a6a', c2: '#a0dcec', arme: 'orbe', expr: 'fier', echarpe: '#e0f4ff' }),
  aurel: D({ peau: '#f4cfac', cheveux: '#f4d478', yeux: '#d8a020', coiffure: 'court', frange: 'meche', tenue: 'armure', c1: '#f0e8d0', c2: '#e8b442', arme: 'epeeLumiere', expr: 'fier', cape: '#c0302a', tete: ['diademe'] }),
  pyra: D({ peau: '#f4cfac', cheveux: '#ff9a3c', yeux: '#c0401a', coiffure: 'queue', frange: 'zigzag', tenue: 'tunique', c1: '#c0301a', c2: '#ffd070', arme: 'eventailsFeu', expr: 'sourire', sourcils: 'doux', joues: true, fleur: '#ffd070' }),
  garrak: D({ peau: '#9c6644', cheveux: '#2b1d14', yeux: '#d0401a', coiffure: 'chauve', frange: 'aucune', tenue: 'armure', c1: '#5a2a1a', c2: '#aeb8c6', carrure: 'massif', arme: 'grandeHache', expr: 'serieux', sourcils: 'colere', barbe: true, cicatrice: true }),
  maelis: D({ peau: '#f7dac0', cheveux: '#a8e0ff', yeux: '#2f8fe0', coiffure: 'long', tenue: 'robe', c1: '#eaf6ff', c2: '#4fa8e0', arme: 'baton', orne: 'goutte', expr: 'sourire', sourcils: 'doux', joues: true, tete: ['diademe'] }),
  ronce: D({ peau: '#a08a62', cheveux: '#4f7030', yeux: '#8ad040', coiffure: 'pique', frange: 'zigzag', tenue: 'armure', c1: '#5a4228', c2: '#6a9a3a', metal: '#7a5a3a', carrure: 'massif', arme: 'bouclierBois', expr: 'serieux', sourcils: 'colere', tete: ['bois'] }),
  seraphin: D({ peau: '#f7dac0', cheveux: '#fff4d0', yeux: '#4a8ad0', coiffure: 'court', frange: 'meche', tenue: 'robe', c1: '#fffaf0', c2: '#e8b442', arme: 'livre', expr: 'sourire', sourcils: 'doux', tete: ['aureole'], ailes: 'plumes' }),
  vespera: D({ peau: '#dcc8cc', cheveux: '#601f52', yeux: '#e84a8a', coiffure: 'long', frange: 'meche', tenue: 'robe', c1: '#2a1028', c2: '#b03478', arme: 'orbe', expr: 'fier', tete: ['cornes'], cape: '#1a0818', col: true }),
  kael: D({ peau: '#dcb89e', cheveux: '#2a2a3e', yeux: '#c080ff', coiffure: 'court', frange: 'meche', tenue: 'tunique', c1: '#3a3354', c2: '#6a4a9a', arme: 'dagues', expr: 'serieux', sourcils: 'colere', masque: true, echarpe: '#8a4ac8', tete: ['bandeau'] }),
  // ── SSR
  valka: D({ peau: '#f4cfac', cheveux: '#ff4a1c', yeux: '#ffb020', coiffure: 'flamme', frange: 'zigzag', tenue: 'armure', c1: '#8a1a12', c2: '#e8b442', arme: 'grandeEpee', expr: 'fier', sourcils: 'colere', cape: '#c0281a', tete: ['diademe'] }),
  ondine: D({ peau: '#f7e0cc', cheveux: '#3fb5e8', yeux: '#1d8ad0', coiffure: 'long', tenue: 'robe', c1: '#1d5c9a', c2: '#e8f6ff', arme: 'sceptre', expr: 'sourire', sourcils: 'doux', joues: true, tete: ['couronne'] }),
  vaelor: D({ peau: '#c4bcd2', cheveux: '#eee8f6', yeux: '#c890ff', coiffure: 'long', frange: 'meche', tenue: 'armure', c1: '#2a1e3c', c2: '#8a5ad0', metal: '#4a4058', carrure: 'massif', arme: 'grandBouclierOmbre', expr: 'serieux', tete: ['cornes'], cape: '#140c20', col: true }),
  pyros: D({ peau: '#f4cfac', cheveux: '#ffb020', yeux: '#ff6a1c', coiffure: 'flamme', frange: 'zigzag', tenue: 'robe', c1: '#d8442a', c2: '#ffd070', arme: 'sceptreFeu', expr: 'sourire', sourcils: 'doux', tete: ['aureole'], ailes: 'feu' }),
  mareon: D({ peau: '#a4c8cc', cheveux: '#155a78', yeux: '#5ae0e8', coiffure: 'long', frange: 'meche', tenue: 'armure', c1: '#a83a2a', c2: '#e8b442', arme: 'trident', expr: 'fier', sourcils: 'colere', cape: '#0c3a50', corail: true }),
  sylvaris: D({ peau: '#f4d4b2', cheveux: '#5ac04a', yeux: '#3f9a3a', coiffure: 'long', tenue: 'robe', c1: '#2a5a2a', c2: '#e8c860', arme: 'batonBranche', expr: 'sourire', sourcils: 'doux', oreilles: true, tete: ['bois'], fleur: '#ff9ac0' }),
  grondhal: D({ peau: '#8a8580', cheveux: '#3a3a3a', yeux: '#7aff6a', coiffure: 'chauve', frange: 'aucune', carrure: 'golem', expr: 'serieux' }),
  // ── SSR, vague 1
  kaira: D({ peau: '#f6d8bc', cheveux: '#e6eaf4', yeux: '#e0a020', coiffure: 'queue', frange: 'meche', tenue: 'armure', c1: '#f2eee4', c2: '#e8b442', arme: 'lameZenith', expr: 'fier', sourcils: 'colere', ailes: 'lumiere', tete: ['diademe'] }),
  morvaine: D({ peau: '#dcd0d8', cheveux: '#3a2452', yeux: '#b070ff', coiffure: 'long', frange: 'meche', tenue: 'robe', c1: '#2c2240', c2: '#8a5ad0', arme: 'sceptre', expr: 'fier', tete: ['plumes'], cape: '#120a1a', col: true }),
  elwyn: D({ peau: '#f4dcc0', cheveux: '#8ad86a', yeux: '#3fae4f', coiffure: 'long', tenue: 'robe', c1: '#eef8e0', c2: '#5aa04a', arme: 'batonBranche', expr: 'sourire', sourcils: 'doux', joues: true, oreilles: true, tete: ['couronneFleurs'] }),
  ashkar: D({ peau: '#e6b090', cheveux: '#6a1a12', yeux: '#ffb020', coiffure: 'pique', frange: 'zigzag', tenue: 'robe', c1: '#3a1614', c2: '#ff7a2a', arme: 'orbe', expr: 'fier', sourcils: 'colere', tete: ['cornes'], cornes: '#b89878', cornesPointe: '#fff0d8', cornesDragon: true, ailes: 'dragon', queue: '#8a2a1a', col: true }),
  // ── SSR, vague 2
  mirabelle: D({ peau: '#f7dcc4', cheveux: '#4ad0d8', yeux: '#1d9ab0', coiffure: 'long', frange: 'meche', tenue: 'robe', c1: '#1d2c5a', c2: '#e8f2ff', arme: 'sceptre', expr: 'sourire', sourcils: 'doux', joues: true, tete: ['chapeau'], chapeau: '#1a2650', cape: '#1a8a9a' }),
  isaure: D({ peau: '#f9e0cc', cheveux: '#f0a898', yeux: '#e0a020', coiffure: 'long', frange: 'meche', tenue: 'armure', c1: '#fbf4ea', c2: '#e8b442', arme: 'epeeLumiere', expr: 'serieux', sourcils: 'doux', tete: ['aureole'], cape: '#f4c0c8' }),
  malrik: D({ peau: '#dcd0dc', cheveux: '#1c1428', yeux: '#b050ff', coiffure: 'pique', frange: 'zigzag', tenue: 'armure', c1: '#1e1630', c2: '#7a4ac0', metal: '#3a3048', arme: 'grandeEpee', expr: 'fier', sourcils: 'colere', tete: ['couronne'], cape: '#120a1e', col: true }),
  // ── SSR, vague 3
  orphea: D({ peau: '#f9e0cc', cheveux: '#ffe6a8', yeux: '#e0a020', coiffure: 'long', tenue: 'robe', c1: '#fffaf0', c2: '#ffb898', arme: 'sceptreSoleil', expr: 'sourire', sourcils: 'doux', joues: true, tete: ['couronne'] }),
  naia: D({ peau: '#f7e0cc', cheveux: '#2a5ab0', yeux: '#7ad8e8', coiffure: 'long', tenue: 'robe', c1: '#f0f8ff', c2: '#6ab8f0', arme: 'orbe', expr: 'sourire', sourcils: 'doux', tete: ['diademe'] }),
  hestia: D({ peau: '#e8b890', cheveux: '#a8401c', yeux: '#ff8a20', coiffure: 'queue', frange: 'meche', tenue: 'armure', c1: '#a02a1a', c2: '#e8b442', arme: 'grandBouclier', expr: 'fier', cape: '#c0301a', tete: ['diademe'] }),
  dragan: D({ peau: '#e4dce0', cheveux: '#e4e4ee', yeux: '#e02038', coiffure: 'long', frange: 'meche', tenue: 'tunique', c1: '#1c1218', c2: '#a01830', arme: 'epee', expr: 'fier', sourcils: 'colere', oreilles: true, cape: '#7a1024', col: true }),
  belladone: D({ peau: '#ecd4c4', cheveux: '#1f5a34', yeux: '#b050e0', coiffure: 'long', frange: 'meche', tenue: 'robe', c1: '#1f4028', c2: '#8a3ab0', arme: 'batonBranche', expr: 'fier', tete: ['couronneFleurs'] }),
  solenne: D({ peau: '#f9e2ce', cheveux: '#fff0a8', yeux: '#e8a020', coiffure: 'long', tenue: 'robe', c1: '#f4eefc', c2: '#e8a030', arme: 'sceptreSoleil', expr: 'sourire', sourcils: 'doux', tete: ['couronneSolaire'], cape: '#d88a2a' }),
};

// ═════════════════════════════ Cheveux
const CAP = (y0 = -23.6) => ell(0, y0, 8.3, 7.8);
/** Ligne du bas de la frange selon x (au-dessus : cheveux). */
function frange(d) {
  const cotes = { long: -17, carre: -17.5, queue: -18.5, court: -20, pique: -20, flamme: -19.5 }[d.coiffure] ?? -20;
  return (x) => {
    if (Math.abs(x) > 5.6) return cotes;
    if (d.frange === 'meche') return -26 + 0.28 * (4 - x);
    if (d.frange === 'zigzag') { const p = (((x + 21) % 3) + 3) % 3 / 3; return -25.6 + (1 - Math.abs(2 * p - 1)) * 1.9; }
    if (d.frange === 'aucune') return -27;
    return -24.2 + (((Math.floor(x + 21) % 3) === 0) ? 0.8 : 0);
  };
}
/** Pointes de cheveux autour du sommet de la tête. */
function pointes(liste, ox = 0, oy = -24, base = 6.6, larg = 1.9) {
  return ou(...liste.map(([deg, long, courbe = 0]) => {
    const a = (deg * Math.PI) / 180, ux = Math.sin(a), uy = -Math.cos(a), nx = -uy, ny = ux;
    const bx = ox + ux * base, by = oy + uy * base, tx = ox + ux * (base + long) + nx * courbe, ty = oy + uy * (base + long) + ny * courbe;
    return poly([[bx + nx * larg, by + ny * larg], [tx, ty], [bx - nx * larg, by - ny * larg]]);
  }));
}
function cheveuxArriere(T, d, ctx) {
  const r = rampe(d.cheveux), c = d.coiffure;
  const v = vol(0, -24, 9, 9);
  if (c === 'chauve') return;
  if (c === 'long') T.peindre(ou(ell(0, -24, 8.6, 7.8), poly([[-8.5, -26], [8.5, -26], [9.2, -12.5], [6.5, -10.6], [3, -11.8], [0, -11], [-3, -11.8], [-6.5, -10.6], [-9.2, -12.5]])), r, { t: (x, y) => borne(v(x, y) + 0.25 + (y > -18 ? 0.15 : 0)), groupe: 'cheveux' });
  if (c === 'carre') T.peindre(ou(ell(0, -23.5, 8.9, 8), rect(-8.9, -24, 8.9, -17.2)), r, { t: (x, y) => v(x, y) + 0.2, groupe: 'cheveux' });
  if (c === 'queue') {
    T.peindre(poly([[3.5, -30], [8, -29.5], [11.3, -25], [11.6, -19], [10, -14.2], [10.4, -18.5], [9, -23.5], [5, -26]]), r, { t: vol(9, -23, 3, 6, 0.2), groupe: 'queue' });
    T.peindre(ell(0, -23.8, 8.4, 7.7), r, { t: v, groupe: 'cheveux' });
  }
  if (c === 'court') T.peindre(ell(0, -23.8, 8.4, 7.7), r, { t: v, groupe: 'cheveux' });
  if (c === 'pique') T.peindre(ou(ell(0, -23.8, 8.4, 7.7), pointes([[-80, 2.5, 1], [-52, 3.6, 1], [-22, 4.2, 0.8], [8, 4.4, 0.6], [38, 3.8, 0], [66, 2.8, -0.6]])), r, { t: (x, y) => borne(v(x, y) - (y < -31 ? 0.2 : 0)), groupe: 'cheveux' });
  if (c === 'flamme') {
    const s = Math.sin(ctx.phase) * 0.9, s2 = Math.cos(ctx.phase * 2) * 0.7;
    const feu = rampe(d.cheveux);
    T.peindre(ou(ell(0, -23.8, 8.5, 7.8), pointes([[-78, 3.2, s2], [-50, 5, 1.2 + s], [-22, 6.8, 1 + s2], [4, 8, 0.6 + s], [30, 6.4, 0.2 + s2], [56, 4.6, -0.4 + s], [80, 3, -0.6]], 0, -24, 6.4, 2.2)),
      (x, y) => (y < -34 ? feu.h : y < -31.5 ? feu.l : ton(feu, borne(vol(0, -25, 9, 8)(x, y) + 0.1))), { groupe: 'cheveux' });
  }
}
function cheveuxAvant(T, d) {
  if (d.coiffure === 'chauve') return;
  const r = rampe(d.cheveux), fr = frange(d), v = vol(0, -26, 8.3, 6);
  const brillance = (x, y) => { const q = ((x + 1.6) / 5.2) ** 2 + ((y + 26.6) / 2.1) ** 2; return y < -26.4 && q > 0.45 && q < 1.05; };
  T.peindre(et(CAP(), (x, y) => y < fr(x)), r, { t: (x, y) => (brillance(x, y) ? 0.02 : borne(v(x, y) + (y > -24 ? 0.25 : 0))), groupe: 'cheveux' });
  if (d.coiffure === 'queue') { const c2 = rampe(d.c2); T.peindre(ell(7.6, -27.6, 1.2, 1.2), c2, { t: plat(0.3), trait: false }); }
}

// ═════════════════════════════ Visage
function visage(T, d, ctx) {
  const k = T.k, grand = k > 1.2, cx = T.cx, Y0 = T.Y(-22);
  const y = rampe(d.yeux), peau = rampePeau(d.peau);
  const fonce = mix(y.o, NOIR, 0.35), blanc = BLANC;
  const yeux = grand
    ? [['DDD', 'WSS', 'SBB', '.LL'], ['DDD', 'WSS', 'SBB', 'LL.']]
    : [['DD', 'WS', 'BL'], ['DD', 'WS', 'BL']];
  const couleurs = { D: fonce, W: blanc, S: y.s, B: y.b, L: y.l };
  const xs = grand ? [cx - 6, cx + 3] : [cx - 4, cx + 2];
  // Clignement : une image sur la boucle a les yeux fermés.
  yeux.forEach((motif, n) => motif.forEach((ligne, j) => [...ligne].forEach((ch, i) => {
    if (ch === '.') return;
    if (ctx.cligne) { if (j === motif.length - 2) T.px(xs[n] + i, Y0 + j, fonce); return; }
    T.px(xs[n] + i, Y0 + j, couleurs[ch]);
  })));
  // Sourcils froncés
  if (d.sourcils === 'colere') {
    if (grand) { T.px(xs[0] + 1, Y0 - 1, fonce); T.px(xs[0] + 2, Y0 - 1, fonce); T.px(xs[1], Y0 - 1, fonce); T.px(xs[1] + 1, Y0 - 1, fonce); }
    else { T.px(xs[0] + 1, Y0 - 1, fonce); T.px(xs[1], Y0 - 1, fonce); }
  }
  // Joues
  const rose = mix(peau.b, hex('#ff6a8a'), 0.45);
  if (d.joues || d.expr === 'sourire') {
    const yj = Y0 + (grand ? 4 : 3);
    if (grand) { for (const x of [xs[0] - 1, xs[0], xs[1] + 2, xs[1] + 3]) T.px(x, yj, rose); }
    else { T.px(xs[0] - 1, yj, rose); T.px(xs[1] + 2, yj, rose); }
  }
  // Bouche
  const ym = Y0 + (grand ? 6 : 4), levre = mix(peau.d, hex('#a02a3a'), 0.5);
  if (d.masque) return;
  if (grand) {
    if (d.expr === 'sourire') { T.px(cx - 2, ym - 1, levre); T.px(cx - 1, ym, levre); T.px(cx, ym, levre); T.px(cx + 1, ym - 1, levre); }
    else if (d.expr === 'fier') { T.px(cx - 1, ym, levre); T.px(cx, ym, levre); T.px(cx + 1, ym - 1, levre); }
    else { T.px(cx - 1, ym, peau.d); T.px(cx, ym, peau.d); }
  } else {
    if (d.expr === 'sourire') { T.px(cx - 1, ym, levre); T.px(cx, ym, levre); }
    else if (d.expr === 'fier') { T.px(cx, ym, levre); T.px(cx + 1, ym - 1, levre); }
    else T.px(cx - 1, ym, peau.d), T.px(cx, ym, peau.d);
  }
  if (d.crocs) { T.px(cx - 2, ym - 1, BLANC); T.px(cx + 1, ym - 1, BLANC); }
  if (d.cicatrice) { const c = mix(peau.d, hex('#c04040'), 0.4); for (let i = -1; i <= (grand ? 4 : 3); i++) T.px(xs[1] + i, Y0 - 1 + i, c); }
}

// ═════════════════════════════ Accessoires de tête
function capucheArriere(T, d) {
  const r = rampe(d.capuche ?? d.c1);
  T.peindre(ou(ell(0, -23.6, 9.4, 8.9), poly([[-8.5, -20], [8.5, -20], [6.5, -14.5], [-6.5, -14.5]])), r, { t: vol(0, -25, 9, 9, 0.15), groupe: 'capuche' });
}
function capucheAvant(T, d, couleur) {
  const r = rampe(couleur);
  T.peindre(et(ell(0, -23.6, 9.4, 8.9), (x, y) => y < -26.9 || !ell(0, -21.6, 7.3, 6.6)(x, y), (x, y) => y < -15.5), r, { t: vol(0, -27, 9, 6), groupe: 'capuche' });
}
function teteAccessoires(T, d, ctx) {
  const or = rampe(OR), gemme = rampe(EL[ctx.p.element].aura);
  for (const a of d.tete ?? []) {
    if (a === 'bandeau') {
      const r = rampe(d.c2 === '#d8a848' ? '#c8302a' : d.c2);
      T.peindre(et(CAP(), rect(-9, -27, 9, -25.4)), r, { t: vol(0, -26, 8, 2) });
      T.peindre(ou(trait(-7.6, -26.2, -10.5, -24, 0.7), trait(-7.6, -26.2, -10, -27.8, 0.6)), r, { t: plat(0.6) });
    }
    if (a === 'diademe') {
      T.peindre(et(CAP(), rect(-9, -26.2, 9, -25.4)), or, { t: plat(0.25), trait: false });
      T.peindre(ell(0, -26.2, 1.1, 1.1), gemme, { t: plat(0.15), trait: false });
    }
    if (a === 'heaume') {
      const m = rampe(METAL), c2 = rampe(d.c1);
      T.peindre(ou(et(ell(0, -24.4, 8.8, 8.3), (x, y) => y < -24.3), rect(-8.8, -24.5, -6.2, -18.6), rect(6.2, -24.5, 8.8, -18.6), rect(-0.7, -24.5, 0.7, -21.3)), m, { t: vol(-1, -27, 9, 6), groupe: 'heaume' });
      T.peindre(ou(rect(-1.1, -35.5, 1.1, -31.5), poly([[-1.1, -35.5], [1.1, -35.5], [-4, -33], [-5, -31]])), c2, { t: vol(-1, -33, 3, 3) });
    }
    if (a === 'chapeau') {
      const r = rampe(d.chapeau), b = rampe(d.c2);
      T.peindre(ell(0, -28.6, 11, 2), r, { t: vol(0, -29, 11, 2) });
      T.peindre(poly([[-5.4, -29.5], [5.4, -29.5], [3.2, -34], [7.5, -39], [0.6, -36], [-2.2, -32]]), r, { t: vol(-1, -33, 5, 5) });
      T.peindre(et(poly([[-5.4, -29.5], [5.4, -29.5], [4.6, -31.2], [-4.6, -31.2]]), (x, y) => y > -31.4), b, { t: plat(0.35) });
    }
    if (a === 'capuche') capucheAvant(T, d, d.capuche);
    if (a === 'voile') {
      capucheAvant(T, d, d.c1);
      T.peindre(et(ell(0, -22.6, 8.1, 7.6), (x, y) => !ell(0, -21.6, 7.3, 6.6)(x, y), (x, y) => y < -15.5), rampe(d.voile), { t: plat(0.25), groupe: 'voile' });
    }
    if (a === 'couronne') {
      T.peindre(ou(rect(-5, -31.6, 5, -29.6), pointes([[-34, 3, 0], [0, 4, 0], [34, 3, 0]], 0, -24, 6.6, 1.3)), or, { t: vol(-2, -32, 5, 3) });
      for (const x of [-3, 0, 3]) T.peindre(ell(x, -30.6, 0.8, 0.8), gemme, { t: plat(0.12), trait: false });
    }
    if (a === 'aureole') {
      const dy = Math.sin(ctx.phase) * 0.6;
      T.peindre(et(ell(0, -33.2 + dy, 5.4, 1.6), (x, y) => !ell(0, -33.2 + dy, 3.6, 0.65)(x, y)), (x, y) => (x < 0 ? or.h : or.l), { trait: false });
    }
    if (a === 'cornes') {
      const r = rampe(d.cornes ?? '#3a2c4a');
      const corne = d.cornesDragon
        ? poly([[-2.8, -28], [-6.8, -28.6], [-9.4, -31.4], [-10.8, -35.8], [-8.2, -33], [-5.8, -31.4], [-3.2, -30.8]])
        : poly([[-3.8, -28.6], [-6.2, -29.4], [-8.4, -32.5], [-11.2, -34.6], [-9.2, -31.2], [-7, -27.6]]);
      T.peindre(miroir(corne), (x, y) => (y < -33.4 ? rampe(d.cornesPointe ?? '#c8b8d8').l : ton(r, vol(0, -31, 8, 3)(Math.abs(x) * (x < 0 ? -1 : 1), y))), { groupe: 'cornes' });
    }
    if (a === 'plumes') { // couronne de plumes noires à pointes violettes
      const r = rampe('#2a1a3a'), bout = rampe('#9a6ae0');
      T.peindre(pointes([[-44, 4, 0.8], [-22, 5.6, 0.4], [0, 6.8, 0], [22, 5.6, -0.4], [44, 4, -0.8]], 0, -24, 6.2, 1.2), (x, y) => (y < -33.6 ? bout.l : ton(r, vol(-1, -31, 5, 4)(x, y))), { groupe: 'plumes' });
      T.peindre(ell(0, -30.6, 1, 1), gemme, { t: plat(0.15), trait: false });
    }
    if (a === 'couronneFleurs') { // couronne de feuilles et de fleurs
      const feuille = rampe('#5ab04a');
      T.peindre(et(CAP(), rect(-9, -27.6, 9, -25.6)), feuille, { t: (x) => (Math.floor(x + 20) % 2 ? 0.25 : 0.55) });
      [['#ff9ac0', -6], ['#fff4f8', -3], ['#ffd84a', 0], ['#fff4f8', 3], ['#ff9ac0', 6]].forEach(([c, x]) => T.peindre(ell(x, -26.8 - (Math.abs(x) < 4 ? 0.6 : 0), 1.05, 1.05), rampe(c), { t: vol(x - 0.5, -27.5, 1, 1), trait: false }));
    }
    if (a === 'bois') {
      const r = rampe('#c8a070');
      const b = (s) => ou(trait(s * 4, -29.5, s * 7, -34, 0.65), trait(s * 7, -34, s * 10.5, -36.2, 0.6), trait(s * 5.8, -32.2, s * 9.5, -31.4, 0.55), trait(s * 7, -34, s * 6.6, -37.8, 0.55));
      T.peindre(ou(b(-1), b(1)), r, { t: vol(-3, -34, 8, 4), groupe: 'bois' });
      const f = rampe('#7ad06a');
      for (const [x, y] of [[-10.5, -36.2], [9.5, -31.4], [-6.6, -37.8], [10.5, -36.2]]) T.peindre(ell(x, y + 0.6, 1.2, 0.9), f, { t: plat(0.3), trait: false });
    }
    if (a === 'couronneSolaire') {
      const or2 = rampe('#ffd84a');
      T.peindre(ou(rect(-5, -31.4, 5, -29.6), pointes([[-45, 2.4], [-22, 3.4], [0, 4.4], [22, 3.4], [45, 2.4]], 0, -24, 6.6, 1.1)), or2, { t: vol(-2, -32, 5, 3) });
      T.peindre(ell(0, -30.6, 1, 1), rampe('#ff7a3a'), { t: plat(0.15), trait: false });
    }
  }
  if (d.fleur) {
    const r = rampe(d.fleur), c = rampe('#ffe27a');
    T.peindre(ou(ell(5.6, -28.8, 1.9, 1.1), ell(5.6, -28.8, 1.1, 1.9)), r, { t: vol(5, -29.5, 2, 2), trait: false });
    T.peindre(ell(5.6, -28.8, 0.7, 0.7), c, { t: plat(0.2), trait: false });
  }
}

// ═════════════════════════════ Corps
function gabarit(d) {
  return d.carrure === 'massif'
    ? { ep: 6.3, torse: [[-6.2, -16.6], [6.2, -16.6], [5.6, -6], [-5.6, -6]], main: [8.6, -8.4], bras: 2.1, rmain: 1.8, jambe: [0.8, 4.6] }
    : { ep: 4.4, torse: [[-4.1, -16.6], [4.1, -16.6], [4.6, -6], [-4.6, -6]], main: [7, -8.6], bras: 1.45, rmain: 1.35, jambe: [0.6, 3.6] };
}
function cape(T, d, ctx) {
  const r = rampe(d.cape), o = ctx.grand ? Math.sin(ctx.phase) * 0.8 : 0;
  T.peindre(poly([[-4.6, -16.5], [4.6, -16.5], [7.6 + o, -1.2], [3.6 + o * 0.5, -0.4], [0, -1.6 + o * 0.4], [-3.6 + o * 0.5, -0.4], [-7.6 + o, -1.2]]), r, { t: (x, y) => borne(0.55 + (x > 0 ? 0.25 : 0) + (y > -6 ? 0.1 : 0)), groupe: 'cape' });
}
function ailes(T, d, ctx) {
  const ang = ctx.grand ? Math.sin(ctx.phase) * 0.16 : 0;
  const tourner = (pts, s) => pts.map(([x, y]) => { const dx = x + 3.5, dy = y + 15, a = ang * s; return [-3.5 + dx * Math.cos(a) - dy * Math.sin(a), -15 + dx * Math.sin(a) + dy * Math.cos(a)]; });
  if (d.ailes === 'plumes') {
    const r = rampe('#f6f2ff');
    const g = [[-3, -15.5], [-8.5, -21], [-12.5, -20.5], [-13.6, -16.5], [-12.2, -12.8], [-10, -10], [-7.5, -10.8], [-4, -11]];
    for (const s of [-1, 1]) T.peindre(poly(tourner(g, 1).map(([x, y]) => [x * -s, y])), r, { t: (x, y) => borne(0.25 + ((Math.abs(x) * 1.3 + y) % 3 < 1 ? 0.35 : 0) + (y > -13 ? 0.2 : 0)), groupe: 'ailes' });
  }
  if (d.ailes === 'lumiere') { // grandes ailes de lumière
    const r = rampe('#ffe08a');
    const g = [[-3, -15.5], [-9, -23], [-14.5, -25], [-17.5, -21.5], [-16.5, -16.5], [-14.5, -12.5], [-11, -9.5], [-7.5, -10.5], [-4, -11]];
    const lueur = 0.5 + 0.5 * Math.sin(ctx.phase);
    for (const s of [-1, 1]) T.peindre(poly(tourner(g, 1).map(([x, y]) => [x * -s, y])), r, { t: (x, y) => borne(0.05 + (((Math.abs(x) * 1.2 + y) % 3 + 3) % 3 < 1.1 ? 0.5 : 0) + (y > -13.5 ? 0.3 : 0) - lueur * 0.05), groupe: 'ailes' });
  }
  if (d.ailes === 'dragon') { // ailes membraneuses
    const peau = rampe('#7a2418'), os = rampe('#3a120c');
    const g = [[-3, -15.5], [-7, -21.5], [-12, -26], [-17, -27.6], [-15.4, -23], [-17.6, -19], [-14, -17.6], [-15, -13], [-11, -12.6], [-10.4, -9.6], [-6, -11]];
    for (const s of [-1, 1]) {
      const pts = tourner(g, 1).map(([x, y]) => [x * -s, y]);
      T.peindre(poly(pts), peau, { t: (x, y) => borne(0.5 + (y > -16 ? 0.15 : 0) - (Math.abs(x) > 12 ? 0.15 : 0)), groupe: 'ailes' });
      const [ox, oy] = pts[0];
      T.peindre(ou(trait(ox, oy, pts[3][0], pts[3][1], 0.5), trait(ox, oy, pts[5][0], pts[5][1], 0.4), trait(ox, oy, pts[7][0], pts[7][1], 0.4), trait(pts[1][0], pts[1][1], pts[3][0], pts[3][1], 0.55)), os, { t: plat(0.5), groupe: 'ailes' });
    }
  }
  if (d.ailes === 'feu') {
    const feu = [rampe('#ff5a1a'), rampe('#ffa020'), rampe('#ffe27a')];
    const fl = Math.sin(ctx.phase * 2) * 0.8;
    const g = [[-3, -15.5], [-8, -22], [-13, -26.5], [-17.5 + fl, -27.5], [-16, -24.5], [-20 + fl, -22.5], [-17.4, -20], [-20.5, -16.5 - fl], [-16.6, -15.2], [-18.4, -11], [-14, -10.8], [-14.4, -7], [-10, -8.4], [-6, -9], [-4, -11.5]];
    for (const s of [-1, 1]) {
      const pts = tourner(g, 1).map(([x, y]) => [x * -s, y]);
      T.peindre(poly(pts), (x, y) => { const q = Math.abs(x) / 19 + (y + 15) / -40; return q > 0.62 ? feu[2].l : q > 0.42 ? feu[1].b : q > 0.25 ? feu[0].b : feu[0].s; }, { groupe: 'ailes' });
    }
  }
}
function jambes(T, d, G) {
  const bottes = rampe(d.tenue === 'armure' ? (d.metal ?? METAL) : CUIR);
  const pantalon = rampe(d.tenue === 'armure' ? d.c1 : mix(hex(d.c1), [40, 34, 50], 0.55).reduce((s, v) => s + v.toString(16).padStart(2, '0'), '#'));
  const [a, b] = G.jambe;
  if (d.tenue === 'robe') {
    T.peindre(ou(ell(-2.4, -0.6, 2, 1.2), ell(2.4, -0.6, 2, 1.2)), rampe(CUIR), { t: plat(0.6) });
    return;
  }
  for (const s of [-1, 1]) {
    T.peindre(rect(Math.min(s * a, s * b), -6.5, Math.max(s * a, s * b), -2), pantalon, { t: vol(s * 2, -6, 3, 4, 0.1), groupe: 'jambe' + s });
    T.peindre(ou(rect(Math.min(s * a, s * b), -3, Math.max(s * a, s * b), 0), ell(s * (b - 0.2), -0.9, 1.9, 1)), bottes, { t: vol(s * 2, -2, 3, 2), groupe: 'botte' + s });
  }
}
function torse(T, d, G, ctx) {
  const c1 = rampe(d.c1), c2 = rampe(d.c2), m = rampe(d.metal ?? METAL);
  const v = vol(-1, -14, 6, 7);
  if (d.tenue === 'robe') {
    const robe = poly([[-4.1, -16.6], [4.1, -16.6], [6.8, -1], [-6.8, -1]]);
    T.peindre(robe, c1, { t: (x, y) => borne(v(x, y) + ((Math.round(x * 1.2) % 3 === 0 && y > -9) ? 0.12 : 0)), groupe: 'robe' });
    T.peindre(et(robe, (x, y) => y > -2.8 || Math.abs(x) < 0.7), c2, { t: vol(0, -5, 6, 6), groupe: 'robe' });
    T.peindre(et(robe, rect(-9, -10.6, 9, -9.4)), c2, { t: vol(0, -10, 5, 1) });
  } else {
    T.peindre(poly(G.torse), c1, { t: v, groupe: 'torse' });
    if (d.tenue === 'armure') {
      const l = G.ep - 1.1;
      T.peindre(poly([[-l + 0.4, -16], [l - 0.4, -16], [l - 1, -9.8], [0, -8.4], [-l + 1, -9.8]]), m, { t: vol(-1.5, -14, 4, 4), groupe: 'plastron' });
      T.peindre(ell(0, -12.6, 1, 1.2), c2, { t: plat(0.25), trait: false });
    } else {
      T.peindre(poly([[-1.8, -16.6], [1.8, -16.6], [0, -13.4]]), c2, { t: plat(0.3), trait: false });
    }
    T.peindre(et(poly(G.torse), rect(-9, -7.8, 9, -6.4)), rampe(d.tenue === 'armure' ? d.c2 : CUIR), { t: vol(0, -7, 5, 1) });
    T.peindre(rect(-0.8, -7.9, 0.8, -6.3), rampe(OR), { t: plat(0.25), trait: false });
  }
  if (d.col) T.peindre(miroir(poly([[-3.2, -16.6], [-6.6, -22.5], [-7.4, -18], [-5.4, -15.6]])), rampe(d.c2), { t: (x) => (x < 0 ? 0.35 : 0.7), groupe: 'col' });
  if (d.echarpe) {
    const r = rampe(d.echarpe);
    T.peindre(ou(rect(-G.ep + 0.6, -17.6, G.ep - 0.6, -15.4), poly([[-3.6, -16.4], [-1.8, -16.4], [-4.6 + (ctx.grand ? Math.sin(ctx.phase) : 0), -10], [-6.2, -10.8]])), r, { t: vol(-2, -16, 5, 3), groupe: 'echarpe' });
  }
}
function epaulieres(T, d, G) {
  if (d.tenue !== 'armure') return;
  const m = rampe(d.metal ?? METAL), rx = d.carrure === 'massif' ? 3.1 : 2.4;
  for (const s of [-1, 1]) T.peindre(et(ell(s * G.ep, -15.6, rx, rx * 0.8), (x, y) => y < -14), m, { t: vol(s * G.ep - 1, -16.5, rx, rx), groupe: 'epaule' + s });
  if (d.corail) for (const s of [-1, 1]) {
    const r = rampe('#ff6a5a');
    T.peindre(ou(trait(s * G.ep, -16.5, s * (G.ep + 1.2), -19.5, 0.5), trait(s * (G.ep + 0.6), -18, s * (G.ep + 2.4), -19, 0.45), trait(s * (G.ep - 0.3), -17, s * (G.ep - 1), -19.4, 0.45)), r, { t: plat(0.3), trait: false });
  }
}
function bras(T, d, G, cote, pose) {
  const s = cote, peau = rampePeau(d.peau);
  const manche = rampe(d.tenue === 'robe' ? d.c1 : d.tenue === 'armure' ? d.c1 : d.c1);
  const [hx, hy] = pose ?? [s * G.main[0], G.main[1]];
  T.peindre(trait(s * (G.ep - 0.2), -15.4, hx, hy - 1.4, G.bras), manche, { t: vol(s * G.ep - 1, -14, 2, 5), groupe: 'bras' + s });
  if (d.tenue === 'robe') T.peindre(ell(hx, hy - 1.6, G.bras + 0.7, 1.2), rampe(d.c2), { t: plat(0.35), groupe: 'bras' + s });
  T.peindre(ell(hx, hy, G.rmain, G.rmain), peau, { t: vol(hx - 0.6, hy - 0.6, G.rmain, G.rmain), groupe: 'main' + s });
  return [hx, hy];
}

// ═════════════════════════════ Armes (main droite en H, main gauche en L)
const POSE_GAUCHE = { livre: [-2.8, -10.2], bouclier: [-5.8, -10.5], bouclierBois: [-6.4, -10.5], bouclierFeu: [-6.4, -10.5], grandBouclier: [-7, -10.5], grandBouclierOmbre: [-7, -10.5] };
function arme(T, d, H, ctx) {
  const [hx, hy] = H, el = EL[ctx.p.element], aura = rampe(el.aura), clair = rampe(el.clair);
  const m = rampe(METAL), or = rampe(OR), bois = rampe(BOIS), lueur = 0.5 + 0.5 * Math.sin(ctx.phase);
  const lame = (x0, x1, y0, y1, r) => T.peindre(ou(rect(x0, y0, x1, y1), poly([[x0, y0], [x1, y0], [(x0 + x1) / 2, y0 - (x1 - x0) * 1.2]])), r, { t: (x) => (x < (x0 + x1) / 2 ? 0.05 : 0.5), groupe: 'arme' });
  const flamme = (x, y, h, ph = 0) => {
    const f = [rampe('#ff5a1a'), rampe('#ffa020'), rampe('#fff0a0')], o = Math.sin(ctx.phase * 2 + ph) * 0.6;
    T.peindre(poly([[x - h * 0.45, y], [x + h * 0.45, y], [x + h * 0.3 + o * 0.3, y - h * 0.5], [x + o, y - h], [x - h * 0.25, y - h * 0.55]]), (px, py) => { const q = (y - py) / h + Math.abs(px - x) / h; return q > 0.75 ? f[0].b : q > 0.45 ? f[1].b : f[2].b; }, { trait: false });
  };
  switch (d.arme) {
    case 'epee': case 'epeeLumiere': {
      const r = d.arme === 'epeeLumiere' ? rampe('#fff2c0') : m;
      lame(hx - 0.75, hx + 0.75, hy - 15, hy - 2.4, r);
      T.peindre(rect(hx - 2.6, hy - 2.7, hx + 2.6, hy - 1.6), or, { t: vol(hx - 1, hy - 2, 2, 1), groupe: 'garde' });
      T.peindre(ell(hx, hy + 2.1, 0.9, 0.9), or, { t: plat(0.3), groupe: 'garde' });
      if (d.arme === 'epeeLumiere') for (let i = 0; i < 3; i++) T.px(T.X(hx + (i % 2 ? 1.6 : -1.6)), T.Y(hy - 6 - i * 4 - lueur * 2), clair.h);
      break;
    }
    case 'grandeEpee': {
      const r = rampe('#d8dee8');
      lame(hx - 1.5, hx + 1.5, hy - 24, hy - 2.8, r);
      T.peindre(rect(hx - 0.4, hy - 22, hx + 0.4, hy - 4), rampe('#ff8a3a'), { t: plat(0.3 - lueur * 0.25), trait: false });
      T.peindre(ou(rect(hx - 4, hy - 3.2, hx + 4, hy - 1.7), ell(hx - 4, hy - 2.4, 1, 1), ell(hx + 4, hy - 2.4, 1, 1)), or, { t: vol(hx - 2, hy - 3, 3, 1), groupe: 'garde' });
      T.peindre(ell(hx, hy - 2.45, 0.8, 0.8), rampe('#ff3030'), { t: plat(0.15), trait: false });
      T.peindre(ell(hx, hy + 2.4, 1.1, 1.1), or, { t: plat(0.3), groupe: 'garde' });
      for (let i = 0; i < 6; i++) flamme(hx + 1.9 + (i % 2) * 0.6, hy - 5 - i * 3.4, 2.6 + (i % 3) * 0.8, i * 1.7);
      break;
    }
    case 'lameZenith': { // grande lame de lumière
      const r = rampe('#fff6dc');
      lame(hx - 1.5, hx + 1.5, hy - 24, hy - 2.8, r);
      T.peindre(rect(hx - 0.4, hy - 22.5, hx + 0.4, hy - 4), rampe('#ffd84a'), { t: plat(0.25 - lueur * 0.25), trait: false });
      T.peindre(ou(rect(hx - 3, hy - 3.2, hx + 3, hy - 1.7), poly([[hx - 3, hy - 3.2], [hx - 5.4, hy - 5.4], [hx - 4.4, hy - 2.2]]), poly([[hx + 3, hy - 3.2], [hx + 5.4, hy - 5.4], [hx + 4.4, hy - 2.2]])), or, { t: vol(hx - 2, hy - 3, 3, 1), groupe: 'garde' });
      T.peindre(ell(hx, hy - 2.45, 0.8, 0.8), aura, { t: plat(0.1), trait: false });
      T.peindre(ell(hx, hy + 2.4, 1.1, 1.1), or, { t: plat(0.3), groupe: 'garde' });
      for (let i = 0; i < 4; i++) { const k = Math.sin(ctx.phase * 2 + i * 1.9); if (k > 0.3) T.px(T.X(hx + (i % 2 ? 2.2 : -2.2)), T.Y(hy - 7 - i * 4.5), k > 0.75 ? BLANC : clair.h); }
      break;
    }
    case 'lance': case 'trident': {
      const manche = d.arme === 'trident' ? or : bois;
      T.peindre(rect(hx - 0.5, hy - 21, hx + 0.5, hy + 7.6), manche, { t: (x) => (x < hx ? 0.2 : 0.55), groupe: 'arme' });
      if (d.arme === 'lance') {
        T.peindre(poly([[hx - 1.4, hy - 20.6], [hx + 1.4, hy - 20.6], [hx, hy - 25.6]]), m, { t: (x) => (x < hx ? 0.05 : 0.5), groupe: 'pointe' });
        T.peindre(ou(trait(hx, hy - 20, hx - 1.6, hy - 17.4, 0.5), trait(hx, hy - 20, hx - 0.6, hy - 17, 0.5)), rampe(d.c2 === '#e0d8c8' ? '#c8302a' : d.c2), { t: plat(0.4), trait: false });
      } else {
        const reflet = hy + 6 - ((ctx.phase / (Math.PI * 2)) * 28);
        T.peindre(rect(hx - 0.5, reflet - 0.8, hx + 0.5, reflet + 0.8), or, { t: plat(0), trait: false });
        T.peindre(ou(rect(hx - 3.4, hy - 21.6, hx + 3.4, hy - 20.4), ...[-3, 0, 3].map((dx) => ou(rect(hx + dx - 0.5, hy - (dx ? 24.2 : 25.4), hx + dx + 0.5, hy - 21), poly([[hx + dx - 0.9, hy - (dx ? 24.2 : 25.4)], [hx + dx + 0.9, hy - (dx ? 24.2 : 25.4)], [hx + dx, hy - (dx ? 26 : 27.4)]])))), or, { t: (x) => (x < hx ? 0.1 : 0.45), groupe: 'pointe' });
      }
      break;
    }
    case 'hache': case 'grandeHache': {
      const g = d.arme === 'grandeHache';
      if (g) T.peindre(poly([[hx, hy - 15.6], [hx - 2.4, hy - 16.6], [hx, hy - 12.6]]), m, { t: plat(0.5), groupe: 'fer' });
      T.peindre(rect(hx - 0.55, hy - (g ? 17 : 13), hx + 0.55, hy + (g ? 5 : 3)), bois, { t: (x) => (x < hx ? 0.25 : 0.6), groupe: 'arme' });
      const fer = (s) => poly([[hx, hy - (g ? 16.4 : 12.6)], [hx + s * (g ? 5.4 : 4.4), hy - (g ? 19.8 : 15)], [hx + s * (g ? 6.4 : 5), hy - (g ? 14.4 : 11.4)], [hx + s * (g ? 5.4 : 4.4), hy - (g ? 8.6 : 7.8)], [hx, hy - (g ? 11.6 : 9.8)]]);
      T.peindre(fer(1), m, { t: (x, y) => (Math.abs(x - hx) > (g ? 5.2 : 4) ? 0.05 : vol(hx, hy - 14, 5, 5)(x, y)), groupe: 'fer' });
      break;
    }
    case 'dagues': {
      for (const [x, s] of [[hx, 1], [-hx, -1]]) {
        T.peindre(poly([[x + s * 0.2, hy - 0.8], [x + s * 1.3, hy - 1.6], [x + s * 4.6, hy - 6.8]]), m, { t: plat(0.15), groupe: 'arme' });
        T.peindre(trait(x - s * 0.4, hy - 2, x + s * 1.6, hy - 0.4, 0.45), rampe(d.c2), { t: plat(0.4), groupe: 'garde' });
      }
      break;
    }
    case 'baton': case 'sceptre': case 'sceptreFeu': case 'sceptreSoleil': case 'batonBranche': {
      const court = d.arme === 'sceptre' || d.arme === 'sceptreFeu';
      const haut = court ? hy - 14 : hy - 18, bas = court ? hy + 3 : hy + 7.6;
      const fut = d.arme.startsWith('sceptre') ? or : bois;
      if (d.arme === 'batonBranche') T.peindre(ou(trait(hx, bas, hx - 0.4, hy - 6, 0.6), trait(hx - 0.4, hy - 6, hx + 0.4, haut + 1, 0.6), trait(hx + 0.2, haut + 1, hx - 2, haut - 2.5, 0.5), trait(hx + 0.2, haut + 1, hx + 2.4, haut - 2.8, 0.5)), bois, { t: (x) => (x < hx ? 0.25 : 0.6), groupe: 'arme' });
      else T.peindre(rect(hx - 0.5, haut, hx + 0.5, bas), fut, { t: (x) => (x < hx ? 0.2 : 0.55), groupe: 'arme' });
      const cy = haut - 2;
      const orne = d.arme === 'sceptreFeu' ? 'flamme' : d.arme === 'sceptreSoleil' ? 'soleil' : d.arme === 'sceptre' ? 'perle' : d.arme === 'batonBranche' ? 'lueur' : d.orne;
      if (orne === 'feuille') {
        const f = rampe('#6fcf5a');
        T.peindre(ou(poly([[hx, cy + 1.5], [hx - 3.2, cy - 1.2], [hx - 0.6, cy - 2.6]]), poly([[hx, cy + 1.5], [hx + 3, cy - 2.4], [hx + 0.6, cy - 3.6]]), ell(hx, cy - 1, 1, 2)), f, { t: (x) => (x < hx ? 0.15 : 0.5), groupe: 'orne' });
      }
      if (orne === 'goutte') {
        T.peindre(ou(trait(hx, haut + 0.5, hx - 1.8, cy - 0.5, 0.4), trait(hx, haut + 0.5, hx + 1.8, cy - 0.5, 0.4)), or, { t: plat(0.3), groupe: 'monture' });
        T.peindre(ou(ell(hx, cy - 0.8, 1.6, 1.6), poly([[hx - 1.4, cy - 1.4], [hx + 1.4, cy - 1.4], [hx, cy - 4]])), aura, { t: vol(hx - 0.6, cy - 1.6, 1.5, 2, -0.25 - lueur * 0.2), groupe: 'orne', trait: false });
      }
      if (orne === 'flamme') { T.peindre(ell(hx, haut - 0.2, 1.4, 0.8), or, { t: plat(0.3), trait: false }); flamme(hx, haut - 0.4, 5.2); }
      if (orne === 'soleil') {
        const r = rampe('#ffd84a'), a = ctx.phase / 4;
        T.peindre(ou(ell(hx, cy - 0.6, 2.2, 2.2), ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => trait(hx, cy - 0.6, hx + Math.cos(a + (i * Math.PI) / 4) * 3.8, cy - 0.6 + Math.sin(a + (i * Math.PI) / 4) * 3.8, 0.45))), r, { t: vol(hx - 1, cy - 1.6, 2, 2), trait: false });
        T.peindre(ell(hx, cy - 0.6, 1, 1), rampe('#ff8a3a'), { t: plat(0.3 - lueur * 0.3), trait: false });
      }
      if (orne === 'fleur') {
        const r = rampe('#ff8ab0');
        T.peindre(ou(ell(hx - 1.3, cy, 1.3, 1.3), ell(hx + 1.3, cy, 1.3, 1.3), ell(hx, cy - 1.3, 1.3, 1.3), ell(hx, cy + 1.2, 1.3, 1.1)), r, { t: vol(hx - 1, cy - 1, 2, 2), trait: false });
        T.peindre(ell(hx, cy, 0.7, 0.7), rampe('#ffe27a'), { t: plat(0.2), trait: false });
      }
      if (orne === 'perle') {
        T.peindre(ou(trait(hx, haut + 0.4, hx - 2.4, cy - 2.6, 0.45), trait(hx, haut + 0.4, hx + 2.4, cy - 2.6, 0.45)), or, { t: plat(0.25), groupe: 'monture' });
        T.peindre(ell(hx, cy - 1.4, 1.9, 1.9), aura, { t: vol(hx - 0.8, cy - 2.2, 1.8, 1.8, -0.2 - lueur * 0.2), trait: false });
      }
      if (orne === 'lueur') T.peindre(ell(hx + 0.2, haut - 0.6, 1.5, 1.5), rampe('#c8ff9a'), { t: plat(0.25 - lueur * 0.25), trait: false });
      break;
    }
    case 'orbe': {
      const oy = hy - 5 + Math.sin(ctx.phase) * 0.7;
      T.peindre(ell(hx + 0.4, oy, 2.1, 2.1), aura, { t: vol(hx - 0.4, oy - 0.8, 2, 2, -0.15 - lueur * 0.2), trait: false });
      T.peindre(et(ell(hx + 0.4, oy, 3.1, 3.1), (x, y) => !ell(hx + 0.4, oy, 2.2, 2.2)(x, y), (x, y) => ((Math.floor(x * 2) + Math.floor(y * 2) + Math.floor(ctx.phase * 2)) % 4 === 0)), clair, { t: plat(0.1), trait: false });
      break;
    }
    case 'lanterne': {
      const fer = rampe('#4a4458');
      T.peindre(rect(hx - 0.25, hy, hx + 0.25, hy + 2), fer, { t: plat(0.5), trait: false });
      T.peindre(ou(rect(hx - 1.7, hy + 2, hx + 1.7, hy + 6.4), poly([[hx - 1.9, hy + 2.2], [hx + 1.9, hy + 2.2], [hx, hy + 0.8]])), fer, { t: vol(hx - 1, hy + 3, 2, 3), groupe: 'lanterne' });
      T.peindre(rect(hx - 0.9, hy + 3, hx + 0.9, hy + 5.6), aura, { t: plat(0.1 - lueur * 0.1), trait: false });
      break;
    }
    case 'eventails': case 'eventailsFeu': {
      const feu = d.arme === 'eventailsFeu', r = rampe(feu ? '#ff7a2a' : d.c2), bord = rampe(feu ? '#ffe27a' : d.c1);
      for (const [x, s] of [[hx, 1], [-hx, -1]]) {
        const ev = (px, py) => { const dx = (px - x) * s, dy = py - (hy - 0.6); const a = Math.atan2(-dy, dx), dist = Math.hypot(dx, dy); return dist <= 5.4 && a > 0.1 && a < 1.8; };
        T.peindre(ev, (px, py) => { const dist = Math.hypot(px - x, py - hy + 0.6); return dist > 4.5 ? bord.l : (Math.floor(Math.atan2(hy - 0.6 - py, (px - x) * s) * 6) % 2 ? r.b : r.s); }, { groupe: 'eventail' + s });
      }
      break;
    }
  }
}
function bouclier(T, d, L, ctx) {
  const [lx, ly] = L, m = rampe(d.metal ?? METAL), c2 = rampe(d.c2), or = rampe(OR), lueur = 0.5 + 0.5 * Math.sin(ctx.phase);
  switch (d.arme) {
    case 'bouclierBois': {
      const b = rampe('#8a5a32');
      T.peindre(ell(lx, ly, 4.2, 4.4), m, { t: vol(lx - 1, ly - 1, 4, 4), groupe: 'bouclier' });
      T.peindre(ell(lx, ly, 3.3, 3.5), (x, y) => ton(b, borne(vol(lx - 1, ly - 1, 3, 3)(x, y) + (Math.floor(x - lx + 10) % 2 ? 0.15 : 0))), { groupe: 'bois' });
      T.peindre(ell(lx, ly, 1.2, 1.2), m, { t: plat(0.2), groupe: 'bosse' });
      break;
    }
    case 'bouclierFeu': {
      T.peindre(ell(lx, ly, 4.3, 4.5), m, { t: vol(lx - 1, ly - 1, 4, 4), groupe: 'bouclier' });
      T.peindre(ell(lx, ly, 3.3, 3.5), rampe('#7a2a1a'), { t: vol(lx - 1, ly - 1, 3, 3), groupe: 'fond' });
      T.peindre(poly([[lx - 1.8, ly + 1.8], [lx + 1.8, ly + 1.8], [lx + 1, ly - 0.6], [lx + 0.3, ly - 2.8], [lx - 1.2, ly - 0.4]]), rampe('#ffa020'), { t: plat(0.25 - lueur * 0.2), trait: false });
      break;
    }
    case 'grandBouclier': case 'grandBouclierOmbre': {
      const ombre = d.arme === 'grandBouclierOmbre';
      const forme = poly([[lx - 4.6, ly - 6.6], [lx + 4.6, ly - 6.6], [lx + 4.6, ly + 2.6], [lx, ly + 7.6], [lx - 4.6, ly + 2.6]]);
      const inter = poly([[lx - 3.6, ly - 5.6], [lx + 3.6, ly - 5.6], [lx + 3.6, ly + 2.2], [lx, ly + 6.2], [lx - 3.6, ly + 2.2]]);
      T.peindre(forme, ombre ? or : c2, { t: vol(lx - 2, ly - 4, 5, 7), groupe: 'bouclier' });
      T.peindre(inter, rampe(ombre ? '#2a1e3c' : d.c1), { t: vol(lx - 2, ly - 3, 5, 7), groupe: 'fond' });
      if (ombre) {
        const rune = mix(rampe('#8a5ad0').b, hex('#efe4ff'), lueur);
        T.peindre(ou(rect(lx - 0.45, ly - 4, lx + 0.45, ly + 3.6), trait(lx - 2.2, ly - 1.6, lx, ly + 0.6, 0.45), trait(lx + 2.2, ly - 1.6, lx, ly + 0.6, 0.45)), () => rune, { trait: false });
      } else {
        const v = rampe('#e0f4ff');
        T.peindre((x, y) => inter(x, y) && Math.abs(y - (ly - 0.5) - Math.sin((x - lx) * 1.4) * 0.9) < 0.55, v, { t: plat(0.2), trait: false });
        T.peindre((x, y) => inter(x, y) && Math.abs(y - (ly + 2) - Math.sin((x - lx) * 1.4 + 1.5) * 0.9) < 0.55, v, { t: plat(0.4), trait: false });
      }
      break;
    }
    case 'livre': {
      const cov = rampe(d.c2 === '#e8b442' ? '#9a3a2a' : d.c2);
      T.peindre(rect(lx - 2.4, ly - 2.2, lx + 2.4, ly + 2.2), cov, { t: vol(lx - 1, ly - 1, 3, 3), groupe: 'livre' });
      T.peindre(rect(lx + 1.7, ly - 1.8, lx + 2.4, ly + 1.8), rampe('#f4ecd8'), { t: plat(0.3), groupe: 'pages' });
      T.peindre(ell(lx - 0.3, ly, 0.9, 0.9), or, { t: plat(0.2), trait: false });
      break;
    }
  }
}

// ═════════════════════════════ Golem (Grondhal)
function golem(T, d, ctx) {
  const pierre = rampe('#8a8278'), clair = rampe('#a8a094'), mousse = rampe('#5a9a3a'), cristal = rampe('#7ae08a');
  const lueur = 0.5 + 0.5 * Math.sin(ctx.phase);
  const fissure = (x, y) => (Math.abs(Math.sin(x * 1.3 + y * 0.7)) < 0.09 && y > -20);
  for (const s of [-1, 1]) T.peindre(ou(rect(Math.min(s * 1.6, s * 6.2), -7, Math.max(s * 1.6, s * 6.2), -1), ell(s * 4, -1, 3.2, 1.4)), pierre, { t: vol(s * 3, -5, 4, 4), groupe: 'jambe' + s });
  T.peindre(ell(0, -13.5, 9.4, 8.6), (x, y) => (fissure(x, y) ? pierre.d : ton(pierre, vol(-2, -17, 9, 8)(x, y))), { groupe: 'corps' });
  T.peindre(et(ell(0, -13.5, 9.4, 8.6), (x, y) => y < -18.6 + Math.sin(x * 1.7) * 0.8), mousse, { t: vol(-2, -21, 8, 2), groupe: 'corps' });
  const rune = mix(cristal.s, hex('#e2ffc8'), lueur);
  T.peindre(ou(trait(0, -15.5, 0, -9.5, 0.5), trait(-2.2, -13, 2.2, -13, 0.45), trait(-1.6, -10.4, 1.6, -10.4, 0.4)), () => rune, { trait: false });
  for (const s of [-1, 1]) {
    T.peindre(ell(s * 9.8, -16.4, 4, 3.6), pierre, { t: vol(s * 9.8 - 1.5, -18, 4, 4), groupe: 'epaule' + s });
    T.peindre(trait(s * 10.2, -14, s * 11.2, -7.6, 2.4), pierre, { t: vol(s * 10.6, -12, 3, 4), groupe: 'bras' + s });
    T.peindre(ell(s * 11.2, -5.6, 3.3, 3), clair, { t: vol(s * 11 - 1, -6.5, 3, 3), groupe: 'poing' + s });
    for (const [dx, h] of [[-1.6, 3.2], [0.4, 4.6], [2.2, 2.8]]) {
      const x = s * 9.8 + dx * s;
      T.peindre(poly([[x - 0.9, -18.8], [x + 0.25 * s, -18.8 - h], [x + 0.9, -18.8]]), cristal, { t: (px) => (px < x ? 0.05 : 0.45) - lueur * 0.05, trait: false });
    }
  }
  T.peindre(ell(0, -22.4, 5.6, 4.6), clair, { t: vol(-1.5, -24, 5, 4), groupe: 'tete' });
  T.peindre(et(ell(0, -22.4, 5.6, 4.6), (x, y) => y < -25.2 + Math.sin(x * 2) * 0.5), mousse, { t: plat(0.35), groupe: 'tete' });
  const oeil = mix(rampe(d.yeux).b, BLANC, 0.3 * lueur), Y = T.Y(-22.4), g = T.k > 1.2;
  for (const s of [-1, 1]) {
    const x0 = T.cx + (s < 0 ? (g ? -4 : -3) : (g ? 2 : 1));
    for (let i = 0; i < 2; i++) T.px(x0 + i, Y, oeil);
    if (g) for (let i = 0; i < 2; i++) T.px(x0 + i, Y + 1, rampe(d.yeux).s);
  }
  for (let i = -1; i <= 0; i++) T.px(T.cx + i, Y + (g ? 4 : 3), pierre.d);
}

// ═════════════════════════════ Personnage complet
function dessinerPersonnage(p, d, F, f) {
  const T = new Toile(F.N, F.k, F.N / 2, F.sol);
  const ctx = { p, f, phase: (f / F.images) * Math.PI * 2, grand: F.k > 1.2, cligne: F.images >= 8 ? f === Math.floor(F.images * 0.7) : f === 3 && graine(p.id) % 2 === 0 };
  if (d.carrure === 'golem') { golem(T, d, ctx); return T; }
  const G = gabarit(d);
  if (d.ailes) ailes(T, d, ctx);
  if (d.cape) cape(T, d, ctx);
  if (d.queue) { // queue de dragon, derrière les jambes
    const r = rampe(d.queue), o = ctx.grand ? Math.sin(ctx.phase) * 0.6 : 0;
    T.peindre(ou(trait(1.5, -6, 6, -2, 1.7), trait(6, -2, 10, -1.6 + o * 0.5, 1.3), trait(10, -1.6 + o * 0.5, 12.4, -4.6 + o, 0.9), poly([[12, -4 + o], [13.8, -7.4 + o], [11.4, -5.2 + o]])), r, { t: (x, y) => borne(0.35 + (y + 3) * 0.08), groupe: 'queue' });
  }
  if ((d.tete ?? []).some((a) => a === 'capuche' || a === 'voile')) capucheArriere(T, d);
  cheveuxArriere(T, d, ctx);
  jambes(T, d, G);
  torse(T, d, G, ctx);
  const L = POSE_GAUCHE[d.arme];
  bras(T, d, G, -1, L);
  const H = [G.main[0], G.main[1]];
  if (d.arme === 'dagues' || d.arme?.startsWith('eventails')) bras(T, d, G, -1, [-H[0], H[1]]);
  if (L) bouclier(T, d, L, ctx);
  epaulieres(T, d, G);
  // Tête
  const peau = rampePeau(d.peau);
  if (d.oreilles) T.peindre(miroir(poly([[-6.6, -23.4], [-11, -26.4], [-7.4, -19.6]])), peau, { t: (x) => (x < 0 ? 0.35 : 0.6), groupe: 'oreille', ligne: 's' });
  else T.peindre(miroir(ell(-7.5, -21.6, 1.3, 1.7)), peau, { t: (x) => (x < 0 ? 0.4 : 0.65), groupe: 'oreille', ligne: 's' });
  T.peindre(ell(0, -23, 7.5, 7), peau, { t: (x, y) => borne(vol(0, -23, 7.5, 7)(x, y) + 0.12, 0.32, 0.8), groupe: 'tete', ligne: 's' });
  visage(T, d, ctx);
  if (d.barbe) T.peindre(ou(et(ell(0, -17.6, 5.6, 2.8), (x, y) => y > -18 + (Math.abs(x) < 1.5 ? 0.6 : 0)), et(ell(0, -23, 7.5, 7), rect(-7.5, -21, -5, -16), (x, y) => x < -5.2), et(ell(0, -23, 7.5, 7), rect(5, -21, 7.5, -16), (x) => x > 5.2)), rampe(d.cheveux), { t: vol(-1, -17, 5, 3, 0.1), groupe: 'barbe' });
  if (d.masque) T.peindre(et(ell(0, -23, 7.6, 7.1), rect(-8, -19.4, 8, -15)), rampe(d.c2), { t: vol(-1, -18, 6, 2), groupe: 'masque' });
  cheveuxAvant(T, d);
  teteAccessoires(T, d, ctx);
  // Une orbe flotte devant la main : on la dessine après le bras.
  if (d.arme === 'orbe') { bras(T, d, G, 1); arme(T, d, H, ctx); } else { arme(T, d, H, ctx); bras(T, d, G, 1); }
  return T;
}

// ═════════════════════════════ Fond, particules, cadre
export function graine(id) { let h = 2166136261; for (const c of id) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; }
export function hasard(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

function fond(p, F, f) {
  const { N, k, sol } = F, el = EL[p.element], [f0, f1] = el.fond.map(hex), aura = hex(el.aura), terre = hex(el.sol);
  const cx = N / 2, cy = sol - 20 * k, hor = sol - 5 * k;
  return Array.from({ length: N * N }, (_, i) => {
    const x = i % N, y = Math.floor(i / N);
    let c = mix(f0, f1, y / hor);
    if (p.rarete !== 'R') {
      const dh = Math.hypot(x + 0.5 - cx, (y + 0.5 - cy) * 1.05);
      c = mix(c, aura, borne(1 - dh / (17 * k)) * (p.rarete === 'SSR' ? 0.5 : 0.32));
    }
    if (p.rarete === 'SR' && (x + y) % 6 === 0 && (x - y + 96) % 6 === 0 && y < hor) c = mix(c, aura, 0.2);
    if (p.rarete === 'SSR' && y < hor) {
      const a = Math.atan2(y + 0.5 - cy, x + 0.5 - cx) + (f / F.images) * (Math.PI / 6);
      const sect = Math.floor(((a + Math.PI * 4) % (Math.PI * 2)) / (Math.PI / 6));
      if (sect % 2 === 0) c = mix(c, hex(el.clair), 0.14 * borne(1 - Math.hypot(x - cx, y - cy) / (N * 0.75)));
    }
    if (y >= hor) { // sol
      c = mix(terre, f1, 0.25 * borne(1 - (y - hor) / (6 * k)));
      if (y === hor) c = mix(c, aura, p.rarete === 'R' ? 0.15 : 0.35);
      const de = ((x + 0.5 - cx) / (13 * k)) ** 2 + ((y + 0.5 - sol) / (3 * k)) ** 2;
      if (p.rarete !== 'R' && de < 1) c = mix(c, aura, 0.25 * (1 - de));
      const ombre = ((x + 0.5 - cx) / (8.5 * k)) ** 2 + ((y + 0.5 - sol - 0.3 * k) / (1.7 * k)) ** 2;
      if (ombre < 1) c = mix(c, NOIR, 0.55);
    }
    const dc = Math.hypot(x + 0.5 - cx, y + 0.5 - N / 2) / (N * 0.72);
    return mix(c, [0, 0, 0], borne((dc - 0.55) * 1.3));
  });
}

/** Particules de l'élément (SR : quelques-unes, SSR : beaucoup), en boucle parfaite. */
function particules(p, F, f, devant) {
  const { N, images } = F, r = hasard(graine(p.id + (devant ? 'avant' : 'fond')));
  const part = rampe(EL[p.element].part), pts = [];
  const nb = p.rarete === 'SSR' ? (devant ? 5 : 18) : devant ? 0 : 5;
  const tour = f / images;
  for (let i = 0; i < nb; i++) {
    const x0 = r() * N, y0 = r() * N * 0.85, ph = r() * Math.PI * 2, vit = 1 + Math.floor(r() * 2);
    const dy = tour * N * (p.rarete === 'SSR' ? vit : 0.25 * vit);
    let x = x0, y;
    if (p.rarete !== 'SSR') { y = y0; if ((f + i) % 4 === 0) continue; }
    else if (p.element === 'nature') { y = (y0 + dy) % N; x = x0 + Math.sin(ph + tour * Math.PI * 4) * 1.5; }
    else if (p.element === 'lumiere') y = y0;
    else { y = (y0 - dy + N * 4) % N; if (p.element === 'eau') x = x0 + Math.sin(ph + tour * Math.PI * 4); }
    let c, forme = [[0, 0]];
    if (p.element === 'feu') { c = i % 3 ? part.b : part.h; forme = [[0, 0], [0, 1]]; }
    if (p.element === 'eau') { c = part.l; forme = i % 3 ? [[0, 0]] : [[0, -1], [-1, 0], [1, 0], [0, 1]]; }
    if (p.element === 'nature') { c = i % 4 ? rampe('#8ad06a').b : rampe('#ff9ac0').l; forme = [[0, 0], [1, 0], [0, 1]]; }
    if (p.element === 'lumiere') { const kk = Math.sin(ph + tour * Math.PI * 2 * vit); if (kk < 0.2) continue; c = part.h; forme = kk > 0.75 ? [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]] : [[0, 0]]; }
    if (p.element === 'ombre') { c = i % 2 ? part.b : part.s; forme = [[0, 0], [0, 1], [1, 1]]; }
    for (const [dx, dy2] of forme) pts.push([Math.round(x) + dx, Math.round(y) + dy2, c]);
  }
  return pts;
}

function cadre(p, F, f) {
  const { N, images } = F, pts = [];
  const r = rampe({ R: '#5dade2', SR: '#a77fc8', SSR: '#f2b640' }[p.rarete]);
  const gemme = rampe(EL[p.element].aura);
  const ep = p.rarete === 'R' ? 2 : 3;
  for (let i = 0; i < N; i++) for (let k = 0; k < ep; k++) {
    const t = k === 0 ? r.o : k === ep - 1 ? r.h : r.b;
    const motif = p.rarete === 'SSR' && k === 1 && i % 4 === 0 ? r.s : t;
    pts.push([i, k, k === ep - 1 ? r.l : motif], [k, i, k === ep - 1 ? r.l : motif], [i, N - 1 - k, k === ep - 1 ? r.s : motif], [N - 1 - k, i, k === ep - 1 ? r.s : motif]);
  }
  if (p.rarete !== 'R') {
    const taille = p.rarete === 'SSR' ? 7 : 4;
    for (const [cx, cy] of [[0, 0], [N - taille, 0], [0, N - taille], [N - taille, N - taille]]) {
      for (let y = 0; y < taille; y++) for (let x = 0; x < taille; x++) {
        const bord = x === 0 || y === 0 || x === taille - 1 || y === taille - 1;
        pts.push([cx + x, cy + y, bord ? r.o : ton(r, (x + y) / (taille * 2))]);
      }
      const g = Math.floor(taille / 2) - 1;
      pts.push([cx + g, cy + g, gemme.h], [cx + g + 1, cy + g, gemme.b], [cx + g, cy + g + 1, gemme.b], [cx + g + 1, cy + g + 1, gemme.d]);
    }
  }
  if (p.rarete === 'SSR') {
    const m = N / 2 - 1;
    for (const [x, y] of [[m, 0], [m, N - 3], [0, m], [N - 3, m]]) {
      pts.push([x, y, r.o], [x + 2, y, r.o], [x, y + 2, r.o], [x + 2, y + 2, r.o], [x + 1, y, gemme.l], [x, y + 1, gemme.l], [x + 1, y + 1, gemme.h], [x + 2, y + 1, gemme.s], [x + 1, y + 2, gemme.s]);
    }
    const per = (N - 1) * 4;
    for (const decal of [0, per / 2]) {
      const kk = Math.floor(((f / images) * per + decal) % per);
      const [x, y] = kk < N - 1 ? [kk, 1] : kk < 2 * (N - 1) ? [N - 2, kk - (N - 1)] : kk < 3 * (N - 1) ? [N - 1 - (kk - 2 * (N - 1)), N - 2] : [1, N - 1 - (kk - 3 * (N - 1))];
      for (const [dx, dy, c] of [[0, 0, BLANC], [1, 0, r.h], [-1, 0, r.h], [0, 1, r.h], [0, -1, r.h], [2, 0, r.l], [-2, 0, r.l], [0, 2, r.l], [0, -2, r.l]]) pts.push([x + dx, y + dy, c]);
    }
  }
  return pts;
}

/** Effets propres à certains SSR, par-dessus le fond. */
function effets(p, F, f, devant) {
  const { N, k, sol, images } = F, pts = [], cx = N / 2, ph = (f / images) * Math.PI * 2;
  if (p.id === 'ondine') { // perles d'eau en orbite
    for (let i = 0; i < 4; i++) {
      const a = ph + (i * Math.PI) / 2, x = cx + Math.cos(a) * 13 * k, y = sol - 14 * k + Math.sin(a) * 3 * k;
      if ((Math.sin(a) > 0) !== devant) continue;
      const e = rampe('#8ae0ff');
      for (const [dx, dy, c] of [[0, 0, e.l], [1, 0, e.b], [0, 1, e.b], [1, 1, e.s], [0, -1, e.h]]) pts.push([Math.round(x) + dx, Math.round(y) + dy, c]);
    }
  }
  if (p.id === 'vaelor' && !devant) { // volutes d'ombre au sol
    const o = rampe('#6a3aa0');
    for (let i = 0; i < 7; i++) {
      const x = cx - 14 * k + i * 4.6 * k, h = 3 + 2 * Math.sin(ph + i * 1.3);
      for (let j = 0; j < h * k; j++) pts.push([Math.round(x + Math.sin(ph * 2 + j * 0.5 + i) * 1.2), Math.round(sol - 1 - j), j < 2 ? o.s : o.b]);
    }
  }
  if (p.id === 'morvaine' && !devant) { // corbeaux qui volent autour d'elle (sur les côtés, derrière)
    const noir = hex('#140c1c'), oeil = hex('#e0b0ff'), bord = hex('#7a5ab0');
    const places = [[-17, -25, 0], [13, -31, 2.1], [-11, -34.5, 4.2]];
    for (const [px, py, q] of places) {
      const x = Math.round(cx + px * k + Math.sin(ph + q) * 2), y = Math.round(sol + py * k + Math.cos(ph * 2 + q) * 1.5);
      const bat = Math.sin(ph * 4 + q) > 0, s = px < 0 ? -1 : 1;
      const corps = [[0, 0], [1, 0], [2, 0], [1, 1], [-1, bat ? -1 : 1], [-2, bat ? -2 : 1], [-3, bat ? -3 : 2], [3, bat ? -1 : 1], [4, bat ? -2 : 1], [5, bat ? -3 : 2], [3 * s + 1, 0]];
      for (const [dx, dy] of corps) for (const [ex, ey] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) pts.push([x + dx + ex, y + dy + ey, bord]);
      for (const [dx, dy] of corps) pts.push([x + dx, y + dy, noir]);
      pts.push([x + 1 + s, y, oeil]);
    }
  }
  if (p.id === 'elwyn' && devant) { // lucioles
    const r = hasard(11), luc = hex('#eaff8a'), halo = hex('#8ad06a');
    for (let i = 0; i < 7; i++) {
      const x0 = cx + (r() - 0.5) * 34 * k, y0 = sol - 6 * k - r() * 34 * k, q = r() * 6;
      const x = Math.round(x0 + Math.sin(ph + q) * 2.5), y = Math.round(y0 + Math.cos(ph * 2 + q) * 1.5);
      if (Math.sin(ph * 2 + q * 3) < -0.4) continue;
      pts.push([x, y, luc], [x + 1, y, halo], [x - 1, y, halo], [x, y + 1, halo], [x, y - 1, halo]);
    }
  }
  if ((p.id === 'pyros' || p.id === 'ashkar') && devant) { // braises qui montent
    const r = hasard(7), feu = rampe('#ffa020');
    for (let i = 0; i < 6; i++) { const x = cx + (r() - 0.5) * 30 * k, y = (sol - ((f / images + r()) % 1) * 40 * k); pts.push([Math.round(x + Math.sin(ph + i)), Math.round(y), i % 2 ? feu.h : feu.b]); }
  }
  return pts;
}

// ═════════════════════════════ Composition
/**
 * Le personnage seul (avec contour), sur une toile carrée F.N : tableau de couleurs, null = transparent.
 * F : un FORMAT, ou tout objet { N, k, sol, images }.
 */
export function calque(p, F, f, rarete = p.rarete) {
  const { N } = F;
  const d = DESSINS[p.id] ?? D({ peau: '#f1c9a5', cheveux: '#5a3825', yeux: '#3a2a1a', coiffure: 'court', tenue: 'tunique', c1: '#5a5a6a', c2: '#c0a060', arme: 'epee' });
  const T = dessinerPersonnage(p, d, F, f);
  const q = f / F.images, bob = q >= 0.25 && q < 0.75 ? 1 : 0;
  T.respirer(bob, -6.2);
  T.traits();
  // Liseré de lumière de l'élément (SR, SSR) côté droit et haut
  if (rarete !== 'R') {
    const rim = hex(EL[p.element].clair), kk = rarete === 'SSR' ? 0.3 : 0.2, copie = T.c.slice();
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const c = copie[y * N + x];
      if (c && (!T.get(x + 1, y) || !T.get(x, y - 1))) T.c[y * N + x] = mix(c, rim, kk);
    }
  }
  // Contour extérieur
  const C = T.c.slice();
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    if (T.get(x, y)) continue;
    const v = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => T.get(x + dx, y + dy)).find(Boolean);
    if (v) C[y * N + x] = mix(v, NOIR, 0.82);
  }
  return C;
}

/** Image complète d'un personnage (fond, effets, personnage, cadre) à l'image f de l'animation. */
export function image(p, f) {
  const F = FORMAT[p.rarete], { N } = F;
  const B = fond(p, F, f);
  const set = (x, y, c) => { if (x >= 0 && y >= 0 && x < N && y < N && c) B[y * N + x] = c; };
  for (const [x, y, c] of particules(p, F, f, false)) set(x, y, c);
  for (const [x, y, c] of effets(p, F, f, false)) set(x, y, c);
  const C = calque(p, F, f);
  for (let i = 0; i < N * N; i++) if (C[i]) B[i] = C[i];
  for (const [x, y, c] of effets(p, F, f, true)) set(x, y, c);
  for (const [x, y, c] of particules(p, F, f, true)) set(x, y, c);
  for (const [x, y, c] of cadre(p, F, f)) set(x, y, c);
  return B;
}

/** Agrandit une image w×h (tableau de couleurs) d'un facteur E en tampon RGB. */
export function agrandir(B, w, h, E) {
  const W = w * E, H = h * E, buf = Buffer.alloc(W * H * 3);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const c = B[Math.floor(y / E) * w + Math.floor(x / E)], i = (y * W + x) * 3;
    buf[i] = c[0]; buf[i + 1] = c[1]; buf[i + 2] = c[2];
  }
  return buf;
}
// ═════════════════════════════ PNG
const CRC = new Uint32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc32 = (buf) => { let c = 0xffffffff; for (const b of buf) c = CRC[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
function chunk(type, data) {
  const t = Buffer.from(type), len = Buffer.alloc(4), crc = Buffer.alloc(4);
  len.writeUInt32BE(data.length); crc.writeUInt32BE(crc32(Buffer.concat([t, data])));
  return Buffer.concat([len, t, data, crc]);
}
export function png(W, H, rgb) {
  const raw = Buffer.alloc((W * 3 + 1) * H);
  for (let y = 0; y < H; y++) rgb.copy(raw, y * (W * 3 + 1) + 1, y * W * 3, (y + 1) * W * 3);
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

// ═════════════════════════════ GIF animé (palette commune, médiane coupée si plus de 256 couleurs)
function palette(images) {
  const compte = new Map();
  for (const B of images) for (const c of B) { const k = (c[0] << 16) | (c[1] << 8) | c[2]; compte.set(k, (compte.get(k) ?? 0) + 1); }
  let couleurs = [...compte.entries()].map(([k, n]) => [(k >> 16) & 255, (k >> 8) & 255, k & 255, n]);
  if (couleurs.length <= 256) return couleurs.map((c) => c.slice(0, 3));
  let boites = [couleurs];
  while (boites.length < 256) {
    let i = -1, ecart = -1, canal = 0;
    boites.forEach((b, j) => { if (b.length < 2) return; for (let ch = 0; ch < 3; ch++) { const v = b.map((c) => c[ch]); const e = Math.max(...v) - Math.min(...v); if (e > ecart) { ecart = e; i = j; canal = ch; } } });
    if (i < 0) break;
    const b = boites[i].sort((a, c) => a[canal] - c[canal]);
    const m = Math.floor(b.length / 2);
    boites.splice(i, 1, b.slice(0, m), b.slice(m));
  }
  return boites.map((b) => { const n = b.reduce((a, c) => a + c[3], 0); return [0, 1, 2].map((ch) => Math.round(b.reduce((a, c) => a + c[ch] * c[3], 0) / n)); });
}
const DICO = new Uint16Array(4096 * 256); // (préfixe, couleur) → code, 0 = absent
function lzw(indices, min) {
  const clear = 1 << min, fin = clear + 1, out = Buffer.allocUnsafe(Math.ceil(indices.length * 1.6) + 64);
  let n = 0, taille = min + 1, suivant = fin + 1, acc = 0, bits = 0;
  const emettre = (c) => { acc |= c << bits; bits += taille; while (bits >= 8) { out[n++] = acc & 255; acc >>>= 8; bits -= 8; } };
  DICO.fill(0); emettre(clear);
  let prefixe = indices[0];
  for (let i = 1; i < indices.length; i++) {
    const k = indices[i], cle = prefixe * 256 + k, trouve = DICO[cle];
    if (trouve) { prefixe = trouve; continue; }
    emettre(prefixe);
    if (suivant < 4096) { DICO[cle] = suivant++; if (suivant > 1 << taille && taille < 12) taille++; }
    else { emettre(clear); DICO.fill(0); taille = min + 1; suivant = fin + 1; }
    prefixe = k;
  }
  emettre(prefixe); emettre(fin);
  if (bits > 0) out[n++] = acc & 255;
  return Buffer.from(out.subarray(0, n));
}
const sousBlocs = (donnees) => { const l = []; for (let i = 0; i < donnees.length; i += 255) { const b = donnees.subarray(i, i + 255); l.push(Buffer.from([b.length]), b); } l.push(Buffer.from([0])); return l; };

/**
 * GIF joué une seule fois, qui ne contient que les différences d'une image à l'autre.
 * images : [{ idx: Uint8Array(W×H), delai }] en centièmes de s ; pal : 256 couleurs, la n° 0 sert de transparent.
 */
export function gifDifferences(images, W, H, pal) {
  const table = Buffer.alloc(768); pal.forEach((c, i) => table.set(c, i * 3));
  const ecran = Buffer.alloc(7); ecran.writeUInt16LE(W, 0); ecran.writeUInt16LE(H, 2); ecran[4] = 0xf7;
  const parts = [Buffer.from('GIF89a'), ecran, table];
  let avant = null;
  for (const { idx, delai } of images) {
    let x0 = 0, y0 = 0, x1 = W - 1, y1 = H - 1;
    if (avant) {
      x0 = W; y0 = H; x1 = -1; y1 = -1;
      for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) if (idx[i] !== avant[i]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; y1 = y; }
      if (x1 < 0) x0 = y0 = x1 = y1 = 0;
    }
    const w = x1 - x0 + 1, h = y1 - y0 + 1, zone = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y0 + y) * W + x0 + x; zone[y * w + x] = avant && avant[i] === idx[i] ? 0 : idx[i]; }
    const desc = Buffer.alloc(10); desc[0] = 0x2c; [x0, y0, w, h].forEach((v, k) => desc.writeUInt16LE(v, 1 + k * 2));
    parts.push(Buffer.from([0x21, 0xf9, 0x04, 0x05, delai & 255, delai >> 8, 0x00, 0x00]), desc, Buffer.from([8]), ...sousBlocs(lzw(zone, 8)));
    avant = idx;
  }
  parts.push(Buffer.from([0x3b]));
  return Buffer.concat(parts);
}

/** Palette de n couleurs (médiane coupée) d'un histogramme : Map couleur 0xRRVVBB → nombre de pixels. */
export function paletteDe(compte, n) {
  const boite = (l) => {
    let canal = 0, ecart = -1, poids = 0;
    for (let ch = 0; ch < 3; ch++) { let a = 255, b = 0; for (const c of l) { if (c[ch] < a) a = c[ch]; if (c[ch] > b) b = c[ch]; } if (b - a > ecart) { ecart = b - a; canal = ch; } }
    for (const c of l) poids += c[3];
    return { l, canal, note: l.length < 2 ? -1 : ecart * Math.cbrt(poids) };
  };
  const boites = [boite([...compte].map(([k, p]) => [(k >> 16) & 255, (k >> 8) & 255, k & 255, p]))];
  while (boites.length < n) {
    let i = 0; boites.forEach((b, j) => { if (b.note > boites[i].note) i = j; });
    const { l, canal, note } = boites[i];
    if (note < 0) break;
    l.sort((a, b) => a[canal] - b[canal]);
    const m = l.length >> 1;
    boites.splice(i, 1, boite(l.slice(0, m)), boite(l.slice(m)));
  }
  return boites.map(({ l }) => { const p = l.reduce((a, c) => a + c[3], 0); return [0, 1, 2].map((ch) => Math.round(l.reduce((a, c) => a + c[ch] * c[3], 0) / p)); });
}
/** GIF animé en boucle : images w×h (tableaux de couleurs), agrandies d'un facteur E, DELAI en centièmes de s. */
export function gif(images, w, h, ECHELLE, DELAI) {
  const W = w * ECHELLE, H = h * ECHELLE, pal = palette(images);
  const bitsPal = Math.max(1, Math.ceil(Math.log2(pal.length)));
  const tablePal = Buffer.alloc(3 * (1 << bitsPal));
  pal.forEach((c, i) => tablePal.set(c, i * 3));
  const cache = new Map();
  const indice = (c) => {
    const k = (c[0] << 16) | (c[1] << 8) | c[2];
    let i = cache.get(k);
    if (i === undefined) { let best = Infinity; pal.forEach((q, j) => { const e = (q[0] - c[0]) ** 2 + (q[1] - c[1]) ** 2 + (q[2] - c[2]) ** 2; if (e < best) { best = e; i = j; } }); cache.set(k, i); }
    return i;
  };
  const parts = [Buffer.from('GIF89a')];
  const ecran = Buffer.alloc(7); ecran.writeUInt16LE(W, 0); ecran.writeUInt16LE(H, 2); ecran[4] = 0x80 | (bitsPal - 1); parts.push(ecran, tablePal);
  parts.push(Buffer.from([0x21, 0xff, 0x0b, ...Buffer.from('NETSCAPE2.0'), 0x03, 0x01, 0x00, 0x00, 0x00])); // boucle infinie
  const min = Math.max(2, bitsPal);
  for (const B of images) {
    const petit = B.map(indice);
    const idx = new Uint8Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) idx[y * W + x] = petit[Math.floor(y / ECHELLE) * w + Math.floor(x / ECHELLE)];
    const gce = Buffer.from([0x21, 0xf9, 0x04, 0x00, DELAI & 255, DELAI >> 8, 0x00, 0x00]);
    const desc = Buffer.alloc(10); desc[0] = 0x2c; desc.writeUInt16LE(W, 5); desc.writeUInt16LE(H, 7);
    const donnees = lzw(idx, min), blocs = [];
    for (let i = 0; i < donnees.length; i += 255) { const b = donnees.subarray(i, i + 255); blocs.push(Buffer.from([b.length]), b); }
    parts.push(gce, desc, Buffer.from([min]), ...blocs, Buffer.from([0]));
  }
  parts.push(Buffer.from([0x3b]));
  return Buffer.concat(parts);
}

/** Lit un PNG 8 bits (RVB ou RVBA, non entrelacé) : { w, h, get(x, y) → [r, g, b] }. */
export function lirePng(b) {
  let o = 8, w, h, type; const idat = [];
  while (o < b.length) {
    const len = b.readUInt32BE(o), t = b.toString('ascii', o + 4, o + 8), dd = b.subarray(o + 8, o + 8 + len);
    if (t === 'IHDR') { w = dd.readUInt32BE(0); h = dd.readUInt32BE(4); type = dd[9]; if (dd[8] !== 8 || dd[12]) throw new Error('PNG non pris en charge (8 bits non entrelacé seulement)'); }
    if (t === 'IDAT') idat.push(dd);
    o += 12 + len;
  }
  const bpp = type === 6 ? 4 : type === 2 ? 3 : 0;
  if (!bpp) throw new Error('PNG non pris en charge (RVB ou RVBA seulement)');
  const raw = inflateSync(Buffer.concat(idat)), ligne = w * bpp, px = Buffer.alloc(h * ligne);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (ligne + 1)], src = raw.subarray(y * (ligne + 1) + 1, (y + 1) * (ligne + 1));
    const cur = px.subarray(y * ligne, (y + 1) * ligne), prev = y ? px.subarray((y - 1) * ligne, y * ligne) : null;
    for (let i = 0; i < ligne; i++) {
      const a = i >= bpp ? cur[i - bpp] : 0, bb = prev ? prev[i] : 0, c = prev && i >= bpp ? prev[i - bpp] : 0;
      let v = src[i];
      if (f === 1) v += a; else if (f === 2) v += bb; else if (f === 3) v += (a + bb) >> 1;
      else if (f === 4) { const p = a + bb - c, pa = Math.abs(p - a), pb = Math.abs(p - bb), pc = Math.abs(p - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? bb : c; }
      cur[i] = v & 255;
    }
  }
  return { w, h, get: (x, y) => { const k = y * ligne + x * bpp; return [px[k], px[k + 1], px[k + 2]]; } };
}
