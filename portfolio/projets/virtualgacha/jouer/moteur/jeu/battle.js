// Copie de src/jeu/battle.js du bot, faite par « npm run web » : ne pas modifier ici.
// Moteur de combat : module pur, sans code Discord.
// combat(equipeA, equipeB, seed) → { gagnant, tours, journal, unites } : combat entièrement automatique.
// derouler(equipeA, equipeB, seed, true) : même combat, mais il s'arrête à chaque action du camp A pour demander un choix.
// Un combat manuel se rejoue à l'identique avec combat(equipeA, equipeB, seed, choix).
// Une équipe = 4 entrées { def, level, stars, arme } (def = personnage du catalogue ; arme = { id, niveau, stars }, facultative). La place ne sert qu'à l'affichage.
import { bonusArme, valeurArme } from './armes.js';
import { bonusModules } from './modules.js';

/**
 * Bonus et malus uniformisés : chaque effet n'a que deux niveaux, normal et fort (++).
 * Un héros n'en porte qu'un de chaque type : un effet fort remplace un normal, un effet de même niveau prolonge la durée.
 * Seules les brûlures et les saignements s'additionnent.
 */
export const NIVEAUX_EFFETS = { atkPlus: [0.2, 0.4], defPlus: [0.25, 0.5], vitPlus: [0.15, 0.3], critPlus: [20, 40], atkMoins: [0.15, 0.3], defMoins: [0.2, 0.4], lent: [0.15, 0.3], antisoin: [0.5, 0.5], fragile: [0.25, 0.25] };
/** Valeur d'un effet uniformisé : NV('defMoins') pour le niveau normal, NV('defMoins', 2) pour le niveau fort. */
export const NV = (type, n = 1) => NIVEAUX_EFFETS[type][n - 1];

export const REGLES = {
  energieMax: 100,
  energieDepart: 100,      // tout le monde commence avec sa capacité prête
  energieAction: 25,
  energieCoup: 10,
  avantage: 0.25,          // bonus / malus d'élément
  parNiveau: 0.03,         // +3 % de PV / ATK / DEF par niveau au-delà du 1er
  parNiveauWeb: 0.02,      // dans le jeu web, +2 % seulement : les modules y comptent plus (scripts/web.mjs met cette valeur à la place)
  jauge: 100,              // jauge de tour : elle monte selon la VIT ; pleine, le personnage joue et elle repart à 0
  vitNiveau: 0.005,        // +0,5 % de VIT par niveau au-delà du 1er…
  vitEveil: 0.02,          // …et +2 % par éveil
  soinsDebut: 25,          // à partir de ce tour, les soins baissent de 10 % par tour, puis plus personne n'est immortel (soinsDebut + 10)
  rampeDebut: 15,          // à partir de ce tour, les dégâts augmentent…
  rampeParTour: 0.1,       // …de 10 % par tour (cumulés)
  toursSecurite: 100,      // arrêt technique (ne devrait jamais servir)
  brulure: 0.3,            // brûlure : 30 % de l'ATK du lanceur par tour
  soins: 0.6,             // soins qui ne viennent pas de dégâts infligés : les textes donnent la valeur des combats rapides (REGLES_RAPIDES), ceux-ci durent plus longtemps
  fragileMax: 0.4,         // un ennemi ne subit jamais plus de +40 % de dégâts par ses malus…
  defMoinsMax: 0.5,        // …et ne perd jamais plus de 50 % de DEF…
  atkMoinsMax: 0.3,        // …ni plus de 30 % d'ATK (35 % avec l'éveil +4 de Morvaine, seule)
  degats: 1.6, // multiplicateur global des dégâts (règle la durée des combats)
};

/**
 * Version des valeurs de combat, enregistrée avec chaque combat. À augmenter dès qu'une stat, une capacité ou une règle change :
 * un combat d'une autre version ne peut plus être rejoué à l'identique (voir rejouable).
 */
export const EQUILIBRAGE = 1000 + 72;
/** Rangs de Style de Dorian, de D (0) à S (4). */
export const RANGS = 'DCBAS';
export const REGLES_COMMUNES = { equilibrage: EQUILIBRAGE };
export const rejouable = (regles) => regles?.equilibrage === EQUILIBRAGE;
/** Règles des combats joués à la main : plus courts (environ 23 actions du joueur au lieu de 41), avec autant de capacités. */
export const REGLES_RAPIDES = { ...REGLES_COMMUNES, degats: REGLES.degats * 1.75, soins: 1, energieAction: 38, energieCoup: 15 };

const FORT = { feu: 'nature', nature: 'eau', eau: 'feu' };
/** Nom avec la pastille du camp : 🔵 attaquant, 🔴 défenseur. */
/** Valeur selon les étoiles : 3★ renforce le passif, 5★ renforce la capacité active. */
const p3 = (u, base, fort) => (u.stars >= 3 ? fort : base);
const a5 = (u, base, fort) => (u.stars >= 5 ? fort : base);
const nomC = (u) => `${u.camp === 'A' ? '🔵' : '🔴'} ${u.nom}`;

