// Écrans Zone Exclusive : le choix du boss, puis ses 5 difficultés, les étoiles, le combat et le balayage.
import * as db from './moteur/db.js';
import { ZONE, DIFFICULTES, etoilesZone, nbEtoiles, zoneOuverte, energie, COUT_ENERGIE, balayer, nomCombat, texteAttendus } from './moteur/web.js';
import { boss } from './moteur/jeu/boss.js';
import { ELEMENTS } from './moteur/jeu/regles.js';
import { arme } from './moteur/jeu/armes.js';
import { slotsDe } from './moteur/jeu/equipe.js';
import { SETS, PLACES, STATS_MODULE, setsDuBoss } from './moteur/jeu/modules.js';
import { VERRE } from './decor.js';
import { imageScene } from './scenes.js';
import { RETOUR } from './combats.js';
import { cout, centrer } from './equipe.js';
import { imageModule } from './modules.js';
import { preparer } from './composer.js';
import { son } from './sons.js';
import { MOI, nb, ic, cristaux, grande, toast, ouvrirBoite } from './outils.js';

/** Boss au centre du choix. Une difficulté touchée reste affichée jusqu'à ce que la suivante s'ouvre. */
let vu = Object.keys(ZONE)[0];
const choisies = {};
const plusHaute = (id) => [...DIFFICULTES.keys()].reverse().find((k) => zoneOuverte(id, k));
/** Stats en plus de la difficulté d'avant, quand le niveau et l'éveil sont les mêmes (Abîme) : « +45 % ATK, DEF et PV sur le Pandémonium. », ou ''. */
const enPlus = (id, k) => { const [a, b] = [DIFFICULTES[k - 1], DIFFICULTES[k]], f = ZONE[id].force; return a?.level === b.level && a.stars === b.stars ? `+${Math.round((f[k] / f[k - 1] - 1) * 100)} % ATK, DEF et PV sur le ${a.nom}.` : ''; };
const difficulteDe = (id) => (choisies[id]?.haute === plusHaute(id) ? choisies[id].k : plusHaute(id));
const etoile = (on) => `<span class="etz${on ? ' on' : ''}" aria-hidden="true">★</span>`;
const etoiles = (bits) => [1, 2, 4].map((m) => etoile(bits & m)).join('');
const dites = (n) => `${n} étoile${n > 1 ? 's' : ''} sur 3`;
const court = (b) => b.nom.split(',')[0], titre = (b) => b.nom.slice(court(b).length + 2);
/** Boss demandé par l'adresse (#zone:golgoth), ou null. */
export const bossDe = (h) => { const id = h.startsWith('zone:') ? h.slice(5) : ''; return Object.hasOwn(ZONE, id) ? id : null; };

const sansHeros = () => `<div class="in">${RETOUR}<h2>Zone Exclusive</h2><p class="mut" style="margin:6px 0 18px">Il te faut une équipe pour affronter les boss. Ton invocation de départ est offerte.</p><a class="bt fort" href="#invocation">Aller invoquer</a></div>`;

/** Écran Zone Exclusive : les boss en grandes cartes qui défilent. */
export function ecranZone() {
  if (!db.persos(MOI).length) return sansHeros();
  const ids = Object.keys(ZONE), enCours = db.partie();
  const cartes = ids.map((id) => {
    const b = boss(id), k = plusHaute(id), bits = etoilesZone(id, k);
    return `<li data-id="${id}" style="--el:${VERRE[b.element][0]};--el2:${VERRE[b.element][2]}"><a href="#zone:${id}"><img class="zc-d" src="${imageScene(id, true)}" alt=""><i aria-hidden="true"></i><img class="zc-b" src="${grande(id)}" alt="">
<span class="zc-t"><b>${court(b)}</b><span>${titre(b)}</span><span class="zc-e"><img class="ic" src="../icones/el_${b.element}.png" alt="">${ELEMENTS[b.element].nom}</span></span>
<span class="zc-n"><em>${DIFFICULTES[k].nom}</em>${etoiles(bits)}<span class="vh">${dites(nbEtoiles(bits))}</span></span></a></li>`;
  }).join('');
  queueMicrotask(() => { viser(vu, 'instant'); marquer(); });
  return `<section class="zc"><header>${RETOUR}<h2>Zone Exclusive</h2><p>${enCours ? `Combat en cours : ${nomCombat(enCours.niveau)}. <a href="#combat">Reprendre</a>` : 'Choisis un boss. Chacun a ses propres règles.'}</p></header>
<ul class="zc-l" aria-label="Boss">${cartes}</ul><div class="zc-p">${ids.map((id) => `<button data-a="zone-voir" data-n="${id}" aria-label="Montrer ${court(boss(id))}"></button>`).join('')}</div></section>`;
}
/** Amène la carte d'un boss au centre. */
function viser(id, behavior) {
  const l = document.querySelector('.zc-l'), c = l?.querySelector(`[data-id=${id}]`);
  if (c) l.scrollTo({ left: c.offsetLeft + c.offsetWidth / 2 - l.clientWidth / 2, behavior });
}
/** La carte la plus proche du centre est grande, les autres en retrait. */
function marquer() {
  const l = document.querySelector('.zc-l');
  if (!l) return;
  const milieu = l.scrollLeft + l.clientWidth / 2, ecart = (c) => Math.abs(c.offsetLeft + c.offsetWidth / 2 - milieu);
  const c = [...l.children].reduce((a, x) => (ecart(x) < ecart(a) ? x : a));
  vu = c.dataset.id;
  for (const x of l.children) x.classList.toggle('zc-la', x === c);
  for (const p of document.querySelectorAll('.zc-p button')) p.setAttribute('aria-pressed', p.dataset.n === vu);
}
document.addEventListener('scroll', (e) => { if (e.target.matches?.('.zc-l')) marquer(); }, { capture: true, passive: true });
addEventListener('resize', () => viser(vu, 'instant'));
// À la souris, un cran de molette passe au boss suivant
let molette = 0;
addEventListener('wheel', (e) => {
  if (!e.target.closest?.('.zc') || e.deltaX || e.ctrlKey || e.timeStamp - molette < 260) return;
  const ids = Object.keys(ZONE), id = ids[ids.indexOf(vu) + Math.sign(e.deltaY)];
  if (id) { molette = e.timeStamp; viser(id, doux()); }
}, { passive: true });
const doux = () => (matchMedia('(prefers-reduced-motion:reduce)').matches ? 'instant' : 'smooth');

