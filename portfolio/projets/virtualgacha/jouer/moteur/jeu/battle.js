// Copie de src/jeu/battle.js du bot, faite par « npm run web » : ne pas modifier ici.
// Moteur de combat : module pur, sans code Discord.
// combat(equipeA, equipeB, seed) → { gagnant, tours, journal, unites } : combat entièrement automatique.
// derouler(equipeA, equipeB, seed, true) : même combat, mais il s'arrête à chaque action du camp A pour demander un choix.
// Un combat manuel se rejoue à l'identique avec combat(equipeA, equipeB, seed, choix).
// Une équipe = 4 entrées { def, level, stars } (def = personnage du catalogue). La place ne sert qu'à l'affichage.

export const REGLES = {
  energieMax: 100,
  energieDepart: 50,       // tout le monde commence avec la moitié de sa jauge
  energieAction: 25,
  energieCoup: 10,
  avantage: 0.25,          // bonus / malus d'élément
  parNiveau: 0.03,         // +3 % de PV / ATK / DEF par niveau au-delà du 1er
  rampeDebut: 15,          // à partir de ce tour, les dégâts augmentent…
  rampeParTour: 0.1,       // …de 10 % par tour (cumulés)
  toursSecurite: 100,      // arrêt technique (ne devrait jamais servir)
  brulure: 0.3,            // brûlure : 30 % de l'ATK du lanceur par tour
  degats: 1.6, // multiplicateur global des dégâts (règle la durée des combats)
};

/**
 * Version des valeurs de combat, enregistrée avec chaque combat. À augmenter dès qu'une stat, une capacité ou une règle change :
 * un combat d'une autre version ne peut plus être rejoué à l'identique (voir rejouable).
 */
export const EQUILIBRAGE = 8;
export const REGLES_COMMUNES = { equilibrage: EQUILIBRAGE };
export const rejouable = (regles) => regles?.equilibrage === EQUILIBRAGE;
/** Règles des combats joués à la main : plus courts (environ 23 actions du joueur au lieu de 41), avec autant de capacités. */
export const REGLES_RAPIDES = { ...REGLES_COMMUNES, degats: REGLES.degats * 1.75, energieAction: 38, energieCoup: 15 };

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

/** Stats d'un exemplaire : +3 % par niveau au-delà du 1er, +10 % par étoile au-delà de la 1re (PV, ATK, DEF). */
export function statsDe({ def, level = 1, stars = 1, force = 1 }) {
  // force : multiplicateur réservé aux équipes générées (entraînement, Tour).
  const m = (1 + REGLES.parNiveau * (level - 1)) * (1 + 0.1 * (stars - 1)) * force;
  const s = def.stats;
  return { pv: Math.round(s.pv * m), atk: Math.round(s.atk * m), def: Math.round(s.def * m), vit: s.vit, crit: s.crit, critDmg: s.critDmg };
}

function creerUnite(entree, camp, pos) {
  const s = statsDe(entree);
  return {
    uid: `${camp}${pos}`, camp, pos, def: entree.def, id: entree.def.id, nom: entree.def.nom,
    element: entree.def.element, role: entree.def.role, stars: entree.stars ?? 1, level: entree.level ?? 1,
    base: s, pvMax: s.pv, pv: s.pv, energie: 0,
    mods: { atk: 0, def: 0, vit: 0, crit: 0, critDmg: 0 }, // bonus permanents (passifs)
    effets: [], boucliers: [],
    c: { valka: 0, survie: true, sylve: false, phenix: true, etourdi: 0, double: false, ombres: 0, grace: 0, melodie: 0 }, // compteurs des passifs
    stats: { degats: 0, soins: 0, ko: 0, recus: 0 },
  };
}

