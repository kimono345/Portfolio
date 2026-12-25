// Invocation du style Moderne : l'affiche de chaque bannière, et le paquet de cartes que le joueur déchire.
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

// ── Ouverture : un paquet scellé, imprimé aux couleurs de la bannière, que le joueur déchire d'un geste
const DECHIRURE = 13, DENTS = 26; // hauteur de la déchirure (% du paquet), et dents du bord soudé
/**
 * Pose le paquet dans zone. o : { heros, couleur, titre, n (cartes), geste (appelé quand le joueur l'a assez déchiré), bruit }.
 * Renvoie { ouvrir(attendre) } : finit de le déchirer, puis l'enlève et laisse la pile de cartes au milieu de l'écran.
 */
export function paquet(zone, { heros, couleur, titre, n, geste, bruit }) {
  const h = Math.random, bord = Array.from({ length: 29 }, (_, i) => [(i / 28) * 100, DECHIRURE + (h() - 0.5) * 1.5]);
  const dents = (y, creux) => Array.from({ length: DENTS * 2 + 1 }, (_, i) => `${((i / (DENTS * 2)) * 100).toFixed(2)}% ${i % 2 ? creux : y}%`);
  const corps = (dy = 0) => `polygon(${[...bord.map(([x, y]) => `${x.toFixed(2)}% ${(y - dy).toFixed(2)}%`), ...dents(100, 99).reverse()].join()})`;
  /** Le haut du paquet entre deux abscisses (0 à 100). */
  const bande = (a, b) => `polygon(${[...dents(0, 1).filter((p) => parseFloat(p) >= a && parseFloat(p) <= b), `${b}% 1%`, `${b}% ${DECHIRURE}%`, ...bord.filter(([x]) => x > a && x < b).reverse().map(([x, y]) => `${x.toFixed(2)}% ${y.toFixed(2)}%`), `${a}% ${DECHIRURE}%`, `${a}% 1%`].join()})`;
  zone.innerHTML = `<button class="pq b${heros.length}" style="--a:${couleur}" aria-label="Déchirer le paquet : ${titre}, ${n} carte${n > 1 ? 's' : ''}"><span class="pq-t"><i class="pq-l"></i><i class="pq-c"></i><i class="pq-w"></i>
<span class="pq-b"><span class="pq-i">${heros.map((p) => `<img src="${grande(p.id)}" alt="" draggable="false">`).join('')}</span><span class="pq-n"><b>${titre}</b><small>${n} carte${n > 1 ? 's' : ''}</small></span></span>
<span class="pq-h"><em>VirtualGacha</em></span><span class="pq-h pq-r"><em>VirtualGacha</em></span></span></button>`;
  const el = zone.querySelector('.pq'), [reste, arrache] = el.querySelectorAll('.pq-h'), blanc = el.querySelector('.pq-w');
  el.querySelector('.pq-b').style.clipPath = corps();
  let p = 0, sens = 1, x0 = null, glisse = false, entendu = false, ouvert = false;
  const crier = () => { if (!entendu) { entendu = true; bruit(); } };
  /** Montre le paquet déchiré à k (0 : intact, 1 : tout le haut est arraché), depuis la gauche ou la droite. */
  function montrer(k) {
    p = k;
    const x = sens > 0 ? k * 100 : 100 - k * 100;
    reste.style.clipPath = sens > 0 ? bande(x, 100) : bande(0, x);
    arrache.style.clipPath = sens > 0 ? bande(0, x) : bande(x, 100);
    reste.style.visibility = k >= 1 ? 'hidden' : ''; arrache.style.visibility = blanc.style.visibility = k > 0 ? 'visible' : 'hidden';
    arrache.style.transformOrigin = `${x}% ${DECHIRURE}%`; arrache.style.transform = `rotate(${sens * (4 + k * 26)}deg)`;
    blanc.style.clipPath = corps(0.9); blanc.style.maskImage = `linear-gradient(${sens > 0 ? 90 : 270}deg,#000 ${k * 100}%,transparent ${k * 100}%)`;
    el.style.setProperty('--k', k);
  }
  /** Va jusqu'à k en ms millisecondes. */
  const aller = (k, ms) => { const d = p, t0 = performance.now(); const pas = (t) => { if (x0 !== null || (ouvert && k < 1)) return; const q = Math.min(1, Math.max(0, (t - t0) / ms)); montrer(d + (k - d) * q); if (q < 1) requestAnimationFrame(pas); }; requestAnimationFrame(pas); };
  montrer(0);
  el.addEventListener('pointerdown', (e) => { if (ouvert) return; x0 = e.clientX; glisse = false; el.setPointerCapture(e.pointerId); });
  el.addEventListener('pointermove', (e) => {
    if (x0 === null || ouvert) return;
    const d = e.clientX - x0;
    if (!glisse && Math.abs(d) < 8) return;
    if (!glisse || Math.sign(d) !== sens) sens = Math.sign(d) || 1;
    glisse = true; el.classList.add('tire');
    montrer(Math.min(1, Math.abs(d) / (el.offsetWidth * 0.85)));
    if (p > 0.12) crier();
    if (p >= 1) { x0 = null; geste(); }
  });
  const lacher = () => { if (x0 === null) return; x0 = null; if (!glisse || ouvert) return; if (p > 0.45) geste(); else { entendu = false; el.classList.remove('tire'); aller(0, 180); } };
  el.addEventListener('pointerup', lacher); el.addEventListener('pointercancel', lacher);
  el.addEventListener('click', (e) => { if (glisse || ouvert) e.stopPropagation(); }); // la fin d'un geste n'est pas un toucher
  return {
    async ouvrir(attendre) {
      const ms = 60 + 300 * (1 - p);
      ouvert = true; x0 = null; el.classList.add('tire'); crier(); aller(1, ms);
      await attendre(ms + 40);
      montrer(1); el.classList.add('ouvert');
      await attendre(620);
    },
  };
}
