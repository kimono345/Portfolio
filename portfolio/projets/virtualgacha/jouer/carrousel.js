// Grandes cartes qui défilent : le choix du boss (Zone Exclusive) et celui de la salle (Arsenal).
import { RETOUR } from './combats.js';

/** Carte au centre de chaque carrousel. */
const vus = {};
export const centrerSur = (genre, id) => { vus[genre] = id; };
const doux = () => (matchMedia('(prefers-reduced-motion:reduce)').matches ? 'instant' : 'smooth');
/** cartes : [{ id, nom, couleurs, html }]. */
export function carrousel({ genre, titre, texte, cartes }) {
  vus[genre] ??= cartes[0].id;
  queueMicrotask(() => { viser(vus[genre], 'instant'); marquer(); });
  return `<section class="zc" data-genre="${genre}"><header>${RETOUR}<h2>${titre}</h2><p>${texte}</p></header>
<ul class="zc-l" aria-label="${titre}">${cartes.map((c) => `<li data-id="${c.id}" style="--el:${c.couleurs[0]};--el2:${c.couleurs[2]}">${c.html}</li>`).join('')}</ul><div class="zc-p">${cartes.map((c) => `<button data-a="carte-voir" data-n="${c.id}" aria-label="Montrer ${c.nom}"></button>`).join('')}</div></section>`;
}
/** Amène une carte au centre. */
function viser(id, behavior) {
  const l = document.querySelector('.zc-l'), c = l?.querySelector(`[data-id=${id}]`);
  if (c) l.scrollTo({ left: c.offsetLeft + c.offsetWidth / 2 - l.clientWidth / 2, behavior });
}
/** La carte la plus proche du centre est grande, les autres en retrait. */
function marquer() {
  const l = document.querySelector('.zc-l');
  if (!l) return;
  const milieu = l.scrollLeft + l.clientWidth / 2, ecart = (c) => Math.abs(c.offsetLeft + c.offsetWidth / 2 - milieu);
  const c = [...l.children].reduce((a, x) => (ecart(x) < ecart(a) ? x : a)), id = c.dataset.id;
  centrerSur(l.parentElement.dataset.genre, id);
  for (const x of l.children) x.classList.toggle('zc-la', x === c);
  for (const p of document.querySelectorAll('.zc-p button')) p.setAttribute('aria-pressed', p.dataset.n === id);
}
document.addEventListener('scroll', (e) => { if (e.target.matches?.('.zc-l')) marquer(); }, { capture: true, passive: true });
addEventListener('resize', () => { const g = document.querySelector('.zc')?.dataset.genre; if (g) viser(vus[g], 'instant'); });
// À la souris, un cran de molette passe à la carte suivante
let molette = 0;
addEventListener('wheel', (e) => {
  const z = e.target.closest?.('.zc');
  if (!z || e.deltaX || e.ctrlKey || e.timeStamp - molette < 260) return;
  const ids = [...z.querySelectorAll('.zc-l>li')].map((x) => x.dataset.id), id = ids[ids.indexOf(vus[z.dataset.genre]) + Math.sign(e.deltaY)];
  if (id) { molette = e.timeStamp; viser(id, doux()); }
}, { passive: true });

export const ACTIONS_CARROUSEL = { 'carte-voir'(b) { centrerSur(b.closest('.zc').dataset.genre, b.dataset.n); } };
