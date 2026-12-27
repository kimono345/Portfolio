// Écrans Arsenal : le choix de la salle (une par rôle), puis ses 5 difficultés, sa dernière vague, les armes à gagner et le balayage.
import * as db from './moteur/db.js';
import { SALLES, ARSENAL, VAGUES, etatSalle, salleOuverte, vagueDe, chefDe, lieuDe, armesDe, armeVisee, viserArme, balayerSalle, energie, COUT_ENERGIE, nomCombat, combatArsenal, texteAttendus } from './moteur/web.js';
import { arme } from './moteur/jeu/armes.js';
import { personnage } from './moteur/jeu/personnages.js';
import { boss } from './moteur/jeu/boss.js';
import { ELEMENTS } from './moteur/jeu/regles.js';
import { slotsDe } from './moteur/jeu/equipe.js';
import { VERRE } from './decor.js';
import { imageScene } from './scenes.js';
import { RETOUR } from './combats.js';
import { carrousel, centrerSur } from './carrousel.js';
import { cout, centrer } from './equipe.js';
import { imageArme, carteArme } from './armes.js';
import { preparer } from './composer.js';
import { son } from './sons.js';
import { MOI, nb, ic, cristaux, grande, court, toast, ouvrirBoite } from './outils.js';

/** Une difficulté touchée reste affichée jusqu'à ce que la suivante s'ouvre. */
const choisies = {};
const plusHaute = (s) => [...ARSENAL.keys()].reverse().find((k) => salleOuverte(s, k));
const difficulteDe = (s) => (choisies[s]?.haute === plusHaute(s) ? choisies[s].k : plusHaute(s));
/** Salle demandée par l'adresse (#arsenal:healer), ou null. */
export const salleDe = (h) => { const s = h.startsWith('arsenal:') ? h.slice(8) : ''; return db.SALLES.includes(s) ? s : null; };
const chef = (s) => personnage(chefDe(s));
/** Couleurs d'une salle : celles de son lieu. */
const couleurs = (s) => VERRE[boss(lieuDe(`a:${s}:0`)).element];
const gagnees = (s) => ARSENAL.filter((_, k) => etatSalle(s, k)).length;

const sansHeros = () => `<div class="in">${RETOUR}<h2>Arsenal</h2><p class="mut" style="margin:6px 0 18px">Il te faut une équipe pour entrer dans l’Arsenal. Ton invocation de départ est offerte.</p><a class="bt fort" href="#invocation">Aller invoquer</a></div>`;
/** Écran Arsenal : les salles en grandes cartes, comme les boss de la Zone. */
export function ecranArsenal() {
  if (!db.persos(MOI).length) return sansHeros();
  const enCours = db.partie();
  const cartes = db.SALLES.map((s) => ({ id: s, nom: `la salle ${SALLES[s].nom}`, couleurs: couleurs(s), html: `<a href="#arsenal:${s}"><img class="zc-d" src="${imageScene(lieuDe(`a:${s}:0`), true)}" alt=""><i aria-hidden="true"></i><img class="zc-b" src="${grande(chefDe(s))}" alt="">
<span class="zc-t"><b>${SALLES[s].nom}</b><span>Gardée par ${court(chef(s).nom)}</span><span class="zc-e"><img class="ic" src="../icones/ro_${s}.png" alt="">Armes de ${SALLES[s].nom}</span></span>
<span class="zc-n"><em>${ARSENAL[plusHaute(s)].nom}</em><span>${gagnees(s)} sur ${ARSENAL.length}</span><span class="vh"> difficultés gagnées</span></span></a>` }));
  return carrousel({ genre: 'arsenal', titre: 'Arsenal', cartes, texte: enCours ? `Combat en cours : ${nomCombat(enCours.niveau)}. <a href="#combat">Reprendre</a>` : 'Choisis le rôle à équiper. Chaque salle donne ses armes.' });
}

