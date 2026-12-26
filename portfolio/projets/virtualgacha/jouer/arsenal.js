// Écran Arsenal : les 5 salles (une par rôle), leurs 3 vagues, leurs difficultés, les armes à gagner et le balayage.
import * as db from './moteur/db.js';
import { SALLES, ARSENAL, VAGUES, etatSalle, salleOuverte, vagueDe, armesDe, balayerSalle, energie, COUT_ENERGIE, nomCombat, combatArsenal, texteAttendus } from './moteur/web.js';
import { arme } from './moteur/jeu/armes.js';
import { personnage } from './moteur/jeu/personnages.js';
import { ELEMENTS } from './moteur/jeu/regles.js';
import { slotsDe } from './moteur/jeu/equipe.js';
import { RETOUR } from './combats.js';
import { cout, centrer } from './equipe.js';
import { imageArme, carteArme } from './armes.js';
import { preparer } from './composer.js';
import { son } from './sons.js';
import { MOI, nb, ic, cristaux, grande, court, toast, ouvrirBoite } from './outils.js';

/** Salle montrée. Une difficulté touchée reste affichée jusqu'à ce que la suivante s'ouvre. */
let vue = db.SALLES[0];
const choisies = {};
const plusHaute = (s) => [...ARSENAL.keys()].reverse().find((k) => salleOuverte(s, k));
const difficulteDe = (s) => (choisies[s]?.haute === plusHaute(s) ? choisies[s].k : plusHaute(s));
/** Salle demandée par l'adresse (#arsenal ou #arsenal:healer), ou null. */
export const salleDe = (h) => { const s = h.startsWith('arsenal:') ? h.slice(8) : ''; return db.SALLES.includes(s) ? s : h === 'arsenal' || s ? vue : null; };

/** Petits portraits des ennemis d'une vague. */
const portraits = (l) => l.map(({ id }) => { const p = personnage(id); return `<li class="k${p.rarete}"><img src="${grande(id)}" alt="${court(p.nom)}, ${p.rarete}"><img class="el" src="../icones/el_${p.element}.png" alt="${ELEMENTS[p.element].nom}"></li>`; }).join('');
const vagues = (s, k) => Array.from({ length: VAGUES }, (_, v) => `<li><b>Vague ${v + 1}</b><ul>${portraits(vagueDe(s, k, v))}</ul></li>`).join('');
const salles = () => db.SALLES.map((s) => { const n = ARSENAL.filter((_, k) => etatSalle(s, k)).length; return `<button data-a="ars-salle" data-n="${s}" aria-pressed="${s === vue}"><img src="../icones/ro_${s}.png" alt=""><b>${SALLES[s].nom}</b><small>${n}/${ARSENAL.length}<span class="vh"> difficultés gagnées</span></small></button>`; }).join('');
const difficultes = (s, vu) => ARSENAL.map((d, k) => {
  const ouverte = salleOuverte(s, k), e = etatSalle(s, k);
  return `<li><button class="tp-p${ouverte ? '' : ' non'}" data-a="ars-diff" data-n="${s}:${k}" aria-pressed="${k === vu}"><b>${d.nom}</b><small>Niveau ${d.level}</small><i aria-hidden="true">${!ouverte ? '🔒' : e ? '✓' : ''}</i><span class="vh">${!ouverte ? 'verrouillé' : e ? 'gagné' : 'à gagner'}</span></button></li>`;
}).join('');

/** La fiche : les règles, les armes, ce que rapporte une victoire et les boutons. */
function fiche(s, k) {
  const d = ARSENAL[k], e = etatSalle(s, k), ouverte = salleOuverte(s, k), reste = energie().n >= COUT_ENERGIE, enCours = db.partie(), plein = slotsDe(MOI).some(Boolean), garantie = db.PITY_ARSENAL - db.joueur().sans_ssr_arsenal;
  const { SSR, SR } = d.armes, chances = [['SSR', SSR], ['SR', SR], ['R', 1 - SSR - SR]].filter(([, x]) => x > 0.001).map(([r, x]) => `${Math.round(x * 100)} % ${r}`).join(', '), autres = armesDe(s, 'SR').length + armesDe(s, 'R').length;
  const gains = ouverte && !reste ? '<p class="mut">Pas assez d’énergie : combat sans Or ni arme.</p>'
    : `<ul class="zb-r"><li>${ic('or')}<b>${nb(d.or)}</b></li>${armesDe(s, 'SSR').map((a) => `<li class="kSSR"><button data-a="ars-arme" data-n="${a.id}" aria-label="${a.nom} : voir l’arme">${imageArme(a.id)}<b>SSR</b><i aria-hidden="true">?</i></button></li>`).join('')}<li><button data-a="ars-armes" data-n="${s}" aria-label="Voir les ${autres + 2} armes de cette salle"><span class="ars-plus" aria-hidden="true">+${autres}</span><b>Autres</b><i aria-hidden="true">?</i></button></li></ul>
<p class="zb-m">1 arme de ${SALLES[s].nom} à chaque victoire : ${chances}.${SSR ? ` Une SSR est garantie dans ${garantie} victoire${garantie > 1 ? 's' : ''} au plus.` : ' Les armes SSR commencent en Difficile.'}</p>`;
  const boutons = enCours ? `<p>Combat en cours : <b>${nomCombat(enCours.niveau)}</b>. Il reprend là où tu l’as laissé.</p><div class="tp-b"><a class="bt fort" href="#combat">Reprendre</a><button class="bt" data-a="abandonner">Abandonner</button></div>`
    : !ouverte ? `<p class="tp-v">🔒 Gagne cette salle en ${ARSENAL[k - 1].nom} pour ouvrir cette difficulté.</p>`
      : `<div class="tp-b"><button class="bt fort" data-a="ars-combat" data-n="${s}:${k}">Combattre${cout(COUT_ENERGIE)}</button><button class="bt" data-a="ars-balayer" data-n="${s}:${k}"${e === 3 && reste && plein ? '' : ' disabled'}>Balayage${e === 3 ? cout(COUT_ENERGIE) : '<small>si aucun héros K.O.</small>'}</button></div>`;
  return `<aside class="tp-f" aria-label="Salle ${SALLES[s].nom}, ${d.nom}"><div class="tp-t"><h2><img class="ic" src="../icones/ro_${s}.png" alt="">${SALLES[s].nom}</h2><span class="${e ? 'ok' : ''}">${e ? '✓ Gagné' : ouverte ? 'À gagner' : 'Verrouillé'}</span></div>
<p class="zb-n"><b>${d.nom}</b> Niveau ${d.level}${d.stars > 1 ? `, éveil +${d.stars - 1}` : ''}${d.mods ? `, ${texteAttendus(d.mods)}` : ''}</p>
<ul class="ars-r"><li>3 vagues à la suite, avec la même équipe.</li><li>Tes PV et ton énergie restent d’une vague à l’autre.</li><li>Un héros K.O. le reste jusqu’à la fin.</li></ul>
<div class="zb-h"><h4>Chaque victoire</h4>${e ? '' : `<p class="prime">Première : +${cristaux(d.premiere)}${d.garanti ? ` et 1 arme ${d.garanti}` : ''}</p>`}</div>${gains}<div class="tp-a">${boutons}</div></aside>`;
}

