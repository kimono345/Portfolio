// Fiche d'un personnage : le héros devant le décor de son élément, son niveau, ses stats, son équipement et ses compétences.
import * as db from './moteur/db.js';
import { PERSONNAGES } from './moteur/jeu/personnages.js';
import { ELEMENTS, ROLES, ECO, eveil, coutNiveau } from './moteur/jeu/regles.js';
import { calculer, plafondDe } from './moteur/jeu/progression.js';
import { ascension, ECLATS, texteEclats } from './moteur/web.js';
import { statsDe } from './moteur/jeu/battle.js';
import { puissance } from './moteur/jeu/equipe.js';
import { INFOS } from './moteur/jeu/infos.js';
import { MOI, nb, ic, or, grande, court } from './outils.js';
import { vitrail, VERRE } from './decor.js';
import { imageScene } from './scenes.js';
import { bandeArme } from './armes.js';
import { bandeModules } from './modules.js';

/** Décor de chaque élément : le même que celui du boss de cet élément. */
const LIEUX = { feu: 'golgoth', eau: 'thalassa', nature: 'sylvaran', lumiere: 'aurea', ombre: 'nyxara' };
/** Petites icônes d'une couleur, un X par pixel. */
const DESSINS = {
  pv: ['.XX...XX.', 'XXXX.XXXX', 'XXXXXXXXX', 'XXXXXXXXX', '.XXXXXXX.', '..XXXXX..', '...XXX...', '....X....'],
  atk: ['.......XX', '......XXX', '.....XXX.', 'X...XXX..', 'XX.XXX...', '.XXXX....', '..XXX....', '.XX.XX...', 'XX...XX..'],
  def: ['XXXXXXXXX', 'XXXX.XXXX', 'XXXX.XXXX', 'XX.....XX', 'XXXX.XXXX', '.XXX.XXX.', '.XXXXXXX.', '..XXXXX..', '...XXX...'],
  vit: ['.........', 'XX..XX...', '.XX..XX..', '..XX..XX.', '...XX..XX', '..XX..XX.', '.XX..XX..', 'XX..XX...', '.........'],
  crit: ['...XXX...', '.XX.X.XX.', '.X..X..X.', 'X...X...X', 'XXXX.XXXX', 'X...X...X', '.X..X..X.', '.XX.X.XX.', '...XXX...'],
  degats: ['....X....', 'X...X...X', '.X.XXX.X.', '..XXXXX..', 'XXXXXXXXX', '..XXXXX..', '.X.XXX.X.', 'X...X...X', '....X....'],
  passif: ['..XXXXX..', '.XX...XX.', 'XX..X..XX', 'X..XXX..X', 'X.XXXXX.X', 'X..XXX..X', 'XX..X..XX', '.XX...XX.', '..XXXXX..'],
};
const icone = (nom) => `<svg class="px" viewBox="0 0 9 9" shape-rendering="crispEdges" aria-hidden="true"><path fill="currentColor" d="${DESSINS[nom].flatMap((l, y) => [...l].map((c, x) => (c === 'X' ? `M${x} ${y}h1v1h-1z` : ''))).join('')}"/></svg>`;
/** Les chiffres importants d'un texte de compétence, en couleur. */
const chiffres = (t) => t.replace(/[+-]?\d+(?:[.,]\d+)?\s?(?:%|tours?\b|coups?\b|fois\b)/g, '<b>$&</b>');
const jauge = (part) => `<i class="fi-j" style="--n:${Math.min(100, Math.round(part * 100))}%"></i>`;

/** Au niveau maximum : le bouton d'ascension, avec son prix et ce qui manque. '' si toutes les ascensions sont faites. */
function boutonAscension(r) {
  const a = ascension(r), manque = a?.prix.filter((x) => x.manque) ?? [];
  return a ? `<div class="fi-as"><button class="bt haut fort" data-a="ascension" data-n="${r.id}"${a.prete ? '' : ' disabled'}>Ascension<small>niveau max ${a.plafond} ▸ ${a.suivant}</small><small>${a.prix.map((x) => `<span>${ic(ECLATS[x.type].icone)} ${x.manque ? `${nb(x.avoir)} / ` : ''}${x.n}<span class="vh"> ${x.n > 1 ? ECLATS[x.type].nom : ECLATS[x.type].un}</span></span>`).join('')}</small></button>${manque.length ? `<p class="aide">Il te manque ${manque.map((x) => `${texteEclats({ type: x.type, n: x.manque })} (${ECLATS[x.type].ou})`).join(' et ')}.</p>` : ''}</div>` : '';
}
/** Les trois boutons de niveau d'un héros, avec le niveau atteint et le prix, ou son ascension s'il est au maximum. */
export function boutonsNiveau(p, r, action = 'monter') {
  const { gold } = db.joueur(), { level } = r;
  return level >= plafondDe(r) ? boutonAscension(r) : `<div class="fi-m">${[[1, '+1 niveau'], [5, '+5 niveaux'], ['max', 'Niveau max']].map(([k, nom]) => {
    const c = calculer(r, gold, k), ok = c.niveau > level;
    return `<button class="bt haut${k === 'max' ? ' fort' : ''}" data-a="${action}" data-n="${k}"${ok ? '' : ' disabled'}>${nom}${ok ? `<small>niv. ${c.niveau}</small><small>${or(c.cout)}</small>` : ''}</button>`;
  }).join('')}</div>`;
}

