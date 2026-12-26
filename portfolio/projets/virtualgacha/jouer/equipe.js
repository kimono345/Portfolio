// Écran Entraînement : les paliers, les combats en série et l'énergie. L'équipe se compose dans composer.js.
import * as db from './moteur/db.js';
import { ECLATS, eclatsDe, texteEclats, NIVEAUX, PALIERS, GROUPES, palierOuvert, palierGagne, gainPret, abandonner, energie, acheterEnergie, prixEnergie, COUT_ENERGIE, serieMax, enchainer, adversaires, nomCombat } from './moteur/web.js';
import { slotsDe } from './moteur/jeu/equipe.js';
import { carteButin } from './armes.js';
import { preparer } from './composer.js';
import { RETOUR } from './combats.js';
import { personnage } from './moteur/jeu/personnages.js';
import { ELEMENTS } from './moteur/jeu/regles.js';
import { son } from './sons.js';
import { MOI, nb, ic, cristaux, or, grande, court, toast, boite, ouvrirBoite } from './outils.js';

/** Lignes de l'équipe, null pour une place vide. */
const lignes = () => slotsDe(MOI).map((id) => (id ? db.persoParId(id) : null));

/** Énergie : une jauge en 50 crans, un par victoire. Le temps restant est tenu à jour par app.js (minuteries). */
const jaugeEnergie = (n) => `<span class="en-j" role="img" aria-label="${n} d’énergie sur ${db.ENERGIE_MAX}"><i style="width:${(n / db.ENERGIE_MAX) * 100}%"></i></span>`;
export const cout = (n) => `<small class="en-c">${ic('i-energie')}${n}</small>`;
/** Boîte de recharge : 100 points, ou de quoi remplir la jauge. */
function recharge() {
  const { n } = energie(), manque = db.ENERGIE_MAX - n, riche = db.joueur().crystals;
  const offre = (points, titre) => `<button class="en-o" data-a="energie-achat" data-n="${points}"${riche >= prixEnergie(points) ? '' : ' disabled'}>${ic('i-energie')}<b>+${points}</b><span>${titre}</span><em>${cristaux(prixEnergie(points))}</em></button>`;
  ouvrirBoite('Recharger l’énergie', `<p class="en-n">${ic('i-energie')}<b>${n}</b> / ${db.ENERGIE_MAX}<span id="en-t"></span></p>${jaugeEnergie(n)}${manque ? `<div class="en-os">${manque > 100 ? offre(100, '10 victoires') : ''}${offre(manque, 'Remplir la jauge')}</div>${riche < prixEnergie(Math.min(100, manque)) ? '<p class="mut">Tu n’as pas assez de Cristaux.</p>' : ''}` : '<p>Ta jauge est pleine.</p>'}<p class="mut">L’énergie revient aussi toute seule : 1 point toutes les 3 minutes.</p>`, '<button class="bt" data-a="annuler">Fermer</button>');
}
function boutonSerie(k, plein) {
  const n = serieMax(k), jamais = !palierGagne(k);
  return `<button class="bt serie" data-a="serie" data-n="${k}"${n && plein ? '' : ' disabled'}>${jamais ? 'Enchaîner<small>après une victoire</small>' : n ? `Enchaîner x${n}${cout(n * COUT_ENERGIE)}` : 'Enchaîner<small>pas assez d’énergie</small>'}</button>`;
}
/** Palier montré dans la fiche : celui que le joueur a touché, jusqu'à ce qu'il en gagne un nouveau. Sinon le plus haut ouvert. */
let choix = null;
const palierVu = () => (choix && choix.avance === db.joueur().palier_max ? choix.k : [...PALIERS].reverse().find(palierOuvert));

