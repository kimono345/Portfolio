// Fête de fin de combat : le héros du combat en grand, les étoiles qui se posent et les gains qui tombent un par un.
import { vitrail } from './decor.js';
import { nb, ic, grande, court, calme } from './outils.js';
import { son } from './sons.js';
import { moderne } from './style.js';

const PIXEL = 4;
const COURONNE = '<svg class="fe-co" viewBox="0 0 15 10" shape-rendering="crispEdges" aria-hidden="true"><path fill="#05070f" d="M0 1h3v2h1v1h1v-1h1v-2h1v-1h1v1h1v2h1v1h1v-1h1v-2h3v9h-1v1h-13v-1h-1z"/><path fill="#ffd34d" d="M1 2h1v2h1v1h2v-1h1v-2h1v-1h1v1h1v2h1v1h2v-1h1v-2h1v5h-13z"/><path fill="#c9720e" d="M1 7h13v2h-13z"/><path fill="#fff6cf" d="M1 2h1v2h-1zM7 1h1v2h-1z"/><path fill="#ff4fa3" d="M7 7h1v1h-1z"/><path fill="#46e6ff" d="M3 7h1v1h-1zM11 7h1v1h-1z"/></svg>';

/** Le héros du combat, dans son cadre, sur des rayons de lumière. m : unité du résultat. */
export const heros = (m) => `<div class="fe-h k${m.def.rarete}" data-t="350"><div class="rayons"></div>${COURONNE}${vitrail(m.def, `src="${grande(m.id)}"`)}<p><small>Héros du combat</small><b>${court(m.nom)}</b><span>${m.stats.degats >= m.stats.soins ? `<i data-n="${m.stats.degats}">${nb(m.stats.degats)}</i> dégâts` : `<i data-n="${m.stats.soins}">${nb(m.stats.soins)}</i> PV soignés`}</span></p></div>`;
/** Titre, une lettre après l'autre. */
export const titre = (t) => `<h2 tabindex="-1" aria-label="${t}">${[...t].map((c, i) => `<span aria-hidden="true" style="--i:${i}">${c === ' ' ? '&nbsp;' : c}</span>`).join('')}</h2>`;
/** Cases des gains : [icône, nombre, nom]. */
export const cases = (l, t) => (l.length ? `<ul class="fe-b">${l.map(([i, n, nom], k) => `<li class="b-${i}" data-t="${t + k * 260}" data-son="gain">${ic(i)}<b>+<i data-n="${n}">${nb(n)}</i></b><small>${nom}</small></li>`).join('')}</ul>` : '');

/** Le nombre monte jusqu'à sa valeur. */
function compter(e) {
  const fin = Number(e.dataset.n), debut = performance.now();
  const pas = (t) => { const k = Math.min(1, Math.max(0, (t - debut) / 600)); e.textContent = nb(Math.round(fin * (1 - (1 - k) ** 3))); if (k < 1 && e.isConnected && !e.dataset.fini) requestAnimationFrame(pas); else e.textContent = nb(fin); };
  requestAnimationFrame(pas);
}

/** Pluie de confettis en pixels, environ 3 secondes. */
function confettis(section, couleurs) {
  const c = document.createElement('canvas'), x = c.getContext('2d'), h = Math.random;
  c.className = 'fe-c'; c.setAttribute('aria-hidden', 'true'); section.prepend(c);
  const L = (c.width = Math.ceil(innerWidth / PIXEL)), H = (c.height = Math.ceil(innerHeight / PIXEL));
  // Deux canons en bas des côtés, puis une pluie fine
  let l = Array.from({ length: Math.min(130, 50 + L / 3) }, (_, i) => { const g = i % 3, a = g === 2 ? 0 : (g ? -1 : 1) * (0.25 + h() * 0.45); return { x: g === 2 ? h() * L : g ? L : 0, y: g === 2 ? -h() * H * 0.8 : H * 0.8, vx: g === 2 ? 0 : Math.sin(a) * H * (0.7 + h() * 0.6), vy: g === 2 ? 12 : -Math.cos(a) * H * (0.9 + h() * 0.6), p: h() * 6.3, v: 5 + h() * 8, t: h() < 0.3 ? 3 : 2, c: couleurs[Math.floor(h() * couleurs.length)] }; });
  let avant = 0;
  const pas = (t) => {
    if (!c.isConnected) return;
    if (t - avant < 30) return requestAnimationFrame(pas);
    const dt = Math.min(0.06, (t - avant) / 1000 || 0.03); avant = t;
    x.clearRect(0, 0, L, H);
    l = l.filter((g) => {
      g.vy = Math.min(H * 0.28, g.vy + H * 1.5 * dt); g.vx *= 1 - 1.6 * dt; g.x += (g.vx + Math.sin(t / 260 + g.p) * 7) * dt; g.y += g.vy * dt;
      if (g.y > H + 3) return false;
      x.fillStyle = g.c; const plat = Math.sin(t / 1000 * g.v + g.p) > 0; x.fillRect(Math.round(g.x), Math.round(g.y), g.t, plat ? g.t : 1); // le papier tourne
      return true;
    });
    if (l.length) requestAnimationFrame(pas); else c.remove();
  };
  requestAnimationFrame(pas);
}

/** Lance la fête : chaque élément [data-t] apparaît à son heure (ms). Un toucher montre tout de suite le reste. */
export function feter(section, couleurs) {
  const l = [...section.querySelectorAll('[data-t]')], minuteurs = [];
  const montrer = (e) => { if (e.classList.contains('venu')) return; e.classList.add('venu'); for (const n of e.querySelectorAll('[data-n]')) compter(n); };
  if (calme.matches) return l.forEach((e) => e.classList.add('venu'));
  if (!moderne()) confettis(section, couleurs);
  for (const e of l) minuteurs.push(setTimeout(() => { if (!e.isConnected || e.classList.contains('venu')) return; montrer(e); if (e.dataset.son) son(e.dataset.son); }, Number(e.dataset.t)));
  section.addEventListener('click', () => { minuteurs.forEach(clearTimeout); section.classList.add('vite'); l.forEach(montrer); for (const n of section.querySelectorAll('[data-n]')) { n.dataset.fini = 1; n.textContent = nb(Number(n.dataset.n)); } }, { once: true });
}
