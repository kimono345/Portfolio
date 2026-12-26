// Composer son équipe : l'onglet Équipe et l'écran de préparation, juste avant un combat. Les 4 places, le héros choisi avec tout ce qui
// l'améliore (niveau, arme, modules), et les héros du joueur. Avant un combat, on voit aussi les ennemis.
import * as db from './moteur/db.js';
import { ZONE, NIVEAUX, COUT_ENERGIE, combatZone, zoneOuverte, palierOuvert, adversaires, commencer, commencerZone, ameliorerHeros, energie, nomCombat } from './moteur/web.js';
import { personnage } from './moteur/jeu/personnages.js';
import { boss } from './moteur/jeu/boss.js';
import { multElement } from './moteur/jeu/battle.js';
import { ROLES, ELEMENTS, eveil, niveauMax } from './moteur/jeu/regles.js';
import { puissance, slotsDe, equipeAuto, placer } from './moteur/jeu/equipe.js';
import { vitrail } from './decor.js';
import { puceArme } from './armes.js';
import { puceModules } from './modules.js';
import { boutonsNiveau } from './fiche.js';
import { cout } from './equipe.js';
import { son } from './sons.js';
import { MOI, nb, grande, petite, court, toast } from './outils.js';

/** Un exemple d'équipe solide : chaque ligne est un rôle attendu. */
const TYPE = [['un DPS', ['dps']], ['un Debuffer', ['debuffer']], ['un Controller ou un Support', ['controller', 'support']], ['un Healer', ['healer']]];
const lignes = () => slotsDe(MOI).map((id) => (id ? db.persoParId(id) : null));
const el = (e) => `<img class="ic" src="../icones/el_${e}.png" alt="${ELEMENTS[e].nom}">`;
const role = (r) => `<img class="ic" src="../icones/ro_${r}.png" alt="">`;

let place = 0; // place choisie : celle que le panneau montre, et que le prochain héros touché remplace
const filtres = { element: '', role: '' };

/** Combat visé par l'adresse « #preparation:f1 » ou « #preparation:z:golgoth:0 ». null s'il n'existe pas, est fermé, ou si un combat est en cours. */
export function combatVise(h) {
  const niveau = h.slice(12), z = combatZone(niveau);
  if (db.partie() || !db.persos(MOI).length) return null;
  return (z ? ZONE[z.id] && zoneOuverte(z.id, z.k) : NIVEAUX[niveau] && palierOuvert(niveau)) ? niveau : null;
}
export const preparer = (niveau) => { location.hash = `preparation:${niveau}`; };

/** Avantage d'élément d'un héros contre ces ennemis : 1 (il en domine plus qu'il n'en craint), -1 (l'inverse) ou 0. */
function avantage(element, ennemis) {
  return Math.sign(ennemis.reduce((t, e) => t + Math.sign(multElement(element, e.p.element) - 1), 0));
}
const fleche = (a) => (a ? `<i class="cp-av ${a > 0 ? 'plus' : 'moins'}" title="${a > 0 ? 'Avantage' : 'Désavantage'} d’élément">${a > 0 ? '▲' : '▼'}<span class="vh">${a > 0 ? 'Avantage' : 'Désavantage'} d’élément</span></i>` : '');

function bandeEnnemis(niveau, ennemis) {
  const z = combatZone(niveau), force = z ? 0 : ennemis.reduce((t, { x }) => t + puissance({ character_id: x.id, level: x.level, stars: x.stars, arme: x.arme, modules: x.modules }) * (x.force ?? 1), 0);
  return `<section class="cp-en" aria-label="Ennemis"><ul>${ennemis.map(({ x, p }) => `<li class="k${p.rarete}"><img src="${grande(p.id)}" alt=""><span>${el(p.element)}niv. ${x.level}</span><b>${court(p.nom)}</b></li>`).join('')}</ul>
<div>${z ? `<p>${boss(z.id).conseil}</p><button class="lien" data-a="zone-info" data-n="${z.id}">Ses capacités</button>` : `<p>Puissance adverse <b>${nb(Math.round(force))}</b></p><p class="mut">Éveil +${eveil(ennemis[0].x.stars)}. Ils resteront les mêmes jusqu’au combat.</p>`}</div></section>`;
}

