// Atelier : le menu commun aux armes et aux modules. À gauche la pièce choisie et ce qu'elle change, à droite la liste ou l'amélioration.
// Toucher une pièce la montre ; elle n'est équipée qu'avec le bouton « Équiper ». armes.js et modules.js déclarent chacun leur genre de pièce.
import * as db from './moteur/db.js';
import { personnage } from './moteur/jeu/personnages.js';
import { statsDe } from './moteur/jeu/battle.js';
import { son } from './sons.js';
import { nb, or, petite, court, boite, ouvrirBoite } from './outils.js';

/** Nom court d'une stat et sa valeur : « +2,4 % ». */
export const COURT = { pv: 'PV', atk: 'ATK', def: 'DEF', vit: 'VIT', crit: 'Taux crit.', critDmg: 'Dégâts crit.' };
export const valeur = (v) => `+${String(v).replace('.', ',')} %`;

/**
 * Genres de pièces. Chacun donne : lire(id), liste(vue), portee(vue), avec(r, x) (le héros r avec cette pièce), titre(vue, héros),
 * tuile(x), fiche(x, etat), suite(x, r) (sous la comparaison), perdu(r, x) (texte), rang(n), plafond(x), etape(x) (niveau visé par « 5 niveaux »), cout(x, niveau),
 * gains(x, niveau) → [{ stat, avant, apres }], note(x, niveau), monter(id, niveau) → message ou null, equiper(id, persoId),
 * donner (action « pour qui ? »), plus(x) (boutons en plus), entete(vue), vide(vue), e (« e » si la pièce est au féminin).
 */
const GENRES = {};
export const declarer = (nom, genre) => { GENRES[nom] = genre; };

let vue = null; // { genre, perso, place, set, choix, mode: 'liste' | 'monter', pas: 'un' | 'cinq' | 'max', msg }
/** Ouvre l'atelier : pour un héros (perso), avec la liste des pièces ; sinon sur une seule pièce (choix). */
export function ouvrirAtelier(v) {
  vue = { perso: null, place: 0, set: '', choix: null, mode: v.perso ? 'liste' : 'monter', pas: 'un', msg: '', ...v };
  rendre();
}
export const vueAtelier = () => vue;
const porteur = (x) => { const r = x.perso && db.persoParId(x.perso); return r ? personnage(r.character_id) : null; };

/** Stats du héros avant et après : seulement celles qui changent. */
function comparer(r, apres) {
  const p = personnage(r.character_id), stats = (l) => statsDe({ def: p, level: l.level, stars: l.stars, arme: l.arme, modules: l.modules });
  const a = stats(r), b = stats(apres), rond = (v) => Math.round(v * 10) / 10;
  return Object.keys(COURT).map((s) => {
    const x = rond(a[s]), y = rond(b[s]), d = rond(y - x), t = (v) => `${nb(v)}${s.startsWith('crit') ? ' %' : ''}`;
    return d ? `<li class="s-${s}"><i>${COURT[s]}</i><span>${t(x)}</span><span aria-label="devient">→</span><b>${t(y)}</b><em class="${d > 0 ? 'plus' : 'moins'}">${d > 0 ? '+' : '−'}${nb(Math.abs(d))}</em></li>` : '';
  }).join('');
}

/** Niveau visé selon le pas choisi. « max » : le plus haut que l'Or permet (au moins un niveau). */
function vise(g, x, pas) {
  const fin = g.plafond(x);
  if (pas === 'un') return Math.min(fin, x.niveau + 1);
  if (pas === 'cinq') return g.etape(x);
  let n = Math.min(fin, x.niveau + 1);
  while (n < fin && g.cout(x, n + 1) <= db.joueur().gold) n++;
  return n;
}

