// Écran Combat : l'équipe en bref, puis le choix entre la Zone Exclusive et l'entraînement.
import * as db from './moteur/db.js';
import { ZONE, DIFFICULTES, PALIERS, NIVEAUX, GROUPES, palierGagne, gainPret, palierOuvert, etoilesZone, nbEtoiles, nomCombat } from './moteur/web.js';
import { personnage } from './moteur/jeu/personnages.js';
import { puissance, slotsDe } from './moteur/jeu/equipe.js';
import { imageScene } from './scenes.js';
import { embleme } from './embleme.js';
import { MOI, nb, grande, court } from './outils.js';

const s = (n) => (n > 1 ? 's' : '');
/** Lien de retour, en haut de la Zone Exclusive et de l'entraînement. */
export const RETOUR = '<a class="ret" href="#combats">◂ Combat</a>';
/** Équipe vide : on explique pourquoi les combats sont fermés, avec de quoi la remplir en un clic. */
export const EQUIPE_VIDE = '<div class="lig"><div><h3>Ton équipe est vide</h3><p>Il faut au moins un héros pour combattre.</p></div><div class="bts"><a class="bt" href="#equipe">Choisir mes héros</a><button class="bt fort" data-a="auto">Équipe auto</button></div></div>';
const jauge = (n, max) => `<i class="co-j" style="--n:${(n / max) * 100}%"></i>`;

export function ecranCombats() {
  if (!db.persos(MOI).length) return '<div class="in"><h2>Combat</h2><p class="mut" style="margin:6px 0 18px">Il te faut des personnages pour combattre. Ton invocation de départ est offerte.</p><a class="bt fort" href="#invocation">Aller invoquer</a></div>';
  const large = innerWidth >= 700, enCours = db.partie(), eq = slotsDe(MOI).map((id) => id && db.persoParId(id)), pleins = eq.filter(Boolean);
  const etoiles = Object.keys(ZONE).reduce((t, id) => t + DIFFICULTES.reduce((u, _, k) => u + nbEtoiles(etoilesZone(id, k)), 0), 0), max = Object.keys(ZONE).length * DIFFICULTES.length * 3;
  const gagnes = PALIERS.filter(palierGagne).length, prochain = PALIERS.find((k) => !palierGagne(k));
  const primes = Object.keys(GROUPES).filter((g) => { const k = PALIERS.find((x) => NIVEAUX[x].groupe === g); return palierOuvert(k) && gainPret(k); }).length;
  const equipe = `<a class="co-eq" href="#equipe"><ul>${eq.map((r) => (r ? `<li class="k${personnage(r.character_id).rarete}"><img src="${grande(r.character_id)}" alt="${court(personnage(r.character_id).nom)}"></li>` : '<li class="vide">+</li>')).join('')}</ul><span><b>Puissance ${nb(pleins.reduce((a, r) => a + puissance(r), 0))}</b><small>${pleins.length < 4 ? 'Compléter mon équipe' : 'Changer mon équipe'}</small></span></a>`;
  const reprise = enCours ? `<div class="lig"><div><h3>Combat en cours</h3><p>${nomCombat(enCours.niveau)}. Il reprend là où tu l’as laissé.</p></div><div class="bts"><button class="bt" data-a="abandonner">Abandonner</button><a class="bt fort" href="#combat">Reprendre</a></div></div>` : '';
  return `<div class="in combats"><div class="tit"><h2>Combat</h2>${equipe}</div>${reprise}${pleins.length || enCours ? '' : EQUIPE_VIDE}<div class="co-p">
<a class="co co-z" href="#zone"><img class="co-f" src="${imageScene('nyxara', large)}" alt=""><span class="co-b" aria-hidden="true">${Object.keys(ZONE).map((id) => `<img src="${grande(id)}" alt="">`).join('')}</span>
<span class="co-t"><b>Zone Exclusive</b><span>5 boss avec leurs propres règles. Gagne des modules.</span><span class="co-l"><span class="etz on" aria-hidden="true">★</span>${etoiles} sur ${max} étoiles${jauge(etoiles, max)}</span><em>${etoiles < max ? `Encore ${max - etoiles} étoile${s(max - etoiles)} à décrocher` : 'Toutes les étoiles sont à toi'}</em></span></a>
<a class="co co-e" href="#entrainement"><img class="co-f" src="${imageScene('arene', large)}" alt=""><span class="co-b" aria-hidden="true"><img class="emb" src="${embleme()}" alt=""></span>
<span class="co-t"><b>Entraînement</b><span>Des équipes de plus en plus fortes. Gagne de l’Or et des armes.</span><span class="co-l">${gagnes} sur ${PALIERS.length} paliers${jauge(gagnes, PALIERS.length)}</span><em>${primes ? `${primes} récompense${s(primes)} du jour à gagner` : prochain ? `Prochain palier : ${NIVEAUX[prochain].nom}` : 'Tous les paliers sont gagnés'}</em></span></a></div></div>`;
}
