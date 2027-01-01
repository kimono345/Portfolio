// Animation de l'arène : un GIF qui rejoue les dernières actions une par une, puis reste figé sur l'état actuel.
// Tout est composé en numéros de couleur (palette commune) à partir de vignettes : dessiner une image ne coûte presque rien.
import { readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { lirePng, graine, hasard, gifDifferences, paletteDe, hex, mix, EL } from './dessin.js';
import { W, H, CARTE, decor, carte, place, texte, largeur, rect, JAUGE, RANG } from './arene.js';

const CLE = [255, 0, 254], MARGES = { g: 8, h: 18, d: 10, b: 12 }; // couleur « vide » ; débord du halo, de la flèche et de l'ombre
const FIGE = { images: 30, delai: 1000 }; // dernière image tenue 5 min : Discord relance les GIF en boucle et peut ignorer un très long délai
const NOIR = hex('#0b0714'), BLANC = hex('#ffffff');
const COULEUR = { degats: '#ff6a5c', crit: '#ffd84a', soin: '#7df08a', bonus: '#ffd84a', malus: '#b06cff', feu: '#ff8a2a', etourdi: '#ffe27a' };
const FIXES = [NOIR, BLANC, ...JAUGE.pleine.map(hex), ...Object.values(COULEUR).map(hex), ...Object.values(EL).flatMap((e) => [hex(e.aura), hex(e.clair)])];
/** Corps à corps : la carte s'élance ; les autres lancent un projectile. */
const CAC = new Set(['ombo', 'nerissa', 'brannoc', 'bramgar', 'aldric', 'dorian', 'cendrelune', 'orsane', 'bastien', 'pique', 'gorm', 'torrek', 'bruyere', 'lucan', 'nox', 'varn', 'aurel', 'garrak', 'ronce', 'kael', 'valka', 'vaelor', 'mareon', 'grondhal', 'kaira', 'isaure', 'malrik', 'hestia', 'dragan', 'rielle', 'severine', 'jin', 'roderic', 'kaelen']);
const enTexte = (t) => t.replace(/œ/g, 'oe').replace(/’/g, '\'').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9 '+!.%-]/g, '');

// Gros plans des SSR pour leur ultime (images/plans/<id>.png, 210 × 150 cases agrandies ×3 ; npm run illustrations).
const PLANS = path.join(import.meta.dirname, '..', '..', 'images', 'plans'), PW = 210, PH = 150;
const plans = new Map();
function planDe(u) {
  if (u.def.rarete !== 'SSR') return null;
  if (!plans.has(u.id)) {
    let v = null; const f = path.join(PLANS, `${u.id}.png`);
    try { if (existsSync(f)) { const im = lirePng(readFileSync(f)); if (im.w === PW && im.h === PH) { v = Buffer.alloc(PW * PH * 3); for (let i = 0; i < PW * PH; i++) v.set(im.get(i % PW, Math.floor(i / PW)), i * 3); } } } catch (e) { console.error(`Gros plan ${u.id} :`, e.message); }
    plans.set(u.id, v);
  }
  return plans.get(u.id);
}

const brouillon = Buffer.alloc(W * H * 3);
/** Dessine sur un brouillon puis découpe : { x, y, w, h, rvb, plein }. */
function decoupe(x, y, w, h, dessiner) {
  x = Math.max(0, Math.round(x)); y = Math.max(0, Math.round(y)); w = Math.min(W - x, Math.round(w)); h = Math.min(H - y, Math.round(h));
  rect(brouillon, x, y, w, h, CLE);
  dessiner(brouillon);
  const rvb = Buffer.alloc(w * h * 3), plein = new Uint8Array(w * h);
  for (let j = 0; j < h; j++) brouillon.copy(rvb, j * w * 3, ((y + j) * W + x) * 3, ((y + j) * W + x + w) * 3);
  for (let i = 0; i < w * h; i++) plein[i] = rvb[i * 3] === CLE[0] && rvb[i * 3 + 1] === CLE[1] && rvb[i * 3 + 2] === CLE[2] ? 0 : 1;
  return { x, y, w, h, rvb, plein };
}

/** Ce qui a changé sur une unité sans dégâts ni soin : 'bonus', 'malus' ou null. */
const MALUS = new Set(['brulure', 'lent', 'atkMoins', 'defMoins', 'antisoin', 'fragile', 'cauchemar', 'silence', 'noyade']);
function change(a, b) {
  if (b.pv <= 0) return null;
  const cle = (e) => `${e.type}:${e.fin}:${e.valeur}`, deja = new Set(a.effets.map(cle)), neufs = b.effets.filter((e) => !deja.has(cle(e)));
  if (neufs.some((e) => MALUS.has(e.type)) || b.c.etourdi > a.c.etourdi || b.c.venin > a.c.venin || b.c.faute > a.c.faute || b.c.givre > a.c.givre || b.c.fracture > a.c.fracture) return 'malus';
  const bouclier = (u) => u.boucliers.reduce((s, x) => s + x.montant, 0);
  return neufs.length || b.c.songe > a.c.songe || bouclier(b) > bouclier(a) || (a.pv <= 0 && b.pv > 0) ? 'bonus' : null;
}

/**
 * avant : { etat } de départ ; scenes : scènes du moteur à rejouer ; fin : { unites, actif } à l'arrivée.
 * vitesse : 2 = deux fois plus vite.
 * Renvoie { gif, duree, debuts } en millisecondes, sans la dernière image figée.
 */
export function animationArene({ avant, scenes, fin, vitesse = 1 }) {
  // ── Palette : décor, cartes au départ et à l'arrivée, couleurs des effets. La n° 0 est la transparence.
  const compte = new Map();
  const compter = (rvb, plein, pas = 1) => { for (let i = 0; i < rvb.length / 3; i += pas) if (!plein || plein[i]) { const k = ((rvb[i * 3] & 0xfc) << 16) | ((rvb[i * 3 + 1] & 0xfc) << 8) | (rvb[i * 3 + 2] & 0xfc); compte.set(k, (compte.get(k) ?? 0) + 1); } };
  const vignettes = new Map();
  /** Carte d'une unité dans un état donné (gardée : la plupart ne changent pas d'une scène à l'autre). */
  const vignette = (u, actif) => {
    const cle = JSON.stringify([u.uid, u.pv, u.energie, actif, u.effets.map((e) => [e.type, e.fin > u.n]), u.boucliers.map((b) => [b.montant, b.fin > u.n]), u.c.etourdi, u.c.ombres, u.c.cartes, u.c.elan, u.c.double, u.c.maree, u.c.songe, u.c.venin, u.c.faute, u.c.serment, u.c.givre, u.c.gel, u.c.fracture, u.c.analyse, u.c.posture, u.c.harmonie, !!u.c.ourse, u.c.rage, !!u.c.dragon, Math.floor(u.c.sang * 100)]);
    if (!vignettes.has(cle)) {
      const [x, y] = place(u);
      vignettes.set(cle, { ...decoupe(x - MARGES.g, y - MARGES.h, CARTE.w + MARGES.g + MARGES.d, CARTE.h + MARGES.h + MARGES.b, (b) => carte(b, u, x, y, { actif })), teintes: new Map() });
    }
    return vignettes.get(cle);
  };
  compter(decor(), null, 7);
  for (const u of avant.etat) { const v = vignette(u, false); compter(v.rvb, v.plein); }
  for (const u of fin.unites) { const v = vignette(u, u.uid === fin.actif); compter(v.rvb, v.plein, u.pv > 0 ? 3 : 1); }
  const ultimes = new Map(); // uid → gros plan, pour les SSR qui lancent leur capacité
  for (const s of scenes) if (s.type === 'capacite' && !ultimes.has(s.uid)) { const g = planDe(s.etat.find((u) => u.uid === s.uid)); if (g) { ultimes.set(s.uid, g); compter(g, null, 2); } }
  const fixes = [...new Map(FIXES.map((c) => [c.join(), c])).values()];
  const pal = [[0, 0, 0], ...fixes, ...paletteDe(compte, 255 - fixes.length)];
  const proche = new Int16Array(1 << 18).fill(-1);
  const num = (r, g, b) => {
    const k = ((r >> 2) << 12) | ((g >> 2) << 6) | (b >> 2);
    if (proche[k] < 0) { let m = Infinity; for (let i = 1; i < pal.length; i++) { const q = pal[i], e = 2 * (q[0] - r) ** 2 + 4 * (q[1] - g) ** 2 + 3 * (q[2] - b) ** 2; if (e < m) { m = e; proche[k] = i; } } }
    return proche[k];
  };
  const numeros = (v, teinte = null, force = 0) => {
    const l = new Uint8Array(v.plein.length), t = teinte && teinte.map((c) => c * force), k = 1 - force;
    for (let i = 0, j = 0; i < l.length; i++, j += 3) if (v.plein[i]) l[i] = t ? num(v.rvb[j] * k + t[0], v.rvb[j + 1] * k + t[1], v.rvb[j + 2] * k + t[2]) : num(v.rvb[j], v.rvb[j + 1], v.rvb[j + 2]);
    return l;
  };
  const sol = new Uint8Array(W * H);
  { const d = decor(); for (let i = 0; i < sol.length; i++) sol[i] = num(d[i * 3], d[i * 3 + 1], d[i * 3 + 2]); }

  // ── Composition d'une image
  const images = [], debuts = []; // debuts : moment (ms) où commence chaque scène
  let temps = 0;
  let cadre = null;
  const poser = (v, idx, dx = 0, dy = 0) => {
    const x0 = v.x + Math.round(dx), y0 = v.y + Math.round(dy);
    for (let j = 0; j < v.h; j++) { const y = y0 + j; if (y < 0 || y >= H) continue; for (let i = 0; i < v.w; i++) { const n = idx[j * v.w + i], x = x0 + i; if (n && x >= 0 && x < W) cadre[y * W + x] = n; } }
  };
  /** Jauge de tour, dessinée à part : elle change à chaque scène, le reste de la carte presque jamais. */
  const remplir = (u, jauge, dx, dy) => {
    const [x, y] = place(u), x0 = x + JAUGE.x + Math.round(dx), y0 = y + JAUGE.y + Math.round(dy), w = Math.round(JAUGE.w * Math.max(0, Math.min(1, jauge / 100)));
    for (let j = 0; j < JAUGE.h; j++) { const n = num(...hex(JAUGE.pleine[j < 2 ? 0 : 1])), b = y0 + j; if (b >= 0 && b < H) for (let i = 0; i < w; i++) if (x0 + i >= 0 && x0 + i < W) cadre[b * W + x0 + i] = n; }
  };
  const disque = (cx, cy, r, c) => { const n = num(...c); for (let j = -Math.ceil(r); j <= r; j++) for (let i = -Math.ceil(r); i <= r; i++) { const x = Math.round(cx + i), y = Math.round(cy + j); if (i * i + j * j <= r * r && x >= 0 && y >= 0 && x < W && y < H) cadre[y * W + x] = n; } };
  const mots = new Map();
  const ecrire = (mot, cx, cy, z, couleur) => {
    const cle = `${mot}:${z}:${couleur}`, w = largeur(mot, z) + 6, h = 5 * z + 6;
    if (!mots.has(cle)) { const v = decoupe(0, 0, w, h, (b) => texte(b, mot, w / 2, 3, z, hex(couleur), 2)); mots.set(cle, [v, numeros(v)]); }
    const [v, idx] = mots.get(cle);
    poser(v, idx, Math.max(2, Math.min(W - w - 2, cx - w / 2)), cy - h / 2);
  };
  /**
   * etat : unités ; bouge : uid → [dx, dy] ; teinte : uid → [couleur, force] ; effets : dessins par-dessus ;
   * jauges : jauges de tour à montrer à la place de celles de etat ; dessous : dessins au sol ; sombre : voile sur toute l'arène ; sans : uid de la carte à ne pas dessiner.
   */
  const image = ({ etat, jauges = null, actif = null, bouge = {}, teinte = {}, effets = null, dessous = null, sombre = null, sans = null }, delai) => {
    cadre = sol.slice();
    dessous?.();
    // Les cartes qui bougent passent par-dessus, celle qui agit en dernier.
    for (const u of [...etat].sort((a, b) => (a.uid === actif) - (b.uid === actif) || !!bouge[a.uid] - !!bouge[b.uid])) {
      if (u.uid === sans) continue;
      const v = vignette(u, u.uid === actif), [c, f] = teinte[u.uid] ?? [null, 0], cle = c ? `${c}:${f}` : '';
      if (!v.teintes.has(cle)) v.teintes.set(cle, numeros(v, c && hex(c), f));
      poser(v, v.teintes.get(cle), ...(bouge[u.uid] ?? [0, 0]));
      if (u.pv > 0) remplir(u, jauges?.[u.uid] ?? u.jauge, ...(bouge[u.uid] ?? [0, 0]));
    }
    if (sombre) for (let i = 0; i < cadre.length; i++) cadre[i] = sombre[cadre[i]];
    effets?.();
    images.push({ idx: cadre, delai: Math.max(3, Math.round(delai / vitesse)) });
    temps += images.at(-1).delai * 10;
  };
  const centre = (u) => { const [x, y] = place(u); return [x + CARTE.w / 2, y + CARTE.art]; };

  /** Entaille en diagonale sur une cible, de la couleur de l'élément. */
  const entaille = (u, el, k) => {
    const [cx, cy] = centre(u);
    for (const [c, r] of [[hex(EL[el].aura), 6 * k], [BLANC, 3 * k]]) for (let t = 0; t <= 1; t += 0.015) disque(cx + 52 - 104 * t, cy - 50 + 100 * t + 14 * Math.sin(t * Math.PI), r * Math.sin(t * Math.PI), c);
  };
  /** Gerbe de points autour d'une carte. */
  const gerbe = (u, couleur, r) => { const [cx, cy] = centre(u); for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 + 0.3; disque(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 4, NOIR); disque(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 3, i % 2 ? BLANC : hex(couleur)); } };
  const bandeau = (nom, el, demi) => {
    const y0 = H / 2 - demi, fonce = num(...mix(hex(EL[el].aura), NOIR, 0.82)), bord = num(...hex(EL[el].aura));
    for (let y = Math.round(y0); y < H / 2 + demi; y++) cadre.fill(y < y0 + 3 || y >= H / 2 + demi - 3 ? bord : fonce, y * W, (y + 1) * W);
    if (demi > 20) { const mot = enTexte(nom); ecrire(mot, W / 2, H / 2, largeur(mot, 5) > W - 60 ? 4 : 5, '#ffffff'); }
  };

  // ── Ultime d'un SSR
  /** Table « couleur → couleur teintée » : un voile translucide sur ce qui est déjà dessiné. */
  const voiles = new Map();
  const voile = (c, k) => { const cle = `${c}:${k}`; if (!voiles.has(cle)) voiles.set(cle, Uint8Array.from(pal, (q) => num(...mix(q, hex(c), k)))); return voiles.get(cle); };
  const pt = (x, y, n) => { x |= 0; y |= 0; if (x >= 0 && y >= 0 && x < W && y < H) cadre[y * W + x] = n; };
  const voiler = (x, y, t) => { x |= 0; y |= 0; if (x >= 0 && y >= 0 && x < W && y < H) cadre[y * W + x] = t[cadre[y * W + x]]; };
  /** Image (numéros de couleur, 0 = vide) centrée en (cx, cy) et agrandie k fois. */
  const agrandie = (idx, w, h, cx, cy, k) => {
    const x0 = Math.round(cx - w * k / 2), y0 = Math.round(cy - h * k / 2), ww = Math.round(w * k), hh = Math.round(h * k);
    for (let j = Math.max(0, -y0); j < hh && y0 + j < H; j++) { const l = Math.min(h - 1, Math.floor(j / k)) * w; for (let i = Math.max(0, -x0); i < ww && x0 + i < W; i++) { const n = idx[l + Math.min(w - 1, Math.floor(i / k))]; if (n) cadre[(y0 + j) * W + x0 + i] = n; } }
  };
  /** Rayons qui partent du centre, d'une largeur angulaire donnée. */
  const rayons = (cx, cy, r0, t, nb, dec) => { for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const dx = x - cx, dy = y - cy; if (dx * dx + dy * dy < r0 * r0) continue; const a = (Math.atan2(dy, dx) / Math.PI + 1) / 2 * nb + dec; if (a - Math.floor(a) < 0.3) cadre[y * W + x] = t[cadre[y * W + x]]; } };
  /** Fissures du sol depuis le point d'impact : p = avancée (0 à 1), feu = éclat (1 vif, 0 éteint). */
  const fissures = (cx, cy, el, gr, p, feu) => {
    const r = hasard(graine(gr)), vif = hex(EL[el].aura), c1 = num(...mix(hex('#2a2038'), vif, feu)), c2 = num(...mix(vif, BLANC, 0.75 * feu)), c0 = num(...NOIR);
    const traits = [];
    for (let i = 0; i < 13; i++) { let a = (i / 13) * Math.PI * 2 + r() * 0.35, x = cx, y = cy; const pas = 9 + Math.floor(r() * 9), n = Math.ceil(pas * p); for (let k = 0; k < pas; k++) { a += (r() - 0.5) * 0.9; const l = 16 + r() * 14, nx = x + Math.cos(a) * l, ny = y + Math.sin(a) * l * 0.8; if (k < n) traits.push([x, y, nx, ny, 1 - k / pas]); x = nx; y = ny; } }
    for (const [e, n] of [[17, c0], [11, c1], [4, c2]]) for (const [x, y, nx, ny, f] of traits) for (let t = 0; t <= 1; t += 0.08) { const q = Math.max(1, e * f), px = x + (nx - x) * t, py = y + (ny - y) * t; for (let j = -q / 2; j < q / 2; j++) for (let i = -q / 2; i < q / 2; i++) pt(px + i, py + j, n); }
  };
  /**
   * Le terrain explose selon l'élément. x0, x1 : largeur touchée ; bas : pied de la rangée ; etape : 0, 1 (au plus fort), 2.
   */
  const explosion = (el, gr, x0, x1, bas, cx, cy, etape) => {
    const r = hasard(graine(`${gr}${etape}`)), clair = hex(EL[el].clair), vif = hex(EL[el].aura);
    if (el === 'feu') { // mur de flammes
      const tons = ['#7a1408', '#d8401a', '#ff8a2a', '#ffd84a', '#fff3c0'].map((c) => num(...hex(c))), haut = [90, 170, 80][etape], ph = r() * 9;
      for (let x = x0; x < x1; x += 4) { const d = Math.min(1, Math.min(x - x0, x1 - x) / 50), h = haut * d * (0.45 + 0.3 * Math.sin(x / 17 + ph) + 0.25 * Math.sin(x / 7 + ph * 2) + 0.3 * r());
        for (let y = 0; y < h; y += 4) { const k = y / h, n = tons[Math.min(4, Math.floor((1 - k) * 4.2 + r() * 0.9))]; if (k > 0.75 && r() < 0.35) continue; for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) pt(x + i, bas - y - j, n); } }
    } else if (el === 'eau') { // vague qui traverse la rangée
      const t = voile(EL.eau.aura, 0.55), t2 = voile('#ffffff', 0.35), blanc = num(...BLANC), ep = [80, 150, 70][etape], crete = bas - [60, 150, 200][etape];
      for (let x = x0; x < x1; x++) { const c = crete + 12 * Math.sin(x / 26 + etape * 2) + 6 * Math.sin(x / 11); for (let y = 0; y < ep; y++) voiler(x, c + y, (Math.floor(y / 14 + Math.sin(x / 20)) % 3) ? t : t2); for (let y = -5; y < 3 + 4 * Math.sin(x / 8); y++) pt(x, c + y, blanc); }
      for (let i = 0; i < 46; i++) disque(x0 + r() * (x1 - x0), crete - 8 - r() * 50, 2 + r() * 4, i % 3 ? clair : BLANC);
    } else if (el === 'nature') { // ronces géantes
      const haut = [80, 185, 110][etape], bord = num(...NOIR), tons = ['#1e4a1c', '#3e8a2c', '#8ad06a'].map((c) => num(...hex(c))), rr = hasard(graine(gr)); // même dessin à chaque étape
      for (let x = x0 + 14; x < x1 - 8; x += 27) { const h = haut * (0.55 + 0.45 * rr()), pente = (rr() - 0.5) * 50, g = 9 + rr() * 5;
        for (const [plus, peint] of [[3, false], [0, true]]) for (let y = -plus; y < h + plus * 2; y++) { const k = Math.max(0, y / h), l = Math.max(0, g * (1 - k)) + plus, mx = x + pente * k * k + 5 * Math.sin(k * 7); for (let i = -l; i <= l; i++) pt(mx + i, bas - y, peint ? tons[i < -l * 0.3 ? 2 : i < l * 0.4 ? 1 : 0] : bord); }
        for (let k = 0.2; k < 0.9; k += 0.18) { const mx = x + pente * k * k + 5 * Math.sin(k * 7), s = k * 100 % 2 < 1 ? 1 : -1; for (let i = 0; i < 9; i++) for (let j = 0; j < 5 - i / 2; j++) pt(mx + s * (g * (1 - k) + i), bas - h * k - i * 0.7 + j, tons[2]); } }
      for (let i = 0; i < 26; i++) disque(x0 + r() * (x1 - x0), bas - 20 - r() * 190, 2 + r() * 3, i % 4 ? hex('#8ad06a') : hex('#ff9ac0'));
    } else if (el === 'lumiere') { // piliers de lumière
      const l = [16, 52, 24][etape], t = voile('#fff3b8', 0.6), t2 = voile('#ffffff', 0.9), nb = Math.max(1, Math.round((x1 - x0) / 150));
      for (let k = 0; k < nb; k++) { const mx = x0 + (k + 0.5) * (x1 - x0) / nb; for (let y = 0; y < bas + 6; y++) for (let i = -l; i <= l; i++) voiler(mx + i, y, Math.abs(i) < l * 0.35 ? t2 : t); }
      for (let i = 0; i < 40; i++) { const x = x0 + r() * (x1 - x0), y = r() * bas, n = num(...(i % 2 ? BLANC : clair)), b = 3 + r() * 5; for (let k = -b; k <= b; k++) { pt(x + k, y, n); pt(x, y + k, n); pt(x + k / 2, y + 1, n); } }
    } else { // ombre : gouffre qui aspire la rangée
      const R = [90, 200, 120][etape] * Math.min(1, (x1 - x0) / 420 + 0.25), t = voile('#0b0318', 0.82), t2 = voile(EL.ombre.aura, 0.6), my = bas - 95;
      for (let y = -R; y <= R; y++) for (let x = -R * 1.5; x <= R * 1.5; x++) { const d = Math.hypot(x / 1.5, y) / R; if (d > 1) continue; const a = Math.atan2(y, x / 1.5) / (Math.PI * 2) * 5 + d * 4 + etape * 0.4; voiler(cx + x, my + y, d > 0.93 || a - Math.floor(a) < 0.22 * d ? t2 : t); }
      for (let i = 0; i < 34; i++) { const a = r() * 6.28, d = R * (0.5 + r() * 0.7); disque(cx + Math.cos(a) * d * 1.5, my + Math.sin(a) * d, 2 + r() * 3, i % 3 ? vif : clair); }
    }
  };

  /**
   * Ultime d'un SSR : la carte s'envole au centre, l'illustration en sort en gros plan, puis la carte retombe et le terrain explose.
   * frappes : ennemis touchés ; teinter, nombres : voir la boucle des scènes.
   */
  const ultime = ({ s, u, base, apres, frappes, touches, teinter, nombres, rvb, sens }) => {
    const el = u.element, nuit = voile('#05020c', 0.72), v = vignette(u, true), carteU = numeros(v), [ux, uy] = centre(u);
    const v2 = vignette(s.etat.find((x) => x.uid === s.uid), true), carteA = numeros(v2); // carte après l'action (jauge vide)
    const plan = new Uint8Array(PW * PH); for (let i = 0; i < plan.length; i++) plan[i] = num(rvb[i * 3], rvb[i * 3 + 1], rvb[i * 3 + 2]);
    const mx = W / 2, my = H / 2, dec = v.h / 2 - (CARTE.art + MARGES.h); // centre de la vignette par rapport à celui du dessin
    const enCarte = (idx, k, z) => agrandie(idx, v.w, v.h, ux + (mx - ux) * k, uy + dec + (my - uy - dec) * k, z);
    // 1. Envol
    image({ ...base, bouge: { [s.uid]: [0, -8] }, effets: () => gerbe(u, EL[el].aura, 78) }, 9);
    image({ ...base, sombre: nuit, sans: s.uid, effets: () => enCarte(carteU, 0.45, 1.12) }, 5);
    image({ ...base, sombre: nuit, sans: s.uid, effets: () => enCarte(carteU, 0.85, 1.3) }, 5);
    image({ ...base, sombre: nuit, sans: s.uid, effets: () => { rayons(mx, my, 60, voile(EL[el].aura, 0.45), 14, 0); enCarte(carteU, 1, 1.45); } }, 22);
    // 2. L'illustration sort de la carte
    const cadreBlanc = (k) => { const n = num(...BLANC), w = PW * 3 * k / 2 + 5, h = PH * 3 * k / 2 + 5; for (let y = my - h; y < my + h; y++) for (let x = mx - w; x < mx + w; x++) pt(x, y, n); };
    for (const [k, d] of [[0.42, 4], [0.74, 4]]) image({ ...base, sombre: nuit, sans: s.uid, effets: () => { rayons(mx, my, 60, voile(EL[el].aura, 0.45), 14, k); enCarte(carteU, 1, 1.45); cadreBlanc(k); agrandie(plan, PW, PH, mx, my, 3 * k); } }, d);
    const titre = (avance) => {
      const mot = enTexte(s.nom), z = largeur(mot, 8) < W - 40 ? 8 : largeur(mot, 6) < W - 40 ? 6 : 4, y0 = H - 112, t = voile('#05020c', 0.78), bord = num(...hex(EL[el].aura));
      for (let y = y0; y < y0 + 88; y++) for (let x = 0; x < W * avance - (y - y0) * 0.5; x++) { if (y < y0 + 4 || y >= y0 + 84) cadre[y * W + x] = bord; else voiler(x, y, t); }
      if (avance > 1) { ecrire(enTexte(u.nom.split(/,| l'/)[0]), W / 2, y0 + 18, 3, EL[el].clair); ecrire(mot, W / 2, y0 + 54, z, '#ffffff'); }
    };
    image({ ...base, effets: () => { agrandie(plan, PW, PH, mx, my, 3); rayons(mx, my, 235, voile('#ffffff', 0.5), 46, 0.2); } }, 5);
    image({ ...base, effets: () => { agrandie(plan, PW, PH, mx, my, 3); titre(0.6); } }, 4);
    image({ ...base, effets: () => { agrandie(plan, PW, PH, mx, my, 3); titre(1.2); } }, 95);
    // 3. La carte retombe sur sa cible (ou au milieu de la rangée visée)
    const seul = touches.length === 1 ? touches[0] : null, camp = seul ? seul.camp : frappes.length ? (u.camp === 'A' ? 'B' : 'A') : u.camp;
    const bas = camp === 'B' ? RANG + 28 : H - 8, cx = seul ? centre(seul)[0] : W / 2, cy = bas - 70, x0 = seul ? Math.max(0, cx - 120) : 0, x1 = seul ? Math.min(W, cx + 120) : W;
    const chute = [cx, frappes.length ? cy - sens * 70 : cy], gr = `${s.uid}${s.tour}${u.id}`;
    const saut = (secousse) => Object.fromEntries(base.etat.filter((x) => x.camp === camp && x.uid !== s.uid).map((x, i) => [x.uid, [(i % 2 ? 1 : -1) * secousse * 0.4, -secousse * (1 + (i % 2) * 0.5)]]));
    image({ ...base, sombre: voile('#05020c', 0.4), sans: s.uid, effets: () => agrandie(carteU, v.w, v.h, mx, my - 70, 1.6) }, 5);
    image({ ...base, sans: s.uid, effets: () => { for (let k = 0; k < 5; k++) { const t = voile(EL[el].aura, 0.5); for (let y = 0; y < chute[1]; y++) for (let i = 0; i < 5; i++) voiler(chute[0] - 50 + k * 25 + i, y, t); } agrandie(carteU, v.w, v.h, chute[0], chute[1] - 50, 1.35); } }, 4);
    image({ ...base, sans: s.uid, bouge: saut(9), teinte: teinter(0.7, 0.5, '#ffffff'), dessous: () => fissures(cx, cy, el, gr, 0.5, 1), effets: () => { explosion(el, gr, x0, x1, bas, cx, cy, 0); agrandie(carteU, v.w, v.h, ...chute, 1); } }, 7);
    image({ ...base, sans: s.uid, bouge: saut(16), teinte: teinter(0.45, 0.35), dessous: () => fissures(cx, cy, el, gr, 1, 1), effets: () => { agrandie(carteU, v.w, v.h, ...chute, 1); explosion(el, gr, x0, x1, bas, cx, cy, 1); } }, 10);
    image({ ...apres, sans: s.uid, bouge: saut(6), teinte: teinter(0.25, 0.25), dessous: () => fissures(cx, cy, el, gr, 1, 1), effets: () => { explosion(el, gr, x0, x1, bas, cx, cy, 2); agrandie(carteA, v2.w, v2.h, (ux + chute[0]) / 2, (uy + chute[1]) / 2, 1.15); nombres(0); } }, 9);
    image({ ...apres, dessous: () => fissures(cx, cy, el, gr, 1, 0.75), effets: () => nombres(10) }, 55);
    image({ ...apres, dessous: () => fissures(cx, cy, el, gr, 1, 0.2) }, 10);
  };

  let etat = avant.etat;
  image({ etat }, 8);
  for (const s of scenes) {
    debuts.push(temps);
    const de = (uid) => etat.find((u) => u.uid === uid), u = s.uid && de(s.uid), el = u?.element, apres = { etat: s.etat, actif: s.uid };
    const base = { etat, jauges: s.jauges, actif: s.uid }, sens = u?.camp === 'A' ? -1 : 1;
    const totaux = (soin) => { const m = new Map(); for (const e of s.evts) if (!!e.soin === soin) { const x = m.get(e.uid) ?? { n: 0, crit: false }; x.n += e.n; x.crit ||= !!e.crit; m.set(e.uid, x); } return m; };
    const degats = totaux(false), soins = totaux(true);
    const nombres = (monte) => {
      for (const [uid, { n, crit }] of degats) { const [x, y] = centre(de(uid)); ecrire(`-${n}${crit ? '!' : ''}`, x, y + 30 - monte, crit ? 6 : 5, crit ? COULEUR.crit : COULEUR.degats); }
      for (const [uid, { n }] of soins) { const [x, y] = centre(de(uid)); ecrire(`+${n}`, x, y + (degats.has(uid) ? -6 : 30) - monte, 5, COULEUR.soin); }
    };
    // Bonus et malus posés par une capacité, sur ceux qui n'ont ni dégâts ni soin
    const autres = {};
    if (s.type === 'capacite') for (const b of s.etat) { const c = !degats.has(b.uid) && !soins.has(b.uid) && change(de(b.uid), b); if (c) autres[b.uid] = c; }
    const teinter = (kDegats, kAutre, couleur = COULEUR.degats) => Object.fromEntries([
      ...Object.entries(autres).map(([uid, c]) => [uid, [COULEUR[c], kAutre]]), ...[...soins.keys()].map((uid) => [uid, [COULEUR.soin, kAutre]]), ...[...degats.keys()].map((uid) => [uid, [couleur, kDegats]])]);

    // Les dégâts partagés par Naïa s'affichent, mais l'attaquant ne vise que sa vraie cible.
    const frappes = [...degats.keys()].filter((uid) => u && de(uid).camp !== u.camp && s.evts.some((e) => e.uid === uid && !e.soin && !e.partage));
    if (s.type === 'capacite' && ultimes.has(s.uid)) {
      const vises = frappes.length ? frappes : [...new Set([...soins.keys(), ...Object.keys(autres)])];
      ultime({ s, u, base, apres, frappes, touches: vises.map(de), teinter, nombres, rvb: ultimes.get(s.uid), sens });
      etat = s.etat;
      continue;
    }
    if (s.type === 'capacite') {
      image({ ...base, bouge: { [s.uid]: [0, sens * 6] }, effets: () => bandeau(s.nom, el, 10) }, 5);
      image({ ...base, bouge: { [s.uid]: [0, sens * 10] }, effets: () => bandeau(s.nom, el, 27) }, 60);
    }
    if (frappes.length) {
      // L'attaquant s'élance (corps à corps) ou envoie un projectile, puis la cible encaisse.
      const seul = frappes.length === 1 ? de(frappes[0]) : null, [ux, uy] = centre(u), cac = CAC.has(u.id);
      const elan = cac && seul ? [(centre(seul)[0] - ux) * 0.5, (centre(seul)[1] - uy) * 0.42] : [0, sens * (cac ? 40 : 12)];
      const a = (k) => ({ [s.uid]: [elan[0] * k, elan[1] * k] });
      image({ ...base, bouge: a(-0.12) }, 7);
      if (cac) { image({ ...base, bouge: a(0.45) }, 4); image({ ...base, bouge: a(1) }, 4); }
      else for (const t of [0.15, 0.5, 0.85]) image({ ...base, bouge: a(1), effets: () => {
        for (const uid of frappes) { const [x, y] = centre(de(uid)); for (const [d, r] of [[0.16, 5], [0.08, 8], [0, 12]]) { const k = Math.max(0, t - d), px = ux + (x - ux) * k, py = uy + (y - uy) * k; disque(px, py, r + 2, NOIR); disque(px, py, r, hex(EL[el].aura)); if (!d) disque(px, py, 6, BLANC); } }
      } }, 4);
      const secoue = (d) => Object.fromEntries(frappes.map((uid) => [uid, [d, 0]]));
      image({ ...base, bouge: { ...a(1), ...secoue(6) }, teinte: teinter(0.75, 0.35, '#ffffff'), effets: () => frappes.forEach((uid) => entaille(de(uid), el, 1)) }, 6);
      image({ ...base, bouge: { ...a(0.8), ...secoue(-5) }, teinte: teinter(0.5, 0.35), effets: () => { frappes.forEach((uid) => entaille(de(uid), el, 0.45)); nombres(0); } }, 7);
      image({ ...apres, bouge: { ...a(0.35), ...secoue(3) }, teinte: teinter(0.2, 0.2), effets: () => nombres(8) }, 6);
      image({ ...apres, effets: () => nombres(14) }, 42);
    } else if (s.type === 'etourdi') {
      const mot = s.gele === 'fracture' ? 'FRACTURE' : 'ETOURDI', c = COULEUR[s.type], [x, y] = centre(u);
      image({ ...base, bouge: { [s.uid]: [5, 0] }, teinte: { [s.uid]: [c, 0.55] }, effets: () => gerbe(u, c, 40) }, 8);
      image({ ...apres, bouge: { [s.uid]: [-5, 0] }, teinte: { [s.uid]: [c, 0.25] }, effets: () => { gerbe(u, c, 62); ecrire(mot, x, y + 20, 4, c); } }, 8);
      image({ ...apres, effets: () => ecrire(mot, x, y + 16, 4, c) }, 30);
    } else {
      // Soin, bonus, malus, brûlures et régénérations de début de tour
      const touches = [...new Set([...soins.keys(), ...degats.keys(), ...Object.keys(autres)])];
      const couleurDe = (uid) => (degats.has(uid) ? COULEUR.feu : soins.has(uid) ? COULEUR.soin : COULEUR[autres[uid]]);
      const leve = u ? { [s.uid]: [0, sens * 10] } : {};
      image({ ...base, bouge: leve, teinte: teinter(0.5, 0.5, COULEUR.feu), effets: () => touches.forEach((uid) => gerbe(de(uid), couleurDe(uid), 36)) }, 8);
      image({ ...apres, bouge: leve, teinte: teinter(0.25, 0.25, COULEUR.feu), effets: () => { touches.forEach((uid) => gerbe(de(uid), couleurDe(uid), 60)); nombres(4); } }, 9);
      image({ ...apres, effets: () => nombres(12) }, 38);
    }
    etat = s.etat;
  }
  const duree = temps;
  image({ etat: fin.unites, actif: fin.actif }, FIGE.delai * vitesse);
  for (let i = 1; i < FIGE.images; i++) images.push(images.at(-1));
  return { gif: gifDifferences(images, W, H, pal), duree, debuts };
}
