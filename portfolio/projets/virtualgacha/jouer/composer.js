// Préparation d'un combat : le décor du combat, les ennemis, l'équipe devant eux et tous les héros en bande.
// Toucher un héros du terrain montre tout ce qui l'améliore : niveau, arme, modules.
import * as db from './moteur/db.js';
import { COUT_ENERGIE, VAGUES, combatZone, combatArsenal, vagueDe, combatOuvert, adversaires, commencerCombat, ameliorerHeros, energie, nomCombat } from './moteur/web.js';
import { personnage, SOLITAIRES } from './moteur/jeu/personnages.js';
import { boss } from './moteur/jeu/boss.js';
import { multElement, REGLES } from './moteur/jeu/battle.js';
import { ROLES, ELEMENTS, eveil } from './moteur/jeu/regles.js';
import { puissance, slotsDe, equipeAuto, placer } from './moteur/jeu/equipe.js';
import { vitrail, VERRE } from './decor.js';
import { puceArme } from './armes.js';
import { puceModules } from './modules.js';
import { boutonsNiveau } from './fiche.js';
import { cout } from './equipe.js';
import { pixels, COTE } from './icones.js';
import { son } from './sons.js';
import { plafondDe } from './moteur/jeu/progression.js';
import { MOI, nb, ic, or, grande, court, toast } from './outils.js';

/** Un exemple d'équipe solide : chaque ligne est un rôle attendu. */
const TYPE = [['un DPS', ['dps']], ['un Debuffer', ['debuffer']], ['un Controller ou un Support', ['controller', 'support']], ['un Healer', ['healer']]];
const lignes = () => slotsDe(MOI).map((id) => (id ? db.persoParId(id) : null));
const el = (e) => `<img class="ic" src="../icones/el_${e}.png" alt="${ELEMENTS[e].nom}">`;
const role = (r) => `<img class="ic" src="../icones/ro_${r}.png" alt="">`;

let place = 0; // place choisie : celle que le panneau montre, et que le prochain héros touché remplace
const filtres = { element: '', role: '' };
// Préparation : panneau du héros ouvert, filtres visibles, ordre de la bande (gardé tant qu'on reste sur l'écran), dernier héros posé
let ouvert = false, tri = false, ordre = [], pose = null;

/** Combat visé par l'adresse « #preparation:f1 » ou « #preparation:z:golgoth:0 ». null s'il n'existe pas, est fermé, ou si un combat est en cours. */
export function combatVise(h) {
  const niveau = h.slice(12);
  if (db.partie() || !db.persos(MOI).length) return null;
  return combatOuvert(niveau) ? niveau : null;
}
export const preparer = (niveau) => { location.hash = `preparation:${niveau}`; };

/** Avantage d'élément d'un héros contre ces ennemis : 1 (il en domine plus qu'il n'en craint), -1 (l'inverse) ou 0. */
function avantage(element, ennemis) {
  return Math.sign(ennemis.reduce((t, e) => t + Math.sign(multElement(element, e.p.element) - 1), 0));
}
const fleche = (a) => (a ? `<i class="cp-av ${a > 0 ? 'plus' : 'moins'}" title="${a > 0 ? 'Avantage' : 'Désavantage'} d’élément">${a > 0 ? '▲' : '▼'}<span class="vh">${a > 0 ? 'Avantage' : 'Désavantage'} d’élément</span></i>` : '');

/** Le héros de la place choisie : ses niveaux, son arme et ses modules, sans quitter l'écran. */
function panneau(r) {
  const p = personnage(r.character_id), plafond = plafondDe(r);
  return `<div class="cp-p k${p.rarete}"><div class="cp-n"><h3>${court(p.nom)}</h3><p>${el(p.element)}${role(p.role)}${ROLES[p.role].nom} · éveil +${eveil(r.stars)}</p><span><a class="lien" href="#${p.id}">Sa fiche</a><button class="lien" data-a="cp-retirer">Retirer</button></span></div>
<p class="cp-niv">Niveau <b>${r.level}</b> / ${plafond}<span>Puissance <b>${nb(puissance(r))}</b></span></p>
${boutonsNiveau(p, r, 'cp-monter') || '<p class="mut">Niveau maximum atteint.</p>'}
<div class="cp-q">${puceArme(r)}<div>${puceModules(r)}<button class="lien" data-a="mod-auto-heros" data-n="${r.id}">Modules auto</button></div></div></div>`;
}

