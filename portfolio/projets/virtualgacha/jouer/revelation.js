// Révélation d'un SSR à l'invocation : charge, symbole de l'élément, regard en gros plan, puis l'illustration en plein écran.
import { ELEMENTS, ROLES } from './moteur/jeu/regles.js';
import { VERRE } from './decor.js';
import { son } from './sons.js';
import { moderne } from './style.js';

/** Début de chaque temps (ms). */
const TEMPS = { symbole: 750, regard: 1300, image: 2150, fin: 3300 };
const PIXEL = 4; // un pixel des effets = 4 px d'écran : style 16 bits, et peu de travail pour le téléphone

/** Hauteur des yeux dans l'illustration, en % (35 pour presque tous). */
const YEUX = { ashkar: 44, morvaine: 45, roderic: 28, varr: 31, kaelen: 44, aldric: 30 };

/** Particules pixel sur une petite toile agrandie. mode : 'charge' (vers le centre) puis 'ambiance' (selon l'élément). */
function particules(toile, element) {
  const x = toile.getContext('2d'), [c1, c2] = VERRE[element], couleurs = moderne() ? [c1, c2, '#ffffff'] : [c1, c2, '#ffffff', '#ffd36a'], h = Math.random;
  let L = 0, H = 0, grains = [], mode = 'charge', avant = 0, id = 0, debut = 0;
  const lisse = moderne(), fin = lisse ? 3 : 1; // style Moderne : même mouvement, sur une toile plus fine, en fins traits de lumière
  const taille = () => { L = Math.ceil(toile.clientWidth / PIXEL); H = Math.ceil(toile.clientHeight / PIXEL); toile.width = L * fin; toile.height = H * fin; if (lisse) x.setTransform(fin, 0, 0, fin, 0, 0); };
  const couleur = () => couleurs[Math.floor(h() ** 1.4 * couleurs.length)];
  const naitre = {
    charge() { const a = h() * 6.283, d = Math.max(L, H) * (0.45 + h() * 0.25); return { x: L / 2 + Math.cos(a) * d, y: H / 2 + Math.sin(a) * d, vers: 1.6 + h() * 1.6, t: 1 + (h() < 0.3), c: couleur(), vie: 2 }; },
    feu: () => ({ x: h() * L, y: H + 2, vx: (h() - 0.5) * 5, vy: -14 - h() * 22, t: 1 + (h() < 0.25), c: h() < 0.6 ? '#ffb347' : '#ff5a3c', vie: 5, tremble: 9 }),
    eau: () => ({ x: h() * L, y: H + 2, vx: 0, vy: -7 - h() * 12, t: 1 + Math.floor(h() * 3), c: h() < 0.5 ? '#5ff0ff' : '#bff6ff', vie: 9, tremble: 5, creux: true }),
    nature: () => ({ x: h() * L * 1.2, y: -3, vx: -5 - h() * 6, vy: 8 + h() * 10, t: 2, c: h() < 0.6 ? '#b6f25a' : '#2fd27a', vie: 14, tremble: 10 }),
    lumiere: () => ({ x: h() * L, y: h() * H, vx: 0, vy: -2, t: 1, c: h() < 0.5 ? '#fff3b8' : '#ffd36a', vie: 1.4, etoile: true }),
    ombre: () => ({ x: h() * L, y: H + 2, vx: (h() - 0.5) * 8, vy: -8 - h() * 14, t: 1 + Math.floor(h() * 3), c: h() < 0.6 ? '#9a52ff' : '#ff5ad8', vie: 8, tremble: 14 }),
  };
  const debit = { charge: 130, feu: 20, eau: 11, nature: 9, lumiere: 16, ombre: 13 };
  function image(t) {
    id = requestAnimationFrame(image);
    if (t - avant < 30) return;
    const dt = Math.min(0.06, (t - avant) / 1000 || 0.03); avant = t; debut ||= t;
    if (toile.clientWidth && L !== Math.ceil(toile.clientWidth / PIXEL)) taille();
    const quoi = mode === 'charge' ? 'charge' : element;
    if (mode && grains.length < 150) for (let n = debit[quoi] * dt * (mode === 'charge' ? 1 : L / 90); n > h(); n--) grains.push(naitre[quoi]());
    x.clearRect(0, 0, L, H);
    grains = grains.filter((g) => {
      g.vie -= dt;
      if (g.vers) { const dx = L / 2 - g.x, dy = H / 2 - g.y, d = Math.hypot(dx, dy); if (d < 4) return false; g.x += (dx * g.vers + (dx / d) * 14) * dt; g.y += (dy * g.vers + (dy / d) * 14) * dt; } else {
        if (g.frein) { g.vx *= 1 - g.frein * dt; g.vy *= 1 - g.frein * dt; }
        g.x += (g.vx + (g.tremble ? Math.sin(t / 380 + g.vie * 3) * g.tremble : 0)) * dt; g.y += g.vy * dt;
      }
      if (g.vie <= 0 || g.y < -4 || g.y > H + 4) return false;
      const px = Math.round(g.x), py = Math.round(g.y);
      x.fillStyle = g.c; x.globalAlpha = Math.min(1, g.vie * 2);
      if (lisse) { const [vx, vy] = g.vers ? [(L / 2 - g.x) * g.vers, (H / 2 - g.y) * g.vers] : [g.vx, g.vy], n = Math.min(9, Math.hypot(vx, vy) * 0.1) / (Math.hypot(vx, vy) || 1); // un trait dans le sens du mouvement
        x.globalAlpha *= 0.75; x.strokeStyle = g.c; x.lineWidth = g.t * 0.22; x.lineCap = 'round'; x.beginPath(); x.moveTo(g.x, g.y); x.lineTo(g.x - vx * n - 0.01, g.y - vy * n); x.stroke(); return true; }
      if (g.etoile) { const k = g.vie > 0.45 && g.vie < 1 ? 2 : 1; x.fillRect(px - k, py, 2 * k + 1, 1); x.fillRect(px, py - k, 1, 2 * k + 1); } else if (g.creux && g.t > 1) { x.fillRect(px, py - 1, g.t, 1); x.fillRect(px, py + g.t, g.t, 1); x.fillRect(px - 1, py, 1, g.t); x.fillRect(px + g.t, py, 1, g.t); } else x.fillRect(px, py, g.t, g.t);
      return true;
    });
    x.globalAlpha = 1;
  }
  taille(); id = requestAnimationFrame(image);
  return {
    /** Gerbe de pixels depuis le centre (cy : hauteur, de 0 à 1). */
    gerbe(n, cy = 0.5, force = 1) { for (let i = 0; i < n; i++) { const a = h() * 6.283, v = (20 + h() * 110) * force; grains.push({ x: L / 2, y: H * cy, vx: Math.cos(a) * v, vy: Math.sin(a) * v, frein: 2.2, t: 1 + Math.floor(h() * 3), c: couleur(), vie: 0.5 + h() * 0.8 }); } },
    mode(m) { mode = m; if (m !== 'charge') grains = grains.filter((g) => !g.vers); },
    arreter() { cancelAnimationFrame(id); },
  };
}

