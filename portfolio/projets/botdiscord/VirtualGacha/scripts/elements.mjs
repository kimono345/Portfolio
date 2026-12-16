// Icônes pixel art des 5 éléments : icones/el_<element>.png (16×16 agrandi ×8 = 128×128, fond transparent).
// Envoyées ensuite comme emojis de l'application : node --env-file=.env scripts/envoyer-emojis.mjs
import { deflateSync } from 'node:zlib';
import { writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';

const N = 16, ECHELLE = 8;
const dossier = path.join(import.meta.dirname, '..', 'icones');
mkdirSync(dossier, { recursive: true });

// ── PNG RGBA
const CRC = new Uint32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc32 = (buf) => { let c = 0xffffffff; for (const b of buf) c = CRC[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
function chunk(type, data) {
  const t = Buffer.from(type), len = Buffer.alloc(4), crc = Buffer.alloc(4);
  len.writeUInt32BE(data.length); crc.writeUInt32BE(crc32(Buffer.concat([t, data])));
  return Buffer.concat([len, t, data, crc]);
}
function png(w, h, rgba) {
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * Math.max(0, Math.min(1, t))));

/** Rendu : forme(x, y) → couleur ou null, puis contour automatique et agrandissement. */
function rendre(nom, forme, contour) {
  const img = Array.from({ length: N }, (_, y) => Array.from({ length: N }, (_, x) => forme(x + 0.5, y + 0.5)));
  const bord = [];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    if (img[y][x]) continue;
    if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => img[y + dy]?.[x + dx] && img[y + dy][x + dx] !== contour)) bord.push([x, y]);
  }
  for (const [x, y] of bord) img[y][x] = contour;
  const W = N * ECHELLE, buf = Buffer.alloc(W * W * 4);
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    const c = img[Math.floor(y / ECHELLE)][Math.floor(x / ECHELLE)];
    if (!c) continue;
    const k = (y * W + x) * 4; buf[k] = c[0]; buf[k + 1] = c[1]; buf[k + 2] = c[2]; buf[k + 3] = 255;
  }
  writeFileSync(path.join(dossier, `${nom}.png`), png(W, W, buf));
}

// Éclairage venant d'en haut à gauche : t de 0 (lumière) à 1 (ombre).
const lumiere = (x, y, cx, cy, r) => 0.5 + ((x - cx) + (y - cy)) / (2.6 * r);

// ── Eau : goutte (cercle en bas, pointe en haut)
{
  const [clair, base, sombre, reflet] = ['#9fe0ff', '#2f8fe0', '#174f9a', '#ffffff'].map(hex);
  rendre('el_eau', (x, y) => {
    const cx = 8, cy = 10, r = 5;
    const dedans = (x - cx) ** 2 + (y - cy) ** 2 <= r * r || (y < cy && y > 1.5 && Math.abs(x - cx) <= (y - 1.5) * (r / (cy - 1.5)));
    if (!dedans) return null;
    if ((x > 5 && x < 6.5 && y > 8 && y < 11) || (x > 6 && x < 7.5 && y > 6.5 && y < 8)) return reflet;
    const t = lumiere(x, y, cx, cy, r);
    return t < 0.5 ? mix(clair, base, t * 2) : mix(base, sombre, (t - 0.5) * 2);
  }, hex('#0b2a55'));
}

// ── Feu : flamme en couches (rouge → orange → jaune → cœur clair), pointe penchée
{
  const couches = ['#c8261a', '#f07a1c', '#ffc23a', '#fff3b0'].map(hex);
  const flamme = (x, y, s) => {
    const cx = 8, cy = 11, r = 4.6 * s, h = 10 * s;
    if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r) return true;
    if (y >= cy || y < cy - h) return false;
    const k = (cy - y) / h; // 0 en bas, 1 à la pointe
    const axe = cx + 1.6 * Math.sin(k * Math.PI * 0.9) * s;
    return Math.abs(x - axe) <= r * (1 - k) ** 0.85;
  };
  rendre('el_feu', (x, y) => {
    if (!flamme(x, y, 1)) {
      // petite flammèche à droite
      const fx = 12.5, fy = 6;
      if ((x - fx) ** 2 / 1.2 + (y - fy) ** 2 / 3 <= 1) return couches[1];
      return null;
    }
    if (flamme(x, y + 1.2, 0.35)) return couches[3];
    if (flamme(x, y + 0.6, 0.6)) return couches[2];
    if (flamme(x, y + 0.2, 0.82)) return couches[1];
    return couches[0];
  }, hex('#4a0d06'));
}

