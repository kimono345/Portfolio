// Écran Entraînement : les paliers, les combats en série et l'énergie. L'équipe se compose dans composer.js.
import * as db from './moteur/db.js';
import { NIVEAUX, PALIERS, GROUPES, palierOuvert, palierGagne, gainPret, abandonner, energie, acheterEnergie, prixEnergie, COUT_ENERGIE, serieMax, enchainer, SERIE, nomCombat } from './moteur/web.js';
import { slotsDe } from './moteur/jeu/equipe.js';
import { carteButin } from './armes.js';
import { preparer } from './composer.js';
import { RETOUR, EQUIPE_VIDE } from './combats.js';
import { imageScene } from './scenes.js';
import { son } from './sons.js';
import { MOI, nb, ic, cristaux, or, toast, boite, ouvrirBoite } from './outils.js';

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
/** Palier montré pour chaque groupe : celui que le joueur a touché, sinon le plus haut ouvert. */
const choisis = {};
const paliersDe = (g) => PALIERS.filter((k) => NIVEAUX[k].groupe === g);
function palierDe(g) {
  const l = paliersDe(g);
  return palierOuvert(choisis[g]) && NIVEAUX[choisis[g]].groupe === g ? choisis[g] : [...l].reverse().find(palierOuvert) ?? l[0];
}
/** Une carte par groupe, devant l'arène éclairée à sa couleur : ses paliers, les ennemis du palier choisi et ses récompenses. */
function porte(g, i, plein, en) {
  const l = paliersDe(g), k = palierDe(g), n = NIVEAUX[k], ouvert = palierOuvert(k), fini = l.filter(palierGagne).length;
  const tete = `<div class="tr-t"><img src="${imageScene('arene', false)}" alt=""><h3>${GROUPES[g]}</h3><span>${ouvert ? `${fini} / ${l.length}` : '🔒'}</span></div>`;
  if (!ouvert) return `<article class="tr p${i} ferme">${tete}<p class="tr-f">Gagne ${NIVEAUX[PALIERS[PALIERS.indexOf(l[0]) - 1]].nom} pour ouvrir</p></article>`;
  const cases = l.length > 1 ? `<div class="pals" role="group" aria-label="Paliers ${GROUPES[g]}">${l.map((x) => `<button class="pal${x === k ? ' on' : ''}${palierGagne(x) ? ' ok' : ''}" data-a="palier" data-n="${x}"${palierOuvert(x) ? '' : ' disabled'} aria-pressed="${x === k}" aria-label="${NIVEAUX[x].nom}, ${palierGagne(x) ? 'gagné' : palierOuvert(x) ? 'ouvert' : 'verrouillé'}">${x.slice(1)}</button>`).join('')}</div>` : '';
  const ennemis = (n.raretes === 'ultime' ? ['SSR', 'SSR', 'SSR', 'SSR'] : n.raretes).map((r) => `<li class="k${r}">${r}</li>`).join('');
  const jour = gainPret(k), gains = en < COUT_ENERGIE ? '<p class="mut">Pas assez d’énergie : combat sans récompense.</p>'
    : `<ul class="gains">${jour ? `<li>${ic('cristal')}<b>${nb(n.cristaux)}</b></li>` : ''}<li>${ic('or')}<b>${nb(jour ? n.or : n.victoire.or)}</b></li><li>${ic('i-equipe')}<span><b>${jour ? '1' : `${Math.round(n.victoire.arme * 100)} %`}</b> arme</span></li></ul>`;
  return `<article class="tr p${i}">${tete}${cases}<div class="tr-c"><div class="tr-e"><h4>${n.nom}</h4><ul class="adv" aria-hidden="true">${ennemis}</ul></div><p>${n.ennemis}</p>
<h4>${jour ? 'Récompense du jour' : 'Chaque victoire'}</h4>${gains}${palierGagne(k) ? '<p class="prime vide" aria-hidden="true">&nbsp;</p>' : `<p class="prime">Première victoire : +${cristaux(n.premiere)}</p>`}
<div class="bts"><button class="bt fort" data-a="combattre" data-n="${k}">Combattre${cout(COUT_ENERGIE)}</button>${boutonSerie(k, plein)}</div></div></article>`;
}

