// Missions du jour et de la semaine : le bouton de l'accueil et sa fenêtre. Les règles sont dans moteur/missions.js.
import { avancement, nbAPrendre, prendre, choisirModule, modulesAChoisir, verseDOffice } from './moteur/missions.js';
import { daily } from './moteur/jeu/compte.js';
import { SETS, PLACES } from './moteur/jeu/modules.js';
import { imageModule } from './modules.js';
import { son } from './sons.js';
import { MOI, nb, cristaux, or, toast, boite, ouvrirBoite } from './outils.js';

let onglet = 'jour';
const NOMS = { jour: 'Jour', semaine: 'Semaine' };
const texteGain = (g) => `+${nb(g.cristaux)} Cristaux et +${nb(g.or)} Or`;

/** Bouton de l'accueil, avec le nombre de récompenses à prendre. */
export function boutonMissions() {
  const n = nbAPrendre('jour') + nbAPrendre('semaine');
  return `<button class="debuts miss${n ? ' pret' : ''}" data-a="missions" aria-label="Missions${n ? `, ${n} récompense${n > 1 ? 's' : ''} à prendre` : ''}"><svg aria-hidden="true"><use href="#i-mission"/></svg><b>Missions</b>${n ? `<i>${n}</i>` : ''}</button>`;
}
/** Annonce ce qui a été versé d'office à minuit ou le lundi. */
export function annoncerVersement() { const v = verseDOffice(); if (v) toast(`Tes missions terminées t’ont été versées : ${texteGain(v)}.`); }

const action = (m) => {
  if (m.pris) return '';
  if (m.module) return m.fait ? '<button class="bt fort" data-a="mi-sets">Choisir</button>' : '';
  if (m.fait) return `<button class="bt fort" data-a="mi-prendre" data-n="${m.id}">Prendre</button>`;
  return m.id === 'signal' ? '<button class="bt" data-a="mi-signal">Récupérer</button>' : m.ou ? `<a class="bt" href="#${m.ou}">Y aller</a>` : '';
};
const ligne = (m) => `<li class="${m.pris ? 'pris' : ''}${m.id === 'bonus' ? ' bonus' : ''}"><div><b>${m.nom}</b><span class="av"><i style="width:${(m.n / m.cible) * 100}%"></i></span><span>${m.pris ? 'Terminé' : `${m.n} sur ${m.cible} · ${m.module ? '1 module SSR, set au choix' : `${cristaux(m.cristaux)} ${or(m.or)}`}`}</span></div>${action(m)}</li>`;

function montrer() {
  const n = { jour: nbAPrendre('jour'), semaine: nbAPrendre('semaine') }, dus = modulesAChoisir(), l = avancement(onglet), bonus = l.at(-1);
  const rang = (m) => (m.pris ? 2 : m.fait ? 0 : 1), missions = l.slice(0, -1).sort((a, b) => rang(a) - rang(b));
  // Un module gagné une semaine passée reste à choisir, même si le bonus de cette semaine n'est pas fini
  const reste = dus && !(onglet === 'semaine' && bonus.fait) ? `<div class="lig"><div><h3>${dus} module${dus > 1 ? 's' : ''} SSR à choisir</h3><p>Ton bonus de la semaine.</p></div><button class="bt fort" data-a="mi-sets">Choisir</button></div>` : '';
  const versable = avancement('jour').concat(avancement('semaine')).filter((m) => m.fait && !m.pris && !m.module).length;
  ouvrirBoite('Missions', `<div class="diffs mi-o" role="group" aria-label="Période">${Object.keys(NOMS).map((p) => `<button class="diff${p === onglet ? ' on' : ''}" data-a="mi-onglet" data-n="${p}" aria-pressed="${p === onglet}">${NOMS[p]}${n[p] ? `<i aria-label="${n[p]} à prendre">${n[p]}</i>` : ''}</button>`).join('')}</div>${reste}
<ul class="obj">${ligne(bonus)}${missions.map(ligne).join('')}</ul><p class="mut mi-t">${onglet === 'jour' ? 'Remises à zéro à minuit.' : 'Remises à zéro chaque lundi.'} Les gains oubliés te sont versés tout seuls.</p>`,
  `<button class="bt" data-a="annuler">Fermer</button>${versable ? '<button class="bt fort" data-a="mi-tout">Tout prendre</button>' : ''}`);
}
/** Redessine la fenêtre au même endroit, avec le focus sur la suite logique. */
function rafraichir(cible = '[data-a=mi-prendre],[data-a=mi-sets]') {
  const haut = boite.scrollTop;
  montrer();
  boite.scrollTop = haut;
  (boite.querySelector(cible) ?? boite.querySelector('[data-a=annuler]')).focus({ preventScroll: true });
}
function recevoir(g) {
  if (g) { son('gain'); toast(`${texteGain(g)}.`); } else toast('Cette récompense est déjà prise.');
  rafraichir();
}

export const ACTIONS_MISSIONS = {
  missions() { onglet = nbAPrendre('semaine') && !nbAPrendre('jour') ? 'semaine' : 'jour'; montrer(); },
  'mi-onglet'(b) { onglet = b.dataset.n; rafraichir(`[data-n=${onglet}]`); },
  'mi-prendre'(b) { recevoir(prendre(onglet, b.dataset.n)); },
  'mi-tout'() { recevoir(prendre()); },
  'mi-signal'() {
    const r = daily(MOI);
    if (r.erreur) toast('Tu as déjà reçu la récompense du jour.'); else { son('gain'); toast(`Signal du jour : ${texteGain(r)}.`); }
    rafraichir();
  },
  'mi-sets'() {
    ouvrirBoite('Choisis le set de ton module SSR', `<p>Son emplacement et ses stats sont tirés au hasard.</p><ul class="arms mi-s">${Object.entries(SETS).map(([id, s]) => `<li><button class="arm kSSR" data-a="mi-module" data-n="${id}">${imageModule({ set: id, place: 0, rarete: 'SSR' })}<span><b>${s.nom}</b><span class="mut">2 pièces : ${s.texte2}</span><span class="mut">4 pièces : ${s.texte4}</span></span></button></li>`).join('')}</ul>`, '<button class="bt" data-a="missions">Plus tard</button>');
    boite.scrollTop = 0;
  },
  'mi-module'(b) {
    const m = choisirModule(b.dataset.n);
    if (m === 'plein') return toast('Tu as trop de modules : recycles-en un pour faire de la place.');
    if (m) { son('SSR'); toast(`Module SSR ${SETS[m.set].nom} ${PLACES[m.place].nom} reçu. Il est rangé dans tes modules.`); } else toast('Cette récompense est déjà prise.');
    onglet = 'semaine'; rafraichir();
  },
};
