// Copie de src/jeu/modules.js du bot, faite par « npm run web » : ne pas modifier ici.
// Modules : équipement gagné dans la Zone Exclusive (jeu web). 4 emplacements par héros, en plus de l'arme.
// Un module : { set, place (0 à 3), rarete, niveau (0 à 15), principale (stat), secondaires: [{ stat, v }] }.
// Les stats s'ajoutent dans statsDe (battle.js) ; les effets à 4 pièces sont dans battle.js (cherche « sets4 »).
// Pur : pas de sauvegarde ici (le jeu web range les modules dans sa propre sauvegarde).

/** Stats possibles. pct : en % des stats de base ; sinon en points (taux critique, dégâts critiques). */
export const STATS_MODULE = {
  pv: { nom: 'PV', pct: true }, atk: { nom: 'ATK', pct: true }, def: { nom: 'DEF', pct: true },
  vit: { nom: 'VIT', pct: true }, crit: { nom: 'Taux crit.', pct: false }, critDmg: { nom: 'Dégâts crit.', pct: false },
};
/** Emplacements : I et II ont toujours la même stat principale ; III et IV en tirent une. */
export const PLACES = [
  { nom: 'I', principales: ['pv'] },
  { nom: 'II', principales: ['atk'] },
  { nom: 'III', principales: ['pv', 'atk', 'def', 'vit', 'crit', 'critDmg'] },
  { nom: 'IV', principales: ['pv', 'atk', 'def', 'vit', 'crit', 'critDmg'] },
];
export const NIVEAU_MODULE_MAX = 15;
/** Poids des stats de tous les modules. Les sauvegardes gardent les tirages d'avant ce facteur : le changer s'applique aussi aux modules déjà gagnés. */
export const FORCE_MODULE = 1.5;
/** Stat principale à +0 et à +15 (rareté SSR) ; R et SR en valent une part. */
const PRINCIPALE = { pv: [5, 20], atk: [5, 20], def: [6, 24], vit: [1.5, 6], crit: [3, 12], critDmg: [5, 20] };
/** Stat secondaire : un tirage vaut entre ces deux valeurs (tirages à la création, puis un de plus à +5, +10 et +15). */
const SECONDAIRE = { pv: [2, 4], atk: [2, 4], def: [3, 5], vit: [1, 2], crit: [1, 3], critDmg: [2, 4] };
export const RARETES_MODULE = { R: { part: 0.6, secondaires: 1 }, SR: { part: 0.8, secondaires: 2 }, SSR: { part: 1, secondaires: 3 } };

/** Sets : deux par boss de la Zone (une victoire donne l'un ou l'autre, une chance sur deux). deux : bonus de stats à 2 pièces ; quatre : effet à 4 pièces (texte, appliqué en combat). */
export const SETS = {
  basalte: { nom: 'Basalte', boss: 'golgoth', couleur: '#ff7a1a', deux: { def: 22 }, texte2: '+22 % DEF', texte4: 'Commence le combat avec un bouclier de 15 % de ses PV max' },
  voile: { nom: 'Voile', boss: 'nyxara', couleur: '#b25aff', deux: { atk: 18 }, texte2: '+18 % ATK', texte4: '+6 % de dégâts par malus sur la cible (+24 % au plus)' },
  abysses: { nom: 'Abysses', boss: 'thalassa', couleur: '#3fb8e8', deux: { pv: 22 }, texte2: '+22 % PV', texte4: 'Les soins et boucliers qu\'il donne sont augmentés de 20 %' },
  ronces: { nom: 'Ronces', boss: 'sylvaran', couleur: '#5fc95a', deux: { def: 18 }, texte2: '+18 % DEF', texte4: 'Renvoie 12 % des dégâts directs reçus à l\'attaquant' },
  zenith: { nom: 'Zénith', boss: 'aurea', couleur: '#ffd36a', deux: { crit: 15 }, texte2: '+15 de taux critique', texte4: '+30 de dégâts critiques' },
  magma: { nom: 'Magma', boss: 'golgoth', couleur: '#ff4a4a', deux: { atk: 18 }, texte2: '+18 % ATK', texte4: 'Sa capacité inflige +20 % de dégâts' },
  eclipse: { nom: 'Éclipse', boss: 'nyxara', couleur: '#8f8cff', deux: { vit: 9 }, texte2: '+9 % VIT', texte4: 'Après sa capacité, chaque ennemi qui a un malus recule de 10 % sur sa jauge de tour (sans effet sur les boss)' },
  courant: { nom: 'Courant', boss: 'thalassa', couleur: '#3fe0b8', deux: { vit: 9 }, texte2: '+9 % VIT', texte4: 'Après sa capacité, sa jauge de tour avance de 25 %' },
  seve: { nom: 'Sève', boss: 'sylvaran', couleur: '#c3dc3c', deux: { pv: 22 }, texte2: '+22 % PV', texte4: 'Récupère 5 % de ses PV max au début de chacun de ses tours' },
  sentence: { nom: 'Sentence', boss: 'aurea', couleur: '#f1ecff', deux: { critDmg: 30 }, texte2: '+30 de dégâts critiques', texte4: '+25 % de dégâts contre les cibles sous 40 % de PV' },
};
export const setsDuBoss = (id) => Object.keys(SETS).filter((k) => SETS[k].boss === id);

