// Invocation du style Moderne : l'affiche de chaque bannière, et le cristal qui tourne puis vole en éclats à l'ouverture.
// Les images des héros sont montrées telles quelles, seulement cadrées. Le style Rétro garde ses écrans dans app.js.
import { ELEMENTS } from './moteur/jeu/regles.js';
import { grande } from './outils.js';
import { VERRE } from './decor.js';

const GLACE = '#8cc4f2';
/** Couleur d'une bannière : celle de son héros, sinon un bleu glace. */
export const teinteDe = (p) => (p ? VERRE[p.element][0] : GLACE);

/** L'affiche : un héros en grand, ou plusieurs dans des pans inclinés. */
const affiche = (l) => `<div class="im-art n${l.length}" aria-hidden="true">${l.map((p) => `<span><img src="${grande(p.id)}" alt=""></span>`).join('')}</div>`;

/**
 * Écran d'une bannière. o : { type, onglets, heros, couleur, tag, fin, titre, texte, jauge: { n, max, texte } ou null, boutons, liens }.
 * onglets : { id, titre, sous, perso (image), actif }.
 */
export function ecranBanniere(o) {
  const onglets = o.onglets.map((t) => `<button class="im-o${t.actif ? ' on' : ''}" data-a="type-inv" data-n="${t.id}" aria-pressed="${t.actif}">${t.perso ? `<img src="${grande(t.perso.id)}" alt="">` : ''}<span><b>${t.titre}</b><small>${t.sous}</small></span></button>`).join('');
  return `<section class="im" style="--a:${o.couleur}"><h2 class="vh">Invocation</h2>${affiche(o.heros)}
${onglets ? `<nav class="im-os" aria-label="Types d’invocation">${onglets}</nav>` : ''}
<div class="im-t"><p class="im-tag">${o.tag}${o.fin ? `<span>Encore <span class="rot-t">${o.fin}</span></span>` : ''}</p><p class="im-n${o.titre.length > 9 ? ' long' : ''}">${o.titre}</p><p class="im-x">${o.texte}</p>
${o.jauge ? `<div class="im-j"><p><b>${o.jauge.texte}</b><span>${o.jauge.n}/${o.jauge.max}</span></p><i><u style="width:${(o.jauge.n / o.jauge.max) * 100}%"></u></i></div>` : ''}
<div class="bts">${o.boutons}</div>${o.liens}</div></section>`;
}
/** Petite ligne au-dessus du titre : « SSR Feu ». */
export const tagHeros = (p) => `SSR ${ELEMENTS[p.element].nom}`;

// ── Ouverture : un cristal à facettes tourne de plus en plus vite, aspire la lumière, puis éclate
const TAU = Math.PI * 2, N = 6;
const rvb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const meler = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
const dur = (k) => Math.max(0, Math.min(1, k));
/** Facettes d'un cristal de hauteur 1 : deux pyramides à 6 côtés, avec une taille en biseau. */
const FACETTES = (() => {
  const cercle = (r, y, d = 0) => Array.from({ length: N }, (_, i) => [Math.cos(((i + d) / N) * TAU) * r, y, Math.sin(((i + d) / N) * TAU) * r]);
  const haut = [0, -1, 0], bas = [0, 1.25, 0], a = cercle(0.4, -0.3), b = cercle(0.46, 0, 0.5), l = [];
  for (let i = 0; i < N; i++) { const j = (i + 1) % N; l.push([haut, a[i], a[j]], [a[i], b[i], a[j]], [b[i], b[j], a[j]], [bas, b[j], b[i]]); }
  return l;
})();
const ECLATE = 1150, DUREE = 2000; // ms : le cristal éclate, puis l'écran s'éclaire avant les cartes

