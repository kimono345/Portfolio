// Décors des combats, dessinés pixel par pixel : l'arène du Nexus et un lieu par boss.
// Le style Moderne montre à la place les décors peints de decors/ (un par lieu, en 16:9, le sujet au centre pour les téléphones).
// Une scène fait toujours 180 pixels de haut ; sa largeur suit l'écran, et les éléments des côtés restent accrochés aux bords.
import { moderne } from './style.js';
const H = 180, HZ = 104; // HZ : ligne d'horizon
const TRAME = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
const hasard = (g) => () => { g = (g + 0x6d2b79f5) | 0; let t = Math.imul(g ^ (g >>> 15), 1 | g); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

/** Pinceaux d'une scène de largeur W. */
function pinceaux(x, W, graine) {
  const r = hasard(graine), C = Math.round(W / 2);
  const p = (i, j, c, l = 1, h = 1) => { x.fillStyle = c; x.fillRect(Math.round(i), Math.round(j), Math.round(l), Math.round(h)); };
  const seuil = (i, j) => TRAME[(j & 3) * 4 + (i & 3)];
  /** Remplit une zone : v(x, y) donne un rang dans la palette c, tramé entre deux couleurs. Rang négatif : rien. */
  const nappe = (x0, y0, x1, y1, c, v) => {
    for (let j = Math.max(0, Math.floor(y0)); j < Math.min(H, y1); j++) for (let i = Math.max(0, Math.floor(x0)); i < Math.min(W, x1); i++) {
      const k = Math.floor(v(i, j) + seuil(i, j)); if (k >= 0) p(i, j, c[Math.min(c.length - 1, k)]);
    }
  };
  const trait = (x1, y1, x2, y2, c, l = 1, h = 1) => { const n = Math.ceil(Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1))) || 1; for (let k = 0; k <= n; k++) p(x1 + ((x2 - x1) * k) / n, y1 + ((y2 - y1) * k) / n, c, l, h); };
  const forme = (pts, c) => {
    const ys = pts.map((q) => q[1]);
    for (let j = Math.max(0, Math.floor(Math.min(...ys))); j < Math.min(H, Math.max(...ys)); j++) {
      const s = [];
      for (let k = 0, q = pts.length - 1; k < pts.length; q = k++) { const [x1, y1] = pts[k], [x2, y2] = pts[q]; if ((y1 > j + 0.5) !== (y2 > j + 0.5)) s.push(((x2 - x1) * (j + 0.5 - y1)) / (y2 - y1) + x1); }
      s.sort((a, b) => a - b);
      for (let k = 0; k + 1 < s.length; k += 2) { const a = Math.round(s[k]), b = Math.round(s[k + 1]); if (typeof c === 'function') for (let i = a; i < b; i++) p(i, j, c(i, j)); else p(a, j, c, b - a); }
    }
  };
  /** Dessine deux fois : à gauche, puis en miroir à droite. f reçoit m(x) et un p qui suit le miroir. */
  const dehors = Math.max(0, Math.min(23, (180 - W) / 4)); // écran étroit : les côtés sortent un peu du cadre
  const cotes = (f) => { for (const s of [0, 1]) { const m = (i) => (s ? W - i + dehors : i - dehors); f({ s, m, p: (i, j, c, l = 1, h = 1) => p(s ? W - i - l + dehors : i - dehors, j, c, l, h), forme: (q, c) => forme(q.map(([i, j]) => [m(i), j]), c), trait: (x1, y1, x2, y2, c, l = 1, h = 1) => trait(m(x1) - (s ? l : 0), y1, m(x2) - (s ? l : 0), y2, c, l, h) }); } };
  /** Relief : une ligne de crête aléatoire, remplie jusqu'à y1. haut(d) : hauteur selon la distance au centre, de 0 à 1. */
  const relief = (y1, haut, c, pas = 4, saut = 4, crete) => { for (let i = 0; i < W; i += pas) { const h = haut(Math.min(1, Math.abs(i + pas / 2 - C) / 160)) + r() * saut; p(i, y1 - h, c, pas, h); if (crete) p(i, y1 - h, crete, pas, 1); } };
  /** Sol en perspective : bandes de plus en plus larges et lignes qui fuient vers le centre. */
  const sol = (c, ligne, { fuite = 26, bandes = 9 } = {}) => {
    nappe(0, HZ, W, H, c, (i, j) => ((j - HZ) / (H - HZ)) * (c.length - 1) * 0.9 - Math.abs(i - C) / 400);
    if (!ligne) return;
    for (let k = 1; k <= bandes; k++) p(0, HZ + (H - HZ) * (k / bandes) ** 1.9, ligne, W, 1);
    for (let k = -14; k <= 14; k++) trait(C + k * 7, HZ, C + k * fuite * 1.6, H, ligne);
  };
  const etoiles = (n, y1, c = ['#ffffff', '#a8f6ff']) => { for (let k = 0; k < n; k++) p(r() * W, r() * y1, c[Math.floor(r() * c.length)]); };
  return { r, C, W, p, nappe, trait, forme, cotes, relief, sol, etoiles };
}