const passe = (p) => (!filtres.element || p.element === filtres.element) && (!filtres.role || p.role === filtres.role);
const bouton = (type, v, nom, img) => `<button class="cp-f" data-a="cp-filtre" data-n="${type}:${v}" aria-pressed="${filtres[type] === v}" title="${nom}" aria-label="${nom}">${img}</button>`;

const FILTRES = () => `<div role="group" aria-label="Élément">${Object.entries(ELEMENTS).map(([k, v]) => bouton('element', k, v.nom, `<img src="../icones/el_${k}.png" alt="">`)).join('')}</div><div role="group" aria-label="Classe">${Object.entries(ROLES).map(([k, v]) => bouton('role', k, v.nom, `<img src="../icones/ro_${k}.png" alt="">`)).join('')}</div>`;
/** « Il manque un DPS et un Healer. », ou '' si tous les rôles sont là. */
function manque(pleins) {
  const roles = pleins.map((r) => personnage(r.character_id).role), l = TYPE.filter(([, x]) => !x.some((y) => roles.includes(y))).map(([n]) => n);
  return l.length ? `Il manque ${l.join(', ').replace(/, ([^,]*)$/, ' et $1')}.` : '';
}
/** Une liste garde sa position quand l'écran se redessine. */
function garderDefilement(liste) {
  const avant = document.querySelector(liste), haut = avant?.scrollTop, cote = avant?.scrollLeft;
  if (haut || cote) queueMicrotask(() => { const l = document.querySelector(liste); if (l) { l.scrollTop = haut; l.scrollLeft = cote; } });
}

// ── Préparation d'un combat ─────────────────────────────────────────────────────────────
let epees = '';
/** Les deux épées croisées de la barre du bas, en image (le style Moderne met les siennes). */
function imageEpees() {
  if (!epees) {
    const t = document.createElement('canvas'), d = t.getContext('2d'); t.width = t.height = COTE;
    pixels('combats').forEach((x, i) => { if (x) { d.fillStyle = x; d.fillRect(i % COTE, Math.floor(i / COTE), 1, 1); } });
    epees = t.toDataURL();
  }
  return epees;
}
// Tableau des avantages : chaque flèche va de l'élément qui domine vers celui qu'il bat, à la couleur du premier
const PLACES = { feu: [70, 20], nature: [118, 92], eau: [22, 92], lumiere: [22, 150], ombre: [118, 150] };
/** Flèche d'un élément à l'autre, arrêtée au bord des deux cases. ecart : décalage en hauteur. */
function trajet(de, vers, ecart = 0) {
  const [[x1, y1], [x2, y2]] = [PLACES[de], PLACES[vers]], d = Math.hypot(x2 - x1, y2 - y1), [u, v] = [(x2 - x1) / d, (y2 - y1) / d], p = (x, y) => `${x.toFixed(1)} ${(y + ecart).toFixed(1)}`;
  const [a, b, x, y] = [x1 + u * 25, y1 + v * 25, x2 - u * 24, y2 - v * 24], [m, n] = [x - u * 11, y - v * 11];
  return `<g style="color:${VERRE[de][0]}"><path d="M${p(a, b)}L${p(m, n)}" stroke="currentColor" stroke-width="4"/><path d="M${p(x, y)}L${p(m - v * 7, n + u * 7)}L${p(m + v * 7, n - u * 7)}Z" fill="currentColor"/></g>`;
}
const AFFINITES = `<div class="pr-af" role="img" aria-label="Avantages d’élément : le Feu bat la Nature, la Nature bat l’Eau, l’Eau bat le Feu. La Lumière et l’Ombre se battent l’une l’autre."><p>Avantages <b>+${Math.round(REGLES.avantage * 100)} %</b></p><div><svg viewBox="0 0 140 172" aria-hidden="true">${trajet('feu', 'nature')}${trajet('nature', 'eau')}${trajet('eau', 'feu')}${trajet('lumiere', 'ombre', -7)}${trajet('ombre', 'lumiere', 7)}</svg>${Object.entries(PLACES).map(([e, [x, y]]) => `<span style="left:${x}px;top:${y}px;--e:${VERRE[e][0]}"><img src="../icones/el_${e}.png" alt=""></span>`).join('')}</div></div>`;
const unite = (p, sous, plus = '') => `<span class="po">${vitrail(p, `src="${grande(p.id)}"`, { format: 'b' })}<img class="el" src="../icones/el_${p.element}.png" alt="${ELEMENTS[p.element].nom}">${plus}<span class="pr-lv">${sous}</span></span><b>${court(p.nom)}</b>`;