/** Ennemis de la dernière vague, comme sur la fiche d'un entraînement. */
const derniereVague = (s, k) => `<ul class="tp-e">${vagueDe(s, k, VAGUES - 1).map(({ id }) => { const p = personnage(id); return `<li class="k${p.rarete}"><img src="${grande(id)}" alt="${court(p.nom)}"><img class="el" src="../icones/el_${p.element}.png" alt="${ELEMENTS[p.element].nom}"><b>${p.rarete}</b></li>`; }).join('')}</ul>`;
const difficultes = (s, vu) => ARSENAL.map((d, k) => {
  const ouverte = salleOuverte(s, k), e = etatSalle(s, k);
  return `<li><button class="tp-p${ouverte ? '' : ' non'}" data-a="ars-diff" data-n="${s}:${k}" aria-pressed="${k === vu}"><b>${d.nom}</b><small>Niveau ${d.level}</small><i aria-hidden="true">${!ouverte ? '🔒' : e ? '✓' : ''}</i><span class="vh">${!ouverte ? 'verrouillé' : e ? 'gagné' : 'à gagner'}</span></button></li>`;
}).join('');

/** La fiche : les règles, les armes, ce que rapporte une victoire et les boutons. */
function fiche(s, k) {
  const d = ARSENAL[k], e = etatSalle(s, k), ouverte = salleOuverte(s, k), reste = energie().n >= COUT_ENERGIE, enCours = db.partie(), plein = slotsDe(MOI).some(Boolean), garantie = db.PITY_ARSENAL - db.joueur().sans_ssr_arsenal;
  const { SSR, SR } = d.armes, chances = [['SSR', SSR], ['SR', SR], ['R', 1 - SSR - SR]].filter(([, x]) => x > 0.001).map(([r, x]) => `${Math.round(x * 100)} % ${r}`).join(', '), total = ['SSR', 'SR', 'R'].reduce((t, r) => t + armesDe(s, r).length, 0), visee = armeVisee(s);
  const gains = ouverte && !reste ? '<p class="mut">Pas assez d’énergie : combat sans Or ni arme.</p>'
    : `<ul class="zb-r"><li>${ic('or')}<b>${nb(d.or)}</b></li><li class="ars-vi${visee ? ' kSSR' : ''}"><button data-a="ars-armes" data-n="${s}">${visee ? imageArme(visee) : '<span class="ars-plus" aria-hidden="true">+</span>'}<span><small>Arme visée</small><b>${visee ? arme(visee).nom : 'Choisir'}</b></span></button></li><li><button data-a="ars-armes" data-n="${s}" aria-label="Voir les ${total} armes de cette salle"><span class="ars-plus" aria-hidden="true">${total}</span><b>Armes</b><i aria-hidden="true">?</i></button></li></ul>
<p class="zb-m">1 arme de ${SALLES[s].nom} à chaque victoire : ${chances}.${SSR ? ` Une SSR est garantie dans ${garantie} victoire${garantie > 1 ? 's' : ''} au plus.` : ' Les armes SSR commencent en Difficile.'}</p>`;
  const boutons = enCours ? `<p>Combat en cours : <b>${nomCombat(enCours.niveau)}</b>. Il reprend là où tu l’as laissé.</p><div class="tp-b"><a class="bt fort" href="#combat">Reprendre</a><button class="bt" data-a="abandonner">Abandonner</button></div>`
    : !ouverte ? `<p class="tp-v">🔒 Gagne cette salle en ${ARSENAL[k - 1].nom} pour ouvrir cette difficulté.</p>`
      : `<div class="tp-b"><button class="bt fort" data-a="ars-combat" data-n="${s}:${k}">Combattre${cout(COUT_ENERGIE)}</button><button class="bt" data-a="ars-balayer" data-n="${s}:${k}"${e === 3 && reste && plein ? '' : ' disabled'}>Balayage${e === 3 ? cout(COUT_ENERGIE) : '<small>si aucun héros K.O.</small>'}</button></div>`;
  return `<aside class="tp-f" aria-label="Salle ${SALLES[s].nom}, ${d.nom}"><div class="tp-t"><h2><img class="ic" src="../icones/ro_${s}.png" alt="">${SALLES[s].nom}</h2><span class="${e ? 'ok' : ''}">${e ? '✓ Gagné' : ouverte ? 'À gagner' : 'Verrouillé'}</span></div>
<p class="zb-n"><b>${d.nom}</b> Niveau ${d.level}${d.stars > 1 ? `, éveil +${d.stars - 1}` : ''}${d.mods ? `, ${texteAttendus(d.mods)}` : ''}</p>
<p>${VAGUES} vagues à la suite. Tes PV et ton énergie restent, un héros K.O. le reste aussi.</p>
<h4>Dernière vague</h4>${derniereVague(s, k)}<div class="zb-h"><h4>Chaque victoire</h4>${e ? '' : `<p class="prime">Première : +${cristaux(d.premiere)}${d.garanti ? ` et 1 arme ${d.garanti}` : ''}</p>`}</div>${gains}<div class="tp-a">${boutons}</div></aside>`;
}