const SCENES = {
  /** Arène du Nexus : gradins pleins, projecteurs, et un grand hexagone néon au sol. */
  arene: { lum: '#46e6ff', dessin({ r, C, W, p, nappe, trait, forme, cotes, etoiles, sol }) {
    nappe(0, 0, W, HZ, ['#04050c', '#080b1f', '#100f33', '#1d1145', '#331457'], (i, j) => (j / HZ) * 4);
    etoiles(W / 5, 60);
    // Hexagones de lumière au-dessus de la piste
    for (const [R, c] of [[44, '#2b2360'], [34, '#1d4a6e']]) { const q = [0, 1, 2, 3, 4, 5].map((k) => [C + R * Math.sin((k * Math.PI) / 3), 44 - R * Math.cos((k * Math.PI) / 3)]); q.forEach(([a, b], k) => trait(a, b, ...q[(k + 1) % 6], c, 2)); }
    // Gradins : quatre rangs, plus hauts sur les côtés, avec les petites lumières du public
    for (let k = 0; k < 4; k++) {
      const c = ['#0c0d26', '#0f1230', '#13183c', '#182049'][k], haut = (i) => HZ - 10 - (3 - k) * (7 + (Math.abs(i - C) / 160) * 9) + 8;
      for (let i = 0; i < W; i++) { const y = Math.round(haut(i)); p(i, y, c, 1, HZ - y); p(i, y, ['#1c2150', '#232c66', '#2b387c', '#46e6ff'][k]); if (r() < 0.3) p(i, y + 2 + r() * 4, ['#46e6ff', '#ff4fa3', '#ffd36a', '#7b6cff', '#ffffff'][Math.floor(r() * 5)]); }
    }
    sol(['#070a1c', '#0b1029', '#101838', '#15204a'], '#1b2c62');
    // Piste : deux hexagones en perspective
    for (const [rx, ry, c, l] of [[96, 30, '#1f5f9c', 1], [84, 25, '#46e6ff', 2], [46, 13, '#2f7fc8', 1]]) { const y = 144, q = [[-1, 0], [-0.5, -1], [0.5, -1], [1, 0], [0.5, 1], [-0.5, 1]].map(([a, b]) => [C + a * Math.min(rx, W * 0.46 * (rx / 84)), y + b * ry]); q.forEach(([a, b], k) => trait(a, b, ...q[(k + 1) % 6], c, 1, l)); }
    // Pylônes : projecteur, bannière et liseré
    cotes(({ p, forme, trait, s }) => {
      const n = s ? '#ff4fa3' : '#46e6ff', f = s ? '#7a1f52' : '#155a80';
      nappe(s ? W - 90 : 0, 14, s ? W : 90, HZ + 30, ['#16305c', '#214a80'], (i, j) => { const a = s ? W - i : i, d = Math.abs(a - 14 - (j - 14) * 0.55); return d < 3 + (j - 14) * 0.16 ? 0.42 - d / 40 - j / 400 : -9; });
      forme([[0, 8], [17, 8], [20, 14], [20, 132], [24, 138], [24, 146], [0, 146]], '#05070f'); forme([[0, 10], [16, 10], [18, 15], [18, 132], [22, 139], [22, 144], [0, 144]], '#141f45');
      p(14, 16, '#2a417e', 2, 116); p(17, 16, n, 1, 116); p(0, 138, n, 21, 1); p(8, 8, '#ffffff', 9, 3); p(7, 11, n, 11, 1);
      forme([[2, 32], [13, 32], [13, 86], [7.5, 80], [2, 86]], f); p(2, 32, n, 11, 2); for (let k = -4; k <= 4; k++) p(7.5 - (4 - Math.abs(k)) / 1.4, 54 + k, '#ffffff', ((4 - Math.abs(k)) / 1.4) * 2 + 1); trait(2, 36, 2, 84, n); trait(12, 36, 12, 84, n);
    });
  } },

  /** Golgoth : le cratère. Un volcan au loin, des orgues de basalte et des chutes de lave. */
  golgoth: { lum: '#ff8a3c', dessin({ r, C, W, p, nappe, trait, forme, cotes, relief }) {
    nappe(0, 0, W, HZ, ['#0b0406', '#1b0708', '#330b0a', '#54130b', '#83240c', '#b8420f'], (i, j) => (j / HZ) * 4.6 - Math.abs(i - C) / 110);
    // Fumée
    for (let k = 0; k < 26; k++) { const a = C + (r() - 0.5) * (20 + k * 7), y = 42 - k * 1.7, l = 10 + k * 1.2; nappe(a - l, y - l / 2, a + l, y + l / 2, ['#1a0809', '#260c0c'], (i, j) => ((i - a) / l) ** 2 + ((j - y) / (l / 2)) ** 2 < 0.9 ? 0.5 : -9); }
    // Volcan
    forme([[C - 62, HZ], [C - 24, 56], [C - 11, 46], [C + 11, 46], [C + 22, 57], [C + 62, HZ]], (i, j) => (i < C - 4 + (j % 7) ? '#2b0d0c' : '#1a0809'));
    p(C - 11, 45, '#ffd36a', 22, 2); p(C - 9, 43, '#ff8a3c', 18, 2); p(C - 5, 40, '#ff5a1c', 9, 3);
    for (const [d, n] of [[-3, 58], [5, 40], [-9, 26]]) { let a = C + d; for (let j = 47; j < 47 + n; j++) { a += (r() - 0.5) * 1.6 + (d < 0 ? -0.35 : 0.35); p(a - 1, j, '#c8370c', 3); p(a, j, '#ffb347', 1); } }
    relief(HZ + 2, (d) => 4 + d * 18, '#160708', 6, 6, '#4a140d');
    nappe(0, HZ, W, H, ['#0c0506', '#14080a', '#1d0b0c', '#270f0e'], (i, j) => ((j - HZ) / 76) * 2.4 + Math.sin(i / 9 + j / 5) * 0.4);
    p(0, HZ + 1, '#ff7a24', W, 1); p(0, HZ + 2, '#8a2408', W, 1);
    // Fissures de lave au sol
    for (let k = 0; k < 9 + W / 40; k++) {
      let a = r() * W, y = HZ + 5 + r() * 24, v = (a - C) / 60; const n = 26 + r() * 50;
      for (let q = 0; q < n && y < H; q++) { const l = 1 + ((y - HZ) / 76) * 2.4; p(a - 1, y, '#5c1808', l + 2, 1); p(a, y, '#ff6a1c', l); if (l > 2) p(a + 1, y, '#ffd36a', l - 2); a += (r() - 0.5) * 5 + v * 0.7; if (r() < 0.7) y++; }
    }
    // Orgues de basalte et chutes de lave
    cotes(({ p }) => {
      for (const [a, l, y] of [[30, 9, 92], [23, 9, 70], [15, 10, 44], [7, 10, 24], [0, 9, 8]]) { const b = 150 - a * 0.5; p(a - 1, y - 1, '#050203', l + 2, b - y + 2); p(a, y, '#241014', l, b - y); p(a + l - 3, y, '#4a1a16', 3, b - y); p(a, y, '#6a2a1c', l, 2); for (let j = y + 9; j < b; j += 13) p(a, j + (a % 5), '#12080a', l - 3, 1); }
      for (let j = 30; j < 148; j++) { const d = Math.round(Math.sin(j / 7)); p(10 + d, j, '#c8370c', 7); p(11 + d, j, j % 5 < 3 ? '#ff8a2c' : '#ffb347', 4); p(12 + d, j, '#ffe27a', j % 3 ? 1 : 2); }
      for (let k = 0; k < 7; k++) p(4 - k, 144 + k, k < 2 ? '#ffe27a' : k < 4 ? '#ff8a2c' : '#a82c0a', 20 + k * 3, 1);
    });
    for (let k = 0; k < W / 6; k++) p(r() * W, r() * 130, r() < 0.4 ? '#ffd36a' : '#ff6a1c');
  } },

  /** Thalassa : le temple englouti. Rayons de lumière, colonnes brisées, corail et algues. */
  thalassa: { lum: '#7df0ff', dessin({ r, C, W, p, nappe, trait, forme, cotes, relief }) {
    nappe(0, 0, W, HZ + 4, ['#1b7f94', '#13667f', '#0e4d69', '#0a3852', '#07273d'], (i, j) => (j / HZ) * 3.6 + Math.abs(i - C) / 190);
    for (const [d, a, l] of [[-70, -0.5, 9], [-26, -0.2, 13], [18, 0.12, 8], [54, 0.4, 14], [110, 0.7, 10]]) nappe(0, 0, W, 150, ['#2a97a8'], (i, j) => { const e = Math.abs(i - (C + d + a * j)); return e < l + j * 0.1 ? -0.55 - j / 330 + (1 - e / (l + j * 0.1)) * 0.25 : -9; });
    relief(HZ + 2, (d) => 10 + d * 30, '#0a3147', 7, 9);
    // Temple au loin
    const q = C - 40; forme([[q - 4, 58], [C, 38], [C + 44, 58]], '#0f435b'); forme([[q + 8, 56], [C, 43], [C + 32, 56]], '#0a3045');
    p(q - 4, 58, '#1c6076', 88, 4); for (let k = 0; k < 6; k++) { const a = q + k * 14.4, y = k === 4 ? 80 : 62; p(a, y, '#134e66', 8, HZ - y); p(a + 1, y, '#23708a', 2, HZ - y); p(a + 5, y, '#0b374c', 1, HZ - y); if (y === 62) p(a - 1, 62, '#1c6076', 10, 2); }
    p(q - 8, HZ - 6, '#1c6076', 96, 3); p(q - 12, HZ - 3, '#154f66', 104, 4);
    nappe(0, HZ, W, H, ['#0a3042', '#0d3c4d', '#134a58', '#1b5a62'], (i, j) => ((j - HZ) / 76) * 2.6 + Math.sin(i / 14 + Math.sin(j / 4) * 1.5) * 0.35);
    for (let k = 0; k < W / 7; k++) { const y = HZ + 6 + r() ** 0.7 * 68; p(r() * W, y, r() < 0.5 ? '#23707a' : '#0a2c3c', 3 + ((y - HZ) / 76) * 12, 1); }
    // Colonnes brisées, coraux et algues
    cotes(({ p, forme, trait, s }) => {
      for (const [a, l, y, b] of [[27, 11, 66, 124], [2, 18, s ? 34 : 20, 150]]) {
        p(a - 1, y - 1, '#03121c', l + 2, b - y + 2); p(a, y, '#1d5a68', l, b - y); for (let k = 0; k < l; k += 4) { p(a + k, y, '#2f7f8a', 2, b - y); p(a + k + 3, y, '#123f50', 1, b - y); }
        for (let k = 0; k < l; k++) p(a + k, y - 1, '#03121c', 1, 1 + ((k * 7) % 5)); p(a - 3, b - 5, '#03121c', l + 6, 7); p(a - 2, b - 4, '#2f7f8a', l + 4, 2); p(a - 2, b - 2, '#1a5363', l + 4, 3);
      }
      const corail = (a, y, h, c, v) => { trait(a, y, a, y - h, c, 2); for (let k = 0; k < 4; k++) { const d = k % 2 ? 1 : -1, z = y - h * (0.3 + k * 0.17); trait(a, z, a + d * (4 + (k % 3)), z - 5, c, 2); p(a + d * (4 + (k % 3)), z - 6, v, 2, 1); } p(a, y - h - 1, v, 2, 1); };
      corail(20, 156, 22, '#c43f63', '#ff8fa6'); corail(10, 162, 16, '#d9762c', '#ffbf6a'); corail(40, 134, 12, '#8a3f9c', '#d98cf0'); corail(32, 160, 11, '#c43f63', '#ff8fa6');
      for (const [a, h] of [[2, 58], [7, 40], [46, 26], [51, 34]]) for (let j = 0; j < h; j++) { const y = (a > 40 ? 138 : 166) - j; p(a + Math.sin(j / 6 + a) * 2.4, y, j % 6 < 3 ? '#1f8a5c' : '#166b4c', 2); }
    });
    for (let k = 0; k < W / 9; k++) { const a = r() * W, y = r() * 150, t = r() < 0.3 ? 3 : 1; if (t === 1) p(a, y, '#a8f6ff'); else { p(a, y - 1, '#a8f6ff', 2, 1); p(a, y + 2, '#5cc4d4', 2, 1); p(a - 1, y, '#a8f6ff', 1, 2); p(a + 2, y, '#5cc4d4', 1, 2); } }
    for (const [d, y] of [[-58, 30], [-52, 34], [-64, 35], [56, 22], [62, 26]]) { p(C + d, y, '#07273d', 4, 2); p(C + d + (d < 0 ? -2 : 4), y - 1, '#07273d', 2, 4); }
  } },

  /** Sylvaran : la clairière la nuit. Arbres géants en trois plans, brume, champignons lumineux. */
  sylvaran: { lum: '#b6f25a', dessin({ r, C, W, p, nappe, trait, forme, cotes, relief }) {
    nappe(0, 0, W, HZ + 4, ['#04120e', '#072019', '#0c3326', '#154c34', '#246a41', '#3f8a4c'], (i, j) => 4.7 - Math.hypot((i - C) * 0.8, (j - 62) * 1.1) / 20);
    for (let j = -11; j <= 11; j++) { const l = Math.sqrt(121 - j * j); p(C - l, 40 + j, '#d8f7b0', l * 2); } p(C - 6, 34, '#b2de8c', 5, 4); p(C + 2, 42, '#b2de8c', 4, 3); p(C - 3, 46, '#c3ea9c', 3, 2);
    // Troncs au loin, de plus en plus proches et sombres
    for (const [n, l, y, c] of [[W / 15, 4, HZ, '#12402e'], [W / 26, 7, HZ + 4, '#0b2c21']]) for (let k = 0; k < n; k++) { const a = ((k + r() * 0.7) / n) * W; if (Math.abs(a - C) < 24 + l * 3) continue; p(a, 0, c, l, y); p(a - 1, y - 5, c, l + 2, 6); trait(a, 26 + r() * 24, a - 12, 12 + r() * 14, c, 1, 2); trait(a + l, 26 + r() * 24, a + l + 12, 12 + r() * 14, c, 1, 2); }
    relief(HZ + 4, (d) => 3 + d * 10, '#0a2a1f', 3, 7);
    nappe(0, HZ - 22, W, HZ + 14, ['#2c6b4a'], (i, j) => -0.5 - Math.abs(j - HZ + 3) / 32 + Math.sin(i / 17) * 0.12);
    nappe(0, HZ + 2, W, H, ['#06170f', '#0a2216', '#0f301d', '#163f24'], (i, j) => ((j - HZ) / 76) * 1.6 + 1.3 - Math.abs(i - C) / (40 + (j - HZ) * 1.4) + Math.sin(i / 5 + j / 3) * 0.25);
    for (let k = 0; k < W * 0.7; k++) { const y = HZ + 6 + r() * 72, h = 1 + ((y - HZ) / 76) * 4; p(r() * W, y - h, r() < 0.3 ? '#3a8a48' : '#1c5530', 1, h); }
    // Grands arbres, racines, ruines moussues, champignons
    cotes(({ p, forme, trait, s }) => {
      forme([[0, 0], [24, 0], [20, 30], [18, 70], [21, 112], [32, 134], [50, 146], [30, 146], [20, 140], [14, 154], [0, 160]], '#020a07');
      forme([[0, 0], [21, 0], [18, 30], [16, 70], [19, 114], [29, 135], [40, 143], [24, 140], [14, 132], [10, 150], [0, 156]], (i, j) => ((i * 3 + Math.round(Math.sin(j / 9) * 4)) % 13 < 2 ? '#0c2219' : '#16382a'));
      trait(17, 20, 17, 108, '#2f6b45', 1); trait(18, 26, 46, 8, '#020a07', 1, 5); trait(18, 27, 46, 9, '#16382a', 1, 3);
      for (const [a, y, l] of [[8, 4, 20], [30, 0, 16], [48, 4, 12], [20, 12, 12]]) for (let j = -5; j <= 5; j++) { const e = l * Math.sqrt(1 - (j / 6) ** 2); p(a - e, y + j, j < -2 ? '#1f5c38' : '#0e3323', e * 2); }
      for (const [a, h] of [[24, 34], [33, 22], [41, 30], [52, 18]]) for (let j = 0; j < h; j++) { p(a + Math.sin(j / 5) * 1.2, 8 + j, '#1f5c38'); if (j % 6 === 3) p(a + 1, 8 + j, '#4aa858', 2, 1); }
      const y0 = s ? 116 : 120; p(36, y0 - 20, '#020a07', 14, 30); p(37, y0 - 19, '#2b4a40', 12, 28); p(37, y0 - 19, '#5a9c5a', 12, 2); p(37, y0 - 8, '#1a322b', 12, 1); p(42, y0 - 18, '#1a322b', 1, 10); p(40, y0 - 4, '#8df27a', 1, 5); p(42, y0 - 4, '#8df27a', 3, 1); p(44, y0 - 4, '#8df27a', 1, 5);
      for (const [a, y, t] of [[12, 160, 5], [21, 156, 3], [31, 150, 4], [54, 134, 2]]) { p(a - 1, y - t, '#bfe8c4', 2, t); for (let j = 0; j < t; j++) p(a - t + (j ? 0 : 1), y - t - j, j ? '#46e6b0' : '#2aa884', t * 2 - (j ? j : 2), 1); p(a - 1, y - t - 1, '#dffff0', 2, 1); }
    });
    for (let k = 0; k < W / 8; k++) p(r() * W, 20 + r() * 130, r() < 0.5 ? '#d9ff8a' : '#7df0a0');
  } },

  /** Aurea : le sanctuaire au-dessus des nuages, au crépuscule. */
  aurea: { lum: '#ffd36a', dessin({ r, C, W, p, nappe, trait, forme, cotes }) {
    nappe(0, 0, W, HZ + 6, ['#171230', '#2b1a3f', '#4a2744', '#743b41', '#a05a38', '#c98638'], (i, j) => (j / HZ) * 4.8 - Math.abs(i - C) / 170);
    for (let k = 0; k < W / 9; k++) p(r() * W, r() * 40, '#ffe9b8');
    // Grand soleil et ses rayons
    nappe(0, 0, W, HZ, ['#d99a48'], (i, j) => { const a = Math.atan2(j - 62, i - C), d = Math.hypot(i - C, j - 62); return Math.floor((a / Math.PI) * 12 + 60.5) % 2 && d > 36 ? -0.62 - d / 420 : -9; });
    for (const [R, c] of [[33, '#8a5a34'], [31, '#e0a042'], [29, '#a86c36'], [22, '#f0bd5a'], [19, '#ffe09a']]) for (let j = -R; j <= R; j++) { const l = Math.sqrt(R * R - j * j); p(C - l, 62 + j, c, l * 2); }
    // Mer de nuages
    for (const [y, c, v, t] of [[84, '#7a4850', '#b0705a', 9], [94, '#5e3a52', '#d99a5c', 8], [103, '#453050', '#a86c5c', 7]]) for (let a = -10; a < W + 10; a += t * 1.5) { const R = t * (0.6 + r() * 0.7); for (let j = -R; j <= 0; j++) { const l = Math.sqrt(R * R - j * j); p(a - l, y + j, j < -R + 1.5 ? v : c, l * 2); } p(a - t, y, c, t * 2.4, HZ + 6 - y); }
    // Dalles de marbre
    nappe(0, HZ + 2, W, H, ['#2c2138', '#3a2b42', '#4c394c', '#5e4853'], (i, j) => ((j - HZ) / 76) * 2.2 + 0.7 - Math.abs(i - C) / 130);
    for (let k = 1; k <= 8; k++) p(0, HZ + 2 + 74 * (k / 8) ** 1.9, '#7a5a48', W, 1); for (let k = -12; k <= 12; k++) trait(C + k * 9, HZ + 2, C + k * 46, H, '#66494a'); p(0, HZ + 2, '#ffd36a', W, 1);
    nappe(C - 40, HZ + 3, C + 40, H, ['#d99a48'], (i, j) => -0.62 - Math.abs(i - C) / (60 + (j - HZ)) - (j - HZ) / 300);
    // Colonnes cannelées, chapiteaux d'or et tentures
    cotes(({ p, forme }) => {
      for (const [a, l, y, b] of [[31, 10, 34, 126], [2, 19, 12, 154]]) {
        p(a - 1, y, '#120d1c', l + 2, b - y); p(a, y, '#a89a98', l, b - y); for (let k = 0; k < l; k++) p(a + k, y, ['#c9bcb0', '#e8dccb', '#9a8a90', '#7c6c7c'][Math.floor((k / l) * 4) === 1 && k % 3 ? 1 : (k % 4)], 1, b - y); p(a + l * 0.72, y, '#5e5068', l * 0.28, b - y);
        for (const [z, h, e] of [[y - 8, 3, 5], [y - 5, 3, 3], [y - 2, 4, 1], [b - 6, 3, 2], [b - 3, 4, 4]]) { p(a - e - 1, z - 1, '#120d1c', l + 2 * e + 2, h + 2); p(a - e, z, '#c98a2c', l + 2 * e, h); p(a - e, z, '#ffe09a', l + 2 * e, 1); }
      }
      p(0, 0, '#120d1c', 48, 5); p(0, 0, '#8c7c84', 48, 3); p(0, 3, '#e0a042', 48, 1);
      forme([[23, 5], [31, 5], [30, 40], [27, 58], [23, 46]], '#8a2f3c'); forme([[23, 5], [25, 5], [25, 50], [23, 46]], '#b8484a'); p(23, 44, '#ffd36a', 5, 1);
    });
    for (let k = 0; k < W / 9; k++) p(r() * W, r() * 150, r() < 0.4 ? '#ffffff' : '#ffd36a');
  } },

  /** Nyxara : la salle du trône sous l'éclipse. Arches brisées, brume violette, cristaux. */
  nyxara: { lum: '#d06aff', dessin({ r, C, W, p, nappe, trait, forme, cotes, relief }) {
    nappe(0, 0, W, HZ + 4, ['#07040f', '#110820', '#1f0c38', '#331257', '#521c7c', '#7b2a9c'], (i, j) => 5.4 - Math.hypot((i - C) * 0.85, j - 50) / 15);
    for (let k = 0; k < W / 5; k++) p(r() * W, r() * 80, r() < 0.5 ? '#d9b0ff' : '#8a5ac0');
    // Éclipse
    for (let k = 0; k < 40; k++) { const a = (k / 40) * 6.283, R = 27 + r() * 9; trait(C + Math.cos(a) * 22, 50 + Math.sin(a) * 22, C + Math.cos(a) * R, 50 + Math.sin(a) * R, '#a83cc8'); }
    for (const [R, c] of [[26, '#c04ae0'], [25, '#ff9cf0'], [23, '#ffe0ff'], [22, '#0a0414']]) for (let j = -R; j <= R; j++) { const l = Math.sqrt(R * R - j * j); p(C - l, 50 + j, c, l * 2); }
    // Ruines au loin
    for (const d of [-1, 1]) for (const [a, l, h] of [[42, 10, 40], [58, 7, 58], [70, 12, 34], [92, 9, 52], [112, 14, 40], [136, 8, 60]]) { const q = C + d * a - l / 2; p(q, HZ - h, '#160a2a', l, h); forme([[q - 1, HZ - h], [q + l / 2, HZ - h - 12], [q + l + 1, HZ - h]], '#160a2a'); if (l > 8) p(q + l / 2 - 1, HZ - h + 7, '#a83cc8', 2, 6); }
    relief(HZ + 2, (d) => 5 + d * 9, '#120822', 5, 8);
    // Dallage en damier
    for (let j = HZ; j < H; j++) { const z = 76 / (j - HZ + 5); for (let i = 0; i < W; i++) { const d = (Math.floor(((i - C) * z) / 13 + 400) + Math.floor(z * 5)) % 2; p(i, j, d ? (j < 126 ? '#180c2c' : '#1f1038') : '#0c0618'); } }
    p(0, HZ, '#a83cc8', W, 1);
    nappe(0, HZ - 12, W, HZ + 34, ['#4a2070'], (i, j) => -0.42 - Math.abs(j - HZ - 5) / 44 + Math.sin(i / 21 + j / 9) * 0.16);
    // Piliers gothiques, amorce d'arche, chaînes et cristaux
    cotes(({ p, forme, trait, s }) => {
      forme([[0, 0], [58, 0], [44, 5], [34, 14], [28, 28], [25, 44], [0, 44]], '#04020a'); forme([[0, 0], [52, 0], [40, 5], [31, 13], [25, 27], [22, 44], [0, 44]], '#24143c'); trait(52, 1, 40, 6, '#5a3488'); trait(40, 6, 31, 14, '#5a3488'); trait(31, 14, 25, 28, '#5a3488');
      p(0, 40, '#04020a', 25, 112); p(0, 40, '#24143c', 23, 110); p(3, 46, '#1a0e2e', 5, 96); p(12, 46, '#3a2160', 3, 96); p(20, 44, '#5a3488', 2, 104);
      p(0, 42, '#04020a', 28, 6); p(0, 43, '#4a2c74', 27, 4); p(0, 43, '#8a5ac0', 27, 1); p(0, 144, '#04020a', 30, 9); p(0, 145, '#3a2160', 28, 7); p(0, 145, '#8a5ac0', 28, 1);
      p(6, 64, '#04020a', 10, 26); forme([[6, 64], [11, 56], [16, 64]], '#04020a'); p(7, 65, '#c04ae0', 8, 24); forme([[7, 65], [11, 58], [15, 65]], '#c04ae0'); p(8, 68, '#ff9cf0', 3, 18); p(11, 58, '#04020a', 1, 31); p(7, 74, '#04020a', 8, 1);
      for (let j = 0; j < (s ? 40 : 54); j += 4) { p(38, 8 + j, '#6a4a94', 1, 3); p(39, 10 + j, '#3a2160', 1, 3); }
      for (const [a, y, h, l] of [[33, 152, 24, 5], [26, 156, 15, 4], [42, 154, 13, 3], [50, 140, 9, 2], [14, 164, 12, 4]]) { forme([[a - l - 1, y], [a - l, y - h * 0.65], [a, y - h - 2], [a + l + 1, y - h * 0.6], [a + l + 1, y]], '#04020a'); forme([[a - l, y - 1], [a - l + 1, y - h * 0.62], [a, y - h], [a, y - 1]], '#ff9cf0'); forme([[a, y - 1], [a, y - h], [a + l, y - h * 0.58], [a + l, y - 1]], '#a030c8'); }
    });
    for (let k = 0; k < W / 10; k++) p(r() * W, 30 + r() * 120, r() < 0.5 ? '#ff9cf0' : '#a860ff');
  } },
};