function panneauNiveau(p, r) {
  const j = db.joueur(), { level, stars } = r, plafond = plafondDe(r), auMax = level >= plafond, monter = boutonsNiveau(p, r);
  const aide = auMax
    ? (ascension(r) ? '' : 'Niveau maximum atteint.')
    : j.gold < coutNiveau(p.rarete, level) ? `Il te manque ${nb(coutNiveau(p.rarete, level) - j.gold)} Or pour le prochain niveau. Le coffre, le signal du jour et l’entraînement en donnent.` : '';
  return `<div class="fi-b fi-n"><div class="fi-l"><p class="niv">Niveau <b>${level}</b><span>/ ${plafond}</span></p><p class="fi-pu">Puissance <b>${nb(puissance(r))}</b></p></div>${jauge(level / plafond)}
<div class="ev"><span>Éveil +${eveil(stars)}</span>${Array.from({ length: ECO.etoilesMax - 1 }, (_, i) => `<i${i < eveil(stars) ? ' class="on"' : ''}></i>`).join('')}<span class="fi-ec" title="Éclats pour l’ascension">${Object.values(ECLATS).map((e) => `<b>${ic(e.icone)}${nb(j[e.champ])}<span class="vh">${e.nom}</span></b>`).join('')}</span></div>${monter}${aide ? `<p class="aide">${aide}</p>` : ''}</div>`;
}

/** nav : les liens vers la collection et les héros voisins. */
export function fiche(p, nav) {
  const r = db.perso(MOI, p.id), level = r?.level ?? 1, stars = r?.stars ?? 1, auMax = !r || level >= plafondDe(r);
  const s = statsDe({ def: p, level, stars, arme: r?.arme, modules: r?.modules }), n = r && !auMax ? statsDe({ def: p, level: level + 1, stars, arme: r.arme, modules: r.modules }) : s;
  // Les jauges comparent au meilleur héros du même niveau et du même éveil, sans équipement
  const tous = PERSONNAGES.map((x) => statsDe({ def: x, level, stars })), haut = (k) => Math.max(...tous.map((x) => x[k]));
  const stat = (dessin, nom, k, suffixe = '', max = haut(k)) => `<div class="s-${k}"><dt>${icone(dessin)}${nom}</dt><dd>${nb(s[k])}${suffixe}${n[k] > s[k] ? `<small>▸ ${nb(n[k])}</small>` : ''}</dd>${jauge(s[k] / max)}</div>`;
  const comp = (type, dessin, c, titre, texte, requis, bonus) => `<article class="fi-c ${c}"><header><span>${icone(dessin)}</span><div><small>${type}</small><h3>${titre}</h3></div></header><p>${chiffres(texte)}.</p>${bonus ? `<p class="bonus${stars >= requis ? ' on' : ''}"><b>Éveil +${eveil(requis)}</b><span>${bonus}</span></p>` : ''}</article>`;
  const nom = court(p.nom), suite = p.nom.slice(nom.length).replace(/^,?\s*/, ''), { favori, favoris } = db.joueur(), fav = favori === p.id, aime = favoris.includes(p.id), [a, b, c] = VERRE[p.element];
  return `<div class="fiche${r ? '' : ' non'}" style="--el:${a};--el2:${b};--el3:${c}"><div class="fi-f" aria-hidden="true"><img src="${imageScene(LIEUX[p.element], innerWidth >= 700)}" alt=""></div><div class="in">${nav}
<section class="hero k${p.rarete}${r ? '' : ' non'}"><div class="fen"><div class="rayons"></div>${vitrail(p, `src="${grande(p.id)}"`, { eteint: !r })}</div>
<div class="inf"><div class="fi-t"><div><h2>${nom}</h2>${suite ? `<p class="fi-ep">${suite[0].toUpperCase()}${suite.slice(1)}</p>` : ''}</div>${r ? `<div class="fi-fs"><button class="fi-fav" data-a="favoris" aria-pressed="${aime}"><span aria-hidden="true">${aime ? '★' : '☆'}</span>${aime ? 'En favori' : 'Mettre en favori'}</button><button class="fi-fav" data-a="favori" aria-pressed="${fav}">${ic('i-accueil')}${fav ? 'Sur l’accueil' : 'Mettre sur l’accueil'}</button></div>` : ''}</div>
<ul class="bad"><li class="${p.rarete}">${p.rarete}</li><li><img class="ic" src="../icones/el_${p.element}.png" alt="">${ELEMENTS[p.element].nom}</li><li><img class="ic" src="../icones/ro_${p.role}.png" alt="">${ROLES[p.role].nom}</li></ul>
${r ? panneauNiveau(p, r) : '<div class="fi-b"><p>Tu n’as pas encore ce héros. Ses statistiques sont celles du niveau 1.</p><a class="bt fort" href="#invocation">Aller invoquer</a></div>'}
<dl class="fi-b fi-s">${stat('pv', 'PV', 'pv')}${stat('atk', 'ATK', 'atk')}${stat('def', 'DEF', 'def')}${stat('vit', 'Vitesse', 'vit')}${stat('crit', 'Taux critique', 'crit', ' %', 100)}${stat('degats', 'Dégâts critiques', 'critDmg', ' %', 300)}</dl></div></section>
${r ? `<h3 class="fi-h">Équipement</h3><section class="fi-b fi-eq inf">${bandeArme(r)}${bandeModules(r)}</section>` : ''}
<h3 class="fi-h">Compétences</h3><section class="fi-cs">${comp('Attaque de base', 'atk', 'c-bas', 'Attaque', p.basique)}${comp('Capacité', 'degats', 'c-act', p.active.nom, p.active.texte, 5, p.active.texte5)}${comp('Passif', 'passif', 'c-pas', p.passive.nom, p.passive.texte, 3, p.passive.texte3)}</section>
<section class="fi-b fi-co"><h3>Comment le jouer</h3><p>${INFOS[p.id].conseil}</p><a href="../#${p.id}">Ses meilleures équipes dans le guide</a></section></div></div>`;
}