const arrondi = (v) => Math.round(v * 10) / 10;
/** Valeur de la stat principale d'un module. */
export const valeurPrincipale = (m) => { const [a, b] = PRINCIPALE[m.principale]; return arrondi((a + ((b - a) * m.niveau) / NIVEAU_MODULE_MAX) * RARETES_MODULE[m.rarete].part * FORCE_MODULE); };
/** Valeur d'une stat secondaire { stat, v }. */
export const valeurSecondaire = (s) => arrondi(s.v * FORCE_MODULE);
const tirage = (stat, rng) => { const [a, b] = SECONDAIRE[stat]; return arrondi(a + (b - a) * rng()); };

/** Nouveau module (niveau 0). place : 0 à 3, ou tirée au hasard. */
export function tirerModule(set, rarete, rng, place = Math.floor(rng() * 4)) {
  const l = PLACES[place].principales, principale = l[Math.floor(rng() * l.length)];
  const libres = Object.keys(STATS_MODULE).filter((s) => s !== principale), secondaires = [];
  for (let i = 0; i < RARETES_MODULE[rarete].secondaires; i++) { const s = libres.splice(Math.floor(rng() * libres.length), 1)[0]; secondaires.push({ stat: s, v: tirage(s, rng) }); }
  return { set, place, rarete, niveau: 0, principale, secondaires };
}
/** Un niveau de plus. À +5, +10 et +15, une stat secondaire au hasard gagne un tirage. Renvoie la stat renforcée, ou null. */
export function monterModule(m, rng) {
  if (m.niveau >= NIVEAU_MODULE_MAX) return null;
  m.niveau++;
  if (m.niveau % 5) return null;
  const s = m.secondaires[Math.floor(rng() * m.secondaires.length)];
  s.v = arrondi(s.v + tirage(s.stat, rng));
  return s.stat;
}
/** Or pour passer du niveau n à n+1. */
const COUT = { R: 150, SR: 300, SSR: 600 };
export const coutModule = (m) => Math.round(COUT[m.rarete] * (1 + 0.25 * m.niveau));
/** Or rendu au recyclage : une base selon la rareté, plus la moitié de l'Or dépensé pour le monter. */
const RECYCLAGE = { R: 300, SR: 900, SSR: 2500 };
export function valeurRecyclage(m) { let t = 0; for (let n = 0; n < m.niveau; n++) t += coutModule({ ...m, niveau: n }); return RECYCLAGE[m.rarete] + Math.round(t / 2); }

/** Toutes les stats d'un module : { pv: 20, crit: 3.4, … }. */
export function statsModule(m) {
  const r = { [m.principale]: valeurPrincipale(m) };
  for (const s of m.secondaires) r[s.stat] = arrondi((r[s.stat] ?? 0) + valeurSecondaire(s));
  return r;
}
/** Sets portés : { basalte: 2, … } (nombre de pièces). */
export const piecesDe = (modules) => (modules ?? []).reduce((o, m) => ({ ...o, [m.set]: (o[m.set] ?? 0) + 1 }), {});
/**
 * Bonus de modules portés, prêts pour statsDe : { pv, atk, def, vit } en %, { crit, critDmg } en points, sets4 : sets à 4 pièces.
 * Les bonus de set à 2 pièces s'ajoutent (deux sets différents à 2 pièces chacun : les deux bonus).
 */