/** Les difficultés du boss, l'une sous l'autre, avec leurs étoiles. */
const difficultes = (id, vue) => DIFFICULTES.map((d, i) => {
  const ouverte = zoneOuverte(id, i), bits = etoilesZone(id, i);
  return `<li><button class="tp-p${ouverte ? '' : ' non'}" data-a="zone-diff" data-n="${id}:${i}" aria-pressed="${i === vue}"><b>${d.nom}</b><small>Niveau ${d.level}</small><i aria-hidden="true">${ouverte ? etoiles(bits) : '🔒'}</i><span class="vh">${ouverte ? dites(nbEtoiles(bits)) : 'verrouillé'}</span></button></li>`;
}).join('');

/** La fiche : le boss, ses capacités, les étoiles à gagner, les récompenses et les boutons. */
function ficheDuBoss(id, k) {
  const b = boss(id), d = DIFFICULTES[k], Z = ZONE[id], bits = etoilesZone(id, k), ouverte = zoneOuverte(id, k), reste = energie().n >= COUT_ENERGIE, enCours = db.partie(), plein = slotsDe(MOI).some(Boolean);
  const objectifs = [[1, 'Gagner le combat'], [2, `Gagner en ${Z.tours[k]} tours au plus`], [4, Z.defi]]
    .map(([m, t]) => `<li class="${bits & m ? 'ok' : ''}">${etoile(bits & m)}<span>${t}</span>${bits & m ? '' : `<em>+${cristaux(d.etoile)}</em>`}</li>`).join('');
  const rares = [['SSR', d.modules.SSR], ['SR', d.modules.SR]].filter(([, x]) => x).map(([n, x]) => `${Math.round(x * 100)} % ${n}`).join(', ');
  const gains = ouverte && !reste ? '<p class="mut">Pas assez d’énergie : seules les étoiles rapportent.</p>'
    : `<ul class="zb-r"><li>${ic('or')}<b>${nb(d.or)}</b></li><li>${ic('i-equipe')}<b>${Math.round(d.arme * 100)} %</b></li>${setsDuBoss(id).map((x) => `<li style="--k:${SETS[x].couleur}"><button data-a="zone-set" data-n="${x}" aria-label="Set ${SETS[x].nom} : voir ses bonus"><img src="modules/${x}-3.png" alt=""><b>${SETS[x].nom}</b><i aria-hidden="true">?</i></button></li>`).join('')}</ul><p class="zb-m">1 module d’un des deux sets : ${rares}. Touche un set pour voir ses bonus.</p>`;
  const boutons = enCours ? `<p>Combat en cours : <b>${nomCombat(enCours.niveau)}</b>. Il reprend là où tu l’as laissé.</p><div class="tp-b"><a class="bt fort" href="#combat">Reprendre</a><button class="bt" data-a="abandonner">Abandonner</button></div>`
    : !ouverte ? `<p class="tp-v">🔒 Gagne ${court(b)} en ${DIFFICULTES[k - 1].nom} pour ouvrir cette difficulté.</p>`
      : `<div class="tp-b"><button class="bt fort" data-a="zone-combat" data-n="${id}:${k}">Combattre${cout(COUT_ENERGIE)}</button><button class="bt" data-a="zone-balayer" data-n="${id}:${k}"${bits === 7 && reste && plein ? '' : ' disabled'}>Balayage${bits === 7 ? cout(COUT_ENERGIE) : '<small>avec 3 étoiles</small>'}</button></div>`;
  return `<aside class="tp-f" aria-label="${court(b)}, ${d.nom}"><div class="tp-t"><h2><img class="ic" src="../icones/el_${b.element}.png" alt="${ELEMENTS[b.element].nom}">${court(b)}</h2><span class="tz-et">${etoiles(bits)}</span></div>
<p class="zb-n"><b>${d.nom}</b> Niveau ${d.level}${d.stars > 1 ? `, éveil +${d.stars - 1}` : ''}${d.mods ? `, ${texteAttendus(d.mods)}` : ''}</p>${enPlus(id, k) ? `<p class="zb-n">${enPlus(id, k)}</p>` : ''}<p>${b.conseil}</p>
<h4>Capacités</h4><div class="zb-c">${[['Active', b.active.nom], ['Passive', b.passive.nom]].map(([t, n]) => `<button data-a="zone-info" data-n="${id}"><small>${t}</small><b>${n}</b></button>`).join('')}</div>
<h4>Étoiles à gagner</h4><ul class="objs">${objectifs}</ul><div class="zb-h"><h4>Chaque victoire</h4>${bits ? '' : `<p class="prime">Première : +${cristaux(d.premiere)}${d.garanti ? ` et 1 module ${d.garanti}` : ''}</p>`}</div>${gains}<div class="tp-a">${boutons}</div></aside>`;
}

