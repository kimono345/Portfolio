// Moteur de combat : module pur, sans code Discord.
// combat(equipeA, equipeB, seed) → { gagnant, tours, journal, unites }.
// Une équipe = 4 entrées { def, level, stars } (def = personnage du catalogue). Places 0-1 : première ligne, 2-3 : seconde ligne.

export const REGLES = {
  energieMax: 100,
  energieAction: 25,
  energieCoup: 10,
  avantage: 0.25,          // bonus / malus d'élément
  parNiveau: 0.03,         // +3 % de PV / ATK / DEF par niveau au-delà du 1er
  rampeDebut: 15,          // à partir de ce tour, les dégâts augmentent…
  rampeParTour: 0.1,       // …de 10 % par tour (cumulés)
  toursSecurite: 100,      // arrêt technique (ne devrait jamais servir)
  brulure: 0.3,            // brûlure : 30 % de l'ATK du lanceur par tour
  soinBase: 0.6,           // action de base d'un soigneur : soin de 60 % ATK
  degats: 1.6, // multiplicateur global des dégâts (règle la durée des combats)
};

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
    c: { valka: 0, survie: true, sylve: false, phenix: true, etourdi: 0 }, // compteurs des passifs
    stats: { degats: 0, soins: 0, ko: 0, recus: 0 },
  };
}

