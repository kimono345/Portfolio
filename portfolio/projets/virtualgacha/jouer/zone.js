// Écran Zone Exclusive : les boss, leurs 4 difficultés, les étoiles, le combat et le balayage.
import * as db from './moteur/db.js';
import { ZONE, DIFFICULTES, etoilesZone, nbEtoiles, zoneOuverte, tentativesZone, commencerZone, balayer, nomCombat, texteAttendus } from './moteur/web.js';
import { boss } from './moteur/jeu/boss.js';
import { ELEMENTS } from './moteur/jeu/regles.js';
import { arme } from './moteur/jeu/armes.js';
import { SETS, setsDuBoss } from './moteur/jeu/modules.js';
import { vitrail, VERRE } from './decor.js';
import { son } from './sons.js';
import { MOI, nb, cristaux, or, grande, toast, ouvrirBoite } from './outils.js';

/** Difficulté montrée pour chaque boss : celle que le joueur a touchée, sinon la plus haute ouverte. */
const choisies = {};
const difficulteDe = (id) => (zoneOuverte(id, choisies[id] ?? -1) ? choisies[id] : [...DIFFICULTES.keys()].reverse().find((k) => zoneOuverte(id, k)));
const etoile = (on) => `<span class="etz${on ? ' on' : ''}" aria-hidden="true">★</span>`;
const court = (b) => b.nom.split(',')[0];

function carteBoss(id, libre) {
  const b = boss(id), k = difficulteDe(id), d = DIFFICULTES[k], bits = etoilesZone(id, k), Z = ZONE[id], reste = tentativesZone();
  const total = DIFFICULTES.reduce((t, _, i) => t + nbEtoiles(etoilesZone(id, i)), 0);
  const onglets = DIFFICULTES.map((x, i) => {
    const ouverte = zoneOuverte(id, i), n = nbEtoiles(etoilesZone(id, i));
    return `<button class="diff${i === k ? ' on' : ''}" data-a="zone-diff" data-n="${id}:${i}"${ouverte ? '' : ' disabled'} aria-pressed="${i === k}" aria-label="${x.nom}, ${ouverte ? `${n} étoile${n > 1 ? 's' : ''} sur 3` : 'verrouillé'}"><b>${x.nom}</b><span>${ouverte ? [1, 2, 4].map((m) => etoile(etoilesZone(id, i) & m)).join('') : '🔒'}</span></button>`;
  }).join('');
  const objectifs = [[1, 'Gagner le combat'], [2, `Gagner en ${Z.tours[k]} tours au plus`], [4, Z.defi]]
    .map(([m, t]) => `<li class="${bits & m ? 'ok' : ''}">${etoile(bits & m)}<span>${t}</span>${bits & m ? '' : `<em>+${cristaux(d.etoile)}</em>`}</li>`).join('');
  const ennemis = Z.equipe.map((x) => boss(x)).map((x) => court(x)).reduce((l, n) => ({ ...l, [n]: (l[n] ?? 0) + 1 }), {});
  const gains = `${bits ? '' : `<em class="prime">Première victoire : +${cristaux(d.premiere)}</em>`}${reste ? `<em>Chaque victoire : ${or(d.or)} et un module ${setsDuBoss(id).map((s) => `<b style="color:${SETS[s].couleur}">${SETS[s].nom}</b>`).join(' ou ')} <span>${Math.round(d.modules.SSR * 100)} % SSR, ${Math.round(d.modules.SR * 100)} % SR · ${Math.round(d.arme * 100)} % d’avoir une arme</span></em>` : '<span class="mut">Plus de victoire récompensée aujourd’hui : seules les étoiles rapportent.</span>'}`;
  return `<article class="boss" style="--el:${VERRE[b.element][0]};--el2:${VERRE[b.element][2]}"><div class="b-img">${vitrail(b, `src="${grande(id)}"`, { format: 'b' })}</div>
<div class="b-txt"><div class="b-tete"><h3>${court(b)}</h3><p class="mut">${b.nom.slice(court(b).length + 2)} · <img class="ic" src="../icones/el_${b.element}.png" alt="">${ELEMENTS[b.element].nom} · ${total} étoile${total > 1 ? 's' : ''} sur ${DIFFICULTES.length * 3}</p></div>
<p>${b.conseil}</p><button class="lien" data-a="zone-info" data-n="${id}">Ses capacités</button>
<div class="diffs" role="group" aria-label="Difficultés de ${court(b)}">${onglets}</div>
<p class="mut">${d.nom} : ${Object.entries(ennemis).map(([n, c]) => (c > 1 ? `${c} ${n.replace(/^\S+/, '$&s')}` : n)).join(' et ')} de niveau ${d.level}, éveil +${d.stars - 1}${d.mods ? `, ${texteAttendus(d.mods)}` : ''}.</p>
<ul class="objs">${objectifs}</ul><p class="gains">${gains}</p>
<div class="bts"><button class="bt fort" data-a="zone-combat" data-n="${id}:${k}"${libre ? '' : ' disabled'}>Combattre</button><button class="bt" data-a="zone-balayer" data-n="${id}:${k}"${bits === 7 && reste && libre ? '' : ' disabled'}>${bits === 7 ? 'Balayage' : '3 étoiles pour le balayage'}</button></div></div></article>`;
}