/** Écran de préparation, dans le décor du combat. */
export function ecranPreparation(niveau) {
  const entree = !document.querySelector('.pr'), z = combatZone(niveau), a = combatArsenal(niveau), eq = lignes(), pleins = eq.filter(Boolean);
  if (entree) {
    ouvert = tri = false; pose = null; filtres.element = filtres.role = '';
    // L'équipe d'abord, puis les plus puissants : la bande ne bouge plus ensuite
    const dans = pleins.map((r) => r.id);
    ordre = [...dans, ...db.persos(MOI).filter((r) => !dans.includes(r.id)).sort((a, b) => puissance(b) - puissance(a)).map((r) => r.id)];
  } else garderDefilement('.pr-l');
  const ennemis = adversaires(niveau).map((x) => ({ x, p: personnage(x.id) ?? boss(x.id) }));
  // Arsenal : les flèches d'élément comptent les ennemis des 3 vagues
  const tous = a ? Array.from({ length: VAGUES }, (_, v) => vagueDe(a.salle, a.k, v)).flat().map((x) => ({ x, p: personnage(x.id) })) : ennemis;
  const force = z ? 0 : ennemis.reduce((t, { x }) => t + puissance({ character_id: x.id, level: x.level, stars: x.stars, arme: x.arme, modules: x.modules }) * (x.force ?? 1), 0);
  const allies = eq.map((r, i) => {
    if (!r) return `<li><button class="u pr-v" data-a="pr-place" data-n="${i}"${ouvert && i === place ? ' aria-pressed="true"' : ''}><span class="po"><span>+</span></span><b>Vide</b></button></li>`;
    const p = personnage(r.character_id);
    return `<li${r.id === pose ? ' class="arrive"' : ''}><button class="u k${p.rarete}" data-a="pr-place" data-n="${i}"${ouvert && i === place ? ' aria-pressed="true"' : ''}>${unite(p, `niv. ${r.level}`, fleche(avantage(p.element, tous)))}<em>Améliorer</em></button></li>`;
  }).join('');
  pose = null;
  const bande = ordre.map((id) => db.persoParId(id)).filter((r) => r && passe(personnage(r.character_id))).map((r) => {
    const p = personnage(r.character_id), i = eq.findIndex((x) => x?.id === r.id), e = eveil(r.stars);
    return `<li><button class="pr-c k${p.rarete}" data-a="pr-heros" data-n="${r.id}" aria-pressed="${i >= 0}"><img src="${grande(p.id)}" alt="" loading="lazy"><span class="pr-i">${el(p.element)}${role(p.role)}</span>${fleche(avantage(p.element, tous))}${i >= 0 ? `<img class="pr-ep" src="${imageEpees()}" alt="Dans l’équipe">` : ''}<span class="pr-n">${e ? `<small>éveil +${e}</small>` : ''}<b>${court(p.nom)}</b><strong><span class="vh">niveau </span>${r.level}</strong></span></button></li>`;
  }).join('') || '<li class="rien">Aucun héros. Enlève un filtre.</li>';
  const seul = pleins.find((x) => SOLITAIRES.has(x.character_id)), solo = seul && `${court(personnage(seul.character_id).nom)} ${pleins.length > 1 ? 'doit partir seul : retire les autres' : 'est prêt : il se bat seul'}`;
  const r = ouvert && eq[place], consigne = ouvert ? (r ? `Touche un héros pour remplacer ${court(personnage(r.character_id).nom)}` : 'Touche un héros pour le mettre à cette place') : solo ? solo : pleins.length < 4 ? 'Touche tes héros pour les envoyer au combat' : manque(pleins) || 'Touche un héros du terrain pour l’améliorer ou le remplacer';
  const filtre = filtres.element || filtres.role;
  return `<section class="pr${z ? ' combat-boss' : ''}${r ? ' ouvert' : ''}"><header class="pr-t"><a class="bt" href="#${a ? `arsenal:${a.salle}` : z ? `zone:${z.id}` : 'entrainement'}">Retour</a><div><h2>${nomCombat(niveau)}</h2><p>${a ? `Vague 1 sur ${VAGUES}. Tes PV et ton énergie restent d’une vague à l’autre.` : z ? boss(z.id).conseil : `Ta puissance <b>${nb(pleins.reduce((a, x) => a + puissance(x), 0))}</b> contre <b>${nb(Math.round(force))}</b>`}</p></div>${z ? `<button class="bt" data-a="zone-info" data-n="${z.id}">Mécanique du boss</button>` : a ? `<button class="bt" data-a="ars-vague" data-n="${niveau}">Voir la dernière vague</button>` : ''}</header>
<div class="pr-ch">${AFFINITES}<ul class="pr-e" aria-label="Ennemis">${ennemis.map(({ x, p }) => `<li${p.boss && !p.sbire ? ' class="chef"' : ''}><div class="u k${p.rarete}">${unite(p, `niv. ${x.level}`)}</div></li>`).join('')}</ul><ul class="pr-a" aria-label="Ton équipe">${allies}</ul>
${r ? `<aside class="cp pr-p${document.querySelector('.pr-p') ? '' : ' arrive'}" aria-label="Améliorer ${court(personnage(r.character_id).nom)}"><div class="pr-h"><span>Ton Or ${or(db.joueur().gold)}</span><button class="bt" data-a="pr-fermer">Fermer</button></div>${panneau(r)}</aside>` : ''}</div>
<div class="pr-b"><div class="pr-o"><button class="bt" data-a="pr-tri" aria-expanded="${tri}">Filtrer${filtre ? ' (1)' : ''}</button><p><b>Équipe : ${pleins.length}/4</b><span>${consigne}</span></p><button class="bt" data-a="auto">Équipe auto</button></div>
${tri ? `<div class="pr-f">${FILTRES()}</div>` : ''}<ul class="pr-l" aria-label="Tes héros">${bande}</ul>
<button class="pr-go" data-a="cp-lancer" data-n="${niveau}"${pleins.length ? '' : ' disabled'}><img class="pr-ep" src="${imageEpees()}" alt=""><b>Combattre</b><small>${energie().n < COUT_ENERGIE ? 'sans énergie : gains réduits' : `${ic('i-energie')} ${COUT_ENERGIE} sur ${energie().n}`}</small></button></div></section>`;
}
// À la souris, la molette fait défiler la bande des héros
addEventListener('wheel', (e) => { const l = e.target.closest?.('.pr-l'); if (l && !e.deltaX) l.scrollLeft += e.deltaY; }, { passive: true });