/** Le héros de la place choisie : ses niveaux, son arme et ses modules, sans quitter l'écran. */
function panneau(r) {
  if (!r) return `<div class="cp-p vide"><p>Place ${place + 1} : vide. Touche un de tes héros pour l’y mettre.</p></div>`;
  const p = personnage(r.character_id), plafond = niveauMax(r.stars);
  return `<div class="cp-p k${p.rarete}"><div class="cp-n"><h3>${court(p.nom)}</h3><p>${el(p.element)}${role(p.role)}${ROLES[p.role].nom} · éveil +${eveil(r.stars)}</p><span><a class="lien" href="#${p.id}">Sa fiche</a><button class="lien" data-a="cp-retirer">Retirer</button></span></div>
<p class="cp-niv">Niveau <b>${r.level}</b> / ${plafond}<span>Puissance <b>${nb(puissance(r))}</b></span></p>
${boutonsNiveau(p, r, 'cp-monter') || '<p class="mut">Niveau maximum pour cet éveil. Un doublon débloque la suite.</p>'}
<div class="cp-q">${puceArme(r)}<div>${puceModules(r)}<button class="lien" data-a="mod-auto-heros" data-n="${r.id}">Modules auto</button></div></div></div>`;
}

function listeHeros(eq, ennemis) {
  const l = db.persos(MOI).map((r) => ({ r, p: personnage(r.character_id), n: puissance(r) }))
    .filter(({ p }) => (!filtres.element || p.element === filtres.element) && (!filtres.role || p.role === filtres.role)).sort((a, b) => b.n - a.n);
  return l.map(({ r, p, n }) => {
    const i = eq.findIndex((x) => x?.id === r.id);
    return `<li><button class="cp-h k${p.rarete}${i >= 0 ? ' pris' : ''}" data-a="cp-heros" data-n="${r.id}"${i === place ? ' aria-pressed="true"' : ''}><span class="cp-im"><img src="${petite(p.id)}" alt="" loading="lazy">${el(p.element)}${i >= 0 ? `<em>${i + 1}</em>` : ''}${ennemis ? fleche(avantage(p.element, ennemis)) : ''}</span><b>${court(p.nom)}</b><span class="cp-s">${role(p.role)}niv. ${r.level}</span><span class="vh">Puissance ${nb(n)}${i >= 0 ? `, place ${i + 1}` : ''}</span></button></li>`;
  }).join('') || '<li class="rien">Aucun héros. Enlève un filtre.</li>';
}
const bouton = (type, v, nom, img) => `<button class="cp-f" data-a="cp-filtre" data-n="${type}:${v}" aria-pressed="${filtres[type] === v}" title="${nom}" aria-label="${nom}">${img}</button>`;