/** Prépare l'ouverture sur une toile. dessiner(ms) montre un instant précis ; jouer() lance le mouvement ; arreter() le coupe. */
export function ouverture(toile, couleur) {
  const x = toile.getContext('2d'), teinte = rvb(couleur), sombre = meler(teinte, [9, 11, 14], 0.82), clair = meler(teinte, [255, 255, 255], 0.88);
  /** Couleur d'une facette selon la lumière qu'elle reçoit : sombre, puis la teinte, puis presque blanc. */
  const ton = (l) => (l < 0.6 ? meler(sombre, teinte, l / 0.6) : meler(teinte, clair, (l - 0.6) / 0.4)).map(Math.round);
  const h = Math.random, traits = Array.from({ length: 110 }, () => ({ a: h() * TAU, d: h(), v: 0.5 + h() * 0.9, l: 0.4 + h() }));
  const satellites = Array.from({ length: 9 }, (_, i) => ({ a: (i / 9) * TAU + h(), r: 0.75 + h() * 0.7, y: (h() - 0.5) * 1.3, t: 0.07 + h() * 0.09, v: 0.5 + h() * 0.7 }));
  const vols = FACETTES.map(() => ({ v: 1.6 + h() * 2.2, r: (h() - 0.5) * 9, y: (h() - 0.5) * 1.4 })), eclats = Array.from({ length: 46 }, () => ({ a: h() * TAU, v: 0.5 + h() * 2.4, t: 3 + h() * 13, r: h() * TAU, w: (h() - 0.5) * 14 }));
  let id = 0, L = 0, H = 0;
  const taille = () => { const d = Math.min(1.5, devicePixelRatio || 1); L = toile.clientWidth; H = toile.clientHeight; toile.width = L * d; toile.height = H * d; x.setTransform(d, 0, 0, d, 0, 0); };
  /** Un cristal en volume : angle de rotation, échelle, et k (0 : entier, 1 : éclaté). */
  function cristal(cx, cy, e, angle, k = 0, alpha = 1) {
    const c = Math.cos(angle), s = Math.sin(angle), pousse = 1 - (1 - k) ** 3;
    const l = FACETTES.map((f, i) => {
      const p = f.map(([a, b, d]) => [a * c - d * s, b, a * s + d * c]), m = [0, 1, 2].map((n) => (p[0][n] + p[1][n] + p[2][n]) / 3);
      const u = [0, 1, 2].map((n) => p[1][n] - p[0][n]), w = [0, 1, 2].map((n) => p[2][n] - p[0][n]);
      let n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; const g = Math.hypot(...n) || 1; n = n.map((v) => v / g);
      if (n[0] * m[0] + n[1] * m[1] + n[2] * m[2] < 0) n = n.map((v) => -v);
      return { p, m, n, i };
    }).filter((f) => k || f.n[2] > 0).sort((a, b) => a.m[2] - b.m[2]);
    for (const { p, m, n, i } of l) {
      const lum = dur(0.16 + 0.95 * Math.max(0, n[0] * -0.5 + n[1] * -0.42 + n[2] * 0.62)), eclat = lum > 0.86 ? 1 : lum, v = vols[i], a = pousse * v.r, ca = Math.cos(a), sa = Math.sin(a), z = 1 + pousse * Math.max(-0.4, m[2]) * 3;
      const pts = p.map(([px, py]) => { const dx = px - m[0], dy = py - m[1]; return [cx + (m[0] * (1 + pousse * v.v * 5) + (dx * ca - dy * sa) * z) * e, cy + (m[1] * (1 + pousse * v.v * 2.4) + pousse * v.y + (dx * sa + dy * ca) * z) * e]; });
      x.globalAlpha = alpha * (1 - k ** 3); x.beginPath(); pts.forEach(([a1, b1], q) => (q ? x.lineTo(a1, b1) : x.moveTo(a1, b1))); x.closePath();
      x.fillStyle = `rgb(${ton(eclat)})`; x.fill();
      x.strokeStyle = `rgba(255,255,255,${0.12 + eclat * 0.4})`; x.lineWidth = 1; x.lineJoin = 'round'; x.stroke();
    }
    x.globalAlpha = 1;
  }
  function dessiner(t) {
    if (!L || L !== toile.clientWidth || H !== toile.clientHeight) taille();
    x.clearRect(0, 0, L, H);
    const cx = L / 2, cy = H * 0.48, e = Math.min(L * 0.52, H * 0.3), charge = dur(t / ECLATE), k = dur((t - ECLATE) / (DUREE - ECLATE - 150)), rayon = Math.hypot(L, H) * 0.56;
    // Traits de lumière : aspirés vers le cristal, puis projetés quand il éclate
    for (const r of traits) {
      const d = k ? dur(0.06 + (1 - (1 - k) ** 2) * r.v * 1.3) : (1 - ((r.d + (0.25 + charge * charge * 1.5) * r.v) % 1)) ** 1.5, long = (k ? 0.16 * (1 - k) : 0.02 + 0.09 * charge) * r.l;
      const a = Math.cos(r.a), b = Math.sin(r.a), d1 = d * rayon + e * 0.25, d2 = d1 + long * rayon;
      x.globalAlpha = (k ? 1 - k : dur(charge * 2.4) * dur((1 - d) * 3)) * 0.7; x.strokeStyle = r.l > 1 ? '#fff' : `rgb(${meler(teinte, [255, 255, 255], 0.35).map(Math.round)})`; x.lineWidth = r.l > 1 ? 1.6 : 1;
      x.beginPath(); x.moveTo(cx + a * d1, cy + b * d1); x.lineTo(cx + a * d2, cy + b * d2); x.stroke();
    }
    x.globalAlpha = 1;
    const tour = t / 1000, serre = 1 - charge ** 3;
    const autour = (devant) => { if (k) return; for (const s of satellites) { const a = s.a + tour * s.v * (1 + charge * 3), z = Math.sin(a); if (z > 0 === devant) cristal(cx + Math.cos(a) * s.r * e * serre, cy + s.y * e * serre, e * s.t * (1 + z * 0.35), a * 2, 0, 0.35 + 0.3 * (z + 1)); } };
    autour(false);
    const tremble = charge > 0.6 && !k ? (charge - 0.6) * 9 : 0;
    if (k < 1) cristal(cx + (h() - 0.5) * tremble, cy - charge * e * 0.06 + (h() - 0.5) * tremble, e * (0.92 + 0.1 * charge), 0.5 + tour * 0.9 + charge ** 3 * 7, k);
    autour(true);
    if (k) {
      x.fillStyle = `rgb(${clair.map(Math.round)})`;
      for (const g of eclats) { const d = (1 - (1 - k) ** 3) * g.v * e, a = g.r + g.w * k, r = g.t * (1 - k * 0.4); x.globalAlpha = 1 - k; x.beginPath(); for (let n = 0; n < 3; n++) { const q = a + n * 2.1; x[n ? 'lineTo' : 'moveTo'](cx + Math.cos(g.a) * d + Math.cos(q) * r * (n ? 0.5 : 1.3), cy + Math.sin(g.a) * d + Math.sin(q) * r * (n ? 0.5 : 1.3)); } x.fill(); }
      // Lame de lumière : un trait vertical qui s'ouvre sur tout l'écran
      const o = dur((k - 0.06) / 0.74); x.globalAlpha = dur(k * 9); x.fillStyle = '#fff'; x.fillRect(cx - (2 + o ** 3 * L * 0.52), 0, (2 + o ** 3 * L * 0.52) * 2, H); x.globalAlpha = 1;
    }
  }
  return {
    dessiner,
    jouer() { const debut = performance.now(), image = (t) => { dessiner(Math.max(0, t - debut)); if (t - debut < DUREE + 3000) id = requestAnimationFrame(image); }; id = requestAnimationFrame(image); },
    arreter() { cancelAnimationFrame(id); },
  };
}