export const ACTIONS_COMPOSER = {
  'cp-retirer'() { db.transaction(() => db.majEquipe(MOI, slotsDe(MOI).map((id, i) => (i === place ? null : id)))); },
  'cp-filtre'(b) { const [k, v] = b.dataset.n.split(':'); filtres[k] = filtres[k] === v ? '' : v; const l = document.querySelector('.pr-l'); if (l) l.scrollLeft = 0; },
  'cp-monter'(b) {
    const id = slotsDe(MOI)[place], r = id && ameliorerHeros(id, b.dataset.n === 'max' ? 'max' : Number(b.dataset.n));
    if (r?.ok) son('niveau'); else toast('Impossible de monter ce héros pour l’instant.');
  },
  auto() { db.transaction(() => db.majEquipe(MOI, equipeAuto(MOI))); toast('Meilleure équipe formée.'); },
  // Préparation : un héros du terrain ouvre son panneau, un héros de la bande entre dans l'équipe ou en sort
  'pr-place'(b) { const n = Number(b.dataset.n); ouvert = !(ouvert && place === n); place = n; },
  'pr-fermer'() { ouvert = false; },
  'pr-tri'() { tri = !tri; if (!tri) filtres.element = filtres.role = ''; },
  'pr-heros'(b) {
    const id = Number(b.dataset.n), slots = slotsDe(MOI), i = slots.indexOf(id);
    if (i >= 0) { db.transaction(() => db.majEquipe(MOI, slots.map((x) => (x === id ? null : x)))); if (i === place) ouvert = false; return; }
    const n = ouvert ? place : slots.indexOf(null);
    if (n < 0) { toast('Ton équipe est pleine. Touche d’abord le héros à remplacer.'); return; }
    db.transaction(() => placer(MOI, n, id)); pose = id; ouvert = false; son('clic');
  },
  'cp-lancer'(b) {
    if (commencerCombat(b.dataset.n)) location.hash = 'combat'; else toast('Ce combat ne peut pas commencer pour l’instant.');
  },
};