function panneauMonter(g, x) {
  const retour = vue.perso ? '<button class="lien at-ret" data-a="at-mode" data-n="liste">← Retour à la liste</button>' : '';
  if (x.niveau >= g.plafond(x)) return `${retour}<h3>Améliorer</h3><p>${g.note(x, x.niveau) || 'Niveau maximum atteint.'}</p>`;
  const gold = db.joueur().gold, cible = vise(g, x, vue.pas), cout = g.cout(x, cible), manque = cout - gold;
  const pas = [['un', '+1 niveau'], ['cinq', `Jusqu’à ${g.rang(g.etape(x))}`], ['max', 'Le plus possible']].map(([k, nom]) => `<button class="diff${vue.pas === k ? ' on' : ''}" data-a="at-pas" data-n="${k}" aria-pressed="${vue.pas === k}"><b>${nom}</b></button>`).join('');
  return `${retour}<h3>Améliorer</h3><div class="diffs at-pas" role="group" aria-label="Combien de niveaux">${pas}</div>
<p class="at-niv"><span>${g.rang(x.niveau)}</span><span aria-label="devient">→</span><b>${g.rang(cible)}</b><small>maximum ${g.rang(g.plafond(x))}</small></p>
<ul class="at-cmp">${g.gains(x, cible).map((l) => `<li class="s-${l.stat}"><i>${COURT[l.stat]}</i><span>${valeur(l.avant)}</span><span aria-label="devient">→</span><b>${valeur(l.apres)}</b></li>`).join('')}</ul>
${g.note(x, cible) ? `<p class="mut">${g.note(x, cible)}</p>` : ''}
<div class="at-pay"><p>Coût : ${or(cout)}<small>Tu as ${or(gold)}</small></p><button class="bt fort" data-a="at-monter" data-n="${cible}"${manque > 0 ? ' disabled' : ''}>${manque > 0 ? 'Pas assez d’Or' : `Améliorer à ${g.rang(cible)}`}</button></div>`;
}

function panneauListe(g, l, x) {
  return `${g.entete(vue)}${l.length ? `<ul class="at-l">${l.map((y) => {
    const q = porteur(y), sien = y.perso === vue.perso;
    return `<li><button class="at-t k${g.rarete(y)}" data-a="at-choisir" data-n="${y.id}" aria-pressed="${y.id === x?.id}">${g.tuile(y)}${sien ? `<span class="at-sien">Porté${g.e}</span>` : q ? `<img class="at-q" src="${petite(q.id)}" alt="Sur ${court(q.nom)}" title="Sur ${court(q.nom)}" width="120" height="120">` : ''}</button></li>`;
  }).join('')}</ul>` : `<p>${g.vide(vue)}</p>`}`;
}

function panneauFiche(g, x) {
  if (!x) return '<div class="at-c"><p class="mut">Rien à montrer ici pour l’instant.</p></div>';
  const r = vue.perso && db.persoParId(vue.perso), q = porteur(x), sien = r && x.perso === r.id, ancien = r && g.portee(vue);
  const nom = r && court(personnage(r.character_id).nom);
  const etat = sien ? `Porté${g.e} par ${nom}` : q ? `Porté${g.e} par ${court(q.nom)}` : 'Libre';
  const montrer = r && !sien && vue.mode === 'liste', compare = montrer ? comparer(r, g.avec(r, x)) : '';
  const change = montrer ? `<h4>Si ${nom} l’équipe</h4>${compare ? `<ul class="at-cmp">${compare}</ul>` : '<p class="mut">Ses stats ne changent pas.</p>'}${ancien ? `<p class="mut">${g.perdu(r, x, ancien)}</p>` : ''}${q ? `<p class="mut">${court(q.nom)} ne l’aura plus.</p>` : ''}` : '';
  const equiper = r ? (sien ? '<button class="bt" data-a="at-retirer">Retirer</button>' : `<button class="bt fort" data-a="at-porter">${q ? `Prendre à ${court(q.nom)}` : ancien ? 'Remplacer' : 'Équiper'}</button>`)
    : `<button class="bt" data-a="${g.donner}" data-n="${x.id}">${q ? 'Donner à un autre' : 'Équiper'}</button>${q ? '<button class="bt" data-a="at-retirer">Retirer</button>' : ''}`;
  const monter = r && vue.mode === 'liste' ? '<button class="bt" data-a="at-mode" data-n="monter">Améliorer</button>' : '';
  return `<div class="at-c mo-c k${g.rarete(x)}">${g.fiche(x, `<span class="at-etat${sien ? ' on' : ''}">${etat}</span>`)}${change}${g.suite(x, r || (x.perso && db.persoParId(x.perso)))}</div><p class="at-msg" role="status">${vue.msg}</p><div class="bts at-b">${vue.mode === 'monter' && r ? '' : equiper}${monter}${r ? '' : g.plus(x)}</div>`;
}