// ── Nature : feuille en diagonale avec nervure et tige
{
  const [clair, base, sombre, nervure, tige] = ['#9be07a', '#3fae4f', '#1f6b30', '#d6f5b0', '#6b4a24'].map(hex);
  rendre('el_nature', (x, y) => {
    // repère tourné de 45° : u le long de la feuille, v en travers
    const u = ((x - 8) - (y - 8)) / Math.SQRT2, v = ((x - 8) + (y - 8)) / Math.SQRT2;
    const L = 6.6, l = 3.6;
    if (u < -L - 2.2 && u > -L - 4 && Math.abs(v) < 0.7) return tige;
    const lim = l * Math.sqrt(Math.max(0, 1 - (u / L) ** 2)) * (u > 0 ? 1 - 0.25 * (u / L) : 1);
    if (Math.abs(v) > lim || Math.abs(u) > L) {
      if (u <= -L && u > -L - 2.4 && Math.abs(v) < 0.7) return tige;
      return null;
    }
    if (Math.abs(v) < 0.5 && u > -L + 0.6 && u < L - 1) return nervure;
    if (Math.abs(Math.abs(v) - (u + 4) * 0.5) < 0.45 && u > -3 && u < 3 && Math.abs(v) > 0.6) return nervure; // nervures secondaires
    const t = 0.5 + v / (2.2 * l);
    return t < 0.5 ? mix(clair, base, t * 2) : mix(base, sombre, (t - 0.5) * 2);
  }, hex('#0f3518'));
}

// ── Lumière : soleil (disque + 8 rayons)
{
  const [coeur, base, sombre, rayon] = ['#fff6c8', '#f2c84b', '#d8901c', '#ffd75a'].map(hex);
  rendre('el_lumiere', (x, y) => {
    const cx = 8, cy = 8, d = Math.hypot(x - cx, y - cy);
    if (d <= 3.8) {
      const t = lumiere(x, y, cx, cy, 3.8);
      return d < 1.6 && t < 0.6 ? coeur : t < 0.5 ? mix(coeur, base, t * 2) : mix(base, sombre, (t - 0.5) * 2);
    }
    const a = Math.atan2(y - cy, x - cx), secteur = Math.round(a / (Math.PI / 4)) * (Math.PI / 4);
    const ecart = Math.abs(Math.sin(a - secteur)) * d;
    const long = Math.round(a / (Math.PI / 4)) % 2 === 0 ? 7.4 : 6.4; // rayons droits plus longs
    if (d >= 4.9 && d <= long && ecart < 0.75) return rayon;
    return null;
  }, hex('#6b4a0a'));
}

// ── Ombre : croissant de lune + deux étoiles
{
  const [clair, base, sombre, etoile] = ['#c9a8ff', '#7b4bc4', '#3b1f6e', '#e8dcff'].map(hex);
  rendre('el_ombre', (x, y) => {
    const dans = (x - 7.5) ** 2 + (y - 8.5) ** 2 <= 36 && (x - 10.3) ** 2 + (y - 6.4) ** 2 > 22;
    if (dans) {
      const t = lumiere(x, y, 6, 10, 6);
      return t < 0.5 ? mix(clair, base, t * 2) : mix(base, sombre, (t - 0.5) * 2);
    }
    // étoiles en croix
    for (const [ex, ey, r] of [[12.5, 11.5, 1], [13.5, 3.5, 1]]) {
      if ((Math.abs(x - ex) < 0.6 && Math.abs(y - ey) <= r + 0.5) || (Math.abs(y - ey) < 0.6 && Math.abs(x - ex) <= r + 0.5)) return etoile;
    }
    return null;
  }, hex('#1a0c33'));
}

// ═════════════════════════════ Classes : icones/ro_<classe>.png
/** Distance d'un point au segment [a, b], et position t (0 en a, 1 en b). */
function segment(x, y, [ax, ay], [bx, by]) {
  const dx = bx - ax, dy = by - ay, t = borneT(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy));
  return { d: Math.hypot(x - (ax + t * dx), y - (ay + t * dy)), t, cote: (x - ax) * dy - (y - ay) * dx };
}
const borneT = (t) => Math.max(0, Math.min(1, t));
/** Test « point dans le polygone » (pts : [[x, y], …]). */
const dansPoly = (pts) => (x, y) => {
  let dedans = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i], [xj, yj] = pts[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) dedans = !dedans;
  }
  return dedans;
};

