// Modules : l'onglet de la collection, la fiche d'un module, les 4 emplacements d'un héros et la carte d'un module gagné.
import * as db from './moteur/db.js';
import { ameliorerModule, recyclerModules, equiperModule, equiperAuto, reglerRecyclage } from './moteur/web.js';
import { SETS, PLACES, STATS_MODULE, NIVEAU_MODULE_MAX, valeurPrincipale, valeurSecondaire, coutModule, valeurRecyclage, scoreModule, roleModules, piecesDe } from './moteur/jeu/modules.js';
import { personnage } from './moteur/jeu/personnages.js';
import { boss } from './moteur/jeu/boss.js';
import { ORDRE_RARETES, ROLES } from './moteur/jeu/regles.js';
import { onglets } from './armes.js';
import { IMAGES_MODULES } from './moteur/jeu/infos.js';
import { son } from './sons.js';
import { COURT, valeur as pourcent, declarer, ouvrirAtelier, vueAtelier, rafraichir } from './atelier.js';
import { vitrail } from './decor.js';
import { MOI, nb, or, petite, court, toast, boite, ouvrirBoite, ANNULER } from './outils.js';

// Dessin de chaque emplacement : I (PV) un cœur-bouclier, II (ATK) une lame, III un prisme, IV un anneau. c : couleur du set.
const FORMES = [
  '<path class="c" d="M20 4 34 9V20Q34 30 20 37 6 30 6 20V9z"/><path class="m" d="M20 12 27 15V21Q27 26 20 30 13 26 13 21V15z"/>',
  '<path class="c" d="M28 3 37 3 37 12 16 33 7 24z"/><path class="m" d="M5 26 14 35 11 38 2 29z"/><path class="m" d="M30 7 33 10 17 26 14 23z"/>',
  '<path class="c" d="M20 3 36 20 20 37 4 20z"/><path class="m" d="M20 10 29 20 20 30 11 20z"/><path class="c" d="M20 15 24 20 20 25 16 20z"/>',
  '<circle class="c" cx="20" cy="22" r="14"/><circle class="m" cx="20" cy="22" r="8"/><path class="m" d="M14 3H26L23 9H17z"/>',
];
/** Image d'un module (jouer/modules/<set>-<place>.png), dans un cadre de sa rareté. Sans image : la forme de son emplacement, à la couleur de son set. */
export const imageModule = (m) => { const cle = `${m.set}-${m.place + 1}`, v = IMAGES_MODULES[cle]; return `<span class="ar-i mo-i k${m.rarete}" style="--set:${SETS[m.set].couleur}">${v ? `<img src="./modules/${cle}.png?v=${v}" width="256" height="256" alt="">` : `<svg viewBox="0 0 40 40" aria-hidden="true">${FORMES[m.place]}</svg>`}</span>`; };

const virgule = (v) => String(v).replace('.', ',');
/** « +12 % PV », « +4 % VIT », « +3,4 % Taux crit. » */
export const ligneStat = (stat, v) => `+${virgule(v)} % ${STATS_MODULE[stat].nom}`;
const nomModule = (m) => `${SETS[m.set].nom} ${PLACES[m.place].nom}`;
const rang = (m) => `${m.rarete} · +${m.niveau}`;
const porteur = (m) => { const r = m.perso && db.persoParId(m.perso); return r ? personnage(r.character_id) : null; };
/** Stat principale, en grand. */
const principale = (m) => `<span class="mo-main s-${m.principale}"><i>${COURT[m.principale]}</i><b>${pourcent(valeurPrincipale(m))}</b></span>`;
/** Stats secondaires, en pastilles colorées. */
const secondaires = (m) => `<span class="mo-subs">${m.secondaires.map((x) => `<span class="st-p s-${x.stat}"><i>${COURT[x.stat]}</i><b>${pourcent(valeurSecondaire(x))}</b></span>`).join('')}</span>`;
/** Image avec le niveau en pastille. */
const vignette = (m) => `<span class="mo-img">${imageModule(m)}<span class="mo-niv">+${m.niveau}</span></span>`;
const tete = (m, nom = nomModule(m)) => `<span class="mo-l1"><b>${nom}</b><span class="mo-rar">${m.rarete}</span></span>`;
const tri = (a, b) => ORDRE_RARETES.indexOf(a.rarete) - ORDRE_RARETES.indexOf(b.rarete) || b.niveau - a.niveau || a.place - b.place || a.set.localeCompare(b.set) || b.id - a.id;
const texteSet = (set) => `<b style="color:${SETS[set].couleur}">${SETS[set].nom}</b> (${court(boss(SETS[set].boss).nom)}) : 2 pièces ${SETS[set].texte2} ; 4 pièces : ${SETS[set].texte4}.`;