/** Écran d'une salle : ses difficultés à gauche, son gardien au milieu, sa fiche à droite. */
export function ecranSalle(s) {
  if (!db.persos(MOI).length) return sansHeros();
  centrerSur('arsenal', s);
  const k = difficulteDe(s), avant = document.querySelector('.ars .tp-l')?.scrollLeft;
  queueMicrotask(() => centrer(avant));
  return `<section class="tp zb ars" style="--p1:${couleurs(s)[0]}"><header class="tp-h"><a class="ret" href="#arsenal">◂ Arsenal</a></header>
<ol class="tp-l" aria-label="Difficultés">${difficultes(s, k)}</ol>
<div class="zb-i"><img src="${grande(chefDe(s))}" alt="${court(chef(s).nom)}"></div>${fiche(s, k)}</section>`;
}

/** Armes d'une salle : les SSR se touchent pour choisir l'arme visée. */
function armesSalle(s) {
  const visee = armeVisee(s), eue = (a) => db.armes().find((x) => x.arme === a.id) ?? null;
  const ssr = armesDe(s, 'SSR').map((a) => `<li>${carteArme(a.id, eue(a), `data-a="ars-viser" data-n="${s}:${a.id}" aria-pressed="${a.id === visee}"`, `<em>${a.id === visee ? 'Arme visée' : 'Viser'}${eue(a) ? '' : ' · pas encore à toi'}</em>`).replace(' non"', '"')}</li>`);
  ouvrirBoite(`Armes de ${SALLES[s].nom}`, `<p class="mut">Touche une arme SSR pour la viser : chaque SSR gagnée dans cette salle a 1 chance sur 2 d’être celle-là.</p><ul class="arms">${ssr.join('')}${['SR', 'R'].flatMap((r) => armesDe(s, r)).map((a) => `<li>${carteArme(a.id, eue(a), '', '', 'div')}</li>`).join('')}</ul>`, '<button class="bt" data-a="annuler">Fermer</button>');
}

export const ACTIONS_ARSENAL = {
  'ars-diff'(b) { const [s, k] = b.dataset.n.split(':'); choisies[s] = { k: Number(k), haute: plusHaute(s) }; },
  'ars-combat'(b) { preparer(`a:${b.dataset.n}`); },
  'ars-balayer'(b) {
    const [s, k] = b.dataset.n.split(':'), g = balayerSalle(s, Number(k));
    if (!g) return toast(energie().n < COUT_ENERGIE ? 'Pas assez d’énergie.' : 'Balayage impossible pour l’instant.');
    const a = arme(g.arme.arme);
    son(a.rarete === 'SSR' ? 'SSR' : 'gain');
    toast(`Balayage : +${nb(g.or)} Or, ${a.nom} (${a.rarete})${g.arme.nouveau ? ', nouvelle arme' : g.arme.or ? `, éveil max : +${nb(g.arme.or)} Or` : `, éveil +${g.arme.stars - 1}`}.`);
  },
  'ars-armes'(b) { armesSalle(b.dataset.n); },
  /** Touche une SSR pour la viser, encore une fois pour ne plus la viser. */
  'ars-viser'(b) {
    const [s, id] = b.dataset.n.split(':'), haut = document.querySelector('#boite .arms')?.scrollTop ?? 0;
    if (!viserArme(s, armeVisee(s) === id ? null : id)) return;
    son('clic'); armesSalle(s);
    document.querySelector('#boite .arms').scrollTop = haut; document.querySelector(`#boite [data-n="${s}:${id}"]`)?.focus({ preventScroll: true });
  },
  /** Depuis la préparation, qui montre la première vague : les ennemis de la dernière. */
  'ars-vague'(b) { const { salle, k } = combatArsenal(b.dataset.n); ouvrirBoite('Dernière vague', `${derniereVague(salle, k)}<p class="mut">Garde des PV et de l’énergie pour elle.</p>`, '<button class="bt" data-a="annuler">Fermer</button>'); },
};