/** Le parcours : chaque groupe avec ses paliers reliés, de Facile à Ultime. */
function parcours(vu) {
  return Object.keys(GROUPES).map((g, i) => {
    const l = PALIERS.filter((k) => NIVEAUX[k].groupe === g), fini = l.filter(palierGagne).length, prime = palierOuvert(l[0]) && gainPret(l[0]);
    return `<li class="tp-g p${i}${palierOuvert(l[0]) ? '' : ' ferme'}"><h3>${GROUPES[g]}</h3><p>${fini} sur ${l.length}${prime ? `<span>${ic('cristal')}Récompense du jour</span>` : ''}</p><div class="tp-n">${l.map((k) => {
      const gagne = palierGagne(k), ouvert = palierOuvert(k);
      return `<button class="tp-p${gagne ? ' ok' : ouvert ? '' : ' non'}" data-a="palier" data-n="${k}" aria-pressed="${k === vu}"><b>${NIVEAUX[k].nom}</b><small>Niveau ${NIVEAUX[k].level}</small><i aria-hidden="true">${gagne ? '✓' : ouvert ? '' : '🔒'}</i><span class="vh">${gagne ? 'gagné' : ouvert ? 'à gagner' : 'verrouillé'}</span></button>`;
    }).join('')}</div></li>`;
  }).join('');
}

/** La fiche du palier choisi : ses vrais ennemis, ce qu'il rapporte et les boutons. */
function ficheDuPalier(k, plein) {
  const n = NIVEAUX[k], ouvert = palierOuvert(k), gagne = palierGagne(k), jour = gainPret(k), enCours = db.partie();
  const ennemis = (enCours?.niveau === k ? enCours.equipes[1] : adversaires(k)).map(({ id }) => { const p = personnage(id); return `<li class="k${p.rarete}"><img src="${grande(id)}" alt="${court(p.nom)}"><img class="el" src="../icones/el_${p.element}.png" alt="${ELEMENTS[p.element].nom}"><b>${p.rarete}</b></li>`; }).join('');
  const gains = ouvert && energie().n < COUT_ENERGIE ? '<p class="mut">Pas assez d’énergie : combat sans récompense.</p>'
    : `<ul class="tp-r">${jour ? `<li>${ic('cristal')}<b>${nb(n.cristaux)}</b></li>` : ''}<li>${ic('or')}<b>${nb(jour ? n.or : n.victoire.or)}</b></li>${eclatsDe(k).map((e) => `<li>${ic(ECLATS[e.type].icone)}<b title="${texteEclats(e)}">${e.chance < 1 ? `${Math.round(e.chance * 100)} %` : e.n}<span class="vh"> ${e.chance < 1 ? `de chances : ${texteEclats(e)}` : ECLATS[e.type].nom}</span></b></li>`).join('')}<li>${ic('i-equipe')}<span><b>${jour ? '1' : `${Math.round(n.victoire.arme * 100)} %`}</b> arme</span></li></ul>`;
  const boutons = enCours ? `<p>Combat en cours : <b>${nomCombat(enCours.niveau)}</b>. Il reprend là où tu l’as laissé.</p><div class="tp-b"><a class="bt fort" href="#combat">Reprendre</a><button class="bt" data-a="abandonner">Abandonner</button></div>`
    : !ouvert ? `<p class="tp-v">🔒 Gagne ${NIVEAUX[PALIERS[PALIERS.indexOf(k) - 1]].nom} pour ouvrir ce palier.</p>`
      : `<div class="tp-b"><button class="bt fort" data-a="combattre" data-n="${k}">Combattre${cout(COUT_ENERGIE)}</button>${boutonSerie(k, plein)}</div>`;
  return `<aside class="tp-f p${Object.keys(GROUPES).indexOf(n.groupe)}" aria-label="${n.nom}"><div class="tp-t"><h2>${n.nom}</h2><span class="${gagne ? 'ok' : ''}">${gagne ? '✓ Gagné' : ouvert ? 'À gagner' : 'Verrouillé'}</span></div><p>${n.ennemis}</p>
<h4>Ennemis</h4><ul class="tp-e">${ennemis}</ul><h4>${jour ? 'Récompense du jour' : 'Chaque victoire'}</h4>${gains}${gagne ? '' : `<p class="prime">Première victoire : +${cristaux(n.premiere)}</p>`}<div class="tp-a">${boutons}</div></aside>`;
}