/** Capacités qui visent une seule cible (choisie par le joueur en combat manuel) ; les autres agissent seules. */
const CIBLE_ENNEMI = new Set(['brannoc', 'pique', 'ombrelin', 'aurel', 'bruyere', 'lucan', 'nox', 'garrak', 'kael', 'mareon', 'kaira', 'malrik', 'dragan']);
const CIBLE_ALLIE = new Set(['aube']);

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
  const journal = [];
  const evts = []; // dégâts et soins dans l'ordre, pour l'image de l'arène : { uid, n, soin, crit }
  let tour = 0;
  // Film d'un combat manuel, pour l'animation : une scène par action = { uid, type, nom, evts, tour, etat (après l'action) }.
  // type : debut, tour (brûlures, régénérations), attaque, capacite, etourdi.
  const film = manuel ? [] : null;
  let scene = null;
  const photo = () => unites.map(({ uid, camp, pos, id, nom, element, def, pvMax, pv, energie, effets, boucliers, c }) => ({
    uid, camp, pos, id, nom, element, def, pvMax, pv, energie, effets: effets.map((e) => ({ ...e })), boucliers: boucliers.map((b) => ({ ...b })), c: { ...c },
  }));
  const clore = () => {
    if (!scene) return;
    const { de, ...s } = scene; scene = null;
    if (s.type === 'tour' && evts.length === de) return; // rien à montrer
    film.push({ ...s, evts: evts.slice(de), etat: photo() });
  };
  const filmer = (type, u = null) => { if (film) { clore(); scene = { uid: u?.uid ?? null, type, nom: type === 'capacite' ? u.def.active.nom : null, tour, de: evts.length }; } };
  const log = (t) => journal.push({ tour, t });

  const vivants = (camp) => unites.filter((u) => u.camp === camp && u.pv > 0);
  const allies = (u) => vivants(u.camp);
  const ennemis = (u) => vivants(u.camp === 'A' ? 'B' : 'A');
  const actif = (u, type) => u.effets.find((e) => e.type === type && e.fin > tour);
  const somme = (u, type) => u.effets.filter((e) => e.type === type && e.fin > tour).reduce((a, e) => a + e.valeur, 0);
  const hasard = (l) => l[Math.floor(rng() * l.length)];
  const ajouterEffet = (u, type, duree, valeur = 0, src = null) => {
    if (MALUS.includes(type) && resiste(u)) return;
    u.effets = u.effets.filter((e) => !(e.type === type && e.src === src));
    u.effets.push({ type, fin: tour + duree, valeur, src });
  };
  /** Effet d'une attaque de base : ne remplace jamais le même effet, plus fort, posé par la capacité du même personnage. */
  const petitEffet = (u, type, duree, valeur, src) => { if (u.pv > 0 && !u.effets.some((e) => e.type === type && e.src === src && e.fin > tour && e.valeur > valeur)) ajouterEffet(u, type, duree, valeur, src); };

  const MALUS = ['brulure', 'lent', 'atkMoins', 'defMoins', 'antisoin', 'fragile'];
  const affaibli = (u) => u.effets.some((e) => MALUS.includes(e.type) && e.fin > tour);
  /** Hestia : l'équipe est immunisée pendant Cercle de feu, sinon chaque malus (ou étourdissement) peut être évité. */
  const resiste = (u) => {
    if (actif(u, 'immunite')) { log(`🕯️ ${nomC(u)} est immunisé`); return true; }
    const hestia = u.pv > 0 && allieVivant(u, 'hestia');
    if (!hestia || rng() >= p3(hestia, 0.3, 0.45)) return false;
    u.energie = Math.min(REGLES.energieMax, u.energie + 10); log(`🕯️ ${nomC(u)} résiste (+10 énergie)`);
    return true;
  };
  /** Retire un seul malus. */
  const purgerUn = (u) => { const i = u.effets.findIndex((e) => MALUS.includes(e.type) && e.fin >= tour); if (i >= 0) u.effets.splice(i, 1); };
  const purger = (u) => { u.effets = u.effets.filter((e) => !MALUS.includes(e.type)); u.c.etourdi = 0; };
  const allieVivant = (u, id) => allies(u).find((x) => x.id === id);
  const koEnnemis = (u) => unites.filter((x) => x.camp !== u.camp && x.pv <= 0).length;

  const atk = (u) => {
    let m = 1 + u.mods.atk + somme(u, 'atkPlus') - somme(u, 'atkMoins');
    if (u.id === 'brannoc' && u.pv > u.pvMax / 2) m += p3(u, 0.1, 0.15);
    if (u.id === 'valka') m += 0.05 * u.c.valka;
    if (u.id === 'dragan' && u.pv > u.pvMax * 0.5) m += 0.2;
    if (u.id === 'bruyere') m += p3(u, 0.05, 0.08) * koEnnemis(u);
    if (u.id === 'garrak') m += p3(u, 0.03, 0.04) * Math.floor((1 - u.pv / u.pvMax) * 10);
    return u.base.atk * Math.max(0.1, m);
  };
  const defense = (u) => {
    let m = 1 + u.mods.def + somme(u, 'defPlus') - somme(u, 'defMoins');
    if (u.id === 'ronce' && u.pv < u.pvMax / 2) m += p3(u, 0.15, 0.22);
    return u.base.def * Math.max(0, m);
  };
  const vit = (u) => u.base.vit + u.mods.vit - somme(u, 'lent');

  // ── Cibles
  /** Ennemis qui obligent u à les viser (Kael ignore la provocation). */
  const provocateurs = (u, en) => (u.id === 'kael' ? [] : en.filter((e) => actif(e, 'provoc')));
  function cibleUnique(u, faible = u.role === 'dps') {
    const en = ennemis(u);
    if (!en.length) return null;
    const provoc = provocateurs(u, en);
    const choisie = u.choix && en.find((e) => e.uid === u.choix);
    if (choisie && (!provoc.length || provoc.includes(choisie))) return choisie;
    if (provoc.length) return hasard(provoc);
    // Les DPS visent celui qui a le moins de PV, les debuffers le plus dangereux (ATK), les autres frappent au hasard.
    if (faible) return en.reduce((a, b) => (b.pv < a.pv ? b : a));
    return u.role === 'debuffer' ? en.reduce((a, b) => (atk(b) > atk(a) ? b : a)) : hasard(en);
  }
  // null si plus aucun allié debout (ex. le lanceur tombe sous un renvoi pendant sa propre attaque).
  const plusBlesse = (u) => (u.choix && allies(u).find((a) => a.uid === u.choix)) || allies(u).reduce((a, b) => (!a || b.pv / b.pvMax < a.pv / a.pvMax ? b : a), null);

  // ── Combat manuel
  /** Ce que le joueur peut faire avec u. */
  function choixPossibles(u) {
    const en = ennemis(u), provoc = provocateurs(u, en);
    const visables = provoc.length ? provoc : en;
    return {
      u, tour, unites, journal, evts, film,
      cibles: visables.map((e) => e.uid),
      allies: allies(u).map((a) => a.uid),
      prete: u.energie >= REGLES.energieMax,
      vise: CIBLE_ENNEMI.has(u.id) ? 'ennemi' : CIBLE_ALLIE.has(u.id) ? 'allie' : 'zone',
      actif: (x, type) => x.effets.some((e) => e.type === type && e.fin > tour),
    };
  }

  // ── Dégâts et soins
  function soigner(src, cible, n, quoi = '') {
    if (!cible || cible.pv <= 0) return 0;
    if (src.id === 'aube') n *= 1 + p3(src, 0.15, 0.22);
    const maelis = allieVivant(src, 'maelis');
    if (maelis) n *= 1 + p3(maelis, 0.1, 0.15);
    n *= Math.max(0, 1 - somme(cible, 'antisoin'));
    const avant = cible.pv;
    cible.pv = Math.min(cible.pvMax, cible.pv + Math.round(n));
    const s = cible.pv - avant;
    src.stats.soins += s;
    if (s) evts.push({ uid: cible.uid, n: s, soin: true });
    // Passif d'Elwyn : le surplus de soin devient un bouclier (plafonné).
    if (src.id === 'elwyn' && n - s >= 1) {
      const plafond = Math.round(cible.pvMax * p3(src, 0.2, 0.28));
      let b = cible.boucliers.find((x) => x.elwyn);
      if (!b) { b = { montant: 0, fin: 0, elwyn: true }; cible.boucliers.push(b); }
      b.montant = Math.min(plafond, b.montant + Math.round(n - s)); b.fin = tour + 2;
    }
    if (src.id === 'isaure') src.c.grace += s * p3(src, 0.3, 0.45); // infligé à la fin de son action (apresAction)
    if (s && quoi) log(`💚 ${nomC(cible)} +${s} PV${quoi}`);
    return s;
  }

  function blesser(src, cible, n) {
    n *= 1 + somme(cible, 'fragile'); // Belladone : tous les dégâts reçus, brûlures comprises
    let reste = Math.max(1, Math.round(n));
    for (const b of cible.boucliers) { const pris = Math.min(b.montant, reste); b.montant -= pris; reste -= pris; }
    cible.boucliers = cible.boucliers.filter((b) => b.montant > 0 && b.fin > tour);
    let ko = false;
    if (reste >= cible.pv && actif(cible, 'immortel')) reste = cible.pv - 1; // Eaux éternelles de Naïa
    if (reste >= cible.pv && cible.id === 'vaelor' && cible.c.survie) {
      cible.c.survie = false;
      const garde = Math.max(1, Math.round(cible.pvMax * p3(cible, 0, 0.15)));
      reste = Math.max(0, cible.pv - garde);
      log(`🌑 ${nomC(cible)} refuse de tomber (${garde} PV) !`);
    }
    evts.push({ uid: cible.uid, n: Math.round(n) });
    const pris = Math.min(reste, cible.pv);
    cible.pv -= pris;
    src.stats.degats += Math.round(n);
    cible.stats.recus += Math.round(n);
    if (cible.pv <= 0 && cible.id === 'pyros' && cible.c.phenix) {
      cible.c.phenix = false;
      cible.pv = Math.round(cible.pvMax * p3(cible, 0.35, 0.5));
      purger(cible);
      log(`🔥 ${nomC(cible)} renaît de ses cendres (${cible.pv} PV) !`);
    }
    if (cible.pv <= 0) {
      cible.pv = 0; ko = true; src.stats.ko++; log(`💀 ${nomC(cible)} est K.O.`);
      for (const m of ennemis(cible)) if (m.id === 'malrik') invoquer(m);
      const solenne = allieVivant(cible, 'solenne');
      if (solenne) { const e = p3(solenne, 20, 30); for (const a of allies(cible)) a.energie = Math.min(REGLES.energieMax, a.energie + e); log(`☀️ Halo de ${nomC(solenne)} : +${e} énergie aux alliés`); }
    }
    // Passif de Sylve : soigne un allié qui passe sous 30 % PV (une fois par allié).
    if (!ko && cible.pv < cible.pvMax * 0.3 && !cible.c.sylve) {
      const sylve = allies(cible).find((x) => x.id === 'sylve');
      if (sylve) { cible.c.sylve = true; soigner(sylve, cible, cible.pvMax * p3(sylve, 0.15, 0.22), ' (Sève vitale)'); }
    }
    return Math.round(n);
  }

  /** Vases communicants (Naïa) : une part du coup est répartie entre les autres alliés debout de la cible, sans pouvoir les mettre K.O. Renvoie la part retirée à la cible. */
  function partager(src, cible, n) {
    const naia = allieVivant(cible, 'naia'), autres = naia ? allies(cible).filter((a) => a !== cible) : [];
    if (!autres.length) return 0;
    const part = n * p3(naia, 0.15, 0.2), chacun = Math.max(1, Math.round(part / autres.length));
    for (const a of autres) {
      let reste = chacun;
      for (const b of a.boucliers) { const pris = Math.min(b.montant, reste); b.montant -= pris; reste -= pris; }
      a.boucliers = a.boucliers.filter((b) => b.montant > 0 && b.fin > tour);
      a.pv = Math.max(1, a.pv - reste);
      a.stats.recus += chacun; src.stats.degats += chacun;
      evts.push({ uid: a.uid, n: chacun, partage: true });
    }
    return part;
  }

  /** Coup sur une cible : ATK × mult × élément × défense × hasard, avec crit. ombre : coup d'une ombre de Malrik, qui ne charge pas la jauge de la cible ; sur : toujours critique. */
  function frapper(u, cible, mult, { perce = 0, ombre = false, sur = false } = {}) {
    if (!cible || cible.pv <= 0) return 0;
    let n = R.degats * atk(u) * mult * multElement(u.element, cible.element) * (100 / (100 + defense(cible) * (1 - perce))) * (0.95 + 0.1 * rng());
    if (u.id === 'fenna' && actif(cible, 'lent')) n *= 1 + p3(u, 0.1, 0.15);
    if (u.id === 'ombrelin' && cible.pv < cible.pvMax / 2) n *= 1 + p3(u, 0.15, 0.22);
    if ((u.id === 'vespera' || u.id === 'belladone') && affaibli(cible)) n *= 1 + p3(u, 0.15, 0.22);
    const morvaine = allieVivant(u, 'morvaine');
    if (morvaine && affaibli(cible)) n *= 1 + p3(morvaine, 0.1, 0.15);
    const morgue = allieVivant(u, 'morgue');
    if (morgue && cible.pv < cible.pvMax * 0.4) n *= 1 + p3(morgue, 0.15, 0.22);
    const grondhal = allieVivant(cible, 'grondhal');
    if (grondhal) n *= 1 - p3(grondhal, 0.06, 0.1);
    if (tour >= REGLES.rampeDebut) n *= 1 + REGLES.rampeParTour * (tour - REGLES.rampeDebut + 1);
    n *= 1 - somme(cible, 'reduc');
    let tauxCrit = u.base.crit + u.mods.crit + somme(u, 'critPlus');
    if (u.id === 'cendrine' && actif(cible, 'brulure')) tauxCrit += p3(u, 10, 15);
    const crit = rng() < tauxCrit / 100 || sur;
    if (crit) { n *= (u.base.critDmg + u.mods.critDmg + (u.id === 'aurel' ? p3(u, 0, 10) : 0) + (u.id === 'kaira' && cible.pv > cible.pvMax * 0.7 ? p3(u, 25, 35) : 0)) / 100; if (u.id === 'valka') u.c.valka = Math.min(p3(u, 5, 8), u.c.valka + 1); }
    const partages = partager(u, cible, n); n -= partages;
    const iEvt = evts.length, enForme = cible.pv > cible.pvMax * 0.7;
    const fait = blesser(u, cible, n);
    if (u.id === 'valka' && enForme) ajouterEffet(u, 'critPlus', 2, 15, u);
    if (crit) evts[iEvt].crit = true;
    const el = multElement(u.element, cible.element);
    log(`${nomC(u)} → ${nomC(cible)} : -${fait}${crit ? ' 💥' : ''}${el > 1 ? ' ⬆️' : el < 1 ? ' ⬇️' : ''}${ombre ? ' 👤' : ''}${partages ? ` 💧 ${Math.round(partages)} partagés` : ''}`);
    if (cible.pv > 0 && !ombre) cible.energie = Math.min(REGLES.energieMax, cible.energie + R.energieCoup + (cible.id === 'mareon' ? p3(cible, 5, 8) : 0));
    if (actif(cible, 'braise') && u.pv > 0) ajouterEffet(u, 'brulure', 2, REGLES.brulure * atk(cible), cible);
    if (u.id === 'dragan') soigner(u, u, fait * p3(u, 0.2, 0.3));
    const renvoi = actif(cible, 'renvoi');
    if (renvoi && u.pv > 0) { const r = blesser(cible, u, fait * renvoi.valeur); log(`↩️ ${nomC(u)} subit ${r} renvoyés`); }
    return fait;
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
      if (n === 0) ajouterEffet(a, 'atkPlus', 2, 0.1 * k, u);
      if (n === 1) charger(a, Math.round(10 * k));
      if (n === 2) soigner(u, a, atk(u) * 0.4 * k);
    }
    log(`🎵 ${nomC(u)} : ${[`+${Math.round(10 * k)} % ATK aux alliés`, `+${Math.round(10 * k)} énergie aux alliés`, 'soigne l\'équipe'][n]}`);
  }
  /** Passifs qui suivent une action. cible : celle d'une attaque simple, null pour toute autre action ; capacite : elle vient d'être lancée. */
  function apresAction(u, cible = null, capacite = false) {
    if (u.pv <= 0) return;
    if (u.id === 'orphea' && !capacite) { melodie(u, u.c.melodie); u.c.melodie = (u.c.melodie + 1) % 3; }
    if (u.id === 'mirabelle') {
      const d = doubleDe(u);
      if (d && cible) { const c = cible.pv > 0 ? cible : cibleUnique(d); if (c) { log(`🎩 ${nomC(d)} frappe avec ${u.nom}`); frapper(d, c, 0.5); } }
      if (d && d.pv > 0) charger(d, p3(u, 15, 22));
    }
    if (u.id === 'malrik' && cible) for (let i = 0; i < u.c.ombres && cible.pv > 0 && u.pv > 0; i++) frapper(u, cible, 0.2, { ombre: true });
    // Attaques de base qui soignent : Elwyn l'allié le plus blessé (le surplus devient un bouclier), Naïa toute l'équipe
    if (u.id === 'elwyn' && cible) soigner(u, plusBlesse(u), atk(u) * p3(u, 0.35, 0.5), ' (Surabondance)');
    if (u.id === 'naia' && cible) for (const a of allies(u)) soigner(u, a, atk(u) * p3(u, 0.2, 0.3), ' (Ricochet)');
    if (u.id === 'isaure' && u.c.grace >= 1) {
      const en = ennemis(u), n = u.c.grace; u.c.grace = 0;
      if (en.length) { const c = en.reduce((a, b) => (b.pv < a.pv ? b : a)); log(`✨ Grâce vengeresse : ${nomC(c)} -${Math.round(n)}`); blesser(u, c, n); }
    }
  }

  // ── Contrôle
  /** Chance d'étourdir : la cible perd sa prochaine action (ne se cumule pas). */
  function etourdir(cible, chance) {
    if (cible.pv <= 0 || rng() >= chance || resiste(cible)) return;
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
    ashkar: (u, c) => { frapper(u, c, 0.8); petitEffet(c, 'brulure', 1, REGLES.brulure * atk(u), u); },
    mareon: (u, c) => { frapper(u, c, 1.0); petitEffet(c, 'defMoins', 2, 0.05, u); },
    ondine: (u, c) => { frapper(u, c, 0.9); c.energie = Math.max(0, c.energie - 8); },
    grondhal: (u, c) => { frapper(u, c, 0.75); frapperAutre(u, c, 0.75); },
    vaelor: (u, c) => { frapper(u, c, 0.9); etourdir(c, 0.1); },
    hestia: (u, c) => { frapper(u, c, 0.8); const a = plusBlesse(u); if (a) { const m = Math.round(a.pvMax * 0.03); a.boucliers.push({ montant: m, fin: tour + 2 }); log(`🕯️ ${nomC(a)} : bouclier de ${m}`); } },
    sylvaris: (u, c) => { frapper(u, c, 0.8); const al = allies(u).filter((a) => a !== u); if (al.length) petitEffet(al.reduce((a, b) => (atk(b) > atk(a) ? b : a)), 'atkPlus', 1, 0.1, u); },
    morvaine: (u, c) => { frapper(u, c, 0.9); petitEffet(c, 'atkMoins', 2, 0.08, u); },
    belladone: (u, c) => { frapper(u, c, 0.9); petitEffet(c, 'fragile', 2, 0.15, u); },
    pyros: (u, c) => { const f = frapper(u, c, 1.0); soigner(u, plusBlesse(u), f * 0.4, ' (Flamme vitale)'); },
    isaure: (u, c) => { const f = frapper(u, c, 0.9), al = allies(u); for (const a of al) soigner(u, a, (f * 0.4) / al.length, ' (Grâce)'); },
    ...Object.fromEntries([['varn', 0.3], ['sylve', 0.3], ['maelis', 0.3], ['lysa', 0.2], ['aube', 0.2]].map(([id, k]) => [id, (u, c) => { frapper(u, c, 1.0); soigner(u, plusBlesse(u), atk(u) * k, ` (${u.nom})`); }])),
  };
  /** Second coup d'une attaque de base, sur un autre ennemi au hasard (même si la cible provoque). */
  function frapperAutre(u, cible, mult) { const en = ennemis(u).filter((e) => e !== cible); if (en.length && u.pv > 0) frapper(u, hasard(en), mult); }
  /** Attaque de base de u. Renvoie sa cible. */
  function attaquer(u) {
    const c = cibleUnique(u);
    if (c) (BASIQUES[u.id] ?? ((x, y) => frapper(x, y, 1.0)))(u, c);
    return c;
  }

  // ── Capacités actives
  const ACTIVES = {
    brannoc: (u) => { const c = cibleUnique(u); frapper(u, c, a5(u, 1.5, 1.9)); if (c?.pv > 0) ajouterEffet(c, 'brulure', 2, REGLES.brulure * atk(u), u); },
    pique: (u) => { for (let i = 0; i < a5(u, 2, 3); i++) frapper(u, cibleUnique(u), 0.9); },
    gorm: (u) => { ajouterEffet(u, 'provoc', 2); const r = a5(u, 0.2, 0.35); ajouterEffet(u, 'reduc', 2, r); const [pris, part] = voler(u, 10); log(`🌿 ${nomC(u)} provoque les ennemis (-${Math.round(r * 100)} % de dégâts subis), ${pris} énergie volée (+${part} par allié)`); },
    fenna: (u) => { for (const e of ennemis(u)) { frapper(u, e, a5(u, 0.8, 1.0)); if (e.pv > 0) { ajouterEffet(e, 'lent', 2, a5(u, 10, 15), u); ajouterEffet(e, 'defMoins', 2, 0.15, u); } } },
    lysa: (u) => { for (const a of allies(u)) soigner(u, a, atk(u) * a5(u, 1.1, 1.4)); log(`💧 ${nomC(u)} soigne toute l'équipe`); },
    alba: (u) => { for (const a of allies(u)) ajouterEffet(a, 'atkPlus', 2, a5(u, 0.4, 0.5), u); log(`☀️ ${nomC(u)} : +${a5(u, 40, 50)} % ATK aux alliés`); },
    ombrelin: (u) => frapper(u, cibleUnique(u, true), a5(u, 2.0, 2.6)),
    ignara: (u) => { for (const e of ennemis(u)) { frapper(u, e, a5(u, 0.8, 1.0)); if (e.pv > 0) ajouterEffet(e, 'brulure', 2, REGLES.brulure * atk(u), u); } },
    varn: (u) => { const m = Math.round(u.pvMax * a5(u, 0.06, 0.09)); for (const a of allies(u)) a.boucliers.push({ montant: m, fin: tour + 3 }); log(`💧 ${nomC(u)} : bouclier de ${m} à toute l'équipe`); },
    sylve: (u) => { for (const a of allies(u)) { soigner(u, a, atk(u) * a5(u, 0.9, 1.15)); ajouterEffet(a, 'regen', a5(u, 2, 3), atk(u) * 0.4, u); } log(`🌿 ${nomC(u)} : floraison sur l'équipe`); },
    kesh: (u) => { for (const e of ennemis(u)) ajouterEffet(e, 'atkMoins', 2, a5(u, 0.18, 0.25), u); log(`💧 ${nomC(u)} : -${a5(u, 18, 25)} % ATK aux ennemis`); },
    aurel: (u) => { const f = frapper(u, cibleUnique(u), a5(u, 2.2, 2.7)); soigner(u, u, f * a5(u, 0.3, 0.4)); },
    valka: (u) => { for (let i = 0; i < a5(u, 3, 4); i++) { const en = ennemis(u); if (en.length) frapper(u, hasard(en), 1.6); } },
    ondine: (u) => { for (const e of ennemis(u)) { frapper(u, e, a5(u, 1.3, 1.6)); e.energie = Math.max(0, e.energie - a5(u, 20, 30)); } },
    cendrine: (u) => {
      const en = [...ennemis(u)];
      for (let i = 0; i < a5(u, 2, 3) && en.length; i++) {
        const e = en.splice(Math.floor(rng() * en.length), 1)[0];
        frapper(u, e, 0.9); if (e.pv > 0) ajouterEffet(e, 'brulure', 2, REGLES.brulure * atk(u), u);
      }
    },
    torrek: (u) => { const d = a5(u, 2, 3); ajouterEffet(u, 'provoc', d); ajouterEffet(u, 'braise', d); log(`🔥 ${nomC(u)} provoque : ceux qui le frappent brûlent`); },
    neree: (u) => { for (const e of ennemis(u)) { frapper(u, e, 0.6); if (e.pv <= 0) continue; ajouterEffet(e, 'lent', 2, a5(u, 20, 30), u); e.energie = Math.max(0, e.energie - 15); } log(`💧 ${nomC(u)} : -${a5(u, 20, 30)} VIT et -15 énergie aux ennemis`); },
    bruyere: (u) => { const c = cibleUnique(u); frapper(u, c, a5(u, 1.3, 1.6)); if (c?.pv > 0) ajouterEffet(c, 'defMoins', 2, a5(u, 0.2, 0.3), u); },
    lucan: (u) => { const f = frapper(u, cibleUnique(u), a5(u, 1.4, 1.8)); soigner(u, plusBlesse(u), f * a5(u, 0.3, 0.4), ' (Frappe sacrée)'); },
    aube: (u) => { const c = plusBlesse(u); if (!c) return; purger(c); soigner(u, c, atk(u) * a5(u, 2.5, 3.2), ' (Lumière douce)'); },
    nox: (u) => { const f = frapper(u, cibleUnique(u), a5(u, 1.3, 1.6)); soigner(u, u, f * a5(u, 0.5, 0.6)); },
    morgue: (u) => { for (const e of ennemis(u)) { frapper(u, e, 0.5); if (e.pv > 0) ajouterEffet(e, 'defMoins', 2, a5(u, 0.25, 0.35), u); } log(`🌑 ${nomC(u)} : -${a5(u, 25, 35)} % DEF aux ennemis`); },
    pyra: (u) => { for (const a of allies(u)) { ajouterEffet(a, 'critPlus', 2, a5(u, 25, 35), u); ajouterEffet(a, 'atkPlus', 2, 0.25, u); } log(`🔥 ${nomC(u)} : +${a5(u, 25, 35)} % de crit et +25 % ATK aux alliés`); },
    garrak: (u) => { const c = cibleUnique(u); if (c) frapper(u, c, a5(u, 1.8, 2.2) * (c.pv < c.pvMax / 2 ? 1.5 : 1)); },
    maelis: (u) => {
      for (const a of allies(u)) { soigner(u, a, atk(u) * a5(u, 1.4, 1.75)); a.energie = Math.min(REGLES.energieMax, a.energie + a5(u, 12, 18)); }
      log(`💧 ${nomC(u)} soigne l'équipe (+${a5(u, 12, 18)} énergie)`);
    },
    ronce: (u) => { ajouterEffet(u, 'provoc', 2); ajouterEffet(u, 'regen', 2, u.pvMax * a5(u, 0.05, 0.08), u); log(`🌿 ${nomC(u)} s'enracine et provoque`); for (const e of ennemis(u)) etourdir(e, 0.2); },
    seraphin: (u) => { for (const a of allies(u)) { purger(a); a.boucliers.push({ montant: Math.round(a.pvMax * a5(u, 0.09, 0.12)), fin: tour + 3 }); } log(`☀️ ${nomC(u)} : bouclier et purification de l'équipe`); },
    vespera: (u) => { for (const e of ennemis(u)) { frapper(u, e, a5(u, 0.9, 1.2)); if (e.pv > 0) ajouterEffet(e, 'antisoin', 2, a5(u, 0.4, 0.6), u); } },
    kael: (u) => { const c = cibleUnique(u); frapper(u, c, a5(u, 1.5, 2.0)); if (c && c.pv <= 0) { u.energie = 50; log(`🌑 ${nomC(u)} récupère 50 énergie`); } },
    pyros: (u) => {
      const morts = unites.filter((x) => x.camp === u.camp && x.pv <= 0);
      if (morts.length) {
        const m = morts[0]; m.pv = Math.round(m.pvMax * a5(u, 0.3, 0.45)); m.effets = []; m.boucliers = []; m.energie = 0; m.c.etourdi = 0;
        log(`🔥 ${nomC(u)} ressuscite ${nomC(m)} (${m.pv} PV)`);
      } else { for (const a of allies(u)) soigner(u, a, atk(u) * 1.0); log(`🔥 ${nomC(u)} soigne toute l'équipe`); }
    },
    mareon: (u) => {
      const c = cibleUnique(u);
      for (let i = 0; i < a5(u, 3, 4) && c?.pv > 0; i++) {
        frapper(u, c, 0.8);
        const e = c.effets.find((x) => x.type === 'defMoins' && x.src === u && x.fin > tour);
        if (e) { if (!resiste(c)) { e.valeur += 0.1; e.fin = tour + 2; } } else ajouterEffet(c, 'defMoins', 2, 0.1, u);
      }
    },
    sylvaris: (u) => { const v = a5(u, 0.3, 0.4); for (const a of allies(u)) { ajouterEffet(a, 'atkPlus', 2, v, u); ajouterEffet(a, 'defPlus', 2, v, u); } log(`🌿 ${nomC(u)} : +${Math.round(v * 100)} % ATK et DEF aux alliés`); },
    grondhal: (u) => {
      for (const e of ennemis(u)) {
        frapper(u, e, 1.0);
        etourdir(e, a5(u, 0.25, 0.35));
      }
    },
    solenne: (u) => { for (const e of ennemis(u)) frapper(u, e, a5(u, 1.4, 1.7) * (e.pv > e.pvMax * 0.7 ? 1.5 : 1)); },
    kaira: (u) => { const c = cibleUnique(u); if (c) frapper(u, c, 2.7, { perce: a5(u, 0.4, 0.6), sur: c.pv > c.pvMax * 0.7 }); },
    morvaine: (u) => {
      const v = a5(u, 0.25, 0.35);
      for (const e of ennemis(u)) ajouterEffet(e, 'atkMoins', 2, v, u);
      const [pris, part] = voler(u, a5(u, 15, 25));
      log(`🐦‍⬛ ${nomC(u)} : -${Math.round(v * 100)} % ATK aux ennemis, ${pris} énergie volée (+${part} par allié)`);
    },
    elwyn: (u) => {
      for (const a of allies(u)) {
        purgerUn(a);
        soigner(u, a, atk(u) * a5(u, 2.0, 2.4));
      }
      log(`🌿 ${nomC(u)} soigne et purifie l'équipe`);
    },
    ashkar: (u) => {
      for (const e of ennemis(u)) {
        const brule = actif(e, 'brulure');
        frapper(u, e, 1.3 * (brule ? 1 + a5(u, 0.4, 0.6) : 1));
        if (e.pv > 0) ajouterEffet(e, 'brulure', 2, REGLES.brulure * atk(u), u);
      }
    },
    mirabelle: (u) => {
      const d = doubleDe(u), n = a5(u, 25, 35);
      for (const a of allies(u)) { ajouterEffet(a, 'critPlus', 2, a5(u, 30, 40), u); charger(a, a === d ? 75 : n); }
      log(`🎩 ${nomC(u)} : +${a5(u, 30, 40)} % de crit et +${n} énergie aux alliés${d ? `, +75 à ${d.nom}` : ''}`);
    },
    isaure: (u) => {
      let total = 0;
      for (const e of ennemis(u)) total += frapper(u, e, a5(u, 1.2, 1.5));
      const al = allies(u);
      for (const a of al) soigner(u, a, (total * 0.5) / al.length, ' (Moisson sacrée)');
    },
    malrik: (u) => {
      invoquer(u);
      frapper(u, cibleUnique(u), 1.8);
      for (let i = 0, n = u.c.ombres; i < n && u.pv > 0; i++) { const en = ennemis(u); if (en.length) frapper(u, hasard(en), a5(u, 0.5, 0.7), { ombre: true }); }
    },
    orphea: (u) => { if (u.stars >= 5) for (const a of allies(u)) purgerUn(a); for (const n of [0, 1, 2]) melodie(u, n, 2); },
    naia: (u) => {
      // D'abord tous au même pourcentage de PV (le total de l'équipe ne change pas), puis le soin
      const al = allies(u), k = al.reduce((s, a) => s + a.pv, 0) / al.reduce((s, a) => s + a.pvMax, 0);
      for (const a of al) a.pv = Math.max(1, Math.round(a.pvMax * k));
      log(`⚖️ ${nomC(u)} : toute l'équipe à ${Math.round(k * 100)} % PV`);
      for (const a of al) { soigner(u, a, atk(u) * a5(u, 1.2, 1.6)); ajouterEffet(a, 'immortel', 2, 0, u); }
      log(`💧 ${nomC(u)} soigne l'équipe : aucun allié ne peut tomber`);
    },
    hestia: (u) => { ajouterEffet(u, 'provoc', 2); for (const a of allies(u)) { if (u.stars >= 5) purger(a); ajouterEffet(a, 'immunite', 2, 0, u); } log(`🕯️ ${nomC(u)} provoque et protège l'équipe des malus`); },
    // Son passif rend déjà une partie des dégâts : le total de la capacité est de 60 %.
    dragan: (u) => { const f = frapper(u, cibleUnique(u), a5(u, 2.2, 2.7)); soigner(u, u, f * (0.6 - p3(u, 0.2, 0.3)), ' (Festin de sang)'); },
    belladone: (u) => { for (const e of ennemis(u)) { frapper(u, e, a5(u, 0.9, 1.2)); if (e.pv > 0) { ajouterEffet(e, 'defMoins', 2, 0.3, u); ajouterEffet(e, 'antisoin', 2, 0.3, u); } } },
    vaelor: (u) => { const d = a5(u, 2, 3); ajouterEffet(u, 'provoc', d); ajouterEffet(u, 'renvoi', d, a5(u, 0.4, 0.55)); log(`🌑 ${nomC(u)} provoque et renvoie ${a5(u, 40, 55)} % des dégâts`); const en = ennemis(u); if (en.length) etourdir(hasard(en), 0.8); },
  };

  // ── Énergie de départ, puis passifs au début du combat
  for (const u of unites) u.energie = R.energieDepart;
  for (const u of unites) {
    if (u.id === 'pique') u.mods.crit += p3(u, 10, 15);
    if (u.id === 'gorm') u.mods.def += p3(u, 0.1, 0.15);
    if (u.id === 'alba') for (const a of allies(u)) a.mods.def += p3(u, 0.05, 0.08);
    if (u.id === 'ignara') for (const a of allies(u)) if (a.element === 'feu') a.mods.atk += p3(u, 0.1, 0.15);
    if (u.id === 'kesh') for (const a of allies(u)) a.mods.vit += p3(u, 10, 15);
    if (u.id === 'ondine') for (const a of allies(u)) a.energie += p3(u, 12, 18);
    if (u.id === 'varn') ajouterEffet(u, 'provoc', p3(u, 3, 4));
    if (u.id === 'neree') for (const a of allies(u)) if (a.element === 'eau') a.energie += p3(u, 15, 22);
    if (u.id === 'lucan') u.mods.def += p3(u, 0.1, 0.15);
    if (u.id === 'nox') u.mods.crit += p3(u, 10, 15);
    if (u.id === 'kael') u.mods.crit += p3(u, 0, 10);
    if (u.id === 'pyra') for (const a of allies(u)) a.mods.critDmg += p3(u, 15, 20);
    if (u.id === 'seraphin') for (const a of allies(u)) a.mods.atk += p3(u, 0.05, 0.08);
  }
  for (const u of unites) u.energie = Math.min(REGLES.energieMax, u.energie);
  // Bonus de PV max (après les autres passifs) : Torrek pour lui, Sylvaris pour l'équipe.
  for (const u of unites) {
    let m = 1;
    if (u.id === 'torrek') m += p3(u, 0.1, 0.15);
    const sylvaris = allies(u).find((x) => x.id === 'sylvaris');
    if (sylvaris) m += p3(sylvaris, 0.12, 0.18);
    if (m !== 1) { u.pvMax = Math.round(u.pvMax * m); u.pv = u.pvMax; }
  }

  for (const u of unites) {
    if (u.id === 'mirabelle') doubleDe(u);
    if (u.id === 'malrik') u.c.ombres = p3(u, 1, 2);
  }

  filmer('debut');

  // ── Boucle des tours
  let gagnant = null;
  while (tour < REGLES.toursSecurite) {
    tour++;
    filmer('tour');
    // Début du tour : brûlures, régénérations, passif de Lysa.
    for (const u of unites.filter((x) => x.pv > 0)) {
      for (const e of u.effets.filter((x) => x.fin >= tour)) {
        if (e.type === 'brulure' && e.src && u.pv > 0) {
          const n = blesser(e.src, u, e.valeur); log(`🔥 ${nomC(u)} brûle : -${n}`);
          for (const a of unites) if (a.id === 'ashkar' && a.pv > 0 && a.camp !== u.camp) a.energie = Math.min(REGLES.energieMax, a.energie + p3(a, 5, 8));
        }
        if (e.type === 'regen' && e.src) soigner(e.src, u, e.valeur, ' (régénération)');
      }
      if (u.id === 'lysa' && u.pv > 0) { const c = plusBlesse(u); if (c.pv < c.pvMax) soigner(u, c, atk(u) * p3(u, 0.4, 0.6), ' (Rosée)'); }
    }
    for (const u of unites) u.effets = u.effets.filter((e) => e.fin >= tour);
    if (!vivants('A').length || !vivants('B').length) break;

    const ordre = unites.filter((u) => u.pv > 0).map((u) => [u, vit(u) + rng() * 0.01]).sort((a, b) => b[1] - a[1]).map(([u]) => u);
    for (const u of ordre) {
      if (u.pv <= 0) continue;
      if (!ennemis(u).length) break;
      if (u.c.etourdi > 0) { filmer('etourdi', u); u.c.etourdi--; log(`💫 ${nomC(u)} est étourdi et passe son tour`); continue; }
      if (manuel && u.camp === 'A') {
        clore();
        const possibles = choixPossibles(u);
        const choix = yield possibles;
        if (choix === 'auto') manuel = false;
        else if (choix !== 'ia') {
          if (!choixValide(possibles, choix)) throw new Error(`Choix impossible : ${choix}`);
          const [action, uid = null] = choix.split(':');
          u.choix = uid; u.capacite = action === 'c';
          filmer(action === 'c' ? 'capacite' : 'attaque', u);
          if (action === 'c') {
            log(`⚡ ${nomC(u)} : ${u.def.active.nom}`);
            u.energie = 0;
            ACTIVES[u.id]?.(u); apresAction(u, null, true);
          } else {
            const cible = attaquer(u);
            u.energie = Math.min(REGLES.energieMax, u.energie + R.energieAction);
            apresAction(u, cible);
          }
          u.choix = null; u.capacite = false;
          continue;
        }
      }
      if (u.energie >= REGLES.energieMax) {
        filmer('capacite', u);
        log(`⚡ ${nomC(u)} : ${u.def.active.nom}`);
        u.energie = 0;
        ACTIVES[u.id]?.(u); apresAction(u, null, true);
      } else {
        filmer('attaque', u);
        const cible = attaquer(u);
        u.energie = Math.min(REGLES.energieMax, u.energie + R.energieAction);
        apresAction(u, cible);
      }
    }
    if (!vivants('A').length || !vivants('B').length) break;
  }
  clore();
  const a = vivants('A').length, b = vivants('B').length;
  gagnant = a && !b ? 'A' : b && !a ? 'B' : null;
  return { gagnant, tours: tour, journal, unites, seed, evts, film };
}

/** Le choix fait partie de ce que le personnage peut faire. */
export function choixValide(possibles, choix) {
  const [action, uid] = String(choix).split(':');
  if (choix === 'auto' || choix === 'ia') return true;
  if (action === 'a') return possibles.cibles.includes(uid);
  if (action !== 'c' || !possibles.prete) return false;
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