/** Carte d'un module (liste, choix pour un héros, butin). */
const carte = (m, attrs, fin = '') => `<button class="arm mo-c k${m.rarete}" ${attrs}>${vignette(m)}<span class="mo-d">${tete(m)}${principale(m)}${secondaires(m)}${fin}</span></button>`;

/** Carte d'un module gagné en Zone : { module, recycle }. */
export function carteModuleGagne(g) {
  const m = g.module;
  return `<div class="arm butin mo-c k${m.rarete}">${vignette(m)}<span class="mo-d">${tete(m, `Module ${nomModule(m)}`)}${principale(m)}${secondaires(m)}<em>${g.recycle ? `Recyclé d’office : +${or(g.recycle)}` : 'Rangé dans tes modules'}</em></span></div>`;
}

// ── Onglet Modules
const filtres = { set: '', place: '' };
export function ecranModules() {
  const tous = db.modules(), j = db.joueur();
  const l = tous.filter((m) => (!filtres.set || m.set === filtres.set) && (filtres.place === '' || m.place === Number(filtres.place))).sort(tri);
  const bouton = (cle, v, nom) => `<button class="diff${filtres[cle] === v ? ' on' : ''}" data-a="mod-filtre" data-n="${cle}:${v}" aria-pressed="${filtres[cle] === v}"><b>${nom}</b></button>`;
  const libresR = tous.filter((m) => !m.perso && m.rarete === 'R' && !m.niveau);
  const recyclage = [[null, 'Aucun'], ['R', 'Les R'], ['SR', 'Les R et SR']].map(([v, nom]) => `<button class="diff${j.recyclage === v ? ' on' : ''}" data-a="mod-auto" data-n="${v ?? ''}" aria-pressed="${j.recyclage === v}"><b>${nom}</b></button>`).join('');
  return `<div class="in">${onglets('modules')}<div class="tit"><div><h2>Modules</h2><p class="mut">${tous.length} sur ${db.MODULES_MAX} au plus. Chaque victoire récompensée de la Zone Exclusive en donne un, d’un des deux sets de son boss (une chance sur deux). Un héros en porte 4, un par emplacement.</p></div><a class="bt" href="#zone">Zone Exclusive</a></div>
<details class="mo-aide"><summary>Les sets et les emplacements</summary><ul class="regles">${Object.keys(SETS).map((s) => `<li>${texteSet(s)}</li>`).join('')}
<li>Emplacement I : toujours des PV. II : toujours de l’ATK. III et IV : une stat principale au hasard.</li><li>Un module se monte jusqu’à +${NIVEAU_MODULE_MAX} avec de l’Or. À +5, +10 et +15, une de ses stats secondaires au hasard grimpe.</li><li>R : 1 stat secondaire, SR : 2, SSR : 3.</li></ul></details>
<div class="mo-f"><div class="diffs" role="group" aria-label="Set">${bouton('set', '', 'Tous les sets')}${Object.keys(SETS).map((s) => bouton('set', s, SETS[s].nom)).join('')}</div>
<div class="diffs" role="group" aria-label="Emplacement">${bouton('place', '', 'Tous')}${PLACES.map((p, i) => bouton('place', String(i), p.nom)).join('')}</div>
<div class="mo-r"><span class="mut">Recyclage automatique des nouveaux modules :</span><div class="diffs" role="group" aria-label="Recyclage automatique">${recyclage}</div>${libresR.length ? `<button class="bt" data-a="mod-recycler-r">Recycler ${libresR.length} R libre${libresR.length > 1 ? 's' : ''} (+${or(libresR.reduce((t, m) => t + valeurRecyclage(m), 0))})</button>` : ''}</div></div>
${tous.length ? '' : '<p style="margin:14px 0">Tu n’as pas encore de module. Bats un boss de la Zone Exclusive pour gagner ton premier.</p>'}
<ul class="arms">${l.map((m) => { const p = porteur(m); return `<li>${carte(m, `data-a="mod-voir" data-n="${m.id}"`, p ? `<em>Porté par ${court(p.nom)}</em>` : '')}</li>`; }).join('')}</ul>${tous.length && !l.length ? '<p>Aucun module ne correspond. Enlève un filtre.</p>' : ''}</div>`;
}