/** Amène le palier choisi au milieu du parcours : d'un coup en arrivant, en glissant ensuite. */
export function centrer(avant) {
  const l = document.querySelector('.tp-l'), c = l?.querySelector('[aria-pressed=true]');
  if (!c) return;
  const r = c.getBoundingClientRect(), x = l.scrollLeft + r.left + r.width / 2 - l.getBoundingClientRect().left - l.clientWidth / 2;
  if (avant === undefined) l.scrollLeft = x;
  else { l.scrollLeft = avant; l.scrollTo({ left: x, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); }
}

/** Écran Entraînement : le parcours des paliers devant l'arène, et la fiche du palier choisi. */
export function ecranEntrainement() {
  if (!db.persos(MOI).length) return `<div class="in">${RETOUR}<h2>Entraînement</h2><p class="mut" style="margin:6px 0 18px">Il te faut une équipe pour t’entraîner. Ton invocation de départ est offerte.</p><a class="bt fort" href="#invocation">Aller invoquer</a></div>`;
  const vu = palierVu(), avant = document.querySelector('.tp-l')?.scrollLeft;
  queueMicrotask(() => centrer(avant));
  return `<section class="tp"><header class="tp-h">${RETOUR}<h2>Entraînement</h2><p>Victoire : ${COUT_ENERGIE} d’énergie. Défaite : rien.</p></header>
<ol class="tp-l" aria-label="Paliers">${parcours(vu)}</ol>${ficheDuPalier(vu, lignes().some(Boolean))}</section>`;
}
// À la souris, la molette fait défiler le parcours
addEventListener('wheel', (e) => { const l = e.target.closest?.('.tp-l'); if (l && !e.deltaX) l.scrollLeft += e.deltaY; }, { passive: true });

export const ACTIONS_EQUIPE = {
  combattre(b) { preparer(b.dataset.n); },
  energie() { recharge(); },
  'energie-achat'(b) {
    const points = Number(b.dataset.n);
    if (!acheterEnergie(points)) { toast('Recharge impossible pour l’instant.'); return recharge(); }
    son('gain'); toast(`+${points} d’énergie.`); recharge();
  },
  palier(b) { choix = { k: b.dataset.n, avance: db.joueur().palier_max }; },
  serie(b) {
    const k = b.dataset.n, l = enchainer(k);
    if (!l) return toast('Impossible d’enchaîner pour l’instant.');
    const g = l.map((x) => x.gain).filter(Boolean), total = (c) => g.reduce((t, x) => t + x[c], 0), v = l.filter((x) => x.gagne).length, armes = g.map((x) => x.arme).filter(Boolean), encore = serieMax(k);
    son(armes.length ? 'SSR' : v ? 'gain' : 'defaite');
    ouvrirBoite(`${v} victoire${v > 1 ? 's' : ''} sur ${l.length}`, `<p class="gros">${total('cristaux') ? `+${cristaux(total('cristaux'))} ` : ''}+${or(total('or'))}${Object.entries(ECLATS).map(([type, E]) => { const n = g.reduce((t, x) => t + (x.eclats?.find((e) => e.type === type)?.n ?? 0), 0); return n ? ` <span class="nb">+${n} ${ic(E.icone)}<span class="vh">${E.nom}</span></span>` : ''; }).join('')}</p><ol class="serie-l">${l.map((x, i) => `<li class="${x.gagne ? 'ok' : ''}"><b>Combat ${i + 1}</b><span>${x.gagne ? 'Victoire' : 'Défaite'}, ${x.tours} tour${x.tours > 1 ? 's' : ''}</span><span>${x.gain ? `+${or(x.gain.or)}` : ''}</span></li>`).join('')}</ol>
${armes.length ? `<h3>Butin</h3><ul class="arms">${armes.map((r) => `<li>${carteButin(r)}</li>`).join('')}</ul>` : `<p class="mut">Pas d’arme cette fois. Elle est garantie dans ${db.PITY_ARME - db.joueur().sans_arme} victoire${db.PITY_ARME - db.joueur().sans_arme > 1 ? 's' : ''} au plus.</p>`}
${v < l.length ? '<p class="mut">Les défaites n’ont pas coûté d’énergie. En série, tes héros jouent seuls : à la main, tu peux faire mieux.</p>' : ''}`,
    `${encore ? `<button class="bt fort" data-a="serie" data-n="${k}">Encore x${encore}</button>` : ''}<button class="bt" data-a="annuler">Fermer</button>`);
    boite.scrollTop = 0; (boite.querySelector('[data-a=serie]') ?? boite.querySelector('[data-a=annuler]')).focus({ preventScroll: true });
  },
  abandonner() { abandonner(); toast('Combat abandonné.'); },
};