export function bonusModules(modules) {
  const b = { pv: 0, atk: 0, def: 0, vit: 0, crit: 0, critDmg: 0, sets4: [] };
  if (!modules?.length) return b;
  for (const m of modules) for (const [k, v] of Object.entries(statsModule(m))) b[k] += v;
  for (const [set, n] of Object.entries(piecesDe(modules))) {
    if (n >= 2) for (const [k, v] of Object.entries(SETS[set].deux)) b[k] += v;
    if (n >= 4) { b.sets4.push(set); if (set === 'zenith') b.critDmg += 30; }
  }
  return b;
}

// ── Modules attendus : ceux d'un joueur qui farme la Zone au bon niveau. Les adversaires les portent, pour que la difficulté suive.
/** Stats principales de III et IV, puis ordre des secondaires, selon le rôle (boss : ATK et PV). */
const TYPES = {
  dps: [['crit', 'critDmg'], ['atk', 'critDmg', 'crit', 'vit', 'pv', 'def']], debuffer: [['vit', 'atk'], ['vit', 'atk', 'pv', 'crit', 'def', 'critDmg']],
  juge: [['def', 'crit'], ['def', 'crit', 'critDmg', 'vit', 'pv', 'atk']],
  controller: [['vit', 'pv'], ['vit', 'pv', 'def', 'atk', 'crit', 'critDmg']], support: [['vit', 'pv'], ['vit', 'pv', 'def', 'atk', 'crit', 'critDmg']],
  healer: [['pv', 'vit'], ['pv', 'vit', 'def', 'atk', 'crit', 'critDmg']], boss: [['atk', 'pv'], ['pv', 'atk', 'def', 'critDmg', 'crit', 'vit']],
};
/**
 * 4 modules « moyens » d'une rareté et d'un niveau pour un rôle : stats secondaires au milieu de leur fourchette, hausses de +5/+10/+15 réparties.
 * Les 4 sets sont différents : aucun bonus de set (les adversaires gagnent des stats, pas d'effets en plus).
 */
export function modulesAttendus({ rarete, niveau }, role) {
  const [principales, ordre] = TYPES[role] ?? TYPES.boss, sets = ['basalte', 'voile', 'abysses', 'ronces'];
  return ['pv', 'atk', ...principales].map((principale, place) => {
    const stats = ordre.filter((s) => s !== principale).slice(0, RARETES_MODULE[rarete].secondaires), moy = (s) => (SECONDAIRE[s][0] + SECONDAIRE[s][1]) / 2;
    const tirages = stats.map(() => 1);
    for (let i = 0; i < Math.floor(niveau / 5); i++) tirages[i % tirages.length]++;
    return { set: sets[place], place, rarete, niveau, principale, secondaires: stats.map((stat, i) => ({ stat, v: arrondi(moy(stat) * tirages[i]) })) };
  });
}
/** « modules SR +10 » */
export const texteAttendus = (m) => (m ? `modules ${m.rarete} +${m.niveau}` : '');

/** Vrai si m est un module bien formé (sauvegarde ou combat enregistré). */
export function moduleValide(m) {
  if (!m || typeof m !== 'object' || !SETS[m.set] || !RARETES_MODULE[m.rarete] || !Number.isInteger(m.place) || m.place < 0 || m.place > 3) return false;
  if (!Number.isInteger(m.niveau) || m.niveau < 0 || m.niveau > NIVEAU_MODULE_MAX || !PLACES[m.place].principales.includes(m.principale)) return false;
  if (!Array.isArray(m.secondaires) || m.secondaires.length !== RARETES_MODULE[m.rarete].secondaires) return false;
  const vus = new Set([m.principale]);
  return m.secondaires.every((s) => s && STATS_MODULE[s.stat] && !vus.has(s.stat) && vus.add(s.stat) && typeof s.v === 'number' && s.v > 0 && s.v <= SECONDAIRE[s.stat][1] * 4);
}
/** Copie réduite aux champs utiles en combat. */
export const pourCombatModule = ({ set, place, rarete, niveau, principale, secondaires }) => ({ set, place, rarete, niveau, principale, secondaires: secondaires.map(({ stat, v }) => ({ stat, v })) });

/** Rôle d'un personnage pour ses modules : celui de sa classe, sauf Roderic, qui frappe avec sa DEF. */
export const roleModules = (p) => (p.id === 'roderic' ? 'juge' : p.role);

