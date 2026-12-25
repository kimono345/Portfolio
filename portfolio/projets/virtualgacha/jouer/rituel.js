// Invocation du style Moderne : l'affiche de chaque bannière, et le paquet de cartes que le joueur déchire.
// Les images des héros sont montrées telles quelles, seulement cadrées. Le style Rétro garde ses écrans dans app.js.
import { ELEMENTS } from './moteur/jeu/regles.js';
import { grande } from './outils.js';
import { VERRE } from './decor.js';

const GLACE = '#8cc4f2', BLEU_R = '#8fb0cc'; // BLEU_R : la rareté R (--k de .kR, moderne.css)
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

// ── Dos des cartes : celui du Rétro (dosCarte, decor.js), le cristal dans ses hexagones, redessiné sans pixels
const melange = (a, b, k) => `#${[1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * k + parseInt(b.slice(i, i + 2), 16) * (1 - k)).toString(16).padStart(2, '0')).join('')}`;
/** Contour d'une carte (200 x 290) à m du bord : coins haut gauche et bas droit coupés de c. Même découpe pour le devant (moderne.css, .cartes .vit). */
const contour = (m, c) => `M${m + c} ${m}H${200 - m}V${290 - m - c}L${200 - m - c} ${290 - m}H${m}V${m + c}z`;
const bords = (cote, coin) => `<path stroke="${cote}" stroke-width="3" d="${contour(1.5, 19.4)}"/><path stroke="${coin}" stroke-width="4" d="M164 2h34v34M36 288H2v-34"/>`;
const image = (svg) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 290" preserveAspectRatio="none">${svg}</svg>`)}")`;
/** Image CSS du cadre posé sur le devant d'une carte, de la couleur de sa rareté. */
const cadreCarte = (a) => image(`<g fill="none">${bords(a, melange(a, '#ffffff', 0.55))}</g>`);
/** Image CSS du dos, de la couleur a (#rrggbb). eclat : 1, ou plus pendant le suspense d'un SR ou d'un SSR (fond plus clair). */
function dosCarte(a, eclat = 1) {
  const nuit = (k) => melange(a, '#070a12', k * eclat), blanc = (k) => melange(a, '#ffffff', k), vif = blanc(0.85), moyen = melange(a, '#070a12', 0.72), sourd = melange(a, '#070a12', 0.42);
  const hexa = (d) => [[0, -1.1547], [1, -0.57735], [1, 0.57735], [0, 1.1547], [-1, 0.57735], [-1, -0.57735]].map(([x, y]) => `${(100 + x * d).toFixed(1)} ${(145 + y * d).toFixed(1)}`).join('L');
  const fond = (d, k) => `<path fill="${nuit(k)}" d="M${hexa(d)}z"/>`, trait = (d, c, l) => `<path stroke="${c}" stroke-width="${l}" d="M${hexa(d)}z"/>`;
  const face = (c, d) => `<path fill="${c}" d="${d}"/>`, eclats = [[52, 110, 7], [147, 105, 7], [50, 170, 5], [149, 176, 7], [67, 201, 4], [133, 206, 4]];
  return image(`<clipPath id="c"><path d="${contour(0, 20)}"/></clipPath><g clip-path="url(#c)"><path fill="${nuit(0.05)}" d="M0 0h200v290H0z"/>
${fond(109, 0.08)}${fond(89, 0.13)}${fond(75, 0.18)}${fond(59, 0.26)}${fond(44, 0.36)}${fond(30, 0.48)}<g fill="none">${trait(109, nuit(0.2), 2)}${trait(89, sourd, 2)}${trait(75, vif, 4.5)}${trait(68, sourd, 2.5)}${trait(59, sourd, 1.5)}
<path stroke="${moyen}" stroke-width="3" d="M100 24v32M100 234v32"/><path stroke="${vif}" stroke-width="4" d="M91 24h18M91 266h18"/>
<path stroke="${sourd}" stroke-width="2" d="M24 58l16-16M24 72l30-30M176 58l-16-16M176 72l-30-30M24 232l16 16M24 218l30 30M176 232l-16 16M176 218l-30 30"/>
${bords(moyen, vif)}<path stroke="${sourd}" stroke-width="1.5" d="${contour(9, 16)}"/></g></g>
<path fill="${nuit(0.03)}" d="M100 78 139 136 100 212 61 136z"/>${face(blanc(0.45), 'M100 84 66 135H86z')}${face('#ffffff', 'M100 84 86 135H100z')}${face(blanc(0.8), 'M100 84 114 135H100z')}${face(a, 'M100 84 134 135H114z')}
${face(melange(a, '#070a12', 0.82), 'M66 138 100 205 86 138z')}${face(blanc(0.85), 'M86 138H100V205z')}${face(melange(a, '#070a12', 0.7), 'M100 138H114L100 205z')}${face(melange(a, '#070a12', 0.5), 'M114 138H134L100 205z')}${face('#ffffff', 'M66 135H118V138H66z')}${face(blanc(0.7), 'M118 135H134V138H118z')}
${eclats.map(([x, y, r]) => face(blanc(0.3), `M${x} ${y - r}L${x + r * 0.7} ${y} ${x} ${y + r} ${x - r * 0.7} ${y}z`)).join('')}`);
}
/** Pose sur la scène les trois dos d'un tirage (celui de la bannière, et ceux du suspense) et le cadre du devant de chaque rareté. */
export function poserDos(scene, couleur) {
  scene.style.setProperty('--dos', dosCarte(couleur === GLACE ? BLEU_R : couleur));
  scene.style.setProperty('--dos-sr', dosCarte('#b45cff', 1.7)); scene.style.setProperty('--dos-ssr', dosCarte('#ffb52e', 1.5));
  for (const [r, c] of [['r', BLEU_R], ['sr', '#b45cff'], ['ssr', '#ffb52e']]) scene.style.setProperty(`--cad-${r}`, cadreCarte(c));
}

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