// ── DPS : deux épées croisées
{
  const [acierH, acier, acierS] = ['#f4f7fb', '#b9c3cf', '#6f7a88'].map(hex);
  const [orH, or, orS] = ['#ffe9a0', '#e8b442', '#9a6a1a'].map(hex);
  const cuir = hex('#6b3a1e');
  const epee = (x, y, poignee, pointe) => {
    const lame = segment(x, y, poignee, pointe);
    const dir = [(pointe[0] - poignee[0]) / 12.7, (pointe[1] - poignee[1]) / 12.7];
    const garde = [poignee[0] + dir[0] * 3.2, poignee[1] + dir[1] * 3.2];
    const perp = [-dir[1], dir[0]];
    const g = segment(x, y, [garde[0] - perp[0] * 2, garde[1] - perp[1] * 2], [garde[0] + perp[0] * 2, garde[1] + perp[1] * 2]);
    if (g.d < 0.7) return g.t < 0.5 ? orH : or;
    if (Math.hypot(x - poignee[0], y - poignee[1]) < 1.1) return orS; // pommeau
    if (lame.t < 0.24 && lame.d < 0.6) return cuir; // poignée
    if (lame.t >= 0.24 && lame.d < 1.05 - lame.t * 0.35) return lame.cote > 0.3 ? acierS : lame.cote < -0.3 ? acierH : acier;
    return null;
  };
  rendre('ro_dps', (x, y) => epee(x, y, [2.5, 13.5], [13.5, 2.5]) ?? epee(x, y, [13.5, 13.5], [2.5, 2.5]), hex('#1c1a24'));
}

// ── Debuffer : crâne violet
{
  const [clair, base, sombre, creux] = ['#f0dcff', '#b98ae8', '#7445ad', '#2a0f45'].map(hex);
  rendre('ro_debuffer', (x, y) => {
    const crane = ((x - 8) / 6) ** 2 + ((y - 6.6) / 5.3) ** 2 <= 1, machoire = Math.abs(x - 8) < 3.6 && y > 9 && y < 14;
    if (!crane && !machoire) return null;
    if (Math.hypot(x - 5.4, (y - 7) * 0.95) < 1.7 || Math.hypot(x - 10.6, (y - 7) * 0.95) < 1.7) return creux; // yeux
    if (Math.abs(x - 8) < 0.7 && y > 9 && y < 10.6) return creux; // nez
    if (y > 11.6 && (Math.floor(x) === 6 || Math.floor(x) === 9)) return creux; // dents
    const t = lumiere(x, y, 8, 8, 6);
    return t < 0.4 ? clair : t < 0.68 ? base : sombre;
  }, hex('#1c0a30'));
}

// ── Controller : cadenas bleu acier
{
  const [clair, base, sombre, serrure] = ['#c8ecff', '#4a9ae0', '#22588f', '#0c2440'].map(hex), [acierH, acier] = ['#eef4fa', '#93a2b4'].map(hex);
  rendre('ro_controller', (x, y) => {
    if (y > 7 && y < 14.5 && Math.abs(x - 8) < 5.5) {
      if (Math.hypot(x - 8, y - 10) < 1.3 || (Math.abs(x - 8) < 0.6 && y > 10 && y < 13)) return serrure;
      return y < 8.2 || x < 3.6 ? clair : y > 13.2 || x > 12.4 ? sombre : base;
    }
    const d = Math.hypot(x - 8, y - 5.6); // anse
    if (y <= 7 && (y < 5.6 ? d < 4.4 && d > 2.3 : Math.abs(x - 8) < 4.4 && Math.abs(x - 8) > 2.3)) return x < 8 ? acierH : acier;
    return null;
  }, hex('#081a2e'));
}

// ── Healer : cœur avec une croix de soin
{
  const [clair, base, sombre] = ['#ff9aa8', '#e8455a', '#a01a32'].map(hex);
  const blanc = hex('#ffffff'), blancS = hex('#ffe0e6');
  rendre('ro_healer', (x, y) => {
    const u = (x - 8) / 6.1, v = -(y - 8.6) / 5.4;
    if ((u * u + v * v - 1) ** 3 - u * u * v ** 3 > 0) return null;
    if ((Math.abs(x - 8) < 1 && y > 5 && y < 11) || (Math.abs(y - 8) < 1 && x > 5 && x < 11)) return x > 8 || y > 8 ? blancS : blanc;
    if (Math.hypot(x - 4.2, y - 4.4) < 1.1) return blanc; // reflet
    const t = 0.5 + ((x - 8) + (y - 8)) / 14;
    return t < 0.42 ? clair : t < 0.7 ? base : sombre;
  }, hex('#3a0812'));
}

// ── Support : étincelles dorées
{
  const [coeur, clair, base, sombre] = ['#ffffff', '#fff3b0', '#ffd75a', '#d8901c'].map(hex);
  const etincelle = (x, y, cx, cy, r) => {
    const dx = Math.abs(x - cx), dy = Math.abs(y - cy);
    if (Math.sqrt(dx) + Math.sqrt(dy) > Math.sqrt(r)) return null;
    const d = Math.hypot(dx, dy) / r;
    return d < 0.15 ? coeur : d < 0.35 ? clair : (x - cx) + (y - cy) > 0.5 ? sombre : base;
  };
  rendre('ro_support', (x, y) => etincelle(x, y, 6.5, 9, 6.2) ?? etincelle(x, y, 12.5, 3.5, 3.2) ?? etincelle(x, y, 12.5, 12, 3), hex('#5a3a0a'));
}

console.log('10 icônes générées dans icones/ (5 éléments, 5 classes)');