export function combat(equipeA, equipeB, seed) {
  const rng = rngDe(seed);
  const unites = [...equipeA.map((e, i) => creerUnite(e, 'A', i)), ...equipeB.map((e, i) => creerUnite(e, 'B', i))];
  const journal = [];
  let tour = 0;
  const log = (t) => journal.push({ tour, t });

  const vivants = (camp) => unites.filter((u) => u.camp === camp && u.pv > 0);
  const allies = (u) => vivants(u.camp);
  const ennemis = (u) => vivants(u.camp === 'A' ? 'B' : 'A');
  const actif = (u, type) => u.effets.find((e) => e.type === type && e.fin > tour);
  const somme = (u, type) => u.effets.filter((e) => e.type === type && e.fin > tour).reduce((a, e) => a + e.valeur, 0);
  const hasard = (l) => l[Math.floor(rng() * l.length)];
  const ajouterEffet = (u, type, duree, valeur = 0, src = null) => {
    u.effets = u.effets.filter((e) => !(e.type === type && e.src === src));
    u.effets.push({ type, fin: tour + duree, valeur, src });
  };

  const MALUS = ['brulure', 'lent', 'atkMoins', 'defMoins', 'antisoin'];
  const affaibli = (u) => u.effets.some((e) => MALUS.includes(e.type) && e.fin > tour);
  const purger = (u) => { u.effets = u.effets.filter((e) => !MALUS.includes(e.type)); u.c.etourdi = 0; };
  const allieVivant = (u, id) => allies(u).find((x) => x.id === id);
  const koEnnemis = (u) => unites.filter((x) => x.camp !== u.camp && x.pv <= 0).length;

  const atk = (u) => {
    let m = 1 + u.mods.atk + somme(u, 'atkPlus') - somme(u, 'atkMoins');
    if (u.id === 'brannoc' && u.pv > u.pvMax / 2) m += p3(u, 0.1, 0.15);
    if (u.id === 'valka') m += 0.05 * u.c.valka;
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
  function cibleUnique(u, mode = 'front') {
    const en = ennemis(u);
    if (!en.length) return null;
    const provoc = en.filter((e) => actif(e, 'provoc'));
    if (provoc.length) return hasard(provoc);
    if (u.id === 'kael') return en.reduce((a, b) => (b.pv < a.pv ? b : a));
    if (mode === 'arriere') {
      const arr = en.filter((e) => e.pos >= 2);
      if (arr.length) return arr.reduce((a, b) => (b.pv < a.pv ? b : a));
    }
    const front = en.filter((e) => e.pos < 2);
    const ligne = front.length ? front : en;
    // Les guerriers visent le plus faible de la ligne, les autres frappent au hasard.
    return u.role === 'guerrier' ? ligne.reduce((a, b) => (b.pv < a.pv ? b : a)) : hasard(ligne);
  }
  const plusBlesse = (u) => allies(u).reduce((a, b) => (b.pv / b.pvMax < a.pv / a.pvMax ? b : a));

  // ── Dégâts et soins
  function soigner(src, cible, n, quoi = '') {
    if (cible.pv <= 0) return 0;
    if (src.id === 'aube') n *= 1 + p3(src, 0.15, 0.22);
    const maelis = allieVivant(src, 'maelis');
    if (maelis) n *= 1 + p3(maelis, 0.1, 0.15);
    n *= Math.max(0, 1 - somme(cible, 'antisoin'));
    const avant = cible.pv;
    cible.pv = Math.min(cible.pvMax, cible.pv + Math.round(n));
    const s = cible.pv - avant;
    src.stats.soins += s;
    if (s && quoi) log(`💚 ${nomC(cible)} +${s} PV${quoi}`);
    return s;
  }

  function blesser(src, cible, n) {
    let reste = Math.max(1, Math.round(n));
    for (const b of cible.boucliers) { const pris = Math.min(b.montant, reste); b.montant -= pris; reste -= pris; }
    cible.boucliers = cible.boucliers.filter((b) => b.montant > 0 && b.fin > tour);
    let ko = false;
    if (reste >= cible.pv && cible.id === 'vaelor' && cible.c.survie) {
      cible.c.survie = false;
      const garde = Math.max(1, Math.round(cible.pvMax * p3(cible, 0, 0.15)));
      reste = Math.max(0, cible.pv - garde);
      log(`🌑 ${nomC(cible)} refuse de tomber (${garde} PV) !`);
    }
    const pris = Math.min(reste, cible.pv);
    cible.pv -= pris;
    src.stats.degats += Math.round(n);
    cible.stats.recus += Math.round(n);
    if (cible.pv <= 0 && cible.id === 'pyros' && cible.c.phenix) {
      cible.c.phenix = false;
      cible.pv = Math.round(cible.pvMax * p3(cible, 0.5, 0.65));
      purger(cible);
      log(`🔥 ${nomC(cible)} renaît de ses cendres (${cible.pv} PV) !`);
    }
    if (cible.pv <= 0) {
      cible.pv = 0; ko = true; src.stats.ko++; log(`💀 ${nomC(cible)} est K.O.`);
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

  /** Coup sur une cible : ATK × mult × élément × défense × hasard, avec crit. */
  function frapper(u, cible, mult) {
    if (!cible || cible.pv <= 0) return 0;
    let n = REGLES.degats * atk(u) * mult * multElement(u.element, cible.element) * (100 / (100 + defense(cible))) * (0.95 + 0.1 * rng());
    if (u.id === 'fenna' && actif(cible, 'lent')) n *= 1 + p3(u, 0.1, 0.15);
    if (u.id === 'ombrelin' && cible.pv < cible.pvMax / 2) n *= 1 + p3(u, 0.15, 0.22);
    if (u.id === 'vespera' && affaibli(cible)) n *= 1 + p3(u, 0.15, 0.22);
    const morgue = allieVivant(u, 'morgue');
    if (morgue && cible.pv < cible.pvMax * 0.4) n *= 1 + p3(morgue, 0.15, 0.22);
    const grondhal = cible.pos < 2 ? allieVivant(cible, 'grondhal') : null;
    if (grondhal) n *= 1 - p3(grondhal, 0.06, 0.1);
    if (tour >= REGLES.rampeDebut) n *= 1 + REGLES.rampeParTour * (tour - REGLES.rampeDebut + 1);
    n *= 1 - somme(cible, 'reduc');
    let tauxCrit = u.base.crit + u.mods.crit + somme(u, 'critPlus');
    if (u.id === 'cendrine' && actif(cible, 'brulure')) tauxCrit += p3(u, 10, 15);
    const crit = rng() < tauxCrit / 100;
    if (crit) { n *= (u.base.critDmg + u.mods.critDmg + (u.id === 'aurel' ? p3(u, 0, 10) : 0)) / 100; if (u.id === 'valka') u.c.valka = Math.min(p3(u, 5, 8), u.c.valka + 1); }
    const fait = blesser(u, cible, n);
    const el = multElement(u.element, cible.element);
    log(`${nomC(u)} → ${nomC(cible)} : -${fait}${crit ? ' 💥' : ''}${el > 1 ? ' ⬆️' : el < 1 ? ' ⬇️' : ''}`);
    if (cible.pv > 0) cible.energie = Math.min(REGLES.energieMax, cible.energie + REGLES.energieCoup + (cible.id === 'mareon' ? p3(cible, 5, 8) : 0));
    if (actif(cible, 'braise') && u.pv > 0) ajouterEffet(u, 'brulure', 2, REGLES.brulure * atk(cible), cible);
    const renvoi = actif(cible, 'renvoi');
    if (renvoi && u.pv > 0) { const r = blesser(cible, u, fait * renvoi.valeur); log(`↩️ ${nomC(u)} subit ${r} renvoyés`); }
    return fait;
  }

  // ── Capacités actives
  const ACTIVES = {
    brannoc: (u) => { const c = cibleUnique(u); frapper(u, c, a5(u, 1.5, 1.9)); if (c?.pv > 0) ajouterEffet(c, 'brulure', 2, REGLES.brulure * atk(u), u); },
    pique: (u) => { for (let i = 0; i < a5(u, 2, 3); i++) frapper(u, cibleUnique(u), 0.9); },
    gorm: (u) => { ajouterEffet(u, 'provoc', 2); const r = a5(u, 0.2, 0.35); ajouterEffet(u, 'reduc', 2, r); log(`🌿 ${nomC(u)} provoque les ennemis (-${Math.round(r * 100)} % de dégâts subis)`); },
    fenna: (u) => { for (const e of ennemis(u)) { frapper(u, e, a5(u, 0.8, 1.0)); if (e.pv > 0) ajouterEffet(e, 'lent', 2, a5(u, 10, 15), u); } },
    lysa: (u) => { for (const a of allies(u)) soigner(u, a, atk(u) * a5(u, 1.1, 1.43)); log(`💧 ${nomC(u)} soigne toute l'équipe`); },
    alba: (u) => { for (const a of allies(u)) ajouterEffet(a, 'atkPlus', 2, a5(u, 0.3, 0.4), u); log(`☀️ ${nomC(u)} : +${a5(u, 30, 40)} % ATK aux alliés`); },
    ombrelin: (u) => frapper(u, cibleUnique(u, 'arriere'), a5(u, 2.0, 2.6)),
    ignara: (u) => { for (const e of ennemis(u)) { frapper(u, e, a5(u, 1.2, 1.5)); if (e.pv > 0) ajouterEffet(e, 'brulure', 2, REGLES.brulure * atk(u), u); } },
    varn: (u) => { const m = Math.round(u.pvMax * a5(u, 0.08, 0.12)); for (const a of allies(u)) a.boucliers.push({ montant: m, fin: tour + 3 }); log(`💧 ${nomC(u)} : bouclier de ${m} à toute l'équipe`); },
    sylve: (u) => { for (const a of allies(u)) { soigner(u, a, atk(u) * a5(u, 0.8, 1.04)); ajouterEffet(a, 'regen', a5(u, 2, 3), atk(u) * 0.4, u); } log(`🌿 ${nomC(u)} : floraison sur l'équipe`); },
    kesh: (u) => { for (const e of ennemis(u)) ajouterEffet(e, 'atkMoins', 2, a5(u, 0.25, 0.35), u); log(`💧 ${nomC(u)} : -${a5(u, 25, 35)} % ATK aux ennemis`); },
    aurel: (u) => { const f = frapper(u, cibleUnique(u), a5(u, 2.2, 2.7)); soigner(u, u, f * a5(u, 0.3, 0.4)); },
    valka: (u) => { for (let i = 0; i < a5(u, 3, 4); i++) { const en = ennemis(u); if (en.length) frapper(u, hasard(en), 1.0); } },
    ondine: (u) => { for (const e of ennemis(u)) { frapper(u, e, a5(u, 1.5, 1.8)); e.energie = Math.max(0, e.energie - a5(u, 20, 30)); } },
    cendrine: (u) => {
      const en = [...ennemis(u)];
      for (let i = 0; i < a5(u, 2, 3) && en.length; i++) {
        const e = en.splice(Math.floor(rng() * en.length), 1)[0];
        frapper(u, e, 0.9); if (e.pv > 0) ajouterEffet(e, 'brulure', 2, REGLES.brulure * atk(u), u);
      }
    },
    torrek: (u) => { const d = a5(u, 2, 3); ajouterEffet(u, 'provoc', d); ajouterEffet(u, 'braise', d); log(`🔥 ${nomC(u)} provoque : ceux qui le frappent brûlent`); },
    neree: (u) => { for (const e of ennemis(u)) { ajouterEffet(e, 'lent', 2, a5(u, 20, 30), u); e.energie = Math.max(0, e.energie - 15); } log(`💧 ${nomC(u)} : -${a5(u, 20, 30)} VIT et -15 énergie aux ennemis`); },
    bruyere: (u) => { const c = cibleUnique(u); frapper(u, c, a5(u, 1.3, 1.6)); if (c?.pv > 0) ajouterEffet(c, 'defMoins', 2, a5(u, 0.2, 0.3), u); },
    lucan: (u) => { const f = frapper(u, cibleUnique(u), a5(u, 1.4, 1.8)); soigner(u, plusBlesse(u), f * a5(u, 0.3, 0.4), ' (Frappe sacrée)'); },
    aube: (u) => { const c = plusBlesse(u); purger(c); soigner(u, c, atk(u) * a5(u, 2.5, 3.2), ' (Lumière douce)'); },
    nox: (u) => { const f = frapper(u, cibleUnique(u), a5(u, 1.3, 1.6)); soigner(u, u, f * a5(u, 0.5, 0.6)); },
    morgue: (u) => { for (const e of ennemis(u)) ajouterEffet(e, 'defMoins', 2, a5(u, 0.25, 0.35), u); log(`🌑 ${nomC(u)} : -${a5(u, 25, 35)} % DEF aux ennemis`); },
    pyra: (u) => { for (const a of allies(u)) { ajouterEffet(a, 'critPlus', 2, a5(u, 25, 35), u); ajouterEffet(a, 'atkPlus', 2, 0.15, u); } log(`🔥 ${nomC(u)} : +${a5(u, 25, 35)} % de crit et +15 % ATK aux alliés`); },
    garrak: (u) => { const c = cibleUnique(u); if (c) frapper(u, c, a5(u, 1.8, 2.2) * (c.pv < c.pvMax / 2 ? 1.5 : 1)); },
    maelis: (u) => {
      for (const a of allies(u)) { soigner(u, a, atk(u) * a5(u, 1.4, 1.8)); a.energie = Math.min(REGLES.energieMax, a.energie + a5(u, 20, 30)); }
      log(`💧 ${nomC(u)} soigne l'équipe (+${a5(u, 20, 30)} énergie)`);
    },
    ronce: (u) => { ajouterEffet(u, 'provoc', 2); ajouterEffet(u, 'regen', 2, u.pvMax * a5(u, 0.05, 0.08), u); log(`🌿 ${nomC(u)} s'enracine et provoque`); },
    seraphin: (u) => { for (const a of allies(u)) { purger(a); a.boucliers.push({ montant: Math.round(a.pvMax * a5(u, 0.1, 0.15)), fin: tour + 3 }); } log(`☀️ ${nomC(u)} : bouclier et purification de l'équipe`); },
    vespera: (u) => { for (const e of ennemis(u)) { frapper(u, e, a5(u, 0.9, 1.2)); if (e.pv > 0) ajouterEffet(e, 'antisoin', 2, a5(u, 0.4, 0.6), u); } },
    kael: (u) => { const c = cibleUnique(u); frapper(u, c, a5(u, 1.5, 2.0)); if (c && c.pv <= 0) { u.energie = 50; log(`🌑 ${nomC(u)} récupère 50 énergie`); } },
    pyros: (u) => {
      const morts = unites.filter((x) => x.camp === u.camp && x.pv <= 0);
      if (morts.length) {
        const m = morts[0]; m.pv = Math.round(m.pvMax * a5(u, 0.4, 0.6)); m.effets = []; m.boucliers = []; m.energie = 0; m.c.etourdi = 0;
        log(`🔥 ${nomC(u)} ressuscite ${nomC(m)} (${m.pv} PV)`);
      } else { for (const a of allies(u)) soigner(u, a, atk(u) * 1.2); log(`🔥 ${nomC(u)} soigne toute l'équipe`); }
    },
    mareon: (u) => {
      const c = cibleUnique(u);
      for (let i = 0; i < a5(u, 3, 4) && c?.pv > 0; i++) {
        frapper(u, c, 0.8);
        const e = c.effets.find((x) => x.type === 'defMoins' && x.src === u && x.fin > tour);
        if (e) { e.valeur += 0.1; e.fin = tour + 2; } else ajouterEffet(c, 'defMoins', 2, 0.1, u);
      }
    },
    sylvaris: (u) => { const v = a5(u, 0.3, 0.4); for (const a of allies(u)) { ajouterEffet(a, 'atkPlus', 2, v, u); ajouterEffet(a, 'defPlus', 2, v, u); } log(`🌿 ${nomC(u)} : +${Math.round(v * 100)} % ATK et DEF aux alliés`); },
    grondhal: (u) => {
      for (const e of ennemis(u)) {
        frapper(u, e, 0.7);
        if (e.pv > 0 && rng() < a5(u, 0.15, 0.25)) { e.c.etourdi = 1; log(`💫 ${nomC(e)} est étourdi`); }
      }
    },
    solenne: (u) => { for (const e of ennemis(u)) frapper(u, e, a5(u, 1.3, 1.6) * (e.pv > e.pvMax * 0.7 ? 1.5 : 1)); },
    vaelor: (u) => { const d = a5(u, 2, 3); ajouterEffet(u, 'provoc', d); ajouterEffet(u, 'renvoi', d, a5(u, 0.3, 0.5)); log(`🌑 ${nomC(u)} provoque et renvoie ${a5(u, 30, 50)} % des dégâts`); },
  };

  // ── Passifs au début du combat
  for (const u of unites) {
    if (u.id === 'pique') u.mods.crit += p3(u, 10, 15);
    if (u.id === 'gorm') u.mods.def += p3(u, 0.1, 0.15);
    if (u.id === 'alba') for (const a of allies(u)) a.mods.def += p3(u, 0.05, 0.08);
    if (u.id === 'ignara') for (const a of allies(u)) if (a.element === 'feu') a.mods.atk += p3(u, 0.15, 0.22);
    if (u.id === 'kesh') for (const a of allies(u)) a.mods.vit += p3(u, 10, 15);
    if (u.id === 'ondine') for (const a of allies(u)) a.energie += p3(u, 20, 30);
    if (u.id === 'varn') ajouterEffet(u, 'provoc', p3(u, 3, 4));
    if (u.id === 'neree') for (const a of allies(u)) if (a.element === 'eau') a.energie += p3(u, 15, 22);
    if (u.id === 'lucan') u.mods.def += p3(u, 0.1, 0.15);
    if (u.id === 'nox') u.mods.crit += p3(u, 10, 15);
    if (u.id === 'kael') u.mods.crit += p3(u, 0, 10);
    if (u.id === 'pyra') for (const a of allies(u)) a.mods.critDmg += p3(u, 15, 20);
    if (u.id === 'seraphin') for (const a of allies(u)) a.mods.atk += p3(u, 0.05, 0.08);
  }
  // Bonus de PV max (après les autres passifs) : Torrek pour lui, Sylvaris pour l'équipe.
  for (const u of unites) {
    let m = 1;
    if (u.id === 'torrek') m += p3(u, 0.1, 0.15);
    const sylvaris = allies(u).find((x) => x.id === 'sylvaris');
    if (sylvaris) m += p3(sylvaris, 0.12, 0.18);
    if (m !== 1) { u.pvMax = Math.round(u.pvMax * m); u.pv = u.pvMax; }
  }

  // ── Boucle des tours
  let gagnant = null;
  while (tour < REGLES.toursSecurite) {
    tour++;
    // Début du tour : brûlures, régénérations, passif de Lysa.
    for (const u of unites.filter((x) => x.pv > 0)) {
      for (const e of u.effets.filter((x) => x.fin >= tour)) {
        if (e.type === 'brulure' && e.src && u.pv > 0) { const n = blesser(e.src, u, e.valeur); log(`🔥 ${nomC(u)} brûle : -${n}`); }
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
      if (u.c.etourdi > 0) { u.c.etourdi--; log(`💫 ${nomC(u)} est étourdi et passe son tour`); continue; }
      if (u.energie >= REGLES.energieMax) {
        log(`⚡ ${nomC(u)} : ${u.def.active.nom}`);
        u.energie = 0;
        ACTIVES[u.id]?.(u);
      } else {
        if (u.role === 'soigneur' && allies(u).some((a) => a.pv < a.pvMax * 0.7)) soigner(u, plusBlesse(u), atk(u) * REGLES.soinBase, ` (${u.nom})`);
        else frapper(u, cibleUnique(u), 1.0);
        u.energie = Math.min(REGLES.energieMax, u.energie + REGLES.energieAction);
      }
    }
    if (!vivants('A').length || !vivants('B').length) break;
  }
  const a = vivants('A').length, b = vivants('B').length;
  gagnant = a && !b ? 'A' : b && !a ? 'B' : null;
  return { gagnant, tours: tour, journal, unites, seed };
}

/** MVP : le plus de dégâts + soins. */
export const mvp = (res) => res.unites.reduce((x, y) => (y.stats.degats + y.stats.soins > x.stats.degats + x.stats.soins ? y : x));