/** Écran d'un boss : ses difficultés à gauche, lui au milieu de son décor, sa fiche à droite. */
export function ecranBoss(id) {
  if (!db.persos(MOI).length) return sansHeros();
  vu = id;
  const k = difficulteDe(id), avant = document.querySelector('.zb .tp-l')?.scrollLeft;
  queueMicrotask(() => centrer(avant));
  return `<section class="tp zb" style="--p1:${VERRE[boss(id).element][0]}"><header class="tp-h"><a class="ret" href="#zone">◂ Zone Exclusive</a></header>
<ol class="tp-l" aria-label="Difficultés">${difficultes(id, k)}</ol>
<div class="zb-i">${ZONE[id].equipe.map((x) => `<img${x === id ? '' : ' class="sb"'} src="${grande(x)}" alt="${court(boss(x))}">`).join('')}</div>${ficheDuBoss(id, k)}</section>`;
}

const capacites = (b) => `<div class="pan"><h3>Attaque de base</h3><p>${b.basique}.</p></div><div class="pan"><h3>${b.active.nom}</h3><p>${b.active.texte}.</p></div><div class="pan"><h3>${b.passive.nom}</h3><p>${b.passive.texte}.</p></div>`;

export const ACTIONS_ZONE = {
  'zone-diff'(b) { const [id, k] = b.dataset.n.split(':'); choisies[id] = { k: Number(k), haute: plusHaute(id) }; },
  'zone-voir'(b) { vu = b.dataset.n; },
  'zone-combat'(b) { preparer(`z:${b.dataset.n}`); },
  'zone-balayer'(b) {
    const [id, k] = b.dataset.n.split(':'), g = balayer(id, Number(k));
    if (!g) return toast(energie().n < COUT_ENERGIE ? 'Pas assez d’énergie.' : 'Balayage impossible pour l’instant.');
    son(g.arme || g.module?.module.rarete === 'SSR' ? 'SSR' : 'gain');
    const m = g.module?.module;
    toast(`Balayage de ${court(boss(id))} : +${nb(g.or)} Or${g.arme ? `, ${arme(g.arme.arme).nom}` : ''}${m ? `, module ${SETS[m.set].nom} ${m.rarete}${g.module.recycle ? ` recyclé (+${nb(g.module.recycle)} Or)` : ''}` : ''}.`);
  },
  /** Ce que fait un set : ses deux bonus, puis la stat principale de chaque emplacement. */
  'zone-set'(b) {
    const x = b.dataset.n, S = SETS[x];
    ouvrirBoite(`Set ${S.nom}`, `<div class="zs" style="--k:${S.couleur}"><p>Équipe plusieurs modules ${S.nom} sur le même héros pour activer ses bonus.</p>
<dl><div><dt>2 pièces</dt><dd>${S.texte2}</dd></div><div><dt>4 pièces</dt><dd>${S.texte4}</dd></div></dl><h4>Stat principale de chaque emplacement</h4>
<ul>${PLACES.map((p, i) => `<li>${imageModule({ set: x, place: i, rarete: 'SSR' })}<b>${p.nom}</b><span>${p.principales.length > 1 ? 'Au hasard' : STATS_MODULE[p.principales[0]].nom}</span></li>`).join('')}</ul></div>`, '<button class="bt" data-a="annuler">Fermer</button>');
  },
  'zone-info'(b) {
    const x = boss(b.dataset.n), sbires = ZONE[x.id].equipe.filter((i) => i !== x.id).map(boss).filter((s, i, l) => l.indexOf(s) === i);
    ouvrirBoite(x.nom, `${capacites(x)}${sbires.map((s) => `<h3>${s.nom}</h3>${capacites(s)}`).join('')}`, '<button class="bt" data-a="annuler">Fermer</button>');
  },
};