/** Dessine l'image avec n pixels de côté : de gros carrés, de plus en plus fins. */
function mosaique(toile, img, n) {
  toile.width = toile.height = n;
  try { toile.getContext('2d').drawImage(img, 0, 0, n, n); } catch { /* image absente : fond de couleur */ }
}

/**
 * Joue la révélation dans zone. Un toucher pendant la scène montre tout de suite le résultat, le suivant continue.
 * attendre(ms) : l'attente de la scène d'invocation (finie plus tôt si le joueur touche l'écran) ; arretee() : vrai si on passe ou ferme tout.
 */
export async function reveler(zone, perso, { src, gain, attendre, arretee }) {
  const [c1, c2, c3] = VERRE[perso.element], [nom, titre = ''] = perso.nom.split(', ');
  const el = document.createElement('div');
  el.className = 'gloire';
  el.style.cssText = `--c:${c1};--c2:${c2};--c3:${c3};--y:-${YEUX[perso.id] ?? 35}%`;
  el.innerHTML = `<canvas class="g-fond"></canvas><div class="g-art"><img src="${src}" alt=""><canvas></canvas></div><div class="g-rai"></div><div class="g-sym"><i></i><i></i><img src="../icones/el_${perso.element}.png" alt=""></div>
<div class="g-yeux"><img src="${src}" alt=""></div><canvas class="g-fx"></canvas><div class="g-flash"></div>
<div class="g-txt"><p class="g-ssr" aria-label="SSR"><span>S</span><span>S</span><span>R</span></p><p class="g-et" aria-hidden="true">${'<span>★</span>'.repeat(5)}</p><h2>${nom}</h2><p class="g-ti">${titre}</p>
<p class="g-pu"><span><img src="../icones/el_${perso.element}.png" alt="">${ELEMENTS[perso.element].nom}</span><span><img src="../icones/ro_${perso.role}.png" alt="">${ROLES[perso.role].nom}</span>${gain}</p><button class="bt fort" data-a="suite">Continuer</button></div>`;
  zone.append(el);
  const art = el.querySelector('.g-art'), grille = art.querySelector('canvas'), img = art.querySelector('img'), fx = particules(el.querySelector('.g-fx'), perso.element);
  mosaique(el.querySelector('.g-fond'), img, 14);
  const minuteurs = [], plus = (ms, f) => minuteurs.push(setTimeout(f, ms));
  let montre = false;
  const montrer = () => {
    if (montre) return;
    montre = true;
    fx.mode('ambiance'); fx.gerbe(70, 0.36); son('SSR');
    el.classList.add('t3');
    if (moderne()) grille.remove(); else [10, 18, 32, 60, 110].forEach((n, i) => (i ? plus(i * 95, () => mosaique(grille, img, n)) : mosaique(grille, img, n)));
    plus(5 * 95, () => grille.remove());
  };
  /** Attend jusqu'à un temps de la scène. Renvoie vrai si le joueur a touché l'écran avant. */
  const depart = performance.now(), jusqua = async (ms) => { const reste = ms - (performance.now() - depart); if (reste > 0) await attendre(reste); return performance.now() - depart < ms - 40; };
  const scene = async () => {
    son('charge');
    if (await jusqua(TEMPS.symbole)) return;
    el.classList.add('t1'); fx.mode(null); fx.gerbe(45, 0.5, 0.8); son(perso.element);
    if (await jusqua(TEMPS.regard)) return;
    el.classList.add('t2'); son('tranche');
    if (await jusqua(TEMPS.image)) return;
    montrer();
    await jusqua(TEMPS.fin);
  };
  await scene();
  if (!arretee()) {
    montrer();
    el.classList.add('fini');
    el.querySelector('.bt').focus({ preventScroll: true });
    await attendre(Infinity);
  }
  minuteurs.forEach(clearTimeout); fx.arreter(); el.remove();
}