/** Écran complet. niveau : le combat préparé, ou null dans l'onglet Équipe. */
export function ecranComposer(niveau = null) {
  if (!db.persos(MOI).length) return '<div class="in"><h2>Équipe</h2><p class="mut" style="margin:6px 0 18px">Il te faut des personnages pour former une équipe. Ton invocation de départ est offerte.</p><a class="bt fort" href="#invocation">Aller invoquer</a></div>';
  const eq = lignes(), pleins = eq.filter(Boolean), roles = pleins.map((r) => personnage(r.character_id).role), z = niveau && combatZone(niveau);
  const ennemis = niveau && adversaires(niveau).map((x) => ({ x, p: personnage(x.id) ?? boss(x.id) }));
  const manque = TYPE.filter(([, l]) => !l.some((x) => roles.includes(x))).map(([n]) => n);
  // La liste garde sa position quand l'écran se redessine
  const avant = document.querySelector('.cp-l'), haut = avant?.scrollTop, cote = avant?.scrollLeft;
  if (haut || cote) queueMicrotask(() => { const l = document.querySelector('.cp-l'); if (l) { l.scrollTop = haut; l.scrollLeft = cote; } });
  const places = eq.map((r, i) => {
    const choisie = `data-a="cp-place" data-n="${i}" aria-pressed="${i === place}"`;
    if (!r) return `<li><button class="place" ${choisie}><span class="trou"></span><b>Vide</b></button></li>`;
    const p = personnage(r.character_id);
    return `<li><button class="place k${p.rarete}" ${choisie}>${vitrail(p, `src="${grande(p.id)}"`)}${ennemis ? fleche(avantage(p.element, ennemis)) : ''}<b>${court(p.nom)}</b><span>${role(p.role)}niv. ${r.level}</span></button></li>`;
  }).join('');
  const consigne = pleins.length < 4 ? 'Touche un héros pour l’ajouter.' : `Touche un héros pour remplacer ${court(personnage(eq[place].character_id).nom)}.`;
  const go = niveau
    ? `<button class="bt fort" data-a="cp-lancer" data-n="${niveau}"${pleins.length ? '' : ' disabled'}>Combattre${energie().n < COUT_ENERGIE ? '<small>sans énergie : moins de récompenses</small>' : cout(COUT_ENERGIE)}</button>`
    : '<a class="bt fort" href="#combats">Aller combattre</a>';
  return `<div class="in cp${niveau ? ' avant' : ''}"><div class="cp-t"><div>${niveau ? `<a class="ret" href="#${z ? 'zone' : 'entrainement'}">◂ ${z ? 'Zone Exclusive' : 'Entraînement'}</a>` : ''}<h2>${niveau ? nomCombat(niveau) : 'Équipe'}</h2></div>${niveau ? bandeEnnemis(niveau, ennemis) : ''}</div>
<div class="cp-2"><section class="cp-g" aria-label="Ton équipe"><div class="cp-e"><p>Puissance <b>${nb(pleins.reduce((a, r) => a + puissance(r), 0))}</b></p><button class="bt" data-a="auto">Équipe auto</button></div>
<ul class="eq">${places}</ul>${panneau(eq[place])}</section>
<section class="cp-d" aria-label="Tes héros"><div class="cp-fs"><div role="group" aria-label="Élément">${Object.entries(ELEMENTS).map(([k, v]) => bouton('element', k, v.nom, `<img src="../icones/el_${k}.png" alt="">`)).join('')}</div><div role="group" aria-label="Classe">${Object.entries(ROLES).map(([k, v]) => bouton('role', k, v.nom, `<img src="../icones/ro_${k}.png" alt="">`)).join('')}</div></div>
<p class="cp-c">${consigne}</p><ul class="cp-l">${listeHeros(eq, ennemis)}</ul></section>
<div class="cp-go"><p class="mut">${manque.length ? `Il manque ${manque.join(', ').replace(/, ([^,]*)$/, ' et $1')}.` : 'Tous les rôles sont là.'}</p>${go}</div></div></div>`;
}

export const ACTIONS_COMPOSER = {
  'cp-place'(b) { place = Number(b.dataset.n); },
  /** Un héros déjà dans l'équipe est montré ; un autre prend la première place vide, ou celle qui est choisie. */
  'cp-heros'(b) {
    const id = Number(b.dataset.n), slots = slotsDe(MOI), i = slots.indexOf(id);
    if (i >= 0) { place = i; return; }
    if (slots[place]) { const vide = slots.indexOf(null); if (vide >= 0) place = vide; }
    db.transaction(() => placer(MOI, place, id)); son('clic');
  },
  'cp-retirer'() { db.transaction(() => db.majEquipe(MOI, slotsDe(MOI).map((id, i) => (i === place ? null : id)))); },
  'cp-filtre'(b) { const [k, v] = b.dataset.n.split(':'); filtres[k] = filtres[k] === v ? '' : v; const l = document.querySelector('.cp-l'); if (l) l.scrollTop = l.scrollLeft = 0; },
  'cp-monter'(b) {
    const id = slotsDe(MOI)[place], r = id && ameliorerHeros(id, b.dataset.n === 'max' ? 'max' : Number(b.dataset.n));
    if (r?.ok) son('niveau'); else toast('Impossible de monter ce héros pour l’instant.');
  },
  auto() { db.transaction(() => db.majEquipe(MOI, equipeAuto(MOI))); toast('Meilleure équipe formée.'); },
  'cp-lancer'(b) {
    const z = combatZone(b.dataset.n);
    if (z ? commencerZone(z.id, z.k) : commencer(b.dataset.n)) location.hash = 'combat'; else toast('Ce combat ne peut pas commencer pour l’instant.');
  },
};