// ── Fiche d'un héros : ses 4 emplacements et ses sets
export function bandeModules(r) {
  const ms = db.modules().filter((m) => m.perso === r.id), pieces = piecesDe(ms);
  const sets = Object.entries(pieces).filter(([, n]) => n >= 2).map(([s, n]) => `<li><b style="color:${SETS[s].couleur}">${SETS[s].nom} ${n >= 4 ? '4' : '2'} pièces</b> : ${SETS[s].texte2}${n >= 4 ? `, ${SETS[s].texte4.charAt(0).toLowerCase()}${SETS[s].texte4.slice(1)}` : ''}</li>`).join('');
  const places = PLACES.map((p, i) => { const m = ms.find((x) => x.place === i); return `<button class="mo-p" data-a="mod-place" data-n="${r.id}:${i}" aria-label="Emplacement ${p.nom} : ${m ? `${nomModule(m)}, ${rang(m)}` : 'vide'}">${m ? imageModule(m) : '<span class="ar-i vide">+</span>'}<small>${m ? `${p.nom} · +${m.niveau}` : p.nom}</small></button>`; }).join('');
  const libres = db.modules().some((m) => !m.perso || m.perso === r.id);
  return `<div class="mo-h"><div class="mo-ps">${places}</div><div class="mo-t"><b>Modules</b>${sets ? `<ul>${sets}</ul>` : `<span class="mut">${ms.length ? 'Aucun set actif : 2 modules d’un même set donnent un bonus.' : 'Gagnés dans la Zone Exclusive.'}</span>`}${libres ? `<button class="lien" data-a="mod-auto-heros" data-n="${r.id}">Équipement automatique</button>` : ''}</div></div>`;
}

/** Les 4 emplacements d'un héros en petit, sous sa place dans l'équipe. */
export function puceModules(r) {
  const ms = db.modules().filter((m) => m.perso === r.id);
  return `<div class="mo-mini" role="group" aria-label="Modules de ${court(personnage(r.character_id).nom)}">${PLACES.map((p, i) => { const m = ms.find((x) => x.place === i); return `<button data-a="mod-place" data-n="${r.id}:${i}" aria-label="Emplacement ${p.nom} : ${m ? `${nomModule(m)}, ${rang(m)}` : 'vide'}" title="${m ? `${nomModule(m)} · ${rang(m)}` : `Emplacement ${p.nom} : vide`}">${m ? imageModule(m) : `<span class="ar-i vide">${p.nom}</span>`}</button>`; }).join('')}</div>`;
}