/** Poids des stats selon le rôle, pour l'équipement automatique (1 point de stat principale à +15 SSR ≈ son poids). */
const POIDS = {
  dps: { atk: 3, crit: 3, critDmg: 2, vit: 2, pv: 0.8, def: 0.5 },
  debuffer: { atk: 2.2, vit: 3, crit: 1.5, critDmg: 1, pv: 1.2, def: 0.8 },
  juge: { def: 3.5, crit: 2, critDmg: 1.3, vit: 2, pv: 1.5, atk: 0 }, // Roderic : ses coups suivent sa DEF, l'ATK ne lui sert à rien
  controller: { vit: 3, pv: 1.8, def: 1.6, atk: 1.5, crit: 0.8, critDmg: 0.6 },
  support: { vit: 3.5, pv: 2, def: 1.6, atk: 0.8, crit: 0.4, critDmg: 0.3 },
  healer: { pv: 2.5, def: 1.8, vit: 2.5, atk: 1.2, crit: 0.4, critDmg: 0.3 },
};
/** Échelle des stats en points (un % de VIT ou un point de crit vaut plus qu'un % de PV). */
const ECHELLE = { pv: 1, atk: 1, def: 0.8, vit: 2.8, crit: 1.6, critDmg: 0.9 };
const poids = (role) => POIDS[role] ?? POIDS.dps;
export const scoreModule = (m, role) => Object.entries(statsModule(m)).reduce((t, [k, v]) => t + v * ECHELLE[k] * poids(role)[k], 0);
/** Valeur de l'effet à 4 pièces selon le rôle (calée sur des simulations : un set complet adapté vaut mieux que deux paires de VIT). */
const EFFET4 = {
  basalte: { autre: 18 }, voile: { dps: 36, debuffer: 75, autre: 8 }, abysses: { healer: 75, support: 25, autre: 4 }, ronces: { autre: 16 }, zenith: { dps: 54, debuffer: 27, autre: 12 },
  magma: { dps: 40, debuffer: 85, autre: 6 }, eclipse: { debuffer: 68, controller: 62, support: 60, autre: 6 }, courant: { support: 72, controller: 62, healer: 40, autre: 24 },
  seve: { controller: 24, autre: 14 }, sentence: { dps: 40, debuffer: 24, autre: 4 },
};
/** Valeur d'un bonus de set pour un rôle (pour comparer « 4 pièces du même set » et « les 4 meilleurs modules »). */
function scoreSets(modules, role) {
  let t = 0;
  for (const [set, n] of Object.entries(piecesDe(modules))) {
    if (n >= 2) for (const [k, v] of Object.entries(SETS[set].deux)) t += v * ECHELLE[k] * poids(role)[k];
    if (n >= 4) t += (EFFET4[set][role] ?? EFFET4[set].autre);
  }
  return t;
}
/**
 * Meilleurs modules pour un rôle, parmi ceux donnés (avec leur id) : un par emplacement.
 * Compare le meilleur module de chaque place, et les meilleurs avec 4 pièces (ou 2 + 2) d'un même set. Renvoie [id|null ×4].
 */
export function choisirModules(modules, role) {
  const parPlace = [0, 1, 2, 3].map((p) => modules.filter((m) => m.place === p).sort((a, b) => scoreModule(b, role) - scoreModule(a, role)));
  const score = (l) => l.filter(Boolean).reduce((t, m) => t + scoreModule(m, role), 0) + scoreSets(l.filter(Boolean), role);
  let meilleur = parPlace.map((l) => l[0] ?? null), s = score(meilleur);
  const sets = Object.keys(SETS);
  // 4 pièces d'un set, ou 2 places d'un set et 2 d'un autre (les places les plus fortes de chaque set d'abord)
  for (const a of sets) for (const b of sets) for (const masque of [[a, a, a, a], [a, a, b, b], [a, b, a, b], [a, b, b, a], [b, a, a, b], [b, a, b, a], [b, b, a, a]]) {
    const l = parPlace.map((l, p) => l.find((m) => m.set === masque[p]) ?? l[0] ?? null);
    const t = score(l);
    if (t > s) { s = t; meilleur = l; }
  }
  return meilleur.map((m) => m?.id ?? null);
}