/** Écran Entraînement : une carte par groupe de paliers. */
export function ecranEntrainement() {
  if (!db.persos(MOI).length) return `<div class="in">${RETOUR}<h2>Entraînement</h2><p class="mut" style="margin:6px 0 18px">Il te faut une équipe pour t’entraîner. Ton invocation de départ est offerte.</p><a class="bt fort" href="#invocation">Aller invoquer</a></div>`;
  const pleins = lignes().filter(Boolean), enCours = db.partie(), { n } = energie(), cartes = Object.keys(GROUPES).map((g, i) => porte(g, i, pleins.length > 0, n));
  const combats = enCours
    ? `<div class="lig"><div><h3>Combat en cours</h3><p>${nomCombat(enCours.niveau)}. Il reprend là où tu l’as laissé.</p></div><div class="bts"><button class="bt" data-a="abandonner">Abandonner</button><a class="bt fort" href="#combat">Reprendre</a></div></div>`
    : `${pleins.length ? '' : EQUIPE_VIDE}<div class="trs">${cartes.filter((x) => !x.includes(' ferme"')).join('')}${cartes.some((x) => x.includes(' ferme"')) ? `<div class="tr-v">${cartes.filter((x) => x.includes(' ferme"')).join('')}</div>` : ''}</div>`;
  return `<div class="in entr">${RETOUR}<div class="tit ent"><div><h2>Entraînement</h2><p class="mut">Une victoire consomme ${COUT_ENERGIE} d’énergie. Une défaite ne coûte rien.</p></div></div>
${combats}<p class="regle-j">Un héros joue quand sa <b>jauge de tour</b> est pleine. Plus sa vitesse est haute, plus il joue souvent.</p></div>`;
}

export const ACTIONS_EQUIPE = {
  combattre(b) { preparer(b.dataset.n); },
  energie() { recharge(); },
  'energie-achat'(b) {
    const points = Number(b.dataset.n);
    if (!acheterEnergie(points)) { toast('Recharge impossible pour l’instant.'); return recharge(); }
    son('gain'); toast(`+${points} d’énergie.`); recharge();
  },
  palier(b) { choisis[NIVEAUX[b.dataset.n].groupe] = b.dataset.n; },
  serie(b) {
    const k = b.dataset.n, l = enchainer(k);
    if (!l) return toast('Impossible d’enchaîner pour l’instant.');
    const g = l.map((x) => x.gain).filter(Boolean), total = (c) => g.reduce((t, x) => t + x[c], 0), v = l.filter((x) => x.gagne).length, armes = g.map((x) => x.arme).filter(Boolean), encore = serieMax(k);
    son(armes.length ? 'SSR' : v ? 'gain' : 'defaite');
    ouvrirBoite(`${v} victoire${v > 1 ? 's' : ''} sur ${l.length}`, `<p class="gros">${total('cristaux') ? `+${cristaux(total('cristaux'))} ` : ''}+${or(total('or'))}</p><ol class="serie-l">${l.map((x, i) => `<li class="${x.gagne ? 'ok' : ''}"><b>Combat ${i + 1}</b><span>${x.gagne ? 'Victoire' : 'Défaite'}, ${x.tours} tour${x.tours > 1 ? 's' : ''}</span><span>${x.gain ? `+${or(x.gain.or)}` : ''}</span></li>`).join('')}</ol>
${armes.length ? `<h3>Butin</h3><ul class="arms">${armes.map((r) => `<li>${carteButin(r)}</li>`).join('')}</ul>` : `<p class="mut">Pas d’arme cette fois. Elle est garantie dans ${db.PITY_ARME - db.joueur().sans_arme} victoire${db.PITY_ARME - db.joueur().sans_arme > 1 ? 's' : ''} au plus.</p>`}
${v < l.length ? '<p class="mut">Les défaites n’ont pas coûté d’énergie. En série, tes héros jouent seuls : à la main, tu peux faire mieux.</p>' : ''}`,
    `${encore ? `<button class="bt fort" data-a="serie" data-n="${k}">Encore x${encore}</button>` : ''}<button class="bt" data-a="annuler">Fermer</button>`);
    boite.scrollTop = 0; (boite.querySelector('[data-a=serie]') ?? boite.querySelector('[data-a=annuler]')).focus({ preventScroll: true });
  },
  abandonner() { abandonner(); toast('Combat abandonné.'); },
};