/** Générateur pseudo-aléatoire déterministe (mulberry32). */
export function rngDe(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function multElement(a, b) {
  if (FORT[a] === b) return 1 + REGLES.avantage;
  if (FORT[b] === a) return 1 - REGLES.avantage;
  if ((a === 'lumiere' && b === 'ombre') || (a === 'ombre' && b === 'lumiere')) return 1 + REGLES.avantage;
  return 1;
}

/** Stats d'un exemplaire : PV, ATK et DEF +3 % par niveau au-delà du 1er et +10 % par étoile au-delà de la 1re ; VIT +0,5 % et +2 %. L'arme s'ajoute à la fin. */
export function statsDe({ def, level = 1, stars = 1, force = 1, arme = null, modules = null }) {
  // force : multiplicateur réservé aux équipes générées (entraînement, Tour).
  const m = (1 + REGLES.parNiveauWeb * (level - 1)) * (1 + 0.1 * (stars - 1)) * force;
  const s = def.stats;
  const r = { pv: Math.round(s.pv * m), atk: Math.round(s.atk * m), def: Math.round(s.def * m), vit: Math.round(s.vit * (1 + REGLES.vitNiveau * (level - 1)) * (1 + REGLES.vitEveil * (stars - 1))), crit: s.crit, critDmg: s.critDmg };
  if (arme) for (const [k, v] of Object.entries(bonusArme(arme))) r[k] = k === 'crit' ? r.crit + v : Math.round(r[k] * (1 + v / 100));
  // Modules (jeu web) : PV, ATK, DEF et VIT en % des stats ci-dessus ; taux et dégâts critiques en points. sets4 : sets portés à 4 pièces.
  if (modules?.length) {
    const b = bonusModules(modules);
    for (const k of ['pv', 'atk', 'def', 'vit']) r[k] = Math.round(r[k] * (1 + b[k] / 100));
    r.crit += b.crit; r.critDmg += b.critDmg; r.sets4 = b.sets4;
  }
  return r;
}

/**
 * Prochain à jouer : { u, dt }, dt = temps avant que sa jauge soit pleine. liste : { uid, jauge, vit, rang }.
 * rang, tiré au début du combat, départage ceux qui sont prêts en même temps.
 */
function suivant(liste) {
  let m = null, dt = Infinity;
  for (const u of liste) { const d = Math.max(0, (REGLES.jauge - u.jauge) / u.vit); if (!m || d < dt - 1e-9 || (d < dt + 1e-9 && u.rang < m.rang)) { m = u; dt = d; } }
  return { u: m, dt };
}
/** Les n prochains à jouer (uid), si personne ne change de vitesse d'ici là. unites : celles du combat ou d'une scène du film. */
export function prochains(unites, n) {
  const l = unites.filter((u) => u.pv > 0).map(({ uid, jauge, vit, rang }) => ({ uid, jauge, vit, rang })), ordre = [];
  while (l.length && ordre.length < n) { const { u, dt } = suivant(l); for (const x of l) x.jauge += dt * x.vit; u.jauge = 0; ordre.push(u.uid); }
  return ordre;
}

/** entree.reprise : { pv (part des PV max, 0 : K.O.), energie, cartes (Kobalt) }, laissés par la vague précédente (Arsenal du jeu web). Absent : PV et énergie de départ. */
function creerUnite(entree, camp, pos) {
  const s = statsDe(entree);
  return {
    uid: `${camp}${pos}`, camp, pos, def: entree.def, id: entree.def.id, nom: entree.def.nom,
    element: entree.def.element, role: entree.def.role, stars: entree.stars ?? 1, level: entree.level ?? 1,
    arme: entree.arme ? { ...entree.arme, v: valeurArme(entree.arme) } : null, base: s, // v : valeur de l'effet de l'arme
    reprise: entree.reprise ?? null, pvMax: s.pv, pv: entree.reprise?.pv === 0 ? 0 : s.pv, energie: 0, sets4: s.sets4 ?? [], // sets de modules portés à 4 pièces
    mods: { atk: 0, def: 0, vit: 0, crit: 0, critDmg: 0, contre: 0 }, // bonus permanents (passifs) ; contre : chances (0 à 1) de contre-attaquer, une fois entre deux de ses tours (stat cachée)
    effets: [], boucliers: [],
    jauge: 0, vit: s.vit, rang: 0, n: 0, // jauge de tour (0 à 100), VIT du moment, départage, nombre de tours déjà joués
    c: { solo: false, elan: 0, aContre: false, valka: 0, survie: true, sylve: false, phenix: true, pvPlus: 0, touche: false, cartes: entree.def.id === 'kobalt' ? entree.reprise?.cartes ?? CARTES : 0, etourdi: 0, double: false, ombres: 0, dette: 0, dettePayee: -1, melodie: 0, maree: 0, songe: 0, trame: 0, lame: false, venin: 0, nuee: 0, faute: 0, proces: 0, serment: false, appel: 0, givre: 0, gel: false, glace: 0, degel: 0, peau: false, queues: 0, flux: 0, sauvegarde: 0, foyer: false, tourment: 0, faucon: 0, fin: false, carapace: false, brises: 0, vagues: 0, brisees: 0, sceau: null, sceauDeg: 0, sceaux: 0, brulait: false, cendres: 0, riposte: null, pression: 0, fracture: 0, defracture: 0, figee: 0, brisure: null, analyse: 0, posture: 0, voies: 0, harmonie: false, objet: null, objetSrc: null, livre: false, disc: null, grade: 0, conc: 0, ripJin: false, disciple: 0, maitre: null, medite: false, style: 0, crocs: 0, criniere: 0, phare: -1, coups: 0, ambre: true, ourse: 0, rage: 0, sang: 0, dragon: 0, envol: false, tambour: 0, plastron: 0, fauche: null }, // compteurs des passifs
    stats: { degats: 0, soins: 0, ko: 0, recus: 0 },
  };
}

/** Jin : Concentrations qu'il lui faut pour être en garde. */
const GARDE = 2;

/** Kobalt : nombre de cartes au départ. Chaque carte est une barre de vie complète. */
const CARTES = 4;

/** Capacités qui visent une seule cible (choisie par le joueur en combat manuel) ; les autres agissent seules. */
const CIBLE_ENNEMI = new Set(['brannoc', 'pique', 'ombrelin', 'aurel', 'bruyere', 'lucan', 'nox', 'garrak', 'kael', 'mareon', 'kaira', 'malrik', 'dragan', 'rielle', 'jin', 'varr', 'dorian', 'bastien', 'cendrelune', 'orsane']);
const CIBLE_ALLIE = new Set(['aube', 'tilleul', 'bramgar']);

// Aéline : Sire Bastien, son chevalier invoqué (5e unité de son camp, uid <camp>4). Ce n'est pas un personnage de la collection :
// pas de capacité, pas d'énergie utile. Absent (0 PV, c.absent) tant qu'elle ne l'a pas appelé, et quand elle tombe.
// Il est créé avec le combat (sa carte est prête dans l'arène), mais n'entre en jeu qu'à la première capacité d'Aéline.
export const GRADES_CHEVALIER = ['Écuyer', 'Chevalier', 'Paladin'];
/** Stats de Bastien selon son grade, en part de celles d'Aéline : Écuyer, Chevalier, Paladin. */
export const STATS_GRADE = [0.55, 0.75, 1.0];
export const BASTIEN = {
  id: 'bastien', nom: 'Sire Bastien, Chevalier-Lige', rarete: 'SSR', element: 'lumiere', role: 'controller', touches: [], ajust: {}, invoque: true,
  basique: 'Coup de taille : 100 % ATK à un ennemi. Paladin : touche aussi un 2e ennemi à 50 %',
  active: { nom: 'Lame du Serment', texte: '160 % ATK à un ennemi, bouclier de 15 % de ses PV max pour lui et Aéline pendant 2 tours, puis il provoque 1 tour' },
  passive: { nom: 'Serment du Lige', texte: 'Prend à la place d\'Aéline les coups sur une seule cible qui la visent. Chaque fois qu\'Aéline joue, il fait une attaque de base. Chaque attaque de base lui donne 1 Serment : +10 % ATK et DEF. 3 Serments au maximum, gardés tant qu\'il est debout. Seul l\'Appel aux armes d\'Aéline le fait monter de grade. Ses stats dépendent de son grade : Écuyer 55 % de celles d\'Aéline, Chevalier 75 % (il provoque à chaque Appel aux armes), Paladin 100 % (son attaque de base touche 2 ennemis). S\'il tombe, il garde son grade mais perd ses Serments' },
};
/** Chevalier d'Aéline, créé dès le début du combat, absent jusqu'à sa première capacité (éveil +4 : là dès le début). */
function creerChevalier(e, camp) {
  const b = creerUnite(e, camp, 4), r = b.base;
  Object.assign(b, { def: BASTIEN, id: 'bastien', nom: BASTIEN.nom, element: 'lumiere', role: 'controller', arme: null, sets4: [] });
  b.base = { ...r, pv: Math.round(r.pv * STATS_GRADE[0]), atk: Math.round(r.atk * STATS_GRADE[0]), def: Math.round(r.def * STATS_GRADE[0]) }; // Écuyer : 55 % des stats d'Aéline
  b.pvMax = b.base.pv; b.vit = b.base.vit;
  b.c.invoque = true; b.c.galon = 0; b.c.lige = 0;
  b.pv = 0; b.c.absent = true;
  return b;
}

/** Galons donnés par Aldric : à chacune de ses attaques de base, l'allié joue la sienne à cette puissance (dégâts et soins). */
export const PUISSANCE_GALON = [0, 0.2, 0.5, 1];
export const GRADES = ['Soldat', 'Caporal', 'Sergent', 'Capitaine'];
/** Discipline de fer (Aldric) : part de ses stats donnée à chaque allié, selon sa rareté. */
export const DISCIPLINE = { R: 0.6, SR: 0.6, SSR: 0.02 };
/** Bonus de l'allié a pour la stat k (pv, atk ou def), en part de sa propre stat. */
const discipline = (al, a, k) => DISCIPLINE[a.def.rarete] * al.base[k] / a.base[k];
// Bramgar : objets donnés pour tout le combat : [nom, valeur]. c.objet = type, un seul par allié ; c.livre : tous les alliés en ont un.
export const OBJETS = { arme: ['Arme', 25], trousse: ['Trousse de soin', 10], jetpack: ['Jetpack', 10] };
const objetVal = (u, t) => (u.c.objet === t ? OBJETS[t][1] : 0);
/** Ce que fait un objet de Bramgar. */
export const texteObjet = (t) => ({ arme: '+25 de taux de crit et +25 % de dégâts critiques', trousse: 'récupère 10 % de ses PV max au début de chacun de ses tours', jetpack: '+10 % de jauge de tour à chaque tour d\'un ennemi, +30 % si c\'est un boss' }[t]);
// Tilleul : niveau de Disciple (1 à 3), jusqu'à la fin du combat. Ce n'est pas un bonus non plus.
const discipleAtk = (u) => (u.c.disciple ? 0.1 + 0.15 * u.c.disciple : 0);
const discipleVit = (u) => (u.c.disciple ? 0.1 + 0.05 * u.c.disciple : 0);

// Kaelen : sa capacité et son attaque de base changent avec sa posture (c.posture : 1 Offense, 2 Défense, 3 Soutien).
export const POSTURES = [null, 'Offense', 'Défense', 'Soutien'];
const voieSuivante = (u) => (u.c.posture % 3) + 1;
/** Capacité que u lancerait maintenant : { nom, texte }. */
export function capaciteDe(u) {
  if (u.id === 'bramgar' && u.c.livre) return { ...u.def.active, nom: 'Livraison express', texte: `+${a5(u, 20, 30)} % de jauge de tour à toute l'équipe` };
  if (u.id !== 'kaelen') return u.def.active;
  const v = voieSuivante(u), h = u.c.harmonie ? 1.8 : 1, pc = (n) => Math.round(n * h);
  return { ...u.def.active, nom: ['', 'Voie du Sabre', 'Voie du Rempart', 'Voie du Guide'][v], texte: `Passe en ${POSTURES[v]}. ${['', `${pc(a5(u, 280, 350))} % ATK à un ennemi en ignorant 25 % de sa DEF`, `Provoque pendant 1 tour, bouclier de ${pc(a5(u, 12, 16))} % de ses PV max à l'équipe`, `+${pc(20)} % ATK à l'équipe et +${pc(a5(u, 20, 30))} énergie aux autres alliés`][v]}` };
}
/** Texte de l'attaque de base de u en ce moment. */
export const basiqueDe = (u) => (u.id !== 'kaelen' ? u.def.basique : ['', '120 % ATK à un ennemi', '80 % ATK à un ennemi et un bouclier de 8 % de ses PV max', '80 % ATK à un ennemi et soigne l\'allié le plus blessé de 8 % des PV max de Kaelen'][u.c.posture]);

/**
 * Déroulement d'un combat. En manuel, rend la main à chaque action du camp A avec
 * { u, tour, unites, journal, evts, film, cibles, allies, prete, vise } et attend un choix :
 * 'a:<uid>' attaquer, 'c' ou 'c:<uid>' capacité,
 * 'ia' laisser le moteur jouer cette action seulement, 'auto' le laisser finir le combat.
 * regles : valeurs de REGLES à remplacer pour ce combat (ex. REGLES_RAPIDES).
 */
export function* derouler(equipeA, equipeB, seed, manuel = false, regles = null) {
  const R = { ...REGLES, ...regles };
  const rng = rngDe(seed);
  const unites = [...equipeA.map((e, i) => creerUnite(e, 'A', i)), ...equipeB.map((e, i) => creerUnite(e, 'B', i))];
  for (const [eq, camp] of [[equipeA, 'A'], [equipeB, 'B']]) { const e = eq.find((x) => x.def.id === 'aeline'); if (e) unites.push(creerChevalier(e, camp)); }
  const journal = [];
  const evts = []; // dégâts et soins dans l'ordre, pour l'image de l'arène : { uid, n, soin, crit }
  let tour = 0;       // horloge du combat : un personnage de VIT moyenne joue une fois par tour
  let joueur = null;  // celui dont c'est le tour
  let enAction = false; // vrai dès que le joueur du tour agit (Sang de dragon)
  // Film d'un combat manuel, pour l'animation : une scène par action = { uid, type, nom, evts, tour, etat (après l'action) }.
  // type : debut, tour (brûlures et soins au début du tour d'un personnage), attaque, capacite, etourdi.
  // jauges : { uid: jauge de tour } juste avant la scène.
  const film = manuel ? [] : null;
  let scene = null;
  const photo = () => unites.map(({ uid, camp, pos, id, nom, element, def, arme, pvMax, pv, energie, jauge, vit, rang, n, effets, boucliers, c }) => ({
    uid, camp, pos, id, nom, element, def, arme, pvMax, pv, energie: c.fracture ? Math.min(energie, c.figee) : energie, jauge, vit, rang, n, effets: effets.map((e) => ({ ...e })), boucliers: boucliers.map((b) => ({ ...b })), c: { ...c },
  }));
  const clore = () => {
    if (!scene) return;
    const { de, ...s } = scene; scene = null;
    if (s.type === 'tour' && evts.length === de) return; // rien à montrer
    majVit();
    film.push({ ...s, evts: evts.slice(de), etat: photo() });
  };
  const filmer = (type, u = null, gele = false) => { if (film) { clore(); scene = { uid: u?.uid ?? null, type, nom: type === 'capacite' ? capaciteDe(u).nom : null, tour, gele, jauges: Object.fromEntries(unites.map((x) => [x.uid, x.jauge])), de: evts.length }; } };
  const log = (t) => journal.push({ tour, t });

  /**
   * +PV max temporaires (Nérissa) : ajoutés quand le bonus arrive, retirés quand il finit, est volé ou dissipé.
   * Les PV gardent leur proportion dans les deux sens : ce n'est pas un soin.
   */
  const majPvPlus = (u) => {
    if (u.pv <= 0) return;
    const e = actif(u, 'pvPlus'), k = e ? Math.ceil((u.pvMax - u.c.pvPlus) * e.valeur) : 0;
    if (k === u.c.pvPlus) return;
    const part = u.pv / u.pvMax;
    u.pvMax += k - u.c.pvPlus; u.c.pvPlus = k; u.pv = Math.max(1, Math.round(u.pvMax * part));
  };
  const vivants = (camp) => unites.filter((u) => u.camp === camp && u.pv > 0);
  const allies = (u) => vivants(u.camp);
  /** Jin : alliés tombés, et s'il est le dernier debout. */
  const seul = (u) => u.pv > 0 && allies(u).length === 1;
  const ennemis = (u) => vivants(u.camp === 'A' ? 'B' : 'A');
  // Durées : « 2 tours » = les 2 prochains tours de celui qui porte l'effet. Posé pendant son propre tour, celui-ci ne compte pas.
  const finDe = (u, duree) => u.n + duree + (u === joueur ? 1 : 0);
  const actif = (u, type) => u.effets.find((e) => e.type === type && e.fin > u.n);
  const somme = (u, type) => u.effets.filter((e) => e.type === type && e.fin > u.n).reduce((a, e) => a + e.valeur, 0);
  const hasard = (l) => l[Math.floor(rng() * l.length)];
  const ajouterEffet = (u, type, duree, valeur = 0, src = null) => {
    if (MALUS.includes(type) ? resiste(u) : u.c.faute >= 7 && BONUS.includes(type)) return; // 7 Fautes (Thémis) : plus aucun bonus
    if (BONUS.includes(type) && noye(u)) return;
    if (src?.arme?.id === 'lune' && src.c?.lance && MALUS.includes(type) && rng() < src.arme.v / 100) duree++; // Dague de Lune Noire
    let fin = finDe(u, duree);
    if (NIVEAUX_EFFETS[type]) { // un seul effet de chaque type : le plus fort reste, un effet de même niveau prolonge la durée
      const vieux = u.effets.find((e) => e.type === type && e.fin > u.n);
      if (vieux && vieux.valeur > valeur) return;
      if (vieux && vieux.valeur === valeur) fin = Math.max(fin, vieux.fin);
      u.effets = u.effets.filter((e) => e.type !== type);
    } else if (type !== 'saignement') u.effets = u.effets.filter((e) => !(e.type === type && e.src === src)); // les Saignements de Maréon s'additionnent
    u.effets.push({ type, fin, valeur, src });
    if (type !== 'provoc') trame(u, !MALUS.includes(type), src);
    if (MALUS.includes(type)) nuee(u, src);
  };
  /**
   * Trame du destin (Ysolde) : un bonus reçu par un allié avance sa jauge de tour, un malus reçu par un ennemi recule la sienne.
   * Double si l'effet vient d'Ysolde ; une fois par personnage et par action (c.trame, remis à 0 à chaque tour).
   */
  const trame = (u, bonus, src) => {
    const y = u.pv > 0 && !u.c.trame && unites.find((x) => x.id === 'ysolde' && x.pv > 0 && (x.camp === u.camp) === bonus);
    if (!y) return;
    const n = p3(y, 4, 6) * (src === y ? 2 : 1);
    u.c.trame++; avancer(u, bonus ? n : -n);
  };
  /** Bonus de Belladone et de Morvaine contre un ennemi affaibli : ils comptent dans la limite REGLES.fragileMax. */
  const contreAffaibli = (src, cible) => {
    if (!src || src.camp === cible.camp || !affaibli(cible)) return 0;
    const m = allieVivant(src, 'morvaine');
    return (src.id === 'belladone' ? p3(src, 0.2, 0.35) : 0) + (m ? p3(m, 0.1, 0.15) : 0);
  };
  /** Venin (Zahra) : par dose, +3 % de dégâts reçus et -2 % VIT. Le porteur en perd une à la fin de chacun de ses tours. */
  const empoisonner = (u) => { if (u.pv > 0) u.c.venin = Math.min(5, u.c.venin + 1); };
  /**
   * La nuée (Zahra) : un coup ou un malus de ses alliés ajoute 1 Venin à l'ennemi, une fois par ennemi et par action
   * (c.nuee, remis à 0 à chaque tour). Seule l'immunité l'arrête ; les malus et les coups de Zahra ne comptent pas.
   */
  const nuee = (u, src) => {
    if (u.pv <= 0 || src?.id === 'zahra' || u.c.nuee || actif(u, 'immunite')) return;
    if (!unites.some((x) => x.id === 'zahra' && x.pv > 0 && x.camp !== u.camp)) return;
    u.c.nuee++;
    empoisonner(u);
  };
  /** Pression (Maëra) : chaque bonus qu'elle retire, ou chaque bonus et soin que la Noyade bloque, recule la jauge de tour de l'ennemi de 10 % (30 % au plus par action, c.pression). */
  const presser = (e) => { if (e.pv > 0 && e.c.pression < 3 && ennemis(e).some((x) => x.id === 'maera')) { e.c.pression++; avancer(e, -10); } };
  /**
   * Fracture (Varr) : l'ennemi passe ses prochains tours (c.fracture) et ne reçoit ni soin, ni bonus, ni bouclier, ni énergie (c.figee : son énergie du moment,
   * qui peut baisser mais pas monter). Ensuite, il ne peut plus être Fracturé pendant 2 tours (c.defracture).
   */
  const fracturable = (e) => e.pv > 0 && !e.c.fracture && e.n >= e.c.defracture;
  const fracturer = (u, e) => {
    const d = e.def.boss || allies(e).length === 1 || actif(e, 'immunite') ? 1 : 2;
    e.c.fracture = d; e.c.figee = e.energie; e.c.brisure = u.stars >= 5 ? u : null; log(`🔮 ${nomC(e)} est Fracturé pendant ${d} tour${d > 1 ? 's' : ''}`);
  };
  const figer = () => { for (const x of unites) if (x.c.fracture) x.c.figee = x.energie = Math.min(x.energie, x.c.figee); };
  /** Noyade (Maëra) : u ne peut recevoir ni bonus, ni bouclier, ni soin. À appeler quand il devrait en recevoir un ; vrai s'il est bloqué. */
  const noye = (u) => { if (u.c.fracture) return true; if (!actif(u, 'noyade')) return false; log(`🌊 ${nomC(u)} se noie : effet bloqué`); presser(u); return true; };
  /** Bouclier offert à un allié. */
  /** Montant d'un bouclier donné par src : +20 % avec le set Abysses. */
  const donne = (src, m) => (src?.sets4.includes('abysses') ? Math.round(m * 1.2) : m);
  const proteger = (u, montant, duree, src) => { if (noye(u)) return; montant = donne(src, montant); if (u.c.faute >= 3) montant = Math.round(montant / 2); u.boucliers.push({ montant, fin: finDe(u, duree), liora: src?.id === 'liora' }); trame(u, true, src); };
  /**
   * Les boucliers de u absorbent n ; renvoie le reste. Braises protectrices (Liora) : un de ses boucliers cassé donne 10 énergie
   * à celui qui le portait, une fois par action (c.foyer, remis à 0 à chaque tour).
   */
  const encaisser = (u, n) => {
    let reste = n;
    for (const b of u.boucliers) {
      const pris = Math.min(b.montant, reste); b.montant -= pris; reste -= pris;
      if (b.liora && pris > 0 && b.montant <= 0 && !u.c.foyer && u.pv > 0) { u.c.foyer = true; u.energie = Math.min(REGLES.energieMax, u.energie + 10); log(`🏮 Le bouclier de ${nomC(u)} se brise : +10 énergie`); }
    }
    const carapace = u.boucliers.find((b) => b.golgoth);
    if (carapace && carapace.montant <= 0 && u.pv > 0) briserCarapace(u);
    u.boucliers = u.boucliers.filter((b) => b.montant > 0 && b.fin > u.n);
    return reste;
  };
  /** Carapace de lave (Golgoth) brisée : il perd sa prochaine action et subit +30 % de dégâts pendant 2 tours. */
  const briserCarapace = (u) => {
    u.c.carapace = false; u.c.brises++; u.c.etourdi = 1;
    u.effets = u.effets.filter((e) => !(e.type === 'fragile' && e.src === u));
    u.effets.push({ type: 'fragile', fin: finDe(u, 2), valeur: 0.3, src: u });
    log(`🪨 La carapace de ${nomC(u)} se brise : il est étourdi et subit +30 % de dégâts`);
  };
  /** Tourment (Séverine) : +1 par tranche de 4 % des PV max perdus par n'importe qui, +30 par K.O. ; à 100, Glas funèbre gratuit à la fin de l'action. */
  const tourmenter = (n) => { for (const s of unites) if (s.id === 'severine' && s.pv > 0) s.c.tourment = Math.min(100, s.c.tourment + n); };
  /**
   * Exécution (Séverine) : une cible sous 20 % de PV tombe. Les protections contre la mort (Vaëlor, Pyros, Naïa) marchent encore,
   * sauf à l'éveil +2 : la mort est alors définitive (c.fin), même pour une résurrection.
   */
  const executer = (u, c) => {
    if (u.pv <= 0 || c.pv <= 0 || c.pv >= c.pvMax * 0.2 || c.def.boss) return;
    if (p3(u, false, true) && !(c.c.cartes > 1)) c.c.fin = true; // Kobalt : l'exécution ne prend que la carte en jeu
    log(`🔔 ${nomC(u)} exécute ${nomC(c)}${c.c.fin ? ' (sans retour)' : ''}`);
    blesser(u, c, c.pv + c.boucliers.reduce((a, b) => a + b.montant, 0));
    if (c.pv > 0) c.c.fin = false;
  };
  /**
   * Vitalité (Évanne) : elle prend pct % des PV max de départ de l'ennemi (qui ne descend pas sous 70 % de ses PV max de départ)
   * et renvoie la quantité prise. donnerVie : PV max en plus, déjà remplis, jusqu'à +40 % (+50 % à l'éveil +2) des PV max de départ.
   */
  /** Bastien change de grade : ses stats passent à la part d'Aéline de ce grade. Renvoie le gain de PV max. */
  const changerGrade = (b, g) => {
    const q = STATS_GRADE[g] / STATS_GRADE[b.c.galon], avant = b.pvMax;
    b.base = { ...b.base, atk: Math.round(b.base.atk * q), def: Math.round(b.base.def * q) };
    b.pvMax = Math.round(b.pvMax * q); if (b.pvBase) b.pvBase = Math.round(b.pvBase * q); b.c.pvPlus = Math.round(b.c.pvPlus * q);
    b.c.galon = g;
    return b.pvMax - avant;
  };
  const prendreVie = (e, pct) => { if (e.pv <= 0) return 0; const n = Math.max(0, Math.min(Math.round(e.pvBase * pct), e.pvMax - Math.round(e.pvBase * 0.7))); e.pvMax -= n; e.pv = Math.min(e.pv, e.pvMax); return n; };
  const donnerVie = (ev, a, n) => { if (a.pv <= 0 || a.c.fracture) return; const k = Math.max(0, Math.min(Math.round(n), Math.round(a.pvBase * (1 + p3(ev, 0.4, 0.5))) - a.pvMax)); if (!k) return; a.pvMax += k; a.pv += k; evts.push({ uid: a.uid, n: k, soin: true }); log(`🖤 ${nomC(a)} : +${k} PV max`); };
  /** Flux (Sybil) : +2 % de dégâts et +1,5 % VIT par Flux, 8 au plus. Permanent : ne peut être ni retiré ni volé. */
  const donnerFlux = (u) => { if (u.pv > 0 && !u.c.fracture) u.c.flux = Math.min(8, u.c.flux + 1); };
  /** Songe (Ysolde) : une charge annule le prochain malus ou étourdissement (2 charges au plus). */
  const donnerSonge = (u, src) => { if (u.pv <= 0 || u.c.songe >= 2 || u.c.faute >= 7 || noye(u)) return; u.c.songe++; trame(u, true, src); };
  /**
   * Faute (Thémis) : +6 % de dégâts de Thémis par Faute, 8 au plus. À 3, soins et boucliers reçus -50 % ; à 5, la jauge de tour n'avance plus par un effet ;
   * à 7, plus aucun bonus. Se résiste comme un malus ; le porteur en perd une à la fin de chacun de ses tours.
   */
  const accuser = (u) => { if (u.pv > 0 && !resiste(u)) u.c.faute = Math.min(8, u.c.faute + 1); };
  /**
   * Givre (Skadi) : -5 % VIT par Givre. Au 3e, l'ennemi est gelé : il perd sa prochaine action et la glace retient les dégâts reçus (c.glace).
   * Elle en rend une partie en fondant (à ce tour perdu) ou quand Skadi la brise ; ensuite, plus de Givre pendant 2 tours (c.degel).
   */
  const givrer = (u) => {
    if (u.pv <= 0 || u.c.gel || u.n < u.c.degel || u.def.boss || resiste(u)) return;
    if (++u.c.givre >= 3) { u.c.gel = true; u.c.glace = 0; log(`❄️ ${nomC(u)} est gelé`); }
  };
  const viderGlace = (u) => { u.c.givre = 0; u.c.gel = false; u.c.glace = 0; };
  /** La glace cède et rend une part des dégâts retenus. brisee : par Skadi, l'ennemi garde son action. */
  const rendreGlace = (u, part, brisee) => {
    const n = u.c.glace * part; viderGlace(u); u.c.degel = u.n + (brisee ? 2 : 3);
    const s = unites.find((x) => x.id === 'skadi' && x.camp !== u.camp);
    if (s && n >= 1) { const f = blesser(s, u, n); log(`❄️ La glace de ${nomC(u)} ${brisee ? 'se brise' : 'fond'} : -${f}`); }
  };
  /** Serment (Thémis) : l'allié debout qui a le plus de PV max. S'il tombe, un autre prend sa place. */
  const faireJurer = (t) => {
    const al = allies(t).filter((a) => a !== t);
    if (!al.length || al.some((a) => a.c.serment)) return;
    const a = al.reduce((x, y) => (y.pvMax > x.pvMax ? y : x)); a.c.serment = true; log(`⚖️ ${nomC(a)} prête serment à ${t.nom}`);
  };
  /** Effet d'une attaque de base : ne remplace jamais le même effet, plus fort, posé par la capacité du même personnage. */
  const petitEffet = (u, type, duree, valeur, src) => { if (u.pv > 0 && !u.effets.some((e) => e.type === type && e.src === src && e.fin > u.n && e.valeur > valeur)) ajouterEffet(u, type, duree, valeur, src); };

  const SAIGNEMENT = 0.15; // part de l'ATK de Maréon ou de Lorelei perdue par tour, pour chaque Saignement
  const MALUS = ['brulure', 'saignement', 'lent', 'atkMoins', 'defMoins', 'antisoin', 'fragile', 'cauchemar', 'silence', 'noyade'];
  /** Dégâts d'une Brûlure ou d'un Saignement : au début du tour de celui qui le porte, ou tout de suite avec Lorelei. Refrain (Lorelei) : plus forts pour toute son équipe. */
  const ronger = (u, e) => {
    if (!e.src || u.pv <= 0) return;
    const lorelei = unites.find((x) => x.id === 'lorelei' && x.pv > 0 && x.camp !== u.camp), n = blesser(e.src, u, e.valeur * (lorelei ? p3(lorelei, 1.5, 1.75) : 1));
    if (e.type === 'saignement') { log(`🩸 ${nomC(u)} saigne : -${n}`); return; }
    log(`🔥 ${nomC(u)} brûle : -${n}`);
    for (const a of unites) if (a.id === 'ashkar' && a.pv > 0 && a.camp !== u.camp) a.energie = Math.min(REGLES.energieMax, a.energie + p3(a, 5, 8));
  };
  /** Lorelei : tous les Saignements et toutes les Brûlures de la cible agissent tout de suite, sans raccourcir leur durée. */
  const reveiller = (u) => { for (const e of [...u.effets]) if ((e.type === 'brulure' || e.type === 'saignement') && e.fin > u.n) ronger(u, e); };
  const affaibli = (u) => u.c.venin > 0 || u.c.faute > 0 || u.c.givre > 0 || u.effets.some((e) => MALUS.includes(e.type) && e.fin > u.n);
  /** Hestia : l'équipe est immunisée pendant Cercle de feu, sinon chaque malus (ou étourdissement) peut être évité. Ensuite, un Songe d'Ysolde l'annule. */
  const resiste = (u) => {
    if (actif(u, 'immunite')) { log(`🕯️ ${nomC(u)} est immunisé`); return true; }
    const hestia = u.pv > 0 && allieVivant(u, 'hestia');
    if (hestia && rng() < p3(hestia, 0.3, 0.45)) { u.energie = Math.min(REGLES.energieMax, u.energie + 10); log(`🕯️ ${nomC(u)} résiste (+10 énergie)`); return true; }
    if (u.pv <= 0 || !u.c.songe) return false;
    u.c.songe--; log(`🌙 Le Songe de ${nomC(u)} annule le malus`);
    return true;
  };
  /** Retire un seul malus (tout le Venin, toutes les Fautes ou tout le Givre comptent pour un et partent en dernier). */
  /** Nombre de malus d'une cible (Venin, Fautes et Givre comptent chacun pour un). */
  const nbMalus = (u) => (u.c.venin > 0) + (u.c.faute > 0) + (u.c.givre > 0) + u.effets.filter((e) => MALUS.includes(e.type) && e.fin > u.n).length;
  const purgerUn = (u) => { const i = u.effets.findIndex((e) => MALUS.includes(e.type) && e.fin > u.n); if (i >= 0) u.effets.splice(i, 1); else if (u.c.venin) u.c.venin = 0; else if (u.c.faute) u.c.faute = 0; else viderGlace(u); };
  const purger = (u) => { u.effets = u.effets.filter((e) => !MALUS.includes(e.type)); u.c.etourdi = 0; u.c.venin = 0; u.c.faute = 0; viderGlace(u); };
  const BONUS = ['atkPlus', 'defPlus', 'critPlus', 'vitPlus', 'regen', 'reduc', 'renvoi', 'braise', 'immortel', 'immunite', 'pvPlus'];
  const bonusDe = (u) => u.effets.filter((e) => BONUS.includes(e.type) && e.fin > u.n);
  /** Retire un bonus au hasard. Vrai s'il y en avait un. */
  const dissiper = (u, signe = '🦂') => { const l = bonusDe(u); if (l.length) { const x = hasard(l); u.effets = u.effets.filter((e) => e !== x); log(`${signe} ${nomC(u)} perd un bonus`); } return l.length > 0; };
  /**
   * Vol de Rielle : un bonus au hasard de la cible passe sur elle, avec sa durée restante. Sans bonus : 10 énergie. Une queue de plus à chaque vol (9 au plus).
   * Un bonus déjà reçu de la même source est remplacé, pas cumulé (ajouterEffet).
   */
  const derober = (u, cible) => {
    const l = cible.effets.filter((e) => BONUS.includes(e.type) && e.fin > cible.n);
    if (l.length) {
      const x = hasard(l); cible.effets = cible.effets.filter((e) => e !== x);
      ajouterEffet(u, x.type, x.fin - cible.n, x.valeur, x.type === 'regen' ? u : x.src);
      log(`🦊 ${nomC(u)} vole un bonus à ${nomC(cible)}`);
    } else {
      const n = Math.min(10, cible.energie); cible.energie -= n; u.energie = Math.min(REGLES.energieMax, u.energie + n);
      log(`🦊 ${nomC(u)} vole ${Math.round(n)} énergie à ${nomC(cible)}`);
    }
    u.c.queues = Math.min(9, u.c.queues + 1);
  };
  const allieVivant = (u, id) => allies(u).find((x) => x.id === id);
  const koEnnemis = (u) => unites.filter((x) => x.camp !== u.camp && x.pv <= 0 && !x.c.invoque).length;

  /** Kaelen est dans cette posture, ou en Harmonie (les trois à la fois). */
  const posture = (u, n) => u.id === 'kaelen' && (u.c.posture === n || u.c.harmonie);
  const atk = (u) => {
    let m = 1 + u.mods.atk + somme(u, 'atkPlus') - Math.min(Math.max(REGLES.atkMoinsMax, ...u.effets.map((e) => (e.type === 'atkMoins' && e.fin > u.n ? e.valeur : 0))), somme(u, 'atkMoins'));
    if (u.id === 'brannoc' && u.pv > u.pvMax / 2) m += p3(u, 0.1, 0.15);
    if (u.id === 'valka') m += 0.05 * u.c.valka;
    if (u.id === 'orsane') m += p3(u, 0.05, 0.08) * u.c.rage; // Rage de l'ourse
    if (u.id === 'rielle') m += 0.05 * u.c.queues;
    if (u.pvMax >= u.pvBase * 1.2 && allieVivant(u, 'evanne')) m += 0.15; // Cœur battant (Évanne)
    if (u.id === 'dragan' && u.pv > u.pvMax * 0.5) m += 0.5;
    if (u.id === 'kaelen' && posture(u, 1)) m += 0.4;
    if (u.id === 'dorian') m += 0.05 * u.c.style; // rang de Style
    if (u.c.invoque) m += 0.1 * u.c.lige; // Serments (Bastien)
    m += discipleAtk(u);
    if (u.id === 'bruyere') m += p3(u, 0.05, 0.08) * koEnnemis(u);
    if (u.id === 'garrak') m += p3(u, 0.03, 0.04) * Math.floor((1 - u.pv / u.pvMax) * 10);
    if (u.id === 'nyxara') m += Math.min(0.8, 0.08 * ennemis(u).reduce((n, e) => n + e.effets.filter((x) => MALUS.includes(x.type) && x.fin > e.n).length, 0));
    return u.base.atk * Math.max(0.1, m);
  };
  const defense = (u) => {
    let m = 1 + u.mods.def + somme(u, 'defPlus') - Math.min(REGLES.defMoinsMax, somme(u, 'defMoins'));
    if (u.id === 'ronce' && u.pv < u.pvMax / 2) m += p3(u, 0.15, 0.22);
    m += u.c.invoque ? 0.1 * u.c.lige : 0;
    return u.base.def * Math.max(0, m);
  };
  /** VIT : tous les bonus et malus sont en pourcentage et s'additionnent. maree : +4 % par niveau de la marée d'Ondine, tant qu'elle est debout. */
  const vit = (u) => u.base.vit * (u.c.morts ? 1 - 0.25 * u.c.morts : 1) * Math.max(0.3, 1 + u.mods.vit + somme(u, 'vitPlus') - somme(u, 'lent') - 0.02 * u.c.venin - 0.05 * u.c.givre + 0.015 * u.c.flux + 0.05 * (u.pv > 0 && allieVivant(u, 'ondine')?.c.maree || 0) + (posture(u, 3) ? 0.15 : 0) + (u.id === 'dorian' ? 0.05 * u.c.style : 0) + discipleVit(u) + (u.c.butin ? 0.25 : 0)) + u.c.elan; // elan (Ombo) : points de VIT
  const majVit = () => { for (const u of unites) u.vit = vit(u); };
  /** Avance ou recule la jauge de tour. Celui qui joue vient de repartir de 0 : lui seul peut descendre plus bas (prochain tour retardé). */
  const avancer = (u, n) => { if (u.pv > 0 && !(n > 0 && u.c.faute >= 5)) u.jauge = Math.max(u === joueur ? -50 : 0, Math.min(REGLES.jauge, u.jauge + n)); };

  // ── Cibles
  /** Ennemis qui obligent u à les viser (Kael ignore la provocation). */
  const provocateurs = (u, en) => (u.id === 'kael' ? [] : en.filter((e) => actif(e, 'provoc')));
  const visibles = (en) => { const l = en.filter((e) => !(actif(e, 'camouflage') && !seul(e)) && !(e.id === 'aldric' && allies(e).filter((x) => !x.c.invoque).length === unites.filter((x) => x.camp === e.camp && !x.c.invoque).length)); return l.length ? l : en; };
  function cibleUnique(u) {
    const c = cibleBrute(u);
    // Garde du corps : un coup sur une seule cible qui vise Aéline est pris par Bastien
    const b = c?.id === 'aeline' && u.camp !== c.camp && allies(c).find((x) => x.c.invoque);
    if (!b) return c;
    log(`🛡️ ${nomC(b)} s'interpose devant ${nomC(c)}`);
    return b;
  }
  /** PV de u, avec ceux des cartes que Kobalt a encore en réserve. */
  const vie = (u) => u.pv + Math.max(0, u.c.cartes - 1) * u.pvMax;
  function cibleBrute(u) {
    const en = visibles(ennemis(u));
    if (!en.length) return null;
    const provoc = provocateurs(u, en);
    const choisie = u.choix && en.find((e) => e.uid === u.choix);
    if (choisie && (!provoc.length || provoc.includes(choisie))) return choisie;
    if (provoc.length) return hasard(provoc);
    // Contre Nyxara, ses Familiers d'abord (ils la soignent et réduisent ses dégâts subis)
    const fam = en.filter((e) => e.id === 'familier');
    if (fam.length) return fam.reduce((a, b) => (b.pv < a.pv ? b : a));
    // Skadi laisse la glace en place, sauf si la briser met l'ennemi K.O.
    if (u.id === 'skadi' && en.some((e) => e.c.gel)) { const l = en.filter((e) => !e.c.gel); return en.find((e) => e.c.gel && e.c.glace * p3(u, 0.6, 0.8) >= e.pv) ?? hasard(l.length ? l : en); }
    // Varr garde sa Fracture pour un ennemi qui peut la subir : celui qui est le plus près de lancer sa capacité, les healers d'abord
    if (u.id === 'varr' && u.c.lance) { const l = en.filter(fracturable), note = (e) => e.energie + (e.role === 'healer' ? 30 : e.role === 'dps' ? 15 : 0); if (l.length) return l.reduce((a, b) => (note(b) > note(a) ? b : a)); }
    // Tout le monde vise l'ennemi qui a le moins de PV (en valeur)
    return en.reduce((a, b) => (vie(b) < vie(a) ? b : a));
  }
  // null si plus aucun allié debout (ex. le lanceur tombe sous un renvoi pendant sa propre attaque).
  const plusBlesse = (u) => (u.choix && allies(u).find((a) => a.uid === u.choix)) || allies(u).reduce((a, b) => (!a || b.pv / b.pvMax < a.pv / a.pvMax ? b : a), null);

  /** Alliés debout, du plus blessé au moins blessé (armes : sans tenir compte de la cible choisie par le joueur). */
  const blesses = (u) => allies(u).sort((a, b) => a.pv / a.pvMax - b.pv / b.pvMax);

  // ── Combat manuel
  /** Ce que le joueur peut faire avec u. */
  /** Alliés à qui Bramgar peut encore donner un objet. */
  const sansObjet = (u) => allies(u).filter((a) => !a.c.objet && !a.c.fracture);

  function choixPossibles(u) {
    const en = visibles(ennemis(u)), provoc = provocateurs(u, en);
    const visables = provoc.length ? provoc : en;
    const aServir = u.id === 'bramgar' && !u.c.livre; // il reste un allié sans objet
    const prete = u.energie >= REGLES.energieMax && !actif(u, 'silence'), force = aServir && prete && !u.n; // Bramgar commence par une Livraison
    return {
      u, tour, unites, journal, evts, film,
      cibles: (force ? [] : u.id === 'bramgar' ? allies(u) : visables).map((e) => e.uid),
      attaqueAllie: u.id === 'bramgar', // son attaque de base vise un allié
      force, // seule sa capacité est possible
      allies: (aServir ? sansObjet(u) : allies(u)).map((a) => a.uid),
      objets: aServir ? Object.keys(OBJETS) : null, // après l'allié, il faut choisir l'objet : « c:uid:objet »
      prete,
      vise: CIBLE_ENNEMI.has(u.id) || (u.id === 'kaelen' && voieSuivante(u) === 1) ? 'ennemi' : CIBLE_ALLIE.has(u.id) && !u.c.livre ? 'allie' : 'zone',
      actif: (x, type) => x.effets.some((e) => e.type === type && e.fin > x.n),
    };
  }

  // ── Dégâts et soins
  /** vol : part de dégâts infligés, déjà à l'échelle du combat ; les autres soins suivent R.soins. */
  function soigner(src, cible, n, quoi = '', vol = false) {
    if (!cible || cible.pv <= 0 || cible.c.fracture) return 0;
    if (actif(cible, 'noyade')) { log(`🌊 ${nomC(cible)} se noie : soin bloqué`); return 0; } // Noyade (Maëra) : aucun soin non plus, sans recul de jauge
    if (!vol) n *= R.soins * (src.c.mult || 1); // Galons d'Aldric : soin réduit (les soins tirés des dégâts le sont déjà)
    if (src.id === 'aube') n *= 1 + p3(src, 0.15, 0.22);
    const maelis = allieVivant(src, 'maelis');
    if (maelis) n *= 1 + p3(maelis, 0.1, 0.15);
    if (src.sets4.includes('abysses')) n *= 1.2; // set Abysses (boucliers : voir proteger)
    n *= Math.max(0, 1 - somme(cible, 'antisoin'));
    if (cible.c.faute >= 3) n *= 0.5;
    if (src.arme?.id === 'sceptre') n *= 1 + src.arme.v / 100;
    if (src.arme?.id === 'calice' && cible.pv < cible.pvMax * 0.5) n *= 1 + src.arme.v / 100;
    if (tour >= REGLES.soinsDebut) n *= Math.max(0, 1 - REGLES.rampeParTour * (tour - REGLES.soinsDebut + 1));
    const avant = cible.pv;
    cible.pv = Math.min(cible.pvMax, cible.pv + Math.round(n));
    const s = cible.pv - avant;
    src.stats.soins += s;
    if (s) evts.push({ uid: cible.uid, n: s, soin: true });
    sang(cible, s);
    // Passif d'Elwyn : le surplus de soin devient un bouclier (plafonné).
    if (src.id === 'elwyn' && n - s >= 1 && !noye(cible)) {
      const plafond = Math.round(cible.pvMax * p3(src, 0.3, 0.4));
      let b = cible.boucliers.find((x) => x.elwyn);
      if (!b) { b = { montant: 0, fin: 0, elwyn: true }; cible.boucliers.push(b); }
      b.montant = Math.min(plafond, b.montant + Math.round(n - s)); b.fin = finDe(cible, 2);
    }
    // Encensoir : une part du soin devient un bouclier (plafonné à 20 % des PV max, 2 tours).
    if (src.arme?.id === 'encensoir' && s > 0 && !noye(cible)) {
      let b = cible.boucliers.find((x) => x.encens);
      if (!b) { b = { montant: 0, fin: 0, encens: true }; cible.boucliers.push(b); }
      b.montant = Math.min(Math.round(cible.pvMax * 0.2), b.montant + Math.round((s * src.arme.v) / 100)); b.fin = finDe(cible, 2);
    }
    // Harpe des Marées : une part du soin en trop va à l'allié le plus blessé
    if (src.arme?.id === 'harpe' && n - s >= 1) {
      const a = blesses(src).find((x) => x !== cible && !x.c.fracture && !actif(x, 'noyade'));
      const p = a && Math.min(a.pvMax - a.pv, Math.round(((n - s) * src.arme.v / 100) * Math.max(0, 1 - somme(a, 'antisoin'))));
      if (p > 0) { a.pv += p; sang(a, p); src.stats.soins += p; evts.push({ uid: a.uid, n: p, soin: true }); log(`🎶 Harpe des Marées : ${nomC(a)} +${p} PV`); }
    }
    // Bâton de Saule : régénération sur un allié soigné sous 50 % PV (pas par ses propres régénérations)
    if (src.arme?.id === 'saule' && !vol && quoi !== ' (régénération)' && avant < cible.pvMax * 0.5) petitEffet(cible, 'regen', 2, cible.pvMax * src.arme.v / 100, src);
    if (s && quoi) log(`💚 ${nomC(cible)} +${s} PV${quoi}`);
    return s;
  }

  function blesser(src, cible, n) {
    if (cible.c.gel) cible.c.glace += n;
    n *= 1 + Math.min(REGLES.fragileMax, somme(cible, 'fragile') + somme(cible, 'cauchemar') + 0.03 * cible.c.venin + contreAffaibli(src, cible)); // Belladone, Ysolde, Zahra et Morvaine : tous les dégâts reçus, brûlures comprises
    if (cible.id === 'nyxara' && allieVivant(cible, 'familier')) n *= 0.4; // Lien du Voile
    if (cible.id === 'sylvaran') n *= actif(cible, 'brulure') ? 1.25 : 0.7; // Écorce d'épines
    if (cible.id === 'aurea' && cible.c.sceau === src.uid) { // Sceau du jugement : le héros scellé le brise en frappant fort
      cible.c.sceauDeg += n;
      if (cible.c.sceauDeg >= cible.pvMax * 0.05) { cible.c.sceau = null; cible.c.sceaux++; log(`🔆 ${nomC(src)} brise le Sceau du jugement`); }
    }
    let reste = encaisser(cible, Math.max(1, Math.round(n)));
    let ko = false;
    if (reste >= cible.pv && !cible.c.fin && tour < REGLES.soinsDebut + 10 && actif(cible, 'immortel')) reste = cible.pv - 1; // Eaux éternelles de Naïa
    if (reste >= cible.pv && !cible.c.fin && cible.id === 'vaelor' && cible.c.survie) {
      cible.c.survie = false;
      const garde = Math.max(1, Math.round(cible.pvMax * p3(cible, 0.15, 0.3)));
      reste = Math.max(0, cible.pv - garde);
      log(`🌑 ${nomC(cible)} refuse de tomber (${garde} PV) !`);
    }
    if (reste >= cible.pv && !cible.c.fin && cible.arme?.id === 'ambre' && cible.c.ambre) {
      cible.c.ambre = false; reste = 0; cible.pv = Math.max(1, Math.round((cible.pvMax * cible.arme.v) / 100));
      log(`🧡 Cœur d'Ambre : ${nomC(cible)} survit avec ${cible.pv} PV !`);
    }
    evts.push({ uid: cible.uid, n: Math.round(n) });
    const pris = Math.min(reste, cible.pv);
    const avantCoup = cible.pv;
    cible.pv -= pris;
    // Défenseuse acharnée (Nérissa) : un autre allié passe sous 50 % de ses PV, elle provoque
    cible.c.touche = true;
    if (cible.pv > 0 && avantCoup >= cible.pvMax / 2 && cible.pv < cible.pvMax / 2) {
      const ne = allieVivant(cible, 'nerissa');
      if (ne && ne !== cible && !ne.c.fracture && !actif(ne, 'provoc')) { ajouterEffet(ne, 'provoc', 1); log(`🔱 ${nomC(ne)} provoque pour protéger ${nomC(cible)}`); }
    }
    const isaure = allieVivant(cible, 'isaure');
    const barres = cible.id === 'kobalt' ? CARTES : 1; // une carte de Kobalt ne compte que pour un quart de sa vie
    if (isaure) isaure.c.dette += pris / cible.pvMax / barres;
    if (cible.c.recherche && (cible.pv <= 0 || (cible.def.boss && cible.pv <= cible.pvMax * 0.5))) reclamer(cible);
    tourmenter(100 * pris / (3 * cible.pvMax) / barres);
    src.stats.degats += Math.round(n);
    cible.stats.recus += Math.round(n);
    if (cible.pv <= 0 && !cible.c.fin && cible.id === 'pyros' && cible.c.phenix) {
      cible.c.phenix = false;
      cible.pv = Math.round(cible.pvMax * p3(cible, 0.35, 0.5));
      purger(cible);
      log(`🔥 ${nomC(cible)} renaît de ses cendres (${cible.pv} PV) !`);
    }
    // Quatre cartes (Kobalt) : il perd une carte et repart avec tous ses PV, sans malus ; le surplus du coup est perdu. Éveil +2 : sa jauge avance
    if (cible.pv <= 0 && !cible.c.fin && cible.c.cartes > 1) {
      cible.c.cartes--; cible.pv = cible.pvMax; purger(cible);
      log(`🃏 ${nomC(cible)} perd une carte (il en reste ${cible.c.cartes})`);
      if (p3(cible, false, true)) avancer(cible, 50);
    }
    // Dernière leçon : si un Disciple devait tomber, son maître Tilleul tombe à sa place et lui rend 30 % de ses PV max
    let tombe = cible;
    if (cible.pv <= 0 && cible.c.disciple && !cible.c.fin) {
      const t = allies(cible).find((x) => x.uid === cible.c.maitre && x !== cible);
      if (t) {
        const pv = Math.round(cible.pvMax * 0.3);
        cible.pv = pv; t.pv = 0; tombe = t;
        evts.push({ uid: cible.uid, n: pv, soin: true }, { uid: t.uid, n: pv, partage: true });
        log(`🍃 ${nomC(t)} se sacrifie pour ${nomC(cible)} (${pv} PV)`);
      }
    }
    // Sans repos (Cendrelune) : elle revient (2 fois) avec 80 % de ses PV max, si un autre allié est debout ; chaque retour lui coûte 25 % de sa VIT de base et lui donne +15 % de PV max (+25 % à l'éveil +2)
    if (tombe.pv <= 0 && tombe.id === 'cendrelune' && !tombe.c.fin && (tombe.c.morts ?? 0) < 2 && allies(tombe).length) {
      tombe.c.morts = (tombe.c.morts ?? 0) + 1; tombe.c.pvBase ??= tombe.pvMax - tombe.c.pvPlus;
      tombe.pvMax = Math.round(tombe.pvMax + tombe.c.pvBase * p3(tombe, 0.15, 0.25));
      tombe.pv = Math.round(tombe.pvMax * 0.8); purger(tombe); ajouterEffet(tombe, 'provoc', 1);
      log(`🕯️ ${nomC(tombe)} se relève (${tombe.pv} PV, ${tombe.pvMax} PV max, VIT -${25 * tombe.c.morts} %)`);
    }
    if (tombe.pv <= 0) {
      tourmenter(30);
      if (tombe.c.cartes) tombe.c.cartes = 1; // ressuscité, Kobalt n'a plus qu'une carte
      tombe.pv = 0; tombe.jauge = 0; tombe.c.maree = 0; tombe.c.sang = 0; tombe.c.dragon = 0; tombe.c.envol = false; tombe.c.songe = 0; tombe.c.venin = 0; tombe.c.faute = 0; tombe.c.fracture = 0; viderGlace(tombe); ko = tombe === cible; src.stats.ko++; log(`💀 ${nomC(tombe)} est K.O.`);
      if (tombe.c.serment) { tombe.c.serment = false; const t = allieVivant(tombe, 'themis'); if (t && !t.c.appel) t.c.appel = 1; } // Grand Procès gratuit à la fin de l'action
      for (const m of ennemis(tombe)) if (m.id === 'malrik') invoquer(m);
      if (src.id === 'garrak' && src.camp !== tombe.camp && src.pv > 0) { avancer(src, 50); log(`⏩ ${nomC(src)} avance sa jauge de tour de 50 %`); }
      if (src.arme?.id === 'crepuscule' && !src.c.lame && src.camp !== tombe.camp && src.pv > 0) { src.c.lame = true; avancer(src, src.arme.v); log(`🌒 Lame du Crépuscule : ${nomC(src)} avance sa jauge de tour de ${src.arme.v} %`); }
      // Dernière leçon : Tilleul tombe, ses Disciples passent au niveau 3 (et récupèrent 25 % de leurs PV max, sauf celui qu'il vient de sauver)
      if (tombe.c.grade === 3) { const s = allies(tombe).filter((x) => x.c.grade === 2); if (s.length) { const n = s.reduce((a, b) => (b.stats.degats > a.stats.degats ? b : a)); n.c.grade = 3; log(`🎖️ ${nomC(n)} devient Capitaine`); } }
    if (tombe.id === 'aldric') { // Ses alliés perdent la Discipline de fer et leurs grades
      const l = allies(tombe).filter((a) => a.c.disc || a.c.grade);
      for (const a of l) {
        if (a.c.disc) { const { k, d, vit, pv } = a.c.disc; a.mods.atk -= k; a.mods.def -= d; a.mods.vit -= vit; const max = Math.max(1, Math.round(a.pvMax * (1 - pv))); a.pv = Math.max(1, Math.round(a.pv * max / a.pvMax)); a.pvMax = max; a.c.disc = null; }
        a.c.grade = 0;
      }
      if (l.length) log(`🚩 ${nomC(tombe)} tombe : ses alliés perdent la Discipline de fer`);
    }
    if (tombe.c.invoque && tombe.c.lige) { tombe.c.lige = 0; log(`⚔️ ${nomC(tombe)} perd ses Serments`); } // il garde son grade
    if (tombe.c.invoque) { const r = allieVivant(tombe, 'aeline'); if (r) { avancer(r, REGLES.jauge); log(`👑 ${nomC(r)} se précipite pour rappeler son chevalier`); } }
    if (tombe.id === 'aeline') for (const b of unites) if (b.c.invoque && b.camp === tombe.camp && b.pv > 0) { b.pv = 0; b.c.absent = true; b.c.lige = 0; if (b.c.galon) changerGrade(b, 0); b.effets = []; b.boucliers = []; log(`👑 ${nomC(b)} quitte le combat avec sa régente`); }
    if (tombe.id === 'tilleul') for (const d of allies(tombe)) if (d.c.disciple && d.c.maitre === tombe.uid) { d.c.disciple = 3; if (d !== cible) soigner(tombe, d, d.pvMax * 0.25, ' (Dernière leçon)'); log(`🍃 Dernière leçon : ${nomC(d)} devient Disciple niveau 3`); }
      const solenne = allieVivant(tombe, 'solenne');
      if (solenne) { const e = p3(solenne, 20, 30); for (const a of allies(tombe)) a.energie = Math.min(REGLES.energieMax, a.energie + e); log(`☀️ Halo de ${nomC(solenne)} : +${e} énergie aux alliés`); }
    }
    // Phare du Gardien : un gros coup le soigne, une fois entre deux de ses tours
    if (cible.arme?.id === 'phare' && cible.pv > 0 && pris > cible.pvMax * 0.1 && cible.c.phare !== cible.n) { cible.c.phare = cible.n; soigner(cible, cible, (cible.pvMax * cible.arme.v) / 100, ' (Phare du Gardien)'); }
    // Passif de Sylve : soigne un allié qui passe sous 30 % PV (une fois par allié).
    if (!ko && cible.pv < cible.pvMax * 0.3 && !cible.c.sylve) {
      const sylve = allies(cible).find((x) => x.id === 'sylve');
      if (sylve) { cible.c.sylve = true; soigner(sylve, cible, cible.pvMax * p3(sylve, 0.25, 0.35), ' (Sève vitale)'); }
    }
    if (isaure?.pv > 0) payer(isaure);
    sang(cible, pris);
    return Math.round(n);
  }

  /**
   * Sang de dragon (Drakaïa) : PV perdus et récupérés. À une barre de vie (70 % à l'éveil +2), elle devient un dragon pendant 3 tours et rejoue aussitôt.
   * c.sang : de 0 à 1. Pendant sa propre action (enAction), le tour en cours ne compte pas dans les 3, et elle rejoue après lui (c.envol).
   */
  function sang(u, n) {
    if (u.id !== 'drakaia' || u.pv <= 0 || u.c.dragon || n <= 0) return;
    u.c.sang += n / (u.pvMax * p3(u, 1, 0.7));
    if (u.c.sang < 1) return;
    u.c.sang = 0; u.c.dragon = 3 + (u === joueur && enAction ? 1 : 0);
    log(`🐉 ${nomC(u)} devient un dragon et rejoue aussitôt`);
    if (u === joueur) u.c.envol = true; else avancer(u, REGLES.jauge);
    soigner(u, u, u.pvMax * 0.1, ' (Sang de dragon)');
  }
  /** Drakaïa paie une part de ses PV actuels, sans pouvoir tomber. Renvoie les PV perdus. */
  function sacrifier(u, part) {
    const n = Math.max(0, Math.min(u.pv - 1, Math.round(u.pv * part)));
    if (n) { u.pv -= n; evts.push({ uid: u.uid, n, partage: true }); sang(u, n); }
    return n;
  }

  /** Avis de recherche (Maréon) : au début du combat, une Prime sur l'ennemi qui a la plus grosse ATK, une seule par combat. */
  function mettrePrime(u) {
    const l = ennemis(u).filter((e) => !e.c.absent);
    if (!l.length) return;
    const c = l.reduce((a, b) => (atk(b) > atk(a) ? b : a));
    c.c.recherche = u.uid;
    log(`💰 ${nomC(u)} met une Prime sur ${nomC(c)}`);
  }
  /** La Prime est réclamée : tout le reste du combat, chaque allié de Maréon a +25 de taux de crit, 25 % de vol de vie et +25 % VIT. */
  function reclamer(cible) {
    const m = unites.find((x) => x.uid === cible.c.recherche);
    cible.c.recherche = null;
    if (!m) return;
    for (const a of unites) if (a.camp === m.camp) a.c.butin = true;
    log(`💰 Prime réclamée sur ${nomC(cible)} : l'équipage de ${nomC(m)} partage le butin`);
  }
  /** Dette de sang (Isaure) : son équipe a perdu l'équivalent de 1,5 barre de vie. Elle rend à chacun une part de ses PV perdus et rejoue aussitôt, une fois entre deux de ses tours. */
  function payer(u) {
    if (u.c.dette < 1.5 || u.c.dettePayee === u.n) return;
    u.c.dettePayee = u.n; u.c.dette = 0;
    log(`🩸 Dette de sang : ${nomC(u)} soigne son équipe et rejoue aussitôt`);
    avancer(u, REGLES.jauge);
    for (const a of allies(u)) soigner(u, a, (a.pvMax - a.pv) * p3(u, 0.1, 0.15), ' (Dette de sang)', true);
  }

  /** Vases communicants (Naïa) : une part du coup est répartie entre les autres alliés debout de la cible, sans pouvoir les mettre K.O. Renvoie la part retirée à la cible. */
  function partager(src, cible, n) {
    const naia = allieVivant(cible, 'naia'), autres = naia ? allies(cible).filter((a) => a !== cible) : [];
    if (!autres.length) return 0;
    const part = n * p3(naia, 0.15, 0.2), chacun = Math.max(1, Math.round(part / autres.length));
    for (const a of autres) {
      const reste = encaisser(a, chacun);
      a.pv = Math.max(1, a.pv - reste);
      a.stats.recus += chacun; src.stats.degats += chacun;
      evts.push({ uid: a.uid, n: chacun, partage: true }); sang(a, reste);
    }
    return part;
  }

  /** Coup sur une cible : ATK (Thémis : 9 % de ses PV max ; Roderic : sa DEF) × mult × élément × défense × hasard, avec crit. ombre : coup d'une ombre de Malrik, qui ne charge pas la jauge de la cible ; sur : toujours critique ; pv : part des PV max de l'attaquant utilisée à la place de son ATK (Isaure). */
  function frapper(u, cible, mult, { perce = 0, ombre = false, sur = false, pv = 0 } = {}) {
    if (!cible || cible.pv <= 0) return 0;
    let n = R.degats * (u.id === 'themis' ? u.pvMax * 0.09 * (1 + 0.12 * cible.c.faute) : u.id === 'roderic' ? defense(u) : pv ? u.pvMax * pv : atk(u)) * mult * multElement(u.element, cible.element) * (100 / (100 + defense(cible) * (1 - perce))) * (0.95 + 0.1 * rng());
    if (u.id === 'fenna' && actif(cible, 'lent')) n *= 1 + p3(u, 0.1, 0.15);
    if (u.id === 'ombrelin' && cible.pv < cible.pvMax / 2) n *= 1 + p3(u, 0.15, 0.22);
    if (u.id === 'vespera' && affaibli(cible)) n *= 1 + p3(u, 0.15, 0.22);
    if (u.arme?.id === 'arc' && cible.pv > cible.pvMax * 0.7) n *= 1 + u.arme.v / 100;
    if (u.arme?.id === 'criniere') n *= 1 + (u.arme.v * u.c.criniere) / 100;
    if (u.arme?.id === 'faux') { u.c.fauche ??= cible.uid; if (u.c.fauche !== cible.uid) n *= 1 + u.arme.v / 100; } // Faux des Moissons : à partir du 2e ennemi touché
    if (u.c.flux) n *= 1 + 0.02 * u.c.flux;
    if (u.c.mult) n *= u.c.mult; // Galons d'Aldric : attaque de base réduite
    const varr = allieVivant(u, 'varr');
    if (varr) n *= 1 + 0.03 * varr.c.analyse;
    if (posture(cible, 2)) n *= 0.75;
    if (cible.c.ourse) n *= 0.8; // Orsane en ourse
    if (u.c.lance && u.sets4.includes('magma')) n *= 1.2; // set Magma
    if (u.sets4.includes('sentence') && cible.pv < cible.pvMax * 0.4) n *= 1.25; // set Sentence
    if (u.sets4.includes('voile')) n *= 1 + 0.06 * Math.min(4, nbMalus(cible)); // set Voile
    const liora = allieVivant(u, 'liora');
    if (liora && u.boucliers.some((b) => b.montant > 0 && b.fin > u.n)) n *= 1 + a5(liora, 0.1, 0.15);
    const morgue = allieVivant(u, 'morgue');
    if (morgue && cible.pv < cible.pvMax * 0.4) n *= 1 + p3(morgue, 0.15, 0.22);
    const grondhal = allieVivant(cible, 'grondhal');
    if (grondhal) n *= 1 - p3(grondhal, 0.08, 0.12);
    if (tour >= REGLES.rampeDebut) n *= 1 + REGLES.rampeParTour * (tour - REGLES.rampeDebut + 1);
    n *= 1 - somme(cible, 'reduc');
    let tauxCrit = u.base.crit + u.mods.crit + somme(u, 'critPlus') + (u.id === 'jin' ? 10 * u.c.conc : 0) + (u.arme?.id === 'faucon' ? u.arme.v * u.c.faucon : 0) + (u.c.butin ? 25 : 0) + objetVal(u, 'arme');
    if (u.id === 'cendrine' && actif(cible, 'brulure')) tauxCrit += p3(u, 10, 15);
    const crit = (rng() < tauxCrit / 100 || sur);
    if (crit) { n *= (u.base.critDmg + u.mods.critDmg + objetVal(u, 'arme') + (u.id === 'aurel' ? p3(u, 0, 10) : 0) + (u.id === 'kaira' && cible.pv > cible.pvMax * 0.7 ? p3(u, 25, 35) : 0) + (u.arme?.id === 'crocs' ? u.arme.v * u.c.crocs : 0)) / 100; if (u.id === 'valka') u.c.valka = Math.min(p3(u, 5, 8), u.c.valka + 1); if (u.arme?.id === 'faucon' && u.c.faucon < 5) u.c.faucon++; if (u.arme?.id === 'crocs' && u.c.crocs < 8) u.c.crocs++; }
    const partages = partager(u, cible, n); n -= partages;
    // Pacte funèbre : tant qu'elle est debout, Cendrelune prend 30 % des dégâts des coups que reçoivent ses alliés
    const pacte = cible.id !== 'cendrelune' && !cible.c.fin && allies(cible).find((a) => a.id === 'cendrelune');
    if (pacte) { const p = n * 0.3; n -= p; blesser(u, pacte, p); }
    const iEvt = evts.length, enForme = cible.pv > cible.pvMax * 0.7, cauchemar = actif(cible, 'cauchemar');
    const fait = blesser(u, cible, n);
    if (u.c.butin && u.pv > 0 && fait > 0) soigner(u, u, fait * 0.25, '', true); // butin de la Prime : vol de vie
    if (u.id === 'valka' && enForme) ajouterEffet(u, 'critPlus', 2, NV('critPlus'), u);
    if (crit) evts[iEvt].crit = true;
    if (crit && cible.id === 'thalassa' && cible.c.vagues > 0 && cible.pv > 0) { cible.c.vagues--; cible.c.brisees++; log(`🌊 ${nomC(u)} brise une Vague de ${nomC(cible)} (${cible.c.vagues})`); }
    const el = multElement(u.element, cible.element);
    log(`${nomC(u)} → ${nomC(cible)} : -${fait}${crit ? ' 💥' : ''}${el > 1 ? ' ⬆️' : el < 1 ? ' ⬇️' : ''}${ombre ? ' 👤' : ''}${partages ? ` 💧 ${Math.round(partages)} partagés` : ''}`);
    if (cible.pv > 0 && !ombre) cible.energie = Math.min(REGLES.energieMax, cible.energie + R.energieCoup);
    if (actif(cible, 'braise') && u.pv > 0) { ajouterEffet(u, 'brulure', 2, REGLES.brulure * atk(cible), cible); avancer(u, -10); }
    if (u.arme?.id === 'sanguine' && u.pv > 0) soigner(u, u, (fait * u.arme.v) / 100, '', true);
    if (cible.arme?.id === 'lanterne' && cible.pv > 0 && !ombre && ++cible.c.coups >= 2) { // Lanterne des Lucioles
      cible.c.coups = 0; avancer(cible, cible.arme.v);
      const a = blesses(cible).find((x) => x !== cible); if (a) avancer(a, cible.arme.v);
      log(`🏮 Lanterne des Lucioles : ${nomC(cible)}${a ? ` et ${nomC(a)} avancent` : ' avance'} de ${cible.arme.v} %`);
    }
    if (u.c.solo && u.pv > 0) soigner(u, u, fait * 0.25, '', true); // Seul contre tous (Ombo) : vol de vie
    if (u.id === 'dragan') soigner(u, u, fait * p3(u, 0.25, 0.35), '', true);
    if (cauchemar && u.pv > 0) soigner(u, u, fait * 0.1, ' (Cauchemar)', true);
    if (!ombre) nuee(cible, u, true);
    if (cible.id === 'skadi' && cible.pv > 0 && !u.c.peau) { u.c.peau = true; givrer(u); } // Peau de glace
    // Mode Exécution (Roderic) : une chance par action ennemie, jouée après celle-ci (ripostes)
    if (cible.id === 'roderic' && cible.pv > 0 && !cible.c.riposte && !contre) cible.c.riposte = rng() < Math.min(0.6, 0.35 + Math.floor(defense(cible) / 20) / 100) ? u.uid : 'non';
    // Garde (Jin) : à 2 Concentrations ou plus, une fois par tour, il tranche l'ennemi qui le frappe ou qui frappe un allié, zones comprises (joué dans ripostes)
    if (!contre && !ombre && u.camp !== cible.camp) { const j = allieVivant(cible, 'jin'); if (j && j.c.conc >= GARDE && !j.c.ripJin && !j.c.riposte) j.c.riposte = u.uid; }
    // Contre-attaque (mods.contre) : jouée dans ripostes, une fois entre deux de ses tours
    if (cible.mods.contre && cible.pv > 0 && !contre && !ombre && u.camp !== cible.camp && !cible.c.aContre && !cible.c.riposte && rng() < cible.mods.contre) cible.c.riposte = u.uid;
    // Rage de l'ourse (Orsane) : chaque coup direct d'un ennemi, 5 au plus
    if (cible.id === 'orsane' && cible.pv > 0 && cible.c.rage < 5 && u.camp !== cible.camp) { cible.c.rage++; log(`🐻 ${nomC(cible)} enrage (${cible.c.rage}/5)`); }
    // Style (Dorian) : chaque coup direct d'un ennemi lui fait perdre un rang
    if (cible.id === 'dorian' && cible.pv > 0 && cible.c.style > 0 && u.camp !== cible.camp) { cible.c.style--; log(`🎭 ${nomC(cible)} redescend au rang ${RANGS[cible.c.style]}`); }
    const renvoi = actif(cible, 'renvoi');
    if (renvoi && u.pv > 0) { const r = blesser(cible, u, fait * renvoi.valeur); log(`↩️ ${nomC(u)} subit ${r} renvoyés`); }
    if (cible.sets4.includes('ronces') && u.pv > 0 && fait > 0 && !ombre) { const r = blesser(cible, u, fait * 0.12); log(`🌿 Ronces : ${nomC(u)} subit ${r} renvoyés`); } // set Ronces
    if (cible.arme?.id === 'miroir' && u.pv > 0 && fait > 0) { const r = blesser(cible, u, (fait * cible.arme.v) / 100); log(`🪞 Miroir d'épines : ${nomC(u)} subit ${r} renvoyés`); }
    return fait;
  }

  /** Contre-attaques des Caporaux d'Aldric (60 % ATK, une fois par tour), de Jin, de Roderic et de ceux qui ont mods.contre : après l'action de l'ennemi qui l'a frappé, avec son attaque de base (pas s'il est étourdi ou gelé). */
  let contre = false;
  function ripostes() {
    for (const r of unites) {
      if ((r.id !== 'roderic' && r.id !== 'jin' && !r.mods.contre) || !r.c.riposte) continue;
      const c = unites.find((x) => x.uid === r.c.riposte); r.c.riposte = null;
      if (!c || c.pv <= 0 || r.pv <= 0 || r.c.etourdi || r.c.gel || r.c.fracture) continue;
      if (r.id === 'jin') {
        r.c.ripJin = true; filmer('attaque', r); if (scene) scene.nom = 'Garde';
        log(`🌊 ${nomC(r)} tranche depuis sa garde`);
        contre = true; frapper(r, c, a5(r, 0.6, 1.2)); contre = false;
        continue;
      }
      filmer('attaque', r); if (scene) scene.nom = 'Contre-attaque';
      log(`⚔️ ${nomC(r)} contre-attaque`);
      contre = true;
      if (r.id === 'roderic') BASIQUES.roderic(r, c, p3(r, false, true)); else { r.c.aContre = true; (BASIQUES[r.id] ?? ((x, y) => frapper(x, y, 1.0)))(r, c); }
      contre = false;
    }
  }

  // ── Mirabelle, Isaure, Malrik
  /** Double de Mirabelle : l'allié debout avec la plus grosse ATK. S'il tombe, un autre prend sa place. */
  function doubleDe(u) {
    const al = allies(u).filter((a) => a !== u);
    let d = al.find((a) => a.c.double);
    if (!d && al.length) {
      for (const x of unites) if (x.camp === u.camp) x.c.double = false;
      d = al.reduce((a, b) => (atk(b) > atk(a) ? b : a)); d.c.double = true;
      log(`🎩 ${nomC(d)} devient le Double de ${u.nom}`);
    }
    return d ?? null;
  }
  const charger = (u, n) => { u.energie = Math.min(REGLES.energieMax, u.energie + n); };
  /** Une ombre de plus pour Malrik (4 au plus). */
  function invoquer(u) { if (u.c.ombres < 4) { u.c.ombres++; log(`👤 ${nomC(u)} : ${u.c.ombres} ombre(s)`); } }
  /** Mélodies d'Orphéa : 0 = ATK, 1 = énergie, 2 = soin. force : 1, ou 2 pour Grand Chœur. */
  function melodie(u, n, force = 1) {
    const k = force * p3(u, 1, 1.2);
    for (const a of allies(u)) {
      if (n === 0) ajouterEffet(a, 'atkPlus', p3(u, 2, 3), NV('atkPlus'), u);
      if (n === 1) charger(a, Math.round(10 * k));
      if (n === 2) soigner(u, a, atk(u) * 0.9 * k);
    }
    log(`🎵 ${nomC(u)} : ${['ATK + aux alliés', `+${Math.round(10 * k)} énergie aux alliés`, 'soigne l\'équipe'][n]}`);
  }
  /** Bastien monte d'un grade (Appel aux armes, ou 3 Serments consommés) : ses stats passent à la part de STATS_GRADE (il gagne la différence de PV) ; Paladin, il perd ses malus et récupère 25 % de ses PV. */
  function promouvoir(u, b) {
    b.pv += Math.max(0, changerGrade(b, b.c.galon + 1));
    if (b.c.galon === 2) { purger(b); soigner(u, b, b.pvMax * 0.25, ' (Paladin)'); }
    if (scene) scene.pour = b.uid;
    log(`⚔️ ${nomC(b)} devient ${GRADES_CHEVALIER[b.c.galon]}`);
    if (p3(u, false, true)) proteger(b, b.pvMax * 0.2, 2, u); // Adoubement (éveil +2) : bouclier de 20 % de ses PV max pour Bastien
  }
  /** Passifs qui suivent une action. cible : celle d'une attaque simple, null pour toute autre action ; capacite : elle vient d'être lancée. */
  function apresAction(u, cible = null, capacite = false) {
    if (u.pv <= 0) return;
    // Serment du Lige : chaque fois qu'Aéline joue, Bastien fait une attaque de base et gagne 1 Serment, jamais perdu. À 3, il les consomme et monte d'un grade (Paladin, il les garde)
    if (u.id === 'aeline') { const b = allies(u).find((x) => x.c.invoque && !x.c.absent); if (b && ennemis(u).length && !b.c.fracture) { log(`⚔️ ${nomC(b)} suit sa régente`); attaquer(b); } }
    if (u.id === 'orphea' && !capacite) { melodie(u, u.c.melodie); u.c.melodie = (u.c.melodie + 1) % 3; }
    if (u.id === 'mirabelle') {
      const d = doubleDe(u);
      if (d && cible && !d.c.fracture) { const c = cible.pv > 0 ? cible : cibleUnique(d); if (c) { log(`🎩 ${nomC(d)} frappe avec ${u.nom}`); frapper(d, c, p3(u, 0.8, 1.1)); } }
      if (d && d.pv > 0) charger(d, p3(u, 15, 22));
      // Tour de passe-passe : une chance sur deux d'avancer sa jauge et celle de l'allié le plus en retard
      if (cible && rng() < 0.5) {
        const l = allies(u).filter((a) => a !== u), a = l.length ? l.reduce((x, y) => (y.jauge < x.jauge ? y : x)) : null;
        avancer(u, 20); if (a) avancer(a, 20);
        log(`🃏 ${nomC(u)}${a ? ` et ${nomC(a)} avancent leur` : ' avance sa'} jauge de tour de 20 %`);
      }
    }
    if (u.id === 'malrik' && cible) for (let i = 0; i < u.c.ombres && cible.pv > 0 && u.pv > 0; i++) frapper(u, cible, 0.4, { ombre: true });
    // Serment : l'allié paie en PV, Thémis avance et frappe la même cible (ou une autre, si elle est tombée)
    const themis = u.c.serment && cible && allieVivant(u, 'themis');
    if (themis) {
      const prix = Math.min(u.pv - 1, Math.round(u.pv * p3(themis, 0.08, 0.05)));
      if (prix > 0) { u.pv -= prix; evts.push({ uid: u.uid, n: prix, partage: true }); sang(u, prix); log(`⚖️ Serment : ${nomC(u)} perd ${prix} PV`); }
      avancer(themis, p3(themis, 15, 20));
      const c = cible.pv > 0 ? cible : cibleUnique(themis);
      if (c && !themis.c.fracture) { frapper(themis, c, 5 / 9); accuser(c); }
    }
    if (cible) soinsBase(u);
  }

  // ── Contrôle
  /** Chance d'étourdir : la cible perd sa prochaine action (ne se cumule pas). */
  function etourdir(cible, chance) {
    if (cible.pv <= 0 || cible.def.boss || rng() >= chance || resiste(cible)) return;
    cible.c.etourdi = 1; log(`💫 ${nomC(cible)} est étourdi`);
  }
  /** Vole jusqu'à n énergie à chaque ennemi et la partage entre les alliés : [total volé, part de chacun]. */
  function voler(u, n) {
    let pris = 0;
    for (const e of ennemis(u)) { const k = Math.min(e.energie, n); e.energie -= k; pris += k; }
    const al = allies(u), part = al.length ? Math.floor(pris / al.length) : 0;
    for (const a of al) a.energie = Math.min(REGLES.energieMax, a.energie + part);
    return [pris, part];
  }

  // ── Attaques de base
  /** Attaques de base particulières : (u, cible). Les autres : un coup de 100 % ATK. Textes dans personnages.js (BASIQUES). */
  const BASIQUES = {
    valka: (u, c) => { frapper(u, c, 0.55); if (u.pv > 0) frapper(u, c.pv > 0 ? c : cibleUnique(u), 0.55); },
    solenne: (u, c) => { frapper(u, c, 0.85); frapperAutre(u, c, 0.3); },
    kaira: (u, c) => frapper(u, c, 1.0, { perce: 0.2 }),
    // Coup de taille : Paladin, il touche aussi un 2e ennemi à 50 %
    // Serment du Lige : chaque attaque de base lui donne 1 Serment (3 au maximum) ; seul l'Appel aux armes le fait monter de grade
    bastien: (u, c) => {
      frapper(u, c, 1.0);
      if (u.c.galon >= 2 && u.pv > 0) { const d = visibles(ennemis(u)).filter((e) => e !== c && e.pv > 0); if (d.length) frapper(u, d.reduce((a, b) => (b.pv < a.pv ? b : a)), 0.5); }
      if (u.pv <= 0) return;
      if (u.c.lige < 3) { u.c.lige++; log(`⚔️ ${nomC(u)} : Serment ${u.c.lige}`); }
    },
    // Bénédiction royale : elle n'attaque pas. L'allié le plus bas perd 1 malus, chaque allié (Bastien compris) récupère 10 % de ses PV max
    aeline: (u) => {
      u.c.medite = true;
      const a = allies(u).reduce((x, y) => (y.pv / y.pvMax < x.pv / x.pvMax ? y : x));
      if (nbMalus(a)) purgerUn(a);
      for (const x of allies(u)) soigner(u, x, x.pvMax * 0.1, ' (Bénédiction royale)');
    },
    // Estoc : C avance sa jauge de 25 %, B frappe un 2e ennemi à 50 % ATK, A vole 20 % des dégâts. Au rang S, tout est doublé
    cendrelune: (u, c) => { frapper(u, c, 1, { pv: 0.08 }); if (u.pv > 0) soigner(u, u, (u.pvMax - u.pv) * 0.1, ' (Griffe putride)'); },
    dorian: (u, c) => {
      const s = u.c.style, d = s >= 4 ? 2 : 1;
      let fait = frapper(u, c, 1.0);
      const autres = ennemis(u).filter((e) => e !== c);
      if (s >= 2 && u.pv > 0 && autres.length) fait += frapper(u, hasard(autres), 0.5 * d);
      if (s >= 3 && u.pv > 0 && fait > 0) soigner(u, u, fait * 0.2 * d, ' (Soif de lame)', true);
      if (s >= 1) avancer(u, 25 * d);
      styler(u);
    },
    nerissa: (u, c) => { frapper(u, c, 0.9); if (u.pv <= 0 || !(c?.pv > 0)) return; ajouterEffet(c, 'lent', 2, NV('lent'), u); if (u.pv > u.pvMax / 2) etourdir(c, 0.25); },
    lorelei: (u, c) => { frapper(u, c, 0.9); if (u.pv <= 0 || !(c?.pv > 0)) return; ajouterEffet(c, 'saignement', 3, SAIGNEMENT * atk(u), u); reveiller(c); },
    ashkar: (u, c) => { frapper(u, c, 0.8); petitEffet(c, 'brulure', 2, REGLES.brulure * atk(u), u); },
    // Sabre et pistolet : 80 % ATK au sabre, puis 40 % au pistolet sur la cible mise à prix (sinon sur la même), qui saigne. Chaque Saignement : 15 % ATK par tour, 2 tours (3 à l'éveil +2), et ils s'additionnent
    mareon: (u, c) => {
      frapper(u, c, 0.8); if (u.pv <= 0) return;
      const p = unites.find((x) => x.c.recherche === u.uid && x.pv > 0) ?? c;
      frapper(u, p, 0.4); if (p?.pv > 0) ajouterEffet(p, 'saignement', p3(u, 2, 3), SAIGNEMENT * atk(u), u);
    },
    ondine: (u, c) => { frapper(u, c, 0.9); },
    // Lance de braise : le sang de Drakaïa soigne l'allié le plus blessé. En dragon : tous les ennemis, sans rien payer
    drakaia: (u, c) => {
      if (u.c.dragon) {
        let f = 0; for (const e of ennemis(u)) { if (u.pv <= 0) break; f += frapper(u, e, 1, { pv: 0.18 }); }
        if (u.pv > 0) soigner(u, u, f * 0.3, ' (Feu de dragon)', true);
        return;
      }
      frapper(u, c, 1, { pv: 0.08 }); if (u.pv <= 0) return;
      const a = plusBlesse(u); sacrifier(u, 0.05); if (a) soigner(u, a, u.pvMax * 0.12, ' (Sang offert)');
    },
    kobalt: (u, c) => jeter(u, c),
    ombo: (u, c) => { frapper(u, c, 1.5); if (u.c.solo && u.pv > 0) { u.c.elan = Math.min(50, u.c.elan + 5); soigner(u, u, u.pvMax * 0.05, ' (Ovation)'); } },
    orsane: (u, c) => { frapper(u, c, u.c.ourse ? 1.1 : 0.9); if (u.c.ourse) frapperAutre(u, c, 1.1); },
    grondhal: (u, c) => { frapper(u, c, 0.75); frapperAutre(u, c, 0.75); },
    vaelor: (u, c) => { frapper(u, c, 0.9); etourdir(c, 0.1); },
    hestia: (u, c) => { frapper(u, c, 0.8); const a = plusBlesse(u); if (a) { const m = Math.round(a.pvMax * 0.03); proteger(a, m, 2, u); log(`🕯️ ${nomC(a)} : bouclier de ${donne(u, m)}`); } },
    sylvaris: (u, c) => { frapper(u, c, 0.8); const al = allies(u).filter((a) => a !== u); if (al.length) petitEffet(al.reduce((a, b) => (atk(b) > atk(a) ? b : a)), 'atkPlus', 1, NV('atkPlus'), u); },
    morvaine: (u, c) => { frapper(u, c, 0.9); petitEffet(c, 'atkMoins', 2, NV('atkMoins'), u); },
    belladone: (u, c) => { frapper(u, c, 0.9); petitEffet(c, 'fragile', 2, NV('fragile'), u); },
    ysolde: (u, c) => {
      frapper(u, c, 0.5);
      if (u.pv <= 0) return;
      const al = allies(u).filter((a) => a.c.songe < 2);
      if (al.length) { const a = hasard(al); donnerSonge(a, u); log(`🌙 ${nomC(a)} reçoit un Songe`); }
      const x = c.pv > 0 ? c : cibleUnique(u);
      if (x) { frapper(u, x, 0.5); if (u.pv > 0 && x.pv > 0 && rng() < 0.6) petitEffet(x, 'cauchemar', 2, 0.15, u); }
    },
    zahra: (u) => { for (const e of ennemis(u)) { if (u.pv <= 0) break; frapper(u, e, 0.45); if (e.pv > 0 && !resiste(e)) empoisonner(e); } log(`🦂 ${nomC(u)} empoisonne les ennemis`); },
    themis: (u, c) => { frapper(u, c, 1.0); accuser(c); },
    skadi: (u, c) => { frapper(u, c, 0.8); if (c.pv <= 0) return; if (c.c.gel) rendreGlace(c, p3(u, 0.6, 0.8), true); else givrer(c); },
    severine: (u, c) => { frapper(u, c, 1.1); if (u.pv > 0) { u.c.tourment = Math.min(100, u.c.tourment + 10); executer(u, c); } },
    celestia: (u, c) => { frapper(u, c, 1.0); avancer(c, -10); },
    // Ordre de charge : chaque allié gradé joue aussitôt sa propre attaque de base, à la puissance de son galon.
    aldric: (u, c) => {
      frapper(u, c, 0.9);
      for (const k of allies(u).filter((a) => a !== u && a.c.grade)) {
        if (u.pv <= 0 || !ennemis(u).length) break;
        if (k.pv <= 0 || k.c.fracture || k.c.gel) continue;
        log(`🎖️ ${nomC(k)} attaque avec Aldric (${PUISSANCE_GALON[k.c.grade] * 100} %)`);
        k.c.mult = PUISSANCE_GALON[k.c.grade];
        const x = attaquer(k);
        if (x && k.pv > 0) soinsBase(k);
        k.c.mult = 0;
        if (scene) { (scene.suite ??= []).push({ uid: k.uid, cible: x?.uid }); scene.pour = null; } // le jeu web montre ceux qui le suivent
      }
    },
    jin: (u, c) => { frapper(u, c, 1.1); if (u.pv > 0) u.c.conc = Math.min(3, u.c.conc + 1); },
    // sur : contre-attaque à l'éveil +2, le malus est certain
    roderic: (u, c, sur = false) => { for (let i = 0; i < 2 && u.pv > 0 && c.pv > 0; i++) { frapper(u, c, 0.6); if (c.pv > 0 && u.pv > 0 && (sur ? !i : rng() < 0.3)) petitEffet(c, 'defMoins', 2, NV('defMoins'), u); } },
    maera: (u, c) => { if (p3(u, false, true) && dissiper(c, '🌊')) presser(c); frapper(u, c, 1.0); if (u.pv > 0 && c.pv > 0 && rng() < 0.4) petitEffet(c, 'defMoins', 2, NV('defMoins'), u); },
    varr: (u, c) => { frapper(u, c, 0.95); c.energie = Math.max(0, c.energie - 10); if (u.pv > 0) u.c.analyse = Math.min(5, u.c.analyse + 1); },
    // À son tour, il soutient : un allié perd tous ses malus, l'équipe se régénère. Hors de son tour (main-forte, galon d'Aldric…), il enflamme la cible et recule sa jauge de tour.
    bramgar: (u, c) => {
      if (u === joueur) {
        u.c.medite = true;
        const poids = (x) => nbMalus(x) + (x.c.etourdi ? 2 : 0), a = (u.choix && allies(u).find((x) => x.uid === u.choix)) || allies(u).reduce((x, y) => (poids(y) > poids(x) ? y : x));
        if (poids(a)) { purger(a); log(`🧰 ${nomC(a)} perd ses malus`); }
        for (const x of allies(u)) ajouterEffet(x, 'regen', 2, x.pvMax * 0.04, u);
        return;
      }
      if (!resiste(c)) { // 2 Brûlures au plus par ennemi : les nouvelles remplacent les siennes
        c.effets = c.effets.filter((e) => !(e.type === 'brulure' && e.src === u));
        for (let i = 0; i < 2; i++) c.effets.push({ type: 'brulure', fin: finDe(c, 2), valeur: 0.15 * atk(u), src: u });
        trame(c, false, u); nuee(c, u);
      }
      avancer(c, c.def.boss ? -5 : -15);
    },
    // Démonstration : Tilleul ne frappe jamais (sauf seul, bâton à 80 % ATK). Son Disciple frappe la cible à 45 % de son ATK, et Tilleul le soigne.
    // Sans Disciple en état de frapper : Méditation, soin de l'allié le plus blessé.
    tilleul: (u, c) => {
      if (seul(u)) { frapper(u, c, 0.8); return; }
      u.c.medite = true;
      const d = allies(u).find((a) => a !== u && a.c.disciple && a.c.maitre === u.uid && !a.c.fracture && !a.c.gel);
      const a = d ?? plusBlesse(u); if (!a) return;
      if (d && scene) scene.pour = d.uid; // le jeu web montre le Disciple qui frappe
      if (d) { log(`🍃 ${nomC(d)} reproduit le geste de ${nomC(u)}`); const m = d.c.mult; d.c.mult = u.c.mult; frapper(d, c, p3(u, 0.45, 1.3)); d.c.mult = m; if (u.pv > 0) soigner(u, d, u.pvMax * 0.08, ' (Démonstration)'); }
      else soigner(u, a, u.pvMax * 0.15, ' (Méditation)');
      if (u.pv > 0 && a.pv > 0 && p3(u, false, true) && affaibli(a)) { purgerUn(a); log(`🍃 ${nomC(a)} perd un malus`); }
    },
    kaelen: (u, c) => {
      frapper(u, c, u.c.posture === 1 ? 1.2 : 0.8);
      if (u.pv <= 0) return;
      if (u.c.posture === 2) proteger(u, Math.round(u.pvMax * 0.08), 2, u);
      if (u.c.posture === 3) { const a = plusBlesse(u); if (a) soigner(u, a, u.pvMax * 0.08, ' (Voie du Guide)'); }
    },
    golgoth: (u, c) => { frapper(u, c, 1.0); petitEffet(c, 'brulure', 1, REGLES.brulure * atk(u), u); },
    thalassa: (u, c) => { frapper(u, c, 0.9); if (c.pv > 0) avancer(c, -15); },
    sylvaran: (u, c) => { frapper(u, c, 0.9); if (c.pv > 0 && u.pv > 0) petitEffet(c, 'lent', 1, NV('lent'), u); },
    aurea: (u, c) => { frapper(u, c, 1.0); },
    nyxara: (u, c) => { frapper(u, c, 0.8); if (c.pv > 0 && u.pv > 0) { const t = hasard(['atkMoins', 'defMoins', 'lent']); petitEffet(c, t, 2, NV(t), u); } },
    evanne: (u, c) => { frapper(u, c, 1.0); if (u.pv <= 0) return; const n = prendreVie(c, 0.06 * (u.c.mult || 1)), a = plusBlesse(u); if (a && n) donnerVie(u, a, n); },
    liora: (u, c) => { frapper(u, c, 1.0); const a = u.pv > 0 && allies(u).reduce((x, y) => (y.pv / y.pvMax < x.pv / x.pvMax ? y : x)); if (a) proteger(a, Math.round(u.pvMax * 0.05), 2, u); },
    sybil: (u, c) => { frapper(u, c, 1.0); u.c.sauvegarde = Math.min(6, u.c.sauvegarde + 1); },
    rielle: (u, c) => { frapper(u, c, 1.0); if (u.pv > 0 && c.pv > 0 && rng() < 0.5) derober(u, c); },
    pyros: (u, c) => { const f = frapper(u, c, p3(u, 1.0, 1.25)); soigner(u, plusBlesse(u), f * p3(u, 0.5, 0.8), ' (Flamme vitale)', true); },
    isaure: (u, c) => { const f = frapper(u, c, 1), a = u.pv > 0 && plusBlesse(u); if (a) soigner(u, a, f * p3(u, 0.4, 0.6), ' (Lame de Grâce)', true); },
    // Soin de l'allié le plus blessé : PV max du healer, PV max de la cible ou PV manquants de la cible
    ...Object.fromEntries(Object.entries({ varn: (u) => u.pvMax * 0.05, maelis: (u) => u.pvMax * 0.04, sylve: (u, a) => a.pvMax * 0.03, lysa: (u, a) => (a.pvMax - a.pv) * 0.08, aube: (u, a) => (a.pvMax - a.pv) * 0.1 })
      .map(([id, n]) => [id, (u, c) => { frapper(u, c, 1.0); const a = plusBlesse(u); if (a) soigner(u, a, n(u, a), ` (${u.nom})`); }])),
  };
  /** Second coup d'une attaque de base, sur un autre ennemi au hasard (même si la cible provoque). */
  /** Style (Dorian) : +1 rang après chacune de ses actions, de D à S. */
  function styler(u) { if (u.pv > 0 && u.c.style < 4) { u.c.style++; log(`🎭 ${nomC(u)} passe au rang ${RANGS[u.c.style]}`); } }
  /** Kobalt : 50 % ATK par carte qu'il lui reste ; si la cible tombe, les cartes suivantes partent sur un autre ennemi. */
  function jeter(u, c) {
    for (let i = 0, n = u.c.cartes; i < n && u.pv > 0; i++) {
      if (!(c?.pv > 0)) { const en = ennemis(u); if (!en.length) return; c = hasard(en); }
      frapper(u, c, 0.5);
    }
  }
  function frapperAutre(u, cible, mult) { const en = ennemis(u).filter((e) => e !== cible); if (en.length && u.pv > 0) frapper(u, hasard(en), mult); }
  /** Attaques de base qui soignent : Elwyn l'allié le plus blessé (le surplus devient un bouclier), Naïa les deux alliés les plus bas en % de PV. */
  function soinsBase(u) {
    if (u.id === 'elwyn') { const a = plusBlesse(u); if (a) soigner(u, a, a.pvMax * p3(u, 0.08, 0.11), ' (Surabondance)'); }
    if (u.id === 'naia') for (const a of allies(u).sort((x, y) => x.pv / x.pvMax - y.pv / y.pvMax).slice(0, 2)) soigner(u, a, u.pvMax * p3(u, 0.12, 0.15), ' (Ricochet)');
  }
  /** Attaque de base de u. Renvoie sa cible. */
  function attaquer(u) {
    const c = cibleUnique(u);
    u.c.medite = false;
    if (c) (BASIQUES[u.id] ?? ((x, y) => frapper(x, y, 1.0)))(u, c);
    if (u.arme?.id === 'criniere' && u.c.criniere < 5) u.c.criniere++;
    if (u.arme?.id === 'boussole' && u.pv > 0) { const l = allies(u).filter((a) => a !== u && !a.c.invoque); if (l.length) charger(l.reduce((x, y) => (y.energie < x.energie ? y : x)), u.arme.v); }
    if (u.c.medite) return c; // Tilleul n'a pas frappé : pas d'effet d'arme
    if (u.arme?.id === 'grimoire' && c?.pv > 0 && u.pv > 0 && rng() < u.arme.v / 100) petitEffet(c, 'defMoins', 1, NV('defMoins'), u.arme);
    if (u.arme?.id === 'torche' && c?.pv > 0 && u.pv > 0 && rng() < u.arme.v / 100) ajouterEffet(c, 'brulure', 2, REGLES.brulure * atk(u), u);
    if (u.arme?.id === 'fiole' && c?.pv > 0 && u.pv > 0 && rng() < u.arme.v / 100) petitEffet(c, 'lent', 1, NV('lent'), u.arme);
    if (u.arme?.id === 'griffe' && c?.pv > 0 && u.pv > 0 && rng() < u.arme.v / 100) petitEffet(c, 'atkMoins', 1, NV('atkMoins'), u.arme);
    return c;
  }

  /** Armes dont l'effet part après la capacité de celui qui les porte. */
  function armeCapacite(u) {
    if (u.pv <= 0) return;
    const v = u.arme?.v;
    if (u.arme?.id === 'eventail') { const l = ennemis(u); if (l.length) { const e = l.reduce((x, y) => (atk(y) > atk(x) ? y : x)); ajouterEffet(e, 'atkMoins', v, NV('atkMoins'), u.arme); log(`🪭 Éventail des Mirages : ${nomC(e)} subit ATK − pendant ${v} tours`); } }
    if (u.arme?.id === 'ages') { const a = blesses(u).find((x) => x !== u); for (const x of [u, a]) if (x) proteger(x, Math.round((u.pvMax * v) / 100), 2, u); log(`🐢 Carapace des Âges : bouclier pour ${nomC(u)}${a ? ` et ${nomC(a)}` : ''}`); }
    if (u.arme?.id === 'codex') { charger(u, v); log(`📘 Codex Infini : ${nomC(u)} garde ${v} énergie`); }
    if (u.arme?.id === 'plastron' && u.c.plastron < 3) { u.c.plastron++; const k = Math.round((u.pvBase * v) / 100); u.pvMax += k; u.pv += k; log(`🛡️ Plastron du Gladiateur : ${nomC(u)} gagne ${k} PV max`); }
    if (u.arme?.id === 'pavillon') { avancer(u, v); log(`🏴 Pavillon Noir : ${nomC(u)} avance sa jauge de tour de ${v} %`); }
    if (u.arme?.id === 'perle') { const l = blesses(u).filter(affaibli).slice(0, v); for (const a of l) purgerUn(a); if (l.length) log(`🐚 Perle de Sirène : ${l.map(nomC).join(', ')} perd${l.length > 1 ? 'ent' : ''} un malus`); }
    if (u.arme?.id === 'sablier') { const l = allies(u).filter((a) => a !== u); if (l.length) { const a = l.reduce((x, y) => (y.jauge < x.jauge ? y : x)); avancer(a, u.arme.v); log(`⏳ Sablier d'Éon : ${nomC(a)} avance sa jauge de tour de ${u.arme.v} %`); } }
    if (u.arme?.id === 'chaines') { const l = ennemis(u); if (l.length) { const e = l.reduce((x, y) => (y.jauge > x.jauge ? y : x)); avancer(e, -u.arme.v); log(`⛓️ Chaînes du Néant : ${nomC(e)} recule sa jauge de tour de ${u.arme.v} %`); } }
    if (u.arme?.id === 'banniere') { for (const a of allies(u)) if (a !== u) charger(a, u.arme.v); log(`🚩 Bannière de ralliement : +${u.arme.v} énergie aux alliés`); }
    if (u.arme?.id === 'abime') { const l = ennemis(u); if (l.length) { const e = l.reduce((x, y) => (y.energie > x.energie ? y : x)), n = Math.round((e.energie * u.arme.v) / 100); if (n) { e.energie -= n; charger(u, n); log(`👁️ Œil de l'Abîme : ${nomC(u)} vole ${n} énergie à ${nomC(e)}`); } } }
  }

  /** Sets Éclipse et Courant : après la capacité de celui qui les porte. */
  function setCapacite(u) {
    if (u.pv <= 0) return;
    if (u.sets4.includes('eclipse')) { const l = ennemis(u).filter((e) => affaibli(e) && !e.def.boss); for (const e of l) avancer(e, -10); if (l.length) log(`🌘 Éclipse : ${l.map(nomC).join(', ')} recule${l.length > 1 ? 'nt' : ''} de 10 %`); }
    if (u.sets4.includes('courant')) { avancer(u, 25); log(`🌀 Courant : ${nomC(u)} avance sa jauge de tour de 25 %`); }
  }
  /** Lance la capacité de u (c.lance : les coups qu'elle porte profitent du set Magma). */
  function lancer(u) { u.c.lance = true; ACTIVES[u.id]?.(u); u.c.lance = false; }

  // ── Capacités actives
  /** Bramgar donne l'objet t à l'allié a, jusqu'à la fin du combat. */
  function livrer(u, a, t) {
    const [nom] = OBJETS[t];
    a.c.objet = t; a.c.objetSrc = u.uid;
    if (scene) { scene.pour = a.uid; scene.nom = `Livraison : ${nom}`; }
    log(`🧰 ${nomC(u)} donne ${t === 'jetpack' ? 'un' : 'une'} ${nom} à ${nomC(a)}`);
    charger(a, p3(u, 15, 40));
  }
  const ACTIVES = {
    // Lame du Serment : 160 % ATK, bouclier de 15 % de ses PV max pour lui et Aéline (2 tours), puis il provoque 1 tour
    bastien: (u) => {
      const c = cibleUnique(u);
      if (c) frapper(u, c, 1.6);
      if (u.pv <= 0) return;
      const sh = u.pvMax * 0.15;
      proteger(u, sh, 2, u);
      const a = allieVivant(u, 'aeline'); if (a) proteger(a, sh, 2, u);
      ajouterEffet(u, 'provoc', 1);
      log(`⚔️ ${nomC(u)} prête le Serment`);
    },
    brannoc: (u) => { const c = cibleUnique(u); frapper(u, c, a5(u, 1.5, 1.9)); if (c?.pv > 0) ajouterEffet(c, 'brulure', 2, REGLES.brulure * atk(u), u); },
    pique: (u) => { for (let i = 0; i < a5(u, 2, 3); i++) frapper(u, cibleUnique(u), 0.9); },
    gorm: (u) => { ajouterEffet(u, 'provoc', 2); const r = a5(u, 0.2, 0.35); ajouterEffet(u, 'reduc', 2, r); const [pris, part] = voler(u, 10); log(`🌿 ${nomC(u)} provoque les ennemis (-${Math.round(r * 100)} % de dégâts subis), ${pris} énergie volée (+${part} par allié)`); },
    fenna: (u) => { for (const e of ennemis(u)) { frapper(u, e, a5(u, 0.8, 1.0)); if (e.pv > 0) { ajouterEffet(e, 'lent', a5(u, 2, 3), NV('lent'), u); ajouterEffet(e, 'defMoins', 2, NV('defMoins'), u); } } },
    lysa: (u) => { for (const a of allies(u)) soigner(u, a, (a.pvMax - a.pv) * a5(u, 0.4, 0.5)); log(`💧 ${nomC(u)} soigne toute l'équipe`); },
    alba: (u) => { for (const a of allies(u)) { ajouterEffet(a, 'atkPlus', a5(u, 2, 3), NV('atkPlus', 2), u); if (a !== u) avancer(a, 15); } log(`☀️ ${nomC(u)} : ATK ++ aux alliés, jauge de tour +15 %`); },
    ombrelin: (u) => frapper(u, cibleUnique(u), a5(u, 2.0, 2.6)),
    ignara: (u) => { for (const e of ennemis(u)) { frapper(u, e, a5(u, 0.8, 1.0)); if (e.pv > 0) ajouterEffet(e, 'brulure', 2, REGLES.brulure * atk(u), u); } },
    varn: (u) => { const m = Math.round(u.pvMax * a5(u, 0.1, 0.14)); for (const a of allies(u)) proteger(a, m, 3, u); log(`💧 ${nomC(u)} : bouclier de ${donne(u, m)} à toute l'équipe`); },
    sylve: (u) => { for (const a of allies(u)) { soigner(u, a, a.pvMax * a5(u, 0.1, 0.13)); ajouterEffet(a, 'regen', a5(u, 2, 3), a.pvMax * 0.04, u); } log(`🌿 ${nomC(u)} : floraison sur l'équipe`); },
    kesh: (u) => { for (const e of ennemis(u)) ajouterEffet(e, 'atkMoins', a5(u, 2, 3), NV('atkMoins'), u); log(`💧 ${nomC(u)} : ATK − aux ennemis`); },
    aurel: (u) => { const f = frapper(u, cibleUnique(u), a5(u, 2.2, 2.7)); soigner(u, u, f * a5(u, 0.3, 0.4), '', true); },
    valka: (u) => { for (let i = 0; i < a5(u, 3, 4); i++) { const en = ennemis(u); if (en.length) frapper(u, hasard(en), 1.85); } },
    ondine: (u) => {
      for (const e of ennemis(u)) frapper(u, e, a5(u, 1.0, 1.7));
      const n = a5(u, 25, 40);
      for (const a of allies(u)) if (a !== u) avancer(a, n);
      log(`🌊 ${nomC(u)} : jauge de tour des alliés +${n} %`);
    },
    cendrine: (u) => {
      const en = [...ennemis(u)];
      for (let i = 0; i < a5(u, 2, 3) && en.length; i++) {
        const e = en.splice(Math.floor(rng() * en.length), 1)[0];
        frapper(u, e, 0.9); if (e.pv > 0) ajouterEffet(e, 'brulure', 2, REGLES.brulure * atk(u), u);
      }
    },
    torrek: (u) => { const d = a5(u, 2, 3); ajouterEffet(u, 'provoc', d); ajouterEffet(u, 'braise', d); log(`🔥 ${nomC(u)} provoque : ceux qui le frappent brûlent`); },
    neree: (u) => { for (const e of ennemis(u)) { frapper(u, e, 0.6); if (e.pv <= 0) continue; ajouterEffet(e, 'lent', a5(u, 2, 3), NV('lent'), u); e.energie = Math.max(0, e.energie - 15); } log(`💧 ${nomC(u)} : VIT − et -15 énergie aux ennemis`); },
    bruyere: (u) => { const c = cibleUnique(u); frapper(u, c, a5(u, 1.3, 1.6)); if (c?.pv > 0) ajouterEffet(c, 'defMoins', a5(u, 2, 3), NV('defMoins'), u); },
    lucan: (u) => { const f = frapper(u, cibleUnique(u), a5(u, 1.4, 1.8)); soigner(u, plusBlesse(u), f * a5(u, 0.3, 0.4), ' (Frappe sacrée)', true); },
    aube: (u) => { const c = plusBlesse(u); if (!c) return; purger(c); soigner(u, c, (c.pvMax - c.pv) * a5(u, 0.7, 0.9), ' (Lumière douce)'); },
    nox: (u) => { const f = frapper(u, cibleUnique(u), a5(u, 1.3, 1.6)); soigner(u, u, f * a5(u, 0.5, 0.6), '', true); },
    morgue: (u) => { for (const e of ennemis(u)) { frapper(u, e, 0.5); if (e.pv > 0) ajouterEffet(e, 'defMoins', a5(u, 2, 3), NV('defMoins', 2), u); } log(`🌑 ${nomC(u)} : DEF −− aux ennemis`); },
    pyra: (u) => { for (const a of allies(u)) { ajouterEffet(a, 'critPlus', a5(u, 2, 3), NV('critPlus'), u); ajouterEffet(a, 'atkPlus', 2, NV('atkPlus'), u); } log(`🔥 ${nomC(u)} : Crit + et ATK + aux alliés`); },
    garrak: (u) => { const c = cibleUnique(u); if (c) frapper(u, c, a5(u, 1.8, 2.2) * (c.pv < c.pvMax / 2 ? 1.5 : 1)); },
    maelis: (u) => {
      for (const a of allies(u)) { soigner(u, a, u.pvMax * a5(u, 0.2, 0.25)); a.energie = Math.min(REGLES.energieMax, a.energie + a5(u, 12, 18)); }
      log(`💧 ${nomC(u)} soigne l'équipe (+${a5(u, 12, 18)} énergie)`);
    },
    ronce: (u) => { ajouterEffet(u, 'provoc', 2); ajouterEffet(u, 'regen', 2, u.pvMax * a5(u, 0.08, 0.12), u); log(`🌿 ${nomC(u)} s'enracine et provoque`); for (const e of ennemis(u)) etourdir(e, 0.2); },
    seraphin: (u) => { for (const a of allies(u)) { purger(a); proteger(a, Math.round(a.pvMax * a5(u, 0.09, 0.12)), 3, u); } log(`☀️ ${nomC(u)} : bouclier et purification de l'équipe`); },
    vespera: (u) => { for (const e of ennemis(u)) { frapper(u, e, a5(u, 0.9, 1.2)); if (e.pv > 0) ajouterEffet(e, 'antisoin', a5(u, 2, 3), NV('antisoin'), u); } },
    kael: (u) => { const c = cibleUnique(u); frapper(u, c, a5(u, 1.5, 2.0)); if (c && c.pv <= 0) { u.energie = 50; log(`🌑 ${nomC(u)} récupère 50 énergie`); } },
    pyros: (u) => {
      const morts = unites.filter((x) => x.camp === u.camp && x.pv <= 0 && !x.c.fin && !x.c.invoque);
      if (morts.length) {
        const m = morts[0]; m.pv = Math.round(m.pvMax * a5(u, 0.3, 0.45)); m.effets = []; m.boucliers = []; m.energie = 0; m.jauge = 0; m.c.etourdi = 0; m.c.venin = 0; m.c.faute = 0; viderGlace(m);
        log(`🔥 ${nomC(u)} ressuscite ${nomC(m)} (${m.pv} PV)`);
      } else { for (const a of allies(u)) soigner(u, a, atk(u) * a5(u, 1.75, 2.4)); log(`🔥 ${nomC(u)} soigne toute l'équipe`); }
    },
    // Moulinet et coup de grâce : 80 % ATK, -15 % DEF (2 tours) et Saignement de 15 % ATK à tous les ennemis (chaque Saignement s'ajoute aux autres), puis le coup de grâce sur la cible mise à prix (sinon l'ennemi qui a le moins de PV) :
    // 40 % ATK, +30 % par bonus ou malus qu'elle porte, chaque Saignement compris (+40 % à l'éveil +4), puis ils sont tous consommés (Venin et Fautes compris, pas le Givre ni l'étourdissement)
    mareon: (u) => {
      for (const e of ennemis(u)) { frapper(u, e, a5(u, 0.8, 1.0)); if (e.pv > 0) { ajouterEffet(e, 'defMoins', 2, NV('defMoins'), u); ajouterEffet(e, 'saignement', p3(u, 2, 3), SAIGNEMENT * atk(u), u); } }
      if (u.pv <= 0) return;
      const l = visibles(ennemis(u)).filter((e) => e.pv > 0);
      const p = unites.find((x) => x.c.recherche === u.uid && x.pv > 0) ?? (l.length ? l.reduce((x, y) => (y.pv < x.pv ? y : x)) : null);
      if (!p) return;
      const effets = p.effets.filter((e) => (BONUS.includes(e.type) || MALUS.includes(e.type)) && e.fin > p.n), n = effets.length + (p.c.venin > 0) + (p.c.faute > 0);
      log(`🏴‍☠️ Coup de grâce : ${n} effet${n > 1 ? 's' : ''} consommé${n > 1 ? 's' : ''} sur ${nomC(p)}`);
      frapper(u, p, 0.4 + a5(u, 0.3, 0.4) * n);
      p.effets = p.effets.filter((e) => !effets.includes(e)); p.c.venin = 0; p.c.faute = 0;
    },
    sylvaris: (u) => { const d = a5(u, 3, 4); for (const a of allies(u)) { ajouterEffet(a, 'atkPlus', d, NV('atkPlus'), u); ajouterEffet(a, 'defPlus', d, NV('defPlus'), u); ajouterEffet(a, 'vitPlus', d, NV('vitPlus'), u); } log(`🌿 ${nomC(u)} : ATK +, DEF + et VIT + aux alliés`); },
    grondhal: (u) => {
      for (const e of ennemis(u)) {
        frapper(u, e, a5(u, 1.4, 2));
        avancer(e, -p3(u, 20, 30));
        etourdir(e, a5(u, 0.25, 0.35));
      }
    },
    solenne: (u) => { for (const e of ennemis(u)) frapper(u, e, a5(u, 1.6, 2.3) * (e.pv > e.pvMax * 0.7 ? 1.6 : 1)); },
    kaira: (u) => { const c = cibleUnique(u); if (c) frapper(u, c, a5(u, 2.7, 3), { perce: a5(u, 0.4, 0.6), sur: c.pv > c.pvMax * 0.7 }); },
    morvaine: (u) => {
      for (const e of ennemis(u)) ajouterEffet(e, 'atkMoins', a5(u, 2, 3), NV('atkMoins', 2), u);
      const [pris, part] = voler(u, a5(u, 15, 25));
      log(`🐦‍⬛ ${nomC(u)} : ATK −− aux ennemis, ${pris} énergie volée (+${part} par allié)`);
    },
    elwyn: (u) => {
      for (const a of allies(u)) {
        purgerUn(a);
        soigner(u, a, a.pvMax * a5(u, 0.4, 0.45));
      }
      log(`🌿 ${nomC(u)} soigne et purifie l'équipe`);
    },
    ashkar: (u) => {
      for (const e of ennemis(u)) {
        const brule = actif(e, 'brulure');
        frapper(u, e, a5(u, 1.5, 1.75) * (brule ? 1 + a5(u, 0.6, 0.9) : 1));
        if (e.pv > 0) ajouterEffet(e, 'brulure', 2, REGLES.brulure * atk(u), u);
      }
    },
    mirabelle: (u) => {
      for (const e of ennemis(u)) frapper(u, e, 0.6);
      if (u.pv <= 0) return; // tombée sur un renvoi de dégâts
      const d = doubleDe(u);
      for (const a of allies(u)) ajouterEffet(a, 'vitPlus', 2, NV('vitPlus'), u);
      if (!d) return;
      charger(d, REGLES.energieMax); ajouterEffet(d, 'critPlus', 2, NV('critPlus', 2), u);
      const rejoue = a5(u, false, true); if (rejoue) avancer(d, REGLES.jauge);
      log(`🎩 ${nomC(d)} : énergie au maximum${rejoue ? ', et il rejoue aussitôt' : ''}`);
    },

    isaure: (u) => { // dégâts et soins selon ses propres PV max
      const part = a5(u, 0.14, 0.2);
      for (const e of ennemis(u)) frapper(u, e, 1, { pv: part });
      if (u.pv > 0) for (const a of allies(u)) soigner(u, a, u.pvMax * part, ' (Moisson sacrée)', true); // u.pv à 0 : tombée sur un renvoi de dégâts
    },

    malrik: (u) => {
      invoquer(u);
      frapper(u, cibleUnique(u), 2.5);
      for (let i = 0, n = u.c.ombres; i < n && u.pv > 0; i++) { const en = ennemis(u); if (en.length) frapper(u, hasard(en), a5(u, 0.5, 0.7), { ombre: true }); }
    },
    orphea: (u) => { if (u.stars >= 5) for (const a of allies(u)) purgerUn(a); for (const n of [0, 1, 2]) melodie(u, n, 2); },
    naia: (u) => {
      // D'abord tous au même pourcentage de PV (le total de l'équipe ne change pas), puis le soin
      const al = allies(u).filter((a) => !a.c.fracture), k = al.reduce((s, a) => s + a.pv, 0) / al.reduce((s, a) => s + a.pvMax, 0);
      for (const a of al) a.pv = Math.max(1, Math.round(a.pvMax * k));
      log(`⚖️ ${nomC(u)} : toute l'équipe à ${Math.round(k * 100)} % PV`);
      for (const a of al) { purger(a); soigner(u, a, a.pvMax * a5(u, 0.05, 0.07)); ajouterEffet(a, 'immortel', 2, 0, u); ajouterEffet(a, 'immunite', 2, 0, u); }
      log(`💧 ${nomC(u)} soigne et purifie l'équipe : aucun allié ne peut tomber ni recevoir de malus`);
    },
    hestia: (u) => { ajouterEffet(u, 'provoc', 2); for (const a of allies(u)) { if (u.stars >= 5) purger(a); ajouterEffet(a, 'immunite', 2, 0, u); } log(`🕯️ ${nomC(u)} provoque et protège l'équipe des malus`); },
    // Son passif rend déjà une partie des dégâts : le total de la capacité est de 60 %.
    drakaia: (u) => {
      const n = sacrifier(u, 0.25), m = Math.round(n * a5(u, 1, 1.4));
      log(`🐲 ${nomC(u)} sacrifie ${n} PV : bouclier de ${donne(u, m)} pour chaque allié`);
      for (const a of allies(u)) { proteger(a, m, 2, u); ajouterEffet(a, 'regen', 2, u.pvMax * 0.04, u); }
    },
    // Ourse : le tour en cours compte pour 1 (retiré à la fin de son tour)
    // Quinte fatale : 40 % ATK par carte à tous les ennemis ; à 1 ou 2 cartes, il en repioche une, puis attaque
    kobalt: (u) => {
      if (u.c.cartes <= 2) {
        u.c.cartes++; log(`🃏 ${nomC(u)} repioche une carte (il en a ${u.c.cartes})`);
        const c = cibleUnique(u); if (c) jeter(u, c);
        return;
      }
      const m = a5(u, 0.4, 0.6) * u.c.cartes;
      for (const e of ennemis(u)) { if (u.pv <= 0) return; frapper(u, e, m); }
    },
    ombo: (u) => {
      if (u.c.solo) ajouterEffet(u, 'atkPlus', 1, NV('atkPlus', 2), u);
      const l = ennemis(u);
      for (const e of l) { if (u.pv <= 0) return; if (e.pv > 0) { dissiper(e, '🏟️'); frapper(u, e, a5(u, 1.3, 1.6)); } }
      if (u.pv > 0 && l.some((e) => e.pv <= 0)) { soigner(u, u, u.pvMax * 0.2, ' (Grand final)'); avancer(u, REGLES.jauge); log(`🏟️ ${nomC(u)} salue la foule et rejoue aussitôt`); }
    },
    orsane: (u) => {
      const c = cibleUnique(u), m = a5(u, 1.5, 2.2);
      u.c.ourse = a5(u, 3, 4) + 1; log(`🐻 ${nomC(u)} devient une ourse pendant ${a5(u, 3, 4)} tours`);
      soigner(u, u, u.pvMax * 0.2, ' (Métamorphose)');
      frapper(u, c, m); frapperAutre(u, c, m);
    },
    dragan: (u) => { const f = frapper(u, cibleUnique(u), a5(u, 2.5, 3.1)); soigner(u, u, f * (0.6 - p3(u, 0.25, 0.35)), ' (Festin de sang)', true); },
    belladone: (u) => { for (const e of ennemis(u)) { frapper(u, e, a5(u, 1.3, 1.8)); if (e.pv > 0) { ajouterEffet(e, 'defMoins', a5(u, 2, 3), NV('defMoins'), u); ajouterEffet(e, 'antisoin', 2, NV('antisoin'), u); } } },
    ysolde: (u) => {
      for (const a of allies(u)) { ajouterEffet(a, 'atkPlus', 2, NV('atkPlus', a5(u, 1, 2)), u); donnerSonge(a, u); }
      log(`🌙 ${nomC(u)} : ATK ${u.stars >= 5 ? '++' : '+'} et un Songe aux alliés`);
      for (let i = 0; i < 3 && u.pv > 0; i++) for (const e of ennemis(u)) { frapper(u, e, 0.4); if (u.pv > 0 && e.pv > 0 && rng() < a5(u, 0.4, 0.5)) ajouterEffet(e, 'cauchemar', 2, 0.15, u); }
    },
    zahra: (u) => {
      for (let i = 0; i < 3 && u.pv > 0; i++) for (const e of ennemis(u)) { if (u.pv <= 0) break; frapper(u, e, a5(u, 0.4, 0.6)); if (e.pv > 0 && rng() < 0.5) dissiper(e); }
      if (u.pv <= 0) return;
      for (const e of ennemis(u)) { ajouterEffet(e, 'defMoins', 2, NV('defMoins', 2), u); ajouterEffet(e, 'atkMoins', 2, NV('atkMoins'), u); }
      log(`🦂 ${nomC(u)} : -40 % DEF et -15 % ATK aux ennemis`);
    },
    themis: (u) => {
      const n = Math.min(5, a5(u, 3, 4) + u.c.proces); u.c.proces++;
      log(`⚖️ ${nomC(u)} ouvre le Grand Procès (${n} coups)`);
      for (let i = 0; i < n && u.pv > 0; i++) for (const e of ennemis(u)) { if (u.pv <= 0) break; frapper(u, e, a5(u, 4, 5) / 9); accuser(e); }
    },
    // Glas funèbre : Fragile (+20 % de dégâts reçus) 2 tours ; sur un critique, vole 15 % de jauge de tour à la cible
    severine: (u) => {
      for (const e of ennemis(u)) {
        if (u.pv <= 0) return;
        const i = evts.length; frapper(u, e, a5(u, 1.5, 2.3));
        if (e.pv <= 0) continue;
        ajouterEffet(e, 'fragile', 2, NV('fragile'), u);
        if (evts.slice(i).some((x) => x.uid === e.uid && x.crit)) { avancer(e, -15); avancer(u, 15); }
      }
    },
    // Arrêt du temps : Silence (pas de capacité, l'énergie est gardée) 1 tour, 2 à l'éveil +4
    celestia: (u) => {
      for (const e of ennemis(u)) {
        if (u.pv <= 0) return;
        frapper(u, e, 1.2);
        if (e.pv > 0) { avancer(e, -p3(u, 20, 30)); ajouterEffet(e, 'silence', a5(u, 1, 2), 0, u); }
      }
      log(`⏳ ${nomC(u)} arrête le temps`);
    },
    // Pacte d'obsidienne : vole 8 % (12 % à l'éveil +4) des PV max de chaque ennemi, partagés entre les alliés, puis soigne chaque allié de 10 % (15 % à l'éveil +4) de ses PV max
    evanne: (u) => {
      let total = 0;
      for (const e of ennemis(u)) total += prendreVie(e, a5(u, 0.08, 0.12));
      log(`🖤 ${nomC(u)} vole ${total} PV max aux ennemis`);
      const al = allies(u);
      for (const a of al) donnerVie(u, a, total / al.length);
      for (const a of al) soigner(u, a, a.pvMax * a5(u, 0.12, 0.18), ' (Pacte d\'obsidienne)');
    },
    // Lame unique : un effet de plus par allié tombé (cumulés)
    // Assaut général : chaque allié joue son attaque de base, +15 % de jauge, puis celui qui a fait le plus de dégâts monte en galon
    aldric: (u) => {
      const r = () => allies(u).filter((a) => a !== u && !a.c.invoque); // sans Bastien
      if (!r().length) { const c = cibleUnique(u); if (c) frapper(u, c, 2); return; }
      log(`🚩 ${nomC(u)} lance l'Assaut général`);
      for (const a of r()) if (u.pv > 0 && a.pv > 0 && !a.c.fracture && !a.c.gel && ennemis(u).length) attaquer(a);
      if (u.pv <= 0) return; // tombé pendant l'Assaut (dégâts renvoyés) : pas de jauge ni de promotion
      for (const a of r()) { avancer(a, 10); if (a5(u, false, true)) proteger(a, u.pvMax * 0.15, 2, u); }
      const cap = r().some((a) => a.c.grade === 3), l = r().filter((a) => a.c.grade < (cap ? 2 : 3));
      if (l.length) { const p = l.reduce((a, b) => (b.stats.degats > a.stats.degats ? b : a)); p.c.grade++; if (scene) scene.pour = p.uid; log(`🎖️ ${nomC(p)} est promu ${GRADES[p.c.grade]}`); }
    },
    // Iaï : 160 % ATK + 50 % par Concentration (toute consommée), +40 % sous 30 % de PV ; s'il met la cible K.O., il garde 1 Concentration
    jin: (u) => {
      const c = cibleUnique(u);
      if (!c) return;
      const k = u.c.conc; u.c.conc = 0;
      log(`🌊 ${nomC(u)} dégaine (${k} Concentration)`);
      frapper(u, c, (1.6 + 0.5 * k) * (c.pv < c.pvMax * 0.3 ? 1.4 : 1));
      if (c.pv <= 0 && u.pv > 0) u.c.conc = 1;
    },
    cendrelune: (u) => {
      const c = cibleUnique(u);
      if (c) frapper(u, c, 1, { pv: a5(u, 0.12, 0.15) });
      if (u.pv <= 0) return;
      for (const a of allies(u)) soigner(u, a, u.pvMax * a5(u, 0.15, 0.2), ' (Festin)');
      if (u.pv > u.pvMax * 0.5) purger(u);
    },
    dorian: (u) => {
      const c = cibleUnique(u);
      if (!c) return;
      log(`🎭 ${nomC(u)} : Grand Final au rang ${RANGS[u.c.style]}`);
      frapper(u, c, 1.2 + 0.4 * u.c.style, { perce: a5(u, 0, 0.3) });
      styler(u);
    },
    // Appel aux armes : Bastien entre (ou revient), sinon prend du galon (ou, déjà Paladin, se soigne et reçoit un bouclier de 30 %). Puis la Proclamation royale.
    aeline: (u) => {
      const b = unites.find((x) => x.c.invoque && x.camp === u.camp);
      if (b && b.pv <= 0) {
        const retour = !b.c.absent || b.c.venu;
        b.pv = Math.round(b.pvMax * (retour ? 0.4 : 1)); b.c.absent = false; b.c.venu = true; b.effets = []; b.boucliers = []; b.energie = 0; b.jauge = 0; b.c.etourdi = 0;
        evts.push({ uid: b.uid, n: b.pv, soin: true }); if (scene) scene.pour = b.uid;
        log(`⚔️ ${nomC(b)} ${retour ? 'revient' : 'entre en jeu'} (${GRADES_CHEVALIER[b.c.galon]}, ${b.pv} PV)`);
        if (ennemis(u).length) attaquer(b); // il frappe dès son arrivée
      } else if (b && b.c.galon < 2) promouvoir(u, b);
      else if (b && b.pv > 0) { soigner(u, b, b.pvMax * 0.3, ' (Paladin)'); proteger(b, b.pvMax * 0.3, 2, u); } // déjà Paladin : soin et bouclier de 30 % de ses PV max
      if (b && b.pv > 0 && b.c.galon >= 1) ajouterEffet(b, 'provoc', 1);
      // Proclamation royale : chaque allié régénère 8 % de ses PV max par tour et gagne +20 % DEF, pendant 2 tours
      for (const a of allies(u)) { ajouterEffet(a, 'regen', 2, a.pvMax * 0.08, u); ajouterEffet(a, 'defPlus', 2, NV('defPlus'), u); }
      log(`👑 ${nomC(u)} : Proclamation royale`);
    },
    liora: (u) => {
      const m = Math.round(u.pvMax * p3(u, 0.15, 0.2));
      for (const a of allies(u)) { proteger(a, m, 2, u); ajouterEffet(a, 'atkPlus', 2, NV('atkPlus'), u); }
      log(`🏮 ${nomC(u)} protège l'équipe : bouclier de ${donne(u, m)} et +20 % ATK`);
      const l = allies(u).filter((a) => a !== u);
      if (l.length) { const f = l.reduce((x, y) => (atk(y) > atk(x) ? y : x)); avancer(f, REGLES.jauge); log(`🏮 ${nomC(f)} joue juste après`); }
    },
    // Réécriture : 5 fois 10 énergie à l'allié qui en a le moins, puis 4 fois +12 % de jauge à celui qui est le plus en retard (jamais deux fois de suite le même) ; 1 Flux par aide
    sybil: (u) => {
      const autres = () => allies(u).filter((a) => a !== u);
      for (let i = 0; i < 5; i++) { const l = autres(); if (!l.length) break; const a = l.reduce((x, y) => (y.energie < x.energie ? y : x)); charger(a, 10); donnerFlux(a); }
      let avant = null;
      for (let i = 0; i < 4; i++) { const l = autres().filter((a) => a !== avant); if (!l.length) break; const a = l.reduce((x, y) => (y.jauge < x.jauge ? y : x)); avancer(a, 12); donnerFlux(a); avant = a; }
      u.c.sauvegarde = Math.min(6, u.c.sauvegarde + 3);
      log(`📜 ${nomC(u)} réécrit le combat : énergie et jauge aux alliés, ${u.c.sauvegarde} Sauvegarde(s)`);
    },
    rielle: (u) => {
      for (const e of ennemis(u)) for (let i = 0; i < a5(u, 1, 2); i++) if (!i || e.effets.some((x) => BONUS.includes(x.type) && x.fin > e.n)) derober(u, e);
      frapper(u, cibleUnique(u), 2.4 * (1 + 0.1 * u.c.queues));
    },
    skadi: (u) => {
      for (const e of ennemis(u)) { if (u.pv <= 0) return; frapper(u, e, 0.4); givrer(e); givrer(e); }
      const d = a5(u, 1, 2), m = Math.round(u.pvMax * a5(u, 0.1, 0.15));
      ajouterEffet(u, 'provoc', d); proteger(u, m, d, u); log(`❄️ ${nomC(u)} provoque les ennemis (bouclier de ${donne(u, m)})`);
    },
    // Sentence ardente : sur sa DEF
    roderic: (u) => {
      for (const e of ennemis(u)) { if (u.pv <= 0) return; dissiper(e, '🔥'); frapper(u, e, a5(u, 1.3, 1.7)); if (e.pv > 0) ajouterEffet(e, 'atkMoins', 2, NV('atkMoins'), u); }
      if (u.pv > 0) { ajouterEffet(u, 'provoc', a5(u, 1, 2)); log(`🔥 ${nomC(u)} : -15 % ATK aux ennemis, il les provoque`); }
    },
    // Verdict des profondeurs : d'abord les bonus (l'immunité aussi), puis Noyade, puis les coups
    // Aria écarlate : les bonus des ennemis deviennent des Saignements, 1 de plus à chacun, puis tous leurs Saignements et Brûlures agissent
    // Serment du Trône : DEF + et PV max + à l'équipe, et elle provoque
    nerissa: (u) => {
      const v = a5(u, 0.2, 0.3);
      for (const a of allies(u)) { ajouterEffet(a, 'defPlus', 2, NV('defPlus'), u); ajouterEffet(a, 'pvPlus', 2, v, u); majPvPlus(a); }
      ajouterEffet(u, 'provoc', 1);
      log(`🔱 ${nomC(u)} prête serment : DEF + et +${Math.round(v * 100)} % de PV max à l'équipe, elle provoque`);
    },
    lorelei: (u) => {
      for (const e of ennemis(u)) {
        if (u.pv <= 0) return;
        const l = bonusDe(e), n = l.length;
        if (n) { e.effets = e.effets.filter((x) => !l.includes(x)); log(`🎶 ${nomC(e)} : ${n} bonus changé${n > 1 ? 's' : ''} en Saignement${n > 1 ? 's' : ''}`); }
        frapper(u, e, a5(u, 0.8, 1));
        for (let i = 0; i <= n && e.pv > 0; i++) ajouterEffet(e, 'saignement', 3, SAIGNEMENT * atk(u), u);
        reveiller(e);
      }
    },
    maera: (u) => {
      const l = [...ennemis(u)].sort((a, b) => bonusDe(b).length - bonusDe(a).length || atk(b) - atk(a)).slice(0, a5(u, 1, 2));
      for (const e of l) {
        const n = bonusDe(e).length;
        e.effets = e.effets.filter((x) => !BONUS.includes(x.type));
        for (let i = 0; i < n; i++) presser(e);
        if (n) log(`🌊 ${nomC(e)} perd ${n > 1 ? `ses ${n} bonus` : 'son bonus'}`);
        ajouterEffet(e, 'noyade', 2, 0, u);
      }
      for (const e of ennemis(u)) { if (u.pv <= 0) return; frapper(u, e, a5(u, 1.4, 1.85)); if (e.pv > 0) ajouterEffet(e, 'defMoins', 2, NV('defMoins'), u); }
    },
    varr: (u) => {
      const c = cibleUnique(u), plein = u.c.analyse >= 5;
      if (!c) return;
      frapper(u, c, 0.8);
      if (u.pv <= 0 || !fracturable(c)) return;
      fracturer(u, c);
      if (plein) { u.c.analyse = 0; for (const e of ennemis(u)) if (e !== c) avancer(e, -20); log(`♟️ ${nomC(u)} : plan parfait, la jauge de tour des autres ennemis recule de 20 %`); }
    },
    // Livraison : un objet au choix à un allié qui n'en a pas. Tous servis : jauge de tour pour toute l'équipe. En automatique, l'objet le plus utile sur le moment.
    bramgar: (u) => {
      const l = sansObjet(u);
      if (!l.length) { for (const a of allies(u)) avancer(a, a5(u, 20, 30)); return; }
      let a = u.choix && u.livre ? l.find((x) => x.uid === u.choix) : null, t = a && u.livre;
      if (!a) {
        const boss = ennemis(u).some((e) => e.def.boss), nb = ennemis(u).length, max = Math.max(...l.map(atk));
        const coup = (x, k) => 1 + Math.min(100, x.base.crit + x.mods.crit + k) / 100 * (x.base.critDmg + x.mods.critDmg + k - 100) / 100;
        const utile = (x, type) => {
          const role = { dps: 1, debuffer: 0.8, controller: 0.55, support: 0.5 }[x.role] ?? 0.6, v = OBJETS[type][1];
          return type === 'arme' ? (coup(x, v) / coup(x, 0) - 1) * 1.3 * role * Math.sqrt(atk(x) / max)
            : type === 'trousse' ? v / 100 * (0.6 + 2 * (1 - x.pv / x.pvMax)) * (actif(x, 'provoc') ? 1.5 : 1)
              : v / 100 * (nb + (boss ? 2 : 0)) * 0.8 * role;
        };
        let mieux = -Infinity;
        for (const x of l) for (const type of Object.keys(OBJETS)) { const v = utile(x, type) - (x === u ? 1 : 0); if (v > mieux) { mieux = v; a = x; t = type; } }
      }
      livrer(u, a, t); avancer(a, 20);
    },
    // Enseignement : un allié devient Disciple (ou monte d'un niveau, 3 au plus)
    tilleul: (u) => {
      const autres = allies(u).filter((a) => a !== u && !a.c.invoque);
      if (!autres.length) { const c = cibleUnique(u); if (c) frapper(u, c, 1.5); return; }
      const max = a5(u, 1, 2), disc = autres.filter((a) => a.c.disciple && a.c.maitre === u.uid), bas = disc.filter((a) => a.c.disciple < 3);
      const choisi = u.choix && autres.find((a) => a.uid === u.choix);
      const fort = (l) => l.reduce((a, b) => ((b.role === 'dps') - (a.role === 'dps') || atk(b) - atk(a)) > 0 ? b : a);
      const neufs = autres.filter((a) => !a.c.disciple && !a.c.fracture);
      const a = choisi || (bas.length ? bas.reduce((x, y) => (y.c.disciple < x.c.disciple ? y : x)) : disc.length < max && neufs.length ? fort(neufs) : disc[0]);
      if (!a || a.c.fracture) return;
      if (scene) scene.pour = a.uid;
      if (a.c.disciple && a.c.maitre === u.uid) {
        if (a.c.disciple < 3) { a.c.disciple++; log(`🍃 ${nomC(a)} progresse : Disciple niveau ${a.c.disciple}`); }
        else { avancer(a, 30); log(`🍃 ${nomC(a)}, Disciple accompli, avance sa jauge de tour de 30 %`); }
      } else {
        if (disc.length >= max) { const v = disc.reduce((x, y) => (y.c.disciple < x.c.disciple ? y : x)); v.c.disciple = 0; v.c.maitre = null; }
        a.c.disciple = 1; a.c.maitre = u.uid; log(`🍃 ${nomC(a)} devient le Disciple de ${nomC(u)}`);
      }
      majVit();
    },
    // La posture change avant l'effet : son bonus sert déjà
    kaelen: (u) => {
      const h = u.c.harmonie ? 1.8 : 1;
      u.c.posture = voieSuivante(u);
      if (u.c.posture === 1) frapper(u, cibleUnique(u), a5(u, 2.8, 3.5) * h, { perce: 0.25 });
      if (u.c.posture === 2) { ajouterEffet(u, 'provoc', 1); for (const a of allies(u)) proteger(a, Math.round(u.pvMax * a5(u, 0.12, 0.16) * h), 2, u); }
      if (u.c.posture === 3) for (const a of allies(u)) { ajouterEffet(a, 'atkPlus', 2, NV('atkPlus', h > 1 ? 2 : 1), u); if (a !== u) charger(a, Math.round(a5(u, 20, 30) * h)); }
      u.c.harmonie = false;
      if (++u.c.voies >= 3) { u.c.voies = 0; u.c.harmonie = true; }
      log(`🧭 ${nomC(u)} : posture ${POSTURES[u.c.posture]}${u.c.harmonie ? ', il entre en Harmonie' : ''}`);
      avancer(u, p3(u, 20, 30));
    },
    vaelor: (u) => { const d = a5(u, 2, 3); ajouterEffet(u, 'provoc', d); ajouterEffet(u, 'renvoi', d, a5(u, 0.6, 0.8)); log(`🌑 ${nomC(u)} provoque et renvoie ${a5(u, 60, 80)} % des dégâts`); const en = ennemis(u); if (en.length) etourdir(hasard(en), 0.8); },
  };

  // Boss de la Zone Exclusive (boss.js)
  ACTIVES.golgoth = (u) => { for (const e of ennemis(u)) { if (u.pv <= 0) return; frapper(u, e, 1.2); } };
  ACTIVES.nyxara = (u) => { for (const e of ennemis(u)) { if (u.pv <= 0) return; frapper(u, e, 0.7); if (e.pv > 0) { ajouterEffet(e, 'atkMoins', 2, NV('atkMoins'), u); ajouterEffet(e, 'defMoins', 2, NV('defMoins'), u); } } log(`🕸️ ${nomC(u)} maudit l'équipe adverse`); };
  ACTIVES.thalassa = (u) => { for (const e of ennemis(u)) { if (u.pv <= 0) return; frapper(u, e, 1.1); if (e.pv > 0) e.energie = Math.max(0, e.energie - 20); } log(`🌊 ${nomC(u)} : Raz-de-marée, −20 énergie à chacun`); };
  ACTIVES.sylvaran = (u) => { for (const e of ennemis(u)) { if (u.pv <= 0) return; frapper(u, e, 1.0); } if (u.pv > 0) soigner(u, u, u.pvMax * 0.06, ' (Étreinte des racines)', true); };
  ACTIVES.aurea = (u) => { const fort = ennemis(u).reduce((m, e) => (!m || atk(e) > atk(m) ? e : m), null); for (const e of ennemis(u)) { if (u.pv <= 0) return; frapper(u, e, 1.2); } if (fort?.pv > 0 && u.pv > 0 && !resiste(fort)) ajouterEffet(fort, 'silence', 1, 0, u); };
  ACTIVES.familier = (u) => { const n = allieVivant(u, 'nyxara'); if (n) soigner(u, n, n.pvMax * 0.06, ' (Offrande)'); };
  /** Boss de la Zone, au début de leur tour (avant leur action) : Vagues de Thalassa, écorce de Sylvaran, Sceau d'Auréa. */
  function mecaniqueBoss(u) {
    if (!u.def.boss || u.pv <= 0) return;
    if (u.id === 'thalassa') {
      u.c.vagues = Math.min(5, u.c.vagues + 1);
      soigner(u, u, u.pvMax * 0.02 * u.c.vagues, ` (Marée des abysses, ${u.c.vagues} Vague${u.c.vagues > 1 ? 's' : ''})`, true);
    }
    if (u.id === 'sylvaran') {
      const brule = !!actif(u, 'brulure');
      if (brule && !u.c.brulait) u.c.cendres++;
      u.c.brulait = brule;
      if (!brule) petitEffet(u, 'renvoi', 1, 0.15, u);
    }
    if (u.id === 'aurea') {
      const cible = u.c.sceau && ennemis(u).find((e) => e.uid === u.c.sceau);
      if (cible) { log(`⚖️ ${nomC(u)} : Sentence sur ${nomC(cible)}`); frapper(u, cible, 2.0); }
      const fort = ennemis(u).reduce((m, e) => (!m || atk(e) > atk(m) ? e : m), null);
      u.c.sceau = fort?.uid ?? null; u.c.sceauDeg = 0;
      if (fort) log(`🔆 ${nomC(u)} scelle ${nomC(fort)}`);
    }
  }
  /** Carapace de lave (Golgoth), au début de son tour : intacte depuis son tour précédent, elle explose (son action) ; sinon, tous les 3 tours, il la pose. */
  function carapace(u) {
    if (u.id !== 'golgoth' || u.pv <= 0 || u.c.etourdi || u.c.fracture) return false;
    const b = u.boucliers.find((x) => x.golgoth);
    if (u.c.carapace && b) {
      filmer('capacite', u); if (scene) scene.nom = 'Éruption';
      u.boucliers = u.boucliers.filter((x) => x !== b); u.c.carapace = false; u.jauge = 0;
      log(`🌋 ${nomC(u)} : Éruption !`);
      for (const e of ennemis(u)) { if (u.pv <= 0) break; frapper(u, e, 1.8); if (e.pv > 0) ajouterEffet(e, 'brulure', 2, REGLES.brulure * atk(u), u); }
      apresAction(u, null, true);
      return true;
    }
    u.c.carapace = false;
    if (u.n % 3 === 2) { u.c.carapace = true; u.boucliers.push({ montant: Math.round(u.pvMax * 0.12), fin: u.n + 2, golgoth: true }); log(`🪨 ${nomC(u)} se couvre d'une carapace de lave`); }
    return false;
  }

  // ── Énergie de départ, puis passifs au début du combat
  const tombe = (u) => u.reprise?.pv === 0; // K.O. à la vague précédente : il reste à terre, sans passif
  for (const u of unites) u.energie = tombe(u) ? 0 : u.reprise ? u.reprise.energie : R.energieDepart;
  for (const u of unites) {
    if (tombe(u)) continue;
    if (u.id === 'pique') u.mods.crit += p3(u, 10, 15);
    if (u.id === 'gorm') u.mods.def += p3(u, 0.1, 0.15);
    if (u.id === 'alba') for (const a of allies(u)) a.mods.def += p3(u, 0.05, 0.08);
    if (u.id === 'ignara') for (const a of allies(u)) if (a.element === 'feu') a.mods.atk += p3(u, 0.1, 0.15);
    if (u.id === 'kesh') for (const a of allies(u)) a.mods.vit += p3(u, 0.1, 0.15);
    if (u.id === 'varn') ajouterEffet(u, 'provoc', p3(u, 3, 4));
    if (u.id === 'lucan') u.mods.def += p3(u, 0.1, 0.15);
    if (u.id === 'nox') u.mods.crit += p3(u, 10, 15);
    if (u.id === 'kael') u.mods.crit += p3(u, 0, 10);
    if (u.id === 'pyra') for (const a of allies(u)) a.mods.critDmg += p3(u, 15, 20);
    if (u.id === 'seraphin') for (const a of allies(u)) a.mods.atk += p3(u, 0.05, 0.08);
    if (u.id === 'aldric') for (const a of allies(u)) if (a !== u && !a.c.invoque) { const k = discipline(u, a, 'atk'), d = discipline(u, a, 'def'), v = a.def.rarete === 'SSR' ? 0 : 0.1; a.mods.atk += k; a.mods.def += d; a.mods.vit += v; a.c.grade = p3(u, 0, 1); a.c.disc = { k, d, vit: v, pv: 0 }; }
  }
  for (const u of unites) u.energie = Math.min(REGLES.energieMax, u.energie);
  // Seul contre tous (Ombo) : envoyé seul au combat (héros tombés à une vague précédente compris). Ses PV max en plus arrivent juste après
  for (const u of unites) {
    if (u.id !== 'ombo' || tombe(u) || unites.filter((x) => x.camp === u.camp && !x.c.invoque).length > 1) continue;
    u.c.solo = true; u.mods.atk += p3(u, 0.5, 1); u.mods.def += 0.5; u.mods.vit += 0.25; u.mods.contre = 1;
    log(`🏟️ ${nomC(u)} est seul contre tous`);
  }

  // Bonus de PV max (après les autres passifs) : Torrek et Ombo pour eux, Sylvaris pour l'équipe.
  for (const u of unites) {
    if (tombe(u)) continue;
    let m = 1;
    if (u.id === 'torrek') m += p3(u, 0.1, 0.15);
    if (u.c.solo) m += 2.5;
    const sylvaris = allies(u).find((x) => x.id === 'sylvaris');
    if (sylvaris) m += p3(sylvaris, 0.12, 0.18);
    const aldric = allies(u).find((x) => x.id === 'aldric');
    const force = aldric && aldric !== u && !u.c.invoque ? discipline(aldric, u, 'pv') : 0; // Discipline de fer
    m += force;
    for (const a of allies(u)) if (a.arme?.id === 'titan') m += a.arme.v / 100; // Cœur de Titan
    if (u.c.disc) u.c.disc.pv = force / m; // part des PV max venue d'Aldric
    if (m !== 1) { u.pvMax = Math.round(u.pvMax * m); if (!u.c.absent) u.pv = u.pvMax; } // Bastien absent reste à 0 PV
  }
  // Aéline, éveil +4 : Bastien est là dès le début, Écuyer, avec 70 % de ses PV
  for (const u of unites) if (u.id === 'aeline' && !tombe(u) && a5(u, false, true)) { const b = unites.find((x) => x.c.invoque && x.camp === u.camp); b.pv = Math.round(b.pvMax * 0.7); b.energie = 0; b.c.absent = false; b.c.venu = true; log(`⚔️ ${nomC(b)} entre en jeu (${GRADES_CHEVALIER[b.c.galon]}, ${b.pv} PV)`); }
  for (const u of unites) u.pvBase = u.pvMax; // PV max de départ (Vitalité d'Évanne)

  for (const u of unites) {
    if (tombe(u)) continue;
    if (u.id === 'mirabelle') doubleDe(u);
    if (u.id === 'mareon') mettrePrime(u);
    if (u.id === 'themis') faireJurer(u);
    if (u.id === 'malrik') u.c.ombres = p3(u, 1, 2);
    if (u.id === 'rielle') u.c.queues = p3(u, 2, 3);
    if (u.id === 'sybil') u.c.sauvegarde = p3(u, 0, 2);
    if (u.id === 'varr') u.c.analyse = p3(u, 0, 2);
    if (u.id === 'kaelen') u.c.posture = 3;
    if (u.id === 'jin') { ajouterEffet(u, 'camouflage', 1, 0, u); u.c.conc = p3(u, 1, 2); }
    if (u.id === 'dorian') u.c.style = p3(u, 1, 2);
    if (u.id === 'nerissa') { const k = Math.round(allies(u).filter((a) => a !== u && !a.c.invoque).reduce((s, a) => s + a.pvBase, 0) * 0.05); u.pvMax += k; u.pv += k; } // Défenseuse acharnée
    if (u.id === 'cendrelune') { u.c.morts = 0; ajouterEffet(u, 'provoc', 1); }
    if (u.arme?.id === 'couronne') for (const a of allies(u)) avancer(a, u.arme.v);
    if (u.sets4.includes('basalte')) u.boucliers.push({ montant: Math.round(u.pvMax * 0.15), fin: REGLES.toursSecurite * 9 }); // set Basalte
    if (u.arme?.id === 'egide') u.boucliers.push({ montant: Math.round(((u.pvMax * u.arme.v) / 100) * (u.sets4.includes('abysses') ? 1.2 : 1)), fin: REGLES.toursSecurite * 9 });
  }

  for (const u of unites) if (u.reprise?.pv) u.pv = Math.max(1, Math.round(u.pvMax * u.reprise.pv));
  for (const u of unites) u.rang = rng();
  for (const u of unites) if (u.id === 'bramgar' && u.pv > 0) { u.jauge = REGLES.jauge; u.energie = REGLES.energieMax; } // Service après-vente : il joue en premier, avec sa Livraison prête
  const vitMoyenne = unites.reduce((s, u) => s + u.base.vit, 0) / unites.length;
  majVit();
  filmer('debut');

  // ── Boucle des actions : celui dont la jauge de tour se remplit en premier joue
  let gagnant = null, temps = 0;
  while (vivants('A').length && vivants('B').length) {
    majVit();
    const debout = unites.filter((x) => x.pv > 0), { u, dt } = suivant(debout);
    temps += dt; tour = Math.max(1, Math.ceil((temps * vitMoyenne) / REGLES.jauge - 1e-9));
    if (tour > REGLES.toursSecurite) { tour = REGLES.toursSecurite; break; }
    for (const x of debout) x.jauge = Math.min(REGLES.jauge, x.jauge + dt * x.vit);
    u.jauge = REGLES.jauge; joueur = u; enAction = false;
    for (const x of unites) { x.c.trame = 0; x.c.lame = false; x.c.nuee = 0; x.c.peau = false; x.c.foyer = false; x.c.riposte = null; x.c.touche = false; x.c.pression = 0; x.c.fauche = null; }

    // Début de son tour : brûlures, régénérations, passif de Lysa
    filmer('tour');
    for (const e of u.effets.filter((x) => x.fin > u.n)) {
      if (e.type === 'brulure' || e.type === 'saignement') ronger(u, e);
      if (e.type === 'regen' && e.src) soigner(e.src, u, e.valeur, ' (régénération)');
    }
    if (u.sets4.includes('seve') && u.pv > 0 && u.pv < u.pvMax) soigner(u, u, u.pvMax * 0.05, ' (Sève)'); // set Sève
    // Trousse de soin (Bramgar) et Enseignement (Tilleul)
    if (u.pv > 0 && u.c.objet === 'trousse') soigner(unites.find((x) => x.uid === u.c.objetSrc), u, u.pvMax * objetVal(u, 'trousse') / 100, ' (Trousse de soin)');
    if (u.pv > 0 && u.c.disciple) soigner(unites.find((x) => x.uid === u.c.maitre), u, u.pvMax * 0.06, ' (Enseignement)');
    u.c.aContre = false;
    if (u.id === 'jin' && u.pv > 0) { u.c.conc = Math.min(3, u.c.conc + 1); u.c.ripJin = false; } // Lame au fourreau
    if (u.id === 'lysa' && u.pv > 0) { const c = plusBlesse(u); if (c.pv < c.pvMax) soigner(u, c, (c.pvMax - c.pv) * p3(u, 0.15, 0.22), ' (Rosée)'); }

    // Sauvegarde (Sybil) : avant qu'un allié affaibli joue, elle en consomme une pour lui retirer 2 malus (3 à l'éveil +4) et lui donner 1 Flux
    const sybil = u.pv > 0 && affaibli(u) && allies(u).find((x) => x.id === 'sybil' && x.c.sauvegarde > 0);
    if (sybil) {
      sybil.c.sauvegarde--;
      for (let i = 0; i < a5(sybil, 2, 3) && affaibli(u); i++) purgerUn(u);
      donnerFlux(u); log(`📜 Sauvegarde de ${nomC(sybil)} : ${nomC(u)} perd ses malus`);
    }
    if (!u.c.etourdi && !u.c.gel && !u.c.fracture) mecaniqueBoss(u);
    if (carapace(u)) {
      // Éruption : c'était son action
    } else if (u.pv > 0 && u.c.fracture) {
      filmer('etourdi', u, 'fracture'); figer(); u.jauge = 0; u.c.etourdi = 0; u.c.fracture--; log(`🔮 ${nomC(u)} est Fracturé et passe son tour`);
      if (!u.c.fracture) { u.c.defracture = u.n + 3; if (u.c.brisure) ajouterEffet(u, 'defMoins', 2, NV('defMoins'), u.c.brisure); u.c.brisure = null; }
    } else if (u.pv > 0 && u.c.gel) {
      filmer('etourdi', u, true); u.jauge = 0; u.c.etourdi = 0; log(`❄️ ${nomC(u)} est gelé et passe son tour`); rendreGlace(u, 0.3, false);
    } else if (u.pv > 0 && u.c.etourdi > 0) {
      filmer('etourdi', u); u.jauge = 0; u.c.etourdi--; log(`💫 ${nomC(u)} est étourdi et passe son tour`);
    } else if (u.pv > 0) {
      let capacite = u.energie >= REGLES.energieMax;
      // Silence (Célestia) : pas de capacité ; Grains de sable : +15 énergie pour Célestia
      if (capacite && actif(u, 'silence')) {
        capacite = false;
        for (const c of ennemis(u)) if (c.id === 'celestia') { charger(c, 15); log(`⏳ ${nomC(u)} est réduit au silence : +15 énergie pour ${nomC(c)}`); }
      }
      if (u.id === 'bramgar') u.c.livre = !sansObjet(u).length;
      if (manuel && u.camp === 'A') {
        clore(); majVit();
        const possibles = choixPossibles(u);
        const choix = yield possibles;
        if (choix === 'auto') manuel = false;
        else if (choix !== 'ia') {
          if (!choixValide(possibles, choix)) throw new Error(`Choix impossible : ${choix}`);
          const [action, uid = null, objet = null] = choix.split(':');
          u.choix = uid; u.livre = objet; capacite = u.capacite = action === 'c';
        }
      }
      filmer(capacite ? 'capacite' : 'attaque', u);
      u.jauge = 0; enAction = true; let visee = null;
      if (u.id === 'ondine' && u.c.maree < p3(u, 5, 7)) { u.c.maree++; log(`🌊 ${nomC(u)} : la marée monte, +${u.c.maree * 5} % VIT aux alliés`); }
      if (capacite) {
        log(`⚡ ${nomC(u)} : ${capaciteDe(u).nom}`);
        u.energie = 0; visee = u.choix && ennemis(u).find((x) => x.uid === u.choix);
        lancer(u); apresAction(u, null, true); armeCapacite(u); setCapacite(u);
        const neree = u.element === 'eau' && u.pv > 0 && allieVivant(u, 'neree'); // Ressac
        if (neree) { charger(u, p3(neree, 15, 22)); log(`💧 Ressac de ${nomC(neree)} : +${p3(neree, 15, 22)} énergie pour ${nomC(u)}`); }
        for (const v of ennemis(u)) if (v.id === 'varr') v.c.analyse = Math.min(5, v.c.analyse + 1); // Étude de l'adversaire
      } else {
        const cible = visee = attaquer(u);
        u.energie = Math.min(REGLES.energieMax, u.energie + R.energieAction);
        apresAction(u, cible);
      }
      // Service après-vente (Bramgar) : un autre allié qui porte un objet vient de jouer, il enflamme la même cible (ou une autre, si elle est tombée)
      if (u.c.objet && u.pv > 0) for (const b of allies(u)) if (b.id === 'bramgar' && b !== u && !b.c.etourdi && !b.c.gel && !b.c.fracture) {
        const c = visee?.pv > 0 ? visee : cibleUnique(b);
        if (!c) continue;
        log(`🧰 ${nomC(b)} prête main-forte et enflamme ${nomC(c)}`); BASIQUES.bramgar(b, c);
        if (scene) (scene.renfort ??= []).push({ uid: b.uid, cible: c.uid }); // le jeu web le montre à la fin de l'action
      }
      u.choix = null; u.livre = null; u.capacite = false;
      const zahra = u.c.venin && ennemis(u).find((x) => x.id === 'zahra');
      if (zahra) for (const a of allies(zahra)) avancer(a, p3(zahra, 3, 5));
    }

    for (const s of unites) if (s.id === 'severine' && s.pv > 0 && s.c.tourment >= 100 && !s.c.fracture && ennemis(s).length) {
      filmer('capacite', s); log(`⚡ ${nomC(s)} : ${s.def.active.nom}, Tourment au maximum`); lancer(s); setCapacite(s); s.c.tourment = 0;
    }
    for (const t of unites) if (t.id === 'themis' && t.pv > 0) {
      if (t.c.appel === 1 && !t.c.fracture) { t.c.appel = 2; if (ennemis(t).length) { filmer('capacite', t); log(`⚡ ${nomC(t)} : ${t.def.active.nom}, car son allié est tombé`); lancer(t); setCapacite(t); } }
      faireJurer(t);
    }
    ripostes();
    // Défenseuse acharnée (Nérissa) : un autre allié a pris des dégâts pendant cette action, toute l'équipe récupère des PV
    for (const ne of unites) if (ne.id === 'nerissa' && ne.pv > 0 && !ne.c.fracture && allies(ne).some((a) => a !== ne && a.c.touche)) {
      let s = 0; for (const a of allies(ne)) s += soigner(ne, a, a.pvMax * p3(ne, 0.02, 0.03));
      if (s) log(`💚 Défenseuse acharnée : l'équipe de ${nomC(ne)} récupère ${s} PV`);
    }

    // Jetpack (Bramgar) : chaque tour d'un ennemi fait avancer son porteur, trois fois plus si c'est un boss
    for (const x of ennemis(u)) if (x.c.objet === 'jetpack' && !x.c.fracture) avancer(x, objetVal(x, 'jetpack') * (u.def.boss ? 3 : 1));

    // Tambour de Guerre : toutes les 3 actions ennemies
    for (const x of ennemis(u)) if (x.arme?.id === 'tambour' && ++x.c.tambour >= 3) { x.c.tambour = 0; avancer(x, x.arme.v); log(`🥁 Tambour de Guerre : ${nomC(x)} avance sa jauge de tour de ${x.arme.v} %`); }

    // Fin de son tour : ses effets arrivés au bout disparaissent
    u.n++; joueur = null; figer();
    if (u.c.ourse) u.c.ourse--;
    if (u.c.dragon) u.c.dragon--;
    if (u.c.envol) { u.c.envol = false; avancer(u, REGLES.jauge); }
    if (u.c.venin) u.c.venin--;
    if (u.c.faute) u.c.faute--;
    u.effets = u.effets.filter((e) => e.fin > u.n);
    u.boucliers = u.boucliers.filter((x) => x.fin > u.n);
    for (const x of unites) majPvPlus(x);
    if (film) clore(); // avant que le temps passe : la scène garde les jauges telles que l'action les a laissées
  }
  clore();
  const a = vivants('A').length, b = vivants('B').length;
  gagnant = a && !b ? 'A' : b && !a ? 'B' : null;
  return { gagnant, tours: tour, journal, unites, seed, evts, film };
}

/** Le choix fait partie de ce que le personnage peut faire. */
export function choixValide(possibles, choix) {
  const [action, uid, objet] = String(choix).split(':');
  if (choix === 'auto' || choix === 'ia') return true;
  if (action === 'a') return possibles.cibles.includes(uid);
  if (action !== 'c' || !possibles.prete) return false;
  if (possibles.objets && !possibles.objets.includes(objet)) return false;
  return possibles.vise === 'zone' ? uid === undefined : (possibles.vise === 'allie' ? possibles.allies : possibles.cibles).includes(uid);
}

/** Combat joué d'une traite. regles : voir derouler ; choix : décisions d'un combat manuel à rejouer (null = tout automatique). */
export function combat(equipeA, equipeB, seed, choix = null, regles = null) {
  const d = derouler(equipeA, equipeB, seed, !!choix, regles);
  let i = 0, r = d.next();
  while (!r.done) r = d.next(choix[i++] ?? 'auto');
  return r.value;
}

/** MVP : le plus de dégâts + soins. */
export const mvp = (res) => res.unites.reduce((x, y) => (y.stats.degats + y.stats.soins > x.stats.degats + x.stats.soins ? y : x));