// ── Atelier : fiche d'un module, choix pour un héros, amélioration (atelier.js)
/** Le héros r avec le module m à la place du sien. */
const avecModule = (r, m) => ({ ...r, modules: [...(r.modules ?? []).filter((x) => x.place !== m.place), m] });
const setsActifs = (l) => Object.entries(piecesDe(l)).flatMap(([s, n]) => [...(n >= 2 ? [`${SETS[s].nom} 2 pièces`] : []), ...(n >= 4 ? [`${SETS[s].nom} 4 pièces`] : [])]);
declarer('module', {
  e: '', donner: 'mod-donner',
  lire: (id) => db.moduleParId(id),
  rarete: (m) => m.rarete,
  /** Les modules libres et ceux du héros d'abord, les meilleurs pour sa classe en tête. */
  liste(v) {
    const role = roleModules(personnage(db.persoParId(v.perso).character_id)), sien = (m) => m.perso === v.perso, autre = (m) => m.perso !== null && !sien(m);
    return db.modules().filter((m) => m.place === v.place && (!v.set || m.set === v.set)).sort((a, b) => sien(b) - sien(a) || autre(a) - autre(b) || scoreModule(b, role) - scoreModule(a, role));
  },
  portee: (v) => db.modules().find((m) => m.perso === v.perso && m.place === v.place) ?? null,
  avec: avecModule,
  perdu(r, m, ancien) {
    const apres = setsActifs(avecModule(r, m).modules), perte = setsActifs(r.modules).filter((s) => !apres.includes(s));
    return `À la place de ${nomModule(ancien)} +${ancien.niveau}.${perte.length ? ` <b class="at-perte">Tu perds le bonus ${perte.join(' et ')}.</b>` : ''}`;
  },
  titre: (v, p, m) => (p ? `Modules de ${court(p.nom)}` : `Module ${nomModule(m)}`),
  places(v) {
    const ms = db.modules().filter((m) => m.perso === v.perso);
    return `<div class="at-ps" role="group" aria-label="Emplacements">${PLACES.map((p, i) => { const m = ms.find((x) => x.place === i); return `<button data-a="at-place" data-n="${i}" aria-pressed="${v.place === i}" aria-label="Emplacement ${p.nom} : ${m ? `${nomModule(m)}, ${rang(m)}` : 'vide'}">${m ? imageModule(m) : '<span class="ar-i vide">+</span>'}<span>${p.nom}<small>${m ? `+${m.niveau}` : 'vide'}</small></span></button>`; }).join('')}</div>`;
  },
  entete: (v) => `<div class="at-t1"><p>Emplacement ${PLACES[v.place].nom} <small>les meilleurs pour un ${ROLES[personnage(db.persoParId(v.perso).character_id).role].nom} d’abord</small></p><select name="at-set" aria-label="Set"><option value="">Tous les sets</option>${Object.keys(SETS).map((s) => `<option value="${s}"${v.set === s ? ' selected' : ''}>${SETS[s].nom}</option>`).join('')}</select><button class="lien" data-a="mod-auto-heros" data-n="${v.perso}">Tout équiper automatiquement</button></div>`,
  vide: (v) => (v.set ? `Aucun module ${SETS[v.set].nom} pour cet emplacement.` : `Aucun module pour l’emplacement ${PLACES[v.place].nom}. La Zone Exclusive en donne à chaque victoire récompensée.`),
  tuile: (m) => `${vignette(m)}<span class="at-x1"><b class="at-s s-${m.principale}">${COURT[m.principale]} ${pourcent(valeurPrincipale(m))}</b>${m.secondaires.map((x) => `<span class="at-s2 s-${x.stat}">${COURT[x.stat]} ${pourcent(valeurSecondaire(x))}</span>`).join('')}</span>`,
  fiche: (m, etat) => `<div class="at-h">${vignette(m)}<div>${tete(m)}${etat}</div></div>${principale(m)}${secondaires(m)}`,
  suite(m, r) {
    const n = r ? piecesDe(avecModule(r, m).modules)[m.set] : 0, S = SETS[m.set];
    return `<h4 style="color:${S.couleur}">Set ${S.nom}${r ? ` <small>${n} sur 4</small>` : ''}</h4><p class="at-set${n >= 2 ? ' on' : ''}"><b>2 pièces</b> ${S.texte2}</p><p class="at-set${n >= 4 ? ' on' : ''}"><b>4 pièces</b> ${S.texte4}</p>`;
  },
  rang: (n) => `+${n}`,
  plafond: () => NIVEAU_MODULE_MAX,
  etape: (m) => Math.min(NIVEAU_MODULE_MAX, (Math.floor(m.niveau / 5) + 1) * 5),
  cout: (m, n) => { let t = 0; for (let i = m.niveau; i < n; i++) t += coutModule({ ...m, niveau: i }); return t; },
  gains: (m, n) => [{ stat: m.principale, avant: valeurPrincipale(m), apres: valeurPrincipale({ ...m, niveau: n }) }],
  note(m, n) {
    if (m.niveau >= NIVEAU_MODULE_MAX) return `Ce module est au maximum, +${NIVEAU_MODULE_MAX}.`;
    const hausses = Math.floor(n / 5) - Math.floor(m.niveau / 5);
    return hausses ? `En plus, une stat secondaire au hasard grimpe${hausses > 1 ? `, ${hausses} fois` : ''}.` : `À +${(Math.floor(m.niveau / 5) + 1) * 5}, une stat secondaire au hasard grimpera aussi.`;
  },
  monter(id, jusqua) {
    const hausses = [];
    let fait = 0;
    while (db.moduleParId(id).niveau < jusqua) { const r = ameliorerModule(id); if (!r) break; fait++; if (r.stat) hausses.push(STATS_MODULE[r.stat].nom); }
    return fait ? `+${db.moduleParId(id).niveau} atteint !${hausses.length ? ` ${hausses.join(', ')} ${hausses.length > 1 ? 'grimpent' : 'grimpe'} aussi.` : ''}` : null;
  },
  equiper: (id, perso) => equiperModule(id, perso),
  plus: (m) => `<button class="bt" data-a="mod-recycler" data-n="${m.id}">Recycler<small>+${or(valeurRecyclage(m))}</small></button>`,
});

