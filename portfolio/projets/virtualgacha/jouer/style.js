// Style du jeu, choisi dans le menu : « retro » (pixel art, par défaut) ou « moderne » (moderne.css par-dessus style.css).
// Les images des boss, des armes et des modules sont les mêmes dans les deux styles. Un héros peut avoir une illustration nette en Moderne (moderne/heros/<id>.webp, voir outils.js).
const CLE = 'virtualgacha-style', racine = document.documentElement;

/** Vrai si le style Moderne est affiché. Le choix est déjà posé par index.html, avant le premier affichage. */
export const moderne = () => racine.dataset.style === 'moderne';

/** Petits dessins de l'interface en version lisse : [viewBox, contenu]. Les autres symboles servent aux deux styles. */
const LISSES = {
  'i-energie': ['0 0 24 24', '<path fill="#f3c94b" d="M13.5 1.500 4 14h6.500L9 22.500 20 9.500h-7z"/>'],
  'i-equipe': ['-50 -49 100 100', '<g fill="currentColor"><path transform="rotate(-45)" d="M0 -66L-5.92 -46.76L-6.64 -11.5L0 -11.5zM0 11.5L-7.11 11.5L-7.4 26L0 26zM0 -66L5.92 -46.76L6.64 -11.5L0 -11.5zM0 11.5L7.11 11.5L7.4 26L0 26zM-14 21.6L-8.68 26L8.68 26L14 21.6L18.4 29.6L10.08 34L5.9 34L-5.9 34L-10.08 34L-18.4 29.6zM-4.4 34L4.4 34L3.61 47L-3.61 47zM-2.94 47L2.94 47L7 51.06L7 56.94L2.94 61L-2.94 61L-7 56.94L-7 51.06z"/><path transform="rotate(45)" d="M0 -66L-5.92 -46.76L-7.4 26L0 26zM0 -66L5.92 -46.76L7.4 26L0 26zM-14 21.6L-8.68 26L8.68 26L14 21.6L18.4 29.6L10.08 34L5.9 34L-5.9 34L-10.08 34L-18.4 29.6zM-4.4 34L4.4 34L3.61 47L-3.61 47zM-2.94 47L2.94 47L7 51.06L7 56.94L2.94 61L-2.94 61L-7 56.94L-7 51.06z"/></g>'],
  'i-cierge': ['0 0 24 24', '<g fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6.500h16V20H4zM4 10.500h16M8 4v4M16 4v4"/><path d="m9 15.200 2.200 2.200 4-4"/></g>'],
  'i-coffre': ['0 0 24 24', '<g fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="M3.500 11V8.500a4 4 0 0 1 4-4h9a4 4 0 0 1 4 4V11zM3.500 11h17v8.500h-17z"/><path d="M10 9.500h4v4h-4z"/></g>'],
  'i-mission': ['0 0 24 24', '<g fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M5 5h14v16H5zM9 3h6v4H9z"/><path d="m8 12 1.300 1.300L11.500 11M14 12.200h2.500M8 17l1.300 1.300 2.200-2.300M14 17.200h2.500"/></g>'],
  'i-cadeau': ['0 0 24 24', '<path fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" d="M4.500 12h15v8.500h-15zM3 8h18v4H3zM12 8v12.500M12 8C7 8 6.500 3.500 9 3.500S12 8 12 8s.5-4.500 3-4.500S17 8 12 8z"/>'],
};
const origine = new Map();

/** Met la page dans le style demandé. */
function poser(m) {
  if (m) racine.dataset.style = 'moderne'; else delete racine.dataset.style;
  for (const l of document.querySelectorAll('.css-moderne')) l.media = m ? 'all' : 'not all';
  document.querySelector('meta[name=theme-color]').content = m ? '#0d0f12' : '#070b18';
  for (const [id, [boite, dessin]] of Object.entries(LISSES)) {
    const s = document.getElementById(id);
    if (!origine.has(id)) origine.set(id, [s.getAttribute('viewBox'), s.innerHTML]);
    const [v, h] = m ? [boite, dessin] : origine.get(id);
    s.setAttribute('viewBox', v); s.innerHTML = h;
  }
}
export function reglerStyle(m) { poser(m); try { localStorage.setItem(CLE, m ? 'moderne' : 'retro'); } catch { /* stockage bloqué */ } }
if (moderne()) poser(true);

/** Cristal d'invocation du style Moderne : mêmes classes que le cristal en pixels, pour garder ses animations. allumes : de 0 à 80. */
export function cristalLisse(allumes) {
  const T = 2 * Math.PI * 58, taille = (cx, cy, h) => { const l = h * 0.42; return `<path fill="#dcebf7" d="M${cx} ${cy - h}L${cx - l} ${cy - h * 0.15}L${cx} ${cy}z"/><path fill="#8fb2d0" d="M${cx} ${cy - h}L${cx + l} ${cy - h * 0.15}L${cx} ${cy}z"/><path fill="#5d86ab" d="M${cx - l} ${cy - h * 0.15}L${cx} ${cy}V${cy + h}z"/><path fill="#33567a" d="M${cx + l} ${cy - h * 0.15}L${cx} ${cy}V${cy + h}z"/>`; };
  return `<svg class="ros cristal lisse" viewBox="0 0 128 128" aria-hidden="true"><defs><radialGradient id="cl-h"><stop offset="0" stop-color="var(--c, #9cc8ee)" stop-opacity=".55"/><stop offset="1" stop-color="var(--c, #9cc8ee)" stop-opacity="0"/></radialGradient>
<linearGradient id="cl-1" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#b9d3ea"/></linearGradient><linearGradient id="cl-2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c3dcf0"/><stop offset="1" stop-color="#6f9cc4"/></linearGradient>
<linearGradient id="cl-3" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8db6da"/><stop offset="1" stop-color="#2c4f74"/></linearGradient><linearGradient id="cl-4" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4d779f"/><stop offset="1" stop-color="#1b324c"/></linearGradient></defs>
<circle class="jet" cx="64" cy="64" r="64" fill="url(#cl-h)"/><circle cx="64" cy="62" r="50" fill="url(#cl-h)" opacity=".6"/>
<circle cx="64" cy="64" r="58" fill="none" stroke="#fff" stroke-opacity=".14" stroke-width="1"/><circle cx="64" cy="64" r="58" fill="none" stroke="#e9f2fa" stroke-width="1.6" stroke-dasharray="${(T * Math.min(80, allumes)) / 80} ${T}" transform="rotate(-90 64 64)"/>
<g class="cr"><path fill="url(#cl-1)" d="M64 15 42 50l11 6z"/><path fill="#f4f9fd" d="M64 15 53 56l11 4z"/><path fill="url(#cl-2)" d="M64 15v45l11-4z"/><path fill="url(#cl-3)" d="M64 15l11 41 11-6z"/><path fill="url(#cl-2)" d="M42 50l11 6 11 53z"/><path fill="url(#cl-3)" d="M53 56l11 4v49z"/><path fill="url(#cl-4)" d="M64 60l11-4-11 53z"/><path fill="#1c3550" d="M75 56l11-6-22 59z"/><path fill="none" stroke="#fff" stroke-opacity=".7" stroke-width=".5" stroke-linejoin="round" d="M64 15 53 56l11 4 11-4zM42 50l11 6M75 56l11-6M64 60v49"/></g>
${[[27, 38, 6], [101, 34, 5], [22, 74, 4], [106, 72, 6], [38, 92, 3.5], [91, 94, 4]].map((e, i) => `<g class="ec e${i}">${taille(...e)}</g>`).join('')}</svg>`;
}