/** Dessine une scène. rapport : largeur / hauteur de l'écran. */
export function dessinerScene(id, rapport, toile = document.createElement('canvas')) {
  const s = SCENES[id] ?? SCENES.arene, W = Math.round(Math.min(480, Math.max(80, H * rapport)));
  toile.width = W; toile.height = H;
  s.dessin(pinceaux(toile.getContext('2d'), W, 7));
  return toile;
}

/** Décor peint du style Moderne. LUMIERES : couleur des poussières et des reflets de chaque lieu. */
const peint = (id) => `decors/${id}.webp?v=1`;
const LUMIERES = { arene: '#9fb6d6', arsenal: '#e0c79c', golgoth: '#ff9a55', thalassa: '#8fd3de', sylvaran: '#b9d8b0', aurea: '#f2c987', nyxara: '#b9a6dc' };

const images = new Map();
/** La même scène en image, pour les bannières de la Zone Exclusive. large : grand écran. */
export function imageScene(id, large) {
  if (moderne()) return peint(id);
  const cle = `${id}:${large}`;
  if (!images.has(cle)) images.set(cle, dessinerScene(id, large ? 2.66 : 1.25).toDataURL());
  return images.get(cle);
}

let toile = null, lieu = null, attente = 0;
const refaire = () => { if (toile?.getContext) dessinerScene(lieu, innerWidth / innerHeight, toile); };
/** Montre le décor d'un combat derrière l'arène. id : celui du boss, ou rien pour l'arène du Nexus. */
export function poserScene(id) {
  oterScene();
  lieu = SCENES[id] || LUMIERES[id] ? id : 'arene';
  const m = moderne();
  toile = document.createElement(m ? 'img' : 'canvas'); toile.className = 'lieu';
  if (m) { toile.alt = ''; toile.src = peint(lieu); } else refaire();
  document.getElementById('fond').append(toile);
  document.body.style.setProperty('--lum', m ? LUMIERES[lieu] : (SCENES[lieu] ?? SCENES.arene).lum);
}
/** Faux si aucun décor n'est posé, si c'est un autre lieu, ou s'il date de l'autre style. */
export const sceneAJour = (id = 'arene') => !!toile && lieu === id && (toile.tagName === 'IMG') === moderne();
export function oterScene() { if (!toile) return; toile.remove(); toile = null; } // la couleur des poussières est remise par l'écran suivant
addEventListener('resize', () => { clearTimeout(attente); attente = setTimeout(refaire, 150); });