export const ACTIONS_MODULES = {
  'mod-filtre'(b) { const [cle, v] = b.dataset.n.split(':'); filtres[cle] = v; },
  'mod-auto'(b) { reglerRecyclage(b.dataset.n || null); toast(b.dataset.n ? `Les nouveaux modules ${b.dataset.n === 'R' ? 'R' : 'R et SR'} seront recyclés en Or.` : 'Tous les nouveaux modules seront gardés.'); },
  'mod-recycler-r'() {
    const l = db.modules().filter((m) => !m.perso && m.rarete === 'R' && !m.niveau);
    ouvrirBoite('Recycler les modules R libres ?', `<p>${l.length} module${l.length > 1 ? 's' : ''} R au niveau +0, portés par personne, contre ${or(l.reduce((t, m) => t + valeurRecyclage(m), 0))}.</p>`, `${ANNULER}<button class="bt fort" data-a="mod-recycler-r-ok">Recycler</button>`);
  },
  'mod-recycler-r-ok'() { const or_ = recyclerModules(db.modules().filter((m) => !m.perso && m.rarete === 'R' && !m.niveau).map((m) => m.id)); boite.close(); son('gain'); toast(`+${nb(or_)} Or.`); },
  'mod-voir': (b) => ouvrirAtelier({ genre: 'module', choix: Number(b.dataset.n) }),
  'mod-recycler'(b) {
    const m = db.moduleParId(Number(b.dataset.n)), p = porteur(m);
    ouvrirBoite('Recycler ce module ?', `<p>${nomModule(m)} ${rang(m)}${p ? `, porté par ${court(p.nom)},` : ''} sera détruit contre ${or(valeurRecyclage(m))}.</p>`, `<button class="bt" data-a="mod-voir" data-n="${m.id}">Annuler</button><button class="bt fort" data-a="mod-recycler-ok" data-n="${m.id}">Recycler</button>`);
  },
  'mod-recycler-ok'(b) { const n = recyclerModules([Number(b.dataset.n)]); boite.close(); son('gain'); toast(`Module recyclé : +${nb(n)} Or.`); },
  /** Depuis un module : choisir qui le porte. */
  'mod-donner'(b) {
    const m = db.moduleParId(Number(b.dataset.n));
    const deja = new Map(db.modules().filter((x) => x.perso && x.place === m.place).map((x) => [x.perso, x]));
    const l = db.persos(MOI).map((r) => ({ r, p: personnage(r.character_id) })).sort((x, y) => scoreModule(m, roleModules(y.p)) - scoreModule(m, roleModules(x.p)) || y.r.level - x.r.level);
    ouvrirBoite(`${nomModule(m)} : pour qui ?`, `<p class="mut">D’abord ceux à qui ses stats vont le mieux. Si le héros a déjà un module ${PLACES[m.place].nom}, il est remplacé.</p><ul class="gr">${l.map(({ r, p }) => `<li><button class="k${p.rarete}" data-a="mod-porter" data-n="${m.id}" data-p="${r.id}"${m.perso === r.id ? ' aria-pressed="true"' : ''}>${vitrail(p, `src="${petite(p.id)}"`, { format: 'b' })}<b>${court(p.nom)}</b><span>${ROLES[p.role].nom}</span><span>niv. ${r.level}</span>${deja.has(r.id) ? `<em>${nomModule(deja.get(r.id))} +${deja.get(r.id).niveau}</em>` : ''}</button></li>`).join('')}</ul>`, `<button class="bt" data-a="mod-voir" data-n="${m.id}">Retour</button>`);
  },
  'mod-porter'(b) {
    const m = db.moduleParId(Number(b.dataset.n)), p = personnage(db.persoParId(Number(b.dataset.p)).character_id);
    if (!equiperModule(m.id, Number(b.dataset.p))) return;
    boite.close(); son('lame'); toast(`${court(p.nom)} porte maintenant ${nomModule(m)}.`);
  },
  'mod-place'(b) { const [r, place] = b.dataset.n.split(':').map(Number); ouvrirAtelier({ genre: 'module', perso: r, place }); },
  'mod-auto-heros'(b) {
    const r = db.persoParId(Number(b.dataset.n)), n = equiperAuto(r.id);
    const texte = n ? `${court(personnage(r.character_id).nom)} porte ${n} module${n > 1 ? 's' : ''} choisi${n > 1 ? 's' : ''} pour sa classe.` : 'Aucun module libre pour lui.';
    son('lame');
    if (boite.open && vueAtelier()) rafraichir(texte); else toast(texte);
  },
};