/** Écran Arsenal : les difficultés à gauche, la salle et ses vagues au milieu, la fiche à droite. */
export function ecranArsenal(s) {
  if (!db.persos(MOI).length) return `<div class="in">${RETOUR}<h2>Arsenal</h2><p class="mut" style="margin:6px 0 18px">Il te faut une équipe pour entrer dans l’Arsenal. Ton invocation de départ est offerte.</p><a class="bt fort" href="#invocation">Aller invoquer</a></div>`;
  vue = s;
  const k = difficulteDe(s), avant = document.querySelector('.ars .tp-l')?.scrollLeft;
  queueMicrotask(() => centrer(avant));
  return `<section class="tp zb ars"><header class="tp-h">${RETOUR}<h2>Arsenal</h2></header>
<ol class="tp-l" aria-label="Difficultés">${difficultes(s, k)}</ol>
<div class="ars-m"><div class="ars-s" role="group" aria-label="Salles">${salles()}</div><ol class="ars-v" aria-label="Ennemis de chaque vague">${vagues(s, k)}</ol></div>${fiche(s, k)}</section>`;
}

export const ACTIONS_ARSENAL = {
  'ars-salle'(b) { vue = b.dataset.n; if (location.hash.startsWith('#arsenal:')) history.replaceState(null, '', '#arsenal'); },
  'ars-diff'(b) { const [s, k] = b.dataset.n.split(':'); choisies[s] = { k: Number(k), haute: plusHaute(s) }; },
  'ars-combat'(b) { preparer(`a:${b.dataset.n}`); },
  'ars-balayer'(b) {
    const [s, k] = b.dataset.n.split(':'), g = balayerSalle(s, Number(k));
    if (!g) return toast(energie().n < COUT_ENERGIE ? 'Pas assez d’énergie.' : 'Balayage impossible pour l’instant.');
    const a = arme(g.arme.arme);
    son(a.rarete === 'SSR' ? 'SSR' : 'gain');
    toast(`Balayage : +${nb(g.or)} Or, ${a.nom} (${a.rarete})${g.arme.nouveau ? ', nouvelle arme' : g.arme.or ? `, éveil max : +${nb(g.arme.or)} Or` : `, éveil +${g.arme.stars - 1}`}.`);
  },
  'ars-arme'(b) { const a = arme(b.dataset.n), eue = db.armes().find((x) => x.arme === a.id); ouvrirBoite(a.nom, `${carteArme(a.id, eue ?? { niveau: 1, stars: 1 }, '', '', 'div')}<p class="mut">${eue ? 'Tu l’as déjà : la regagner donne +1 éveil.' : 'Tu ne l’as pas encore.'}</p>`, '<button class="bt" data-a="annuler">Fermer</button>'); },
  'ars-armes'(b) {
    const s = b.dataset.n, l = ['SSR', 'SR', 'R'].flatMap((r) => armesDe(s, r));
    ouvrirBoite(`Armes de ${SALLES[s].nom}`, `<ul class="arms">${l.map((a) => `<li>${carteArme(a.id, db.armes().find((x) => x.arme === a.id) ?? null, '', '', 'div')}</li>`).join('')}</ul>`, '<button class="bt" data-a="annuler">Fermer</button>');
  },
  /** Depuis la préparation : les ennemis des 3 vagues. */
  'ars-vagues'(b) { const { salle, k } = combatArsenal(b.dataset.n); ouvrirBoite(nomCombat(b.dataset.n), `<ol class="ars-v">${vagues(salle, k)}</ol><p class="mut">Tes PV et ton énergie restent d’une vague à l’autre. Un héros K.O. le reste.</p>`, '<button class="bt" data-a="annuler">Fermer</button>'); },
};