function rendre() {
  const g = GENRES[vue.genre], l = vue.perso ? g.liste(vue) : [];
  if (vue.perso && !l.some((x) => x.id === vue.choix)) { vue.choix = (g.portee(vue) ?? l[0])?.id ?? null; vue.mode = 'liste'; }
  const x = vue.choix === null ? null : g.lire(vue.choix);
  if (!vue.perso && !x) return boite.close();
  // Même place dans la liste et même bouton actif d'un affichage à l'autre
  const avant = boite.querySelector('.at'), haut = avant?.querySelector('.at-l')?.scrollTop ?? 0, meme = avant?.dataset.cle === `${vue.genre}:${vue.perso}:${vue.place}:${vue.set}`;
  const actif = avant && document.activeElement?.closest('#boite [data-a]'), repere = actif && `[data-a="${actif.dataset.a}"]`, precis = repere && actif.dataset.n ? `${repere}[data-n="${actif.dataset.n}"]` : repere;
  ouvrirBoite(g.titre(vue, vue.perso && personnage(db.persoParId(vue.perso).character_id), x), `<button class="at-x" data-a="annuler" aria-label="Fermer">×</button><div class="at" data-cle="${vue.genre}:${vue.perso}:${vue.place}:${vue.set}">${vue.perso && g.places ? g.places(vue) : ''}
<div class="at-2"><section class="at-f" aria-label="Pièce choisie">${panneauFiche(g, x)}</section><section class="at-d">${vue.mode === 'monter' && x ? panneauMonter(g, x) : panneauListe(g, l, x)}</section></div></div>`, '');
  vue.msg = '';
  const liste = boite.querySelector('.at-l');
  if (liste && meme) liste.scrollTop = haut;
  const cible = (precis && boite.querySelector(`${precis}:not(:disabled)`)) ?? (repere && boite.querySelector(`${repere}:not(:disabled)`)) ?? boite.querySelector('.at-t[aria-pressed=true], .at-pas [aria-pressed=true]') ?? boite.querySelector('.at-x');
  cible?.focus({ preventScroll: true });
}

export const ACTIONS_ATELIER = {
  'at-choisir'(b) { vue.choix = Number(b.dataset.n); rendre(); },
  'at-mode'(b) { vue.mode = b.dataset.n; vue.pas = 'un'; rendre(); },
  'at-pas'(b) { vue.pas = b.dataset.n; rendre(); },
  'at-place'(b) { Object.assign(vue, { place: Number(b.dataset.n), choix: null, mode: 'liste' }); rendre(); },
  'at-monter'(b) {
    const msg = GENRES[vue.genre].monter(vue.choix, Number(b.dataset.n));
    if (msg) son('niveau');
    vue.msg = msg ?? 'Pas assez d’Or pour l’instant.';
    rendre();
  },
  'at-porter'() {
    const g = GENRES[vue.genre];
    if (!g.equiper(vue.choix, vue.perso)) return;
    son('lame'); vue.msg = `${court(personnage(db.persoParId(vue.perso).character_id).nom)} l’a équipé${g.e}.`;
    rendre();
  },
  'at-retirer'() { GENRES[vue.genre].equiper(vue.choix, null); vue.msg = `Retiré${GENRES[vue.genre].e}.`; rendre(); },
};
boite.addEventListener('change', (e) => { if (e.target.name === 'at-set') { vue.set = e.target.value; vue.choix = null; rendre(); } });
export const rafraichir = (msg = '') => { vue.msg = msg; vue.choix = null; rendre(); };