export function ecranZone() {
  if (!db.persos(MOI).length) return '<div class="in"><h2>Zone Exclusive</h2><p class="mut" style="margin:6px 0 18px">Il te faut une équipe pour affronter les boss. Ton invocation de départ est offerte.</p><a class="bt fort" href="#invocation">Aller invoquer</a></div>';
  const enCours = db.partie(), plein = db.persos(MOI).length > 0, reste = tentativesZone();
  const enTete = enCours
    ? `<div class="lig"><div><h3>Combat en cours</h3><p>${nomCombat(enCours.niveau)}. Termine-le avant d’en commencer un autre.</p></div><div class="bts"><a class="bt fort" href="#combat">Reprendre</a></div></div>` : '';
  return `<div class="in zone"><div class="tit"><div><h2>Zone Exclusive</h2><p class="mut">Des boss avec leurs propres règles. Chaque difficulté a 3 étoiles à gagner ; avec les 3, tu peux la balayer sans combattre.</p></div><a class="bt" href="#equipe">Mon équipe</a></div>
<p class="tent"><b>${reste} victoire${reste > 1 ? 's' : ''} récompensée${reste > 1 ? 's' : ''}</b> sur ${db.ZONE_TENTATIVES} aujourd’hui. <span class="mut">Une défaite ne coûte rien. Remise à zéro à minuit.</span></p>
${enTete}<div class="bosses">${Object.keys(ZONE).map((id) => carteBoss(id, plein && !enCours)).join('')}</div></div>`;
}

const capacites = (b) => `<div class="pan"><h3>Attaque de base</h3><p>${b.basique}.</p></div><div class="pan"><h3>${b.active.nom}</h3><p>${b.active.texte}.</p></div><div class="pan"><h3>${b.passive.nom}</h3><p>${b.passive.texte}.</p></div>`;

export const ACTIONS_ZONE = {
  'zone-diff'(b) { const [id, k] = b.dataset.n.split(':'); choisies[id] = Number(k); },
  'zone-combat'(b) {
    const [id, k] = b.dataset.n.split(':');
    if (commencerZone(id, Number(k))) location.hash = 'combat'; else toast('Ce combat ne peut pas commencer pour l’instant.');
  },
  'zone-balayer'(b) {
    const [id, k] = b.dataset.n.split(':'), g = balayer(id, Number(k));
    if (!g) return toast('Balayage impossible pour l’instant.');
    son(g.arme || g.module?.module.rarete === 'SSR' ? 'SSR' : 'gain');
    const m = g.module?.module;
    toast(`Balayage de ${court(boss(id))} : +${nb(g.or)} Or${g.arme ? `, ${arme(g.arme.arme).nom}` : ''}${m ? `, module ${SETS[m.set].nom} ${m.rarete}${g.module.recycle ? ` recyclé (+${nb(g.module.recycle)} Or)` : ''}` : ''}.`);
  },
  'zone-info'(b) {
    const x = boss(b.dataset.n), sbires = ZONE[x.id].equipe.filter((i) => i !== x.id).map(boss).filter((s, i, l) => l.indexOf(s) === i);
    ouvrirBoite(x.nom, `${capacites(x)}${sbires.map((s) => `<h3>${s.nom}</h3>${capacites(s)}`).join('')}`, '<button class="bt" data-a="annuler">Fermer</button>');
  },
};
