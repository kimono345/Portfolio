// Moteur de combat : pur (aucune dépendance à Discord), utilisé par /duel et par la simulation.
//
// Déroulé d'un tour :
//   debutTour(d)            dégâts sur la durée, régénération, fin des effets
//   [boosts si tourBoost(d)] offrirBoosts / choisirBoost
//   actionsDispo(d, f)      ce que chaque joueur peut choisir
//   resoudreTour(d, choix)  les deux actions, dans l'ordre (priorité puis Agilité)
//
// Durées : un effet posé au tour t pour n tours a fin = t + n ; il est actif tant que tour <= fin.
// L'étourdissement et « perdre son prochain tour » sont des charges consommées à la prochaine action.

import { ATTAQUES, COMPETENCES, TALENTS, attaque, competence } from './catalogue.js';
import { BOOSTS, boost } from './boosts.js';
import { OBJETS, objet as objetDe, objetsDe } from './objets.js';
import { ULTIMES, ultime, ultimeParDefaut, GAIN_DEFENSIF } from './ultimes.js';

export const REGLES = {
  points: 20, maxStat: 10,
  pvBase: 1450, pvParVit: 160,
  manaBase: 600, manaParEsp: 100, regen: 0.15, regenFlux: 0.5,
  reducParRob: 0.025, reducParEsp: 0.035, reducMax: 0.6, // ROB : dégâts physiques · ESP : dégâts magiques
  tenaParRob: 0.04, tenaMax: 0.6,
  toursMax: 40,
  vaParAgi: 0.1, // vitesse d'attaque : +10 % par point d'AGI
  jaugeParTour: 17, // jauge d'ultime : +17 par tour (les dégâts ne la remplissent plus)
  rageDebut: 25, rageParTour: 0.06, // à partir du tour 25 : +6 % de dégâts par tour (cumulés)
  // Ce qu'on choisit à chaque tour : objets dans une liste, puis boosts tirés au hasard.
  calendrier: { 1: 'depart', 5: 'gros', 7: 'bottes', 10: 'gros', ...Object.fromEntries([15, 20, 25, 30, 35].map((t) => [t, 'boost'])) },
};

export const STATS = [
  { id: 'for', nom: 'Force', abr: 'FOR', emoji: '💪', texte: 'dégâts physiques' },
  { id: 'int', nom: 'Intelligence', abr: 'INT', emoji: '🧠', texte: 'dégâts magiques, soins, boucliers' },
  { id: 'vit', nom: 'Vitalité', abr: 'VIT', emoji: '❤️', texte: '+160 PV par point' },
  { id: 'agi', nom: 'Agilité', abr: 'AGI', emoji: '💨', texte: 'joue en premier, +10 % de vitesse d\'attaque par point' },
  { id: 'esp', nom: 'Esprit', abr: 'ESP', emoji: '🔷', texte: '+100 Mana et -3,5 % de dégâts magiques subis par point' },
  { id: 'rob', nom: 'Robustesse', abr: 'ROB', emoji: '🪨', texte: '-2,5 % de dégâts physiques subis et +4 % de Ténacité par point' },
];

// Effets affichés sur la carte de combat. mal = altération (retirée par Soin d'éther, contrée par la Ténacité).
export const EFFETS = {
  brulure: { emoji: '🔥', nom: 'Brûlure', mal: true },
  poison: { emoji: '🦂', nom: 'Poison', mal: true },
  silence: { emoji: '🤐', nom: 'Silence', mal: true },
  brise: { emoji: '🔨', nom: 'Armure brisée', mal: true },
  maudit: { emoji: '🕯️', nom: 'Maudit (boucliers -50 %)', mal: true },
  antisoin: { emoji: '💔', nom: 'Blessures graves (soins et boucliers réduits)', mal: true },
  marque: { emoji: '🏹', nom: 'Marqué', mal: true },
  cri: { emoji: '📯', nom: 'Cri de guerre' },
  elan: { emoji: '🌟', nom: 'Élan' },
  pierre: { emoji: '🪨', nom: 'Peau de pierre' },
  posture: { emoji: '🧘', nom: 'En garde' },
  bond: { emoji: '🌟', nom: 'Bond éclair' },
  danse: { emoji: '🌑', nom: 'Élan de vitesse' },
  stase: { emoji: '⏳', nom: 'Figé' },
  contre: { emoji: '🛡️', nom: 'Contre' },
  hemorragie: { emoji: '🩸', nom: 'Hémorragie', mal: true },
  mortelle: { emoji: '🎯', nom: 'Marque mortelle', mal: true },
  emprise: { emoji: '⛓️', nom: 'Emprise', mal: true },
  aveugle: { emoji: '🌫️', nom: 'Aveuglé', mal: true },
  vole: { emoji: '🕳️', nom: 'Affaibli', mal: true },
  indomptable: { emoji: '😡', nom: 'Indomptable' },
  colosse: { emoji: '🐂', nom: 'Colosse' },
  familier: { emoji: '🐻', nom: 'Familier' },
  royaume: { emoji: '🕳️', nom: 'Royaume' },
  garde: { emoji: '🧱', nom: 'Inébranlable' },
  regeneration: { emoji: '🌿', nom: 'Régénération' },
  meditation: { emoji: '🪷', nom: 'Méditation' },
  voile: { emoji: '😤', nom: 'Frénésie' },
  purif: { emoji: '✨', nom: 'Purifié' },
  miroir: { emoji: '🪞', nom: 'Miroir' },
  epuisement: { emoji: '🥀', nom: 'Épuisé', mal: true },
  entrave: { emoji: '⛓️', nom: 'Entravé', mal: true },
};
const CONTROLES = new Set(['etourdi', 'silence', 'epuise']);
const ORDRE_PURIF = ['silence', 'aveugle', 'emprise', 'brulure', 'poison', 'brise', 'maudit', 'antisoin', 'marque', 'hemorragie', 'mortelle', 'vole', 'epuisement', 'entrave'];

// ─── Builds ─────────────────────────────────────────────────────────────────

/** Erreurs d'un build (liste vide = valide). */
export function verifierBuild(b) {
  const err = [];
  const total = STATS.reduce((s, st) => s + (b.stats?.[st.id] ?? 0), 0);
  if (total !== REGLES.points) err.push(`${REGLES.points - total} point${Math.abs(REGLES.points - total) > 1 ? 's' : ''} de stats à placer`);
  for (const st of STATS) {
    const v = b.stats?.[st.id] ?? 0;
    if (v < 0 || v > REGLES.maxStat) err.push(`${st.abr} doit être entre 0 et ${REGLES.maxStat}`);
  }
  if (!attaque(b.attaque)) err.push('attaque de base à choisir');
  const comps = (b.comps ?? []).filter(competence);
  if (comps.length < 2) err.push('2 compétences à choisir');
  else if (comps[0] === comps[1]) err.push('2 compétences différentes');
  if (!TALENTS.some((t) => t.id === b.talent)) err.push('talent à choisir');
  return err;
}

export const pvMaxDe = (stats) => REGLES.pvBase + REGLES.pvParVit * (stats.vit ?? 0);
export const manaMaxDe = (stats) => REGLES.manaBase + REGLES.manaParEsp * (stats.esp ?? 0);

export function combattant(b) {
  const stats = Object.fromEntries(STATS.map((s) => [s.id, b.stats?.[s.id] ?? 0]));
  const pvMax = pvMaxDe(stats), manaMax = manaMaxDe(stats);
  return {
    id: b.id, nom: b.nom,
    base: stats, bonus: Object.fromEntries(STATS.map((s) => [s.id, 0])),
    attaque: attaque(b.attaque), comps: b.comps.map(competence), talent: b.talent,
    ultime: ultime(b.ultime) ?? ultime(ultimeParDefaut(b.stats)),
    pvMax, pv: pvMax, manaMax, mana: manaMax,
    effets: {}, boucliers: [], etourdi: 0, passe: 0,
    augments: [], offerts: new Set(), relances: 1,
    mods: { degats: 0, degatsBase: 0, reduc: 0, regen: 0, regenPv: 0, eco: 0,
      persistance: 0, penetration: 0, vampire: 0, echo: false, avantGarde: false, phenix: false, traqueur: false,
      // objets
      soinParCoup: 0, regenPvFixe: 0, cristal: false, plume: false, fiole: false, fendoir: false, volBase: 0, faux: false,
      couronne: false, penMag: 0, penMagFixe: 0, torche: false, coeur: false, soinsRecus: 0, epines: 0, sablier: false,
      arc: false, va: 0, crit: 0, orbe: false, reducBase: 0, tena: 0,
      briseCrane: false, lameVent: false, masseGardien: false, grimoire: false, volMag: 0, reducMag: 0, rempartVivant: false, runique: false },
    c: { conquerant: 0, electro: 0, electroDernier: -9, poigne: 0, premierSang: true, rempart: true, phenix: true, ventCoups: 0, elan: 0,
      cristal: 0, fendu: 0, tempo: 0, fiole: true, sablier: true, runique: { phys: 0, mag: 0 }, frappeTour: 0 },
    cd: {},                 // temps de recharge restant par compétence (en tours)
    jauge: 0, ultUtilise: false, histPV: [],
    objets: [],
    recap: { degats: 0, soins: 0, esquives: 0, plusGros: 0 },
    flux: { perdu: 0, soins: 0, absorbe: 0 }, // PV perdus / soignés / dégâts pris par les boucliers depuis la dernière remise à zéro
  };
}

// ─── Duel ───────────────────────────────────────────────────────────────────

export function creerDuel(b1, b2, { rng = Math.random } = {}) {
  const a = combattant(b1), b = combattant(b2);
  a.adv = b; b.adv = a;
  return { tour: 0, j: [a, b], rng, lignes: [], fini: false, gagnant: null, raison: null, tirages: 0, programmes: [] };
}

const actif = (d, f, nom) => { const e = f.effets[nom]; return e && d.tour <= e.fin ? e : null; };
export const effetActif = actif;

export function stat(d, f, st) {
  let v = f.base[st] + f.bonus[st];
  if (st === 'rob') v -= (actif(d, f, 'brise')?.valeur ?? 0) + f.c.fendu;
  if (st === 'agi' && f.mods.traqueur && f.adv.pv < f.adv.pvMax / 2) v += 3;
  if (st === 'agi') v -= actif(d, f, 'entrave')?.valeur ?? 0;
  v += (actif(d, f, 'royaume')?.stats?.[st] ?? 0) - (actif(d, f, 'vole')?.stats?.[st] ?? 0);
  if (st === 'for' && f.talent === 'armure_vivante') v += Math.floor(0.5 * stat(d, f, 'rob'));
  if (st === 'for' && f.talent === 'sang_chaud') v += Math.max(0, Math.floor((f.pvMax - REGLES.pvBase) / 320));
  if (st === 'int' && f.talent === 'sagesse') v += Math.floor((f.base.esp + f.bonus.esp) / 2);
  if (st === 'int' && f.mods.couronne) v = Math.round(v * 1.35);
  return Math.max(0, v);
}

export function tenacite(d, f) {
  let t = REGLES.tenaParRob * stat(d, f, 'rob');
  if (f.talent === 'volonte') t += 0.15;
  if (actif(d, f, 'pierre')) t += 0.2;
  t += actif(d, f, 'purif')?.valeur ?? 0;
  t += f.mods.tena;
  return Math.min(REGLES.tenaMax, t);
}

export function cout(f, item) {
  if (item.coutPV) return { pv: Math.round(f.pvMax * item.coutPV), mana: 0 };
  return { pv: 0, mana: Math.round((item.cout ?? 0) * (1 - f.mods.eco) * (f.talent === 'maitre_armes' ? 1.2 : 1) * (f.talent === 'flux' ? 0.85 : 1)) };
}

/** Peut-on lancer cet objet maintenant ? → null ou la raison. */
function bloque(d, f, item) {
  if (item.cout === undefined && !item.coutPV) return null; // attaque de base
  if (actif(d, f, 'silence')) return 'silence';
  if (item.ultime) return f.ultUtilise ? 'utilise' : f.jauge < jaugeMax(f) ? 'jauge' : null;
  if (f.cd[item.id] > 0) return 'recharge';
  const c = cout(f, item);
  if (c.mana > f.mana) return 'mana';
  if (c.pv && f.pv <= c.pv) return 'pv';
  return null;
}

/** Ce que f peut choisir : [{ id: 'attaque'|'comp0'|…, item, ok, raison }]. Vide s'il passe son tour. */
export function actionsDispo(d, f) {
  if (f.etourdi || f.passe) return [];
  return [
    { id: 'attaque', item: f.attaque, ok: true, raison: null },
    ...f.comps.map((item, i) => { const r = bloque(d, f, item); return { id: `comp${i}`, item, ok: !r, raison: r }; }),
    ...(f.ultime && !f.ultUtilise ? [{ id: 'ult', item: f.ultime, ok: !bloque(d, f, f.ultime), raison: bloque(d, f, f.ultime) }] : []),
  ];
}
export const doitChoisir = (f) => !(f.etourdi || f.passe);

const objet = (f, id) => (id === 'ult' ? f.ultime : id?.startsWith('comp') ? f.comps[Number(id.slice(4))] : null) ?? f.attaque;

// ─── Dégâts, soins, effets ──────────────────────────────────────────────────

/** La cible subit-elle une altération (brûlure, poison, marque, silence, étourdissement…) ? */
const aUneAlteration = (d, f) => !!f.etourdi || Object.keys(f.effets).some((n) => EFFETS[n]?.mal && actif(d, f, n));

function bonusDegats(d, l, c, act) {
  let b = l.mods.degats;
  if (act.estBase) b += l.mods.degatsBase + (l.talent === 'maitre_armes' ? 0.6 : 0) + (l.talent === 'tempo' ? 0.05 * l.c.tempo : 0);
  b += actif(d, l, 'cri')?.valeur ?? 0;
  b += actif(d, l, 'elan')?.valeur ?? 0;
  if (l.talent === 'conquerant') b += 0.038 * l.c.conquerant;
  if (l.talent === 'berserker') b += (1 - l.pv / l.pvMax) / 3;
  if (l.talent === 'executeur' && c.pv < c.pvMax * 0.4) b += 0.2;
  if (l.talent === 'predateur' && aUneAlteration(d, c)) b += 0.2;
  if (l.talent === 'volonte' && !aUneAlteration(d, l)) b += 0.1;
  if (act.estComp && l.talent === 'elan_esquive') b += 0.2 * l.c.elan;
  if (act.estComp && l.talent === 'flux') b += 0.15;
  if (act.estComp) b += 0.15 * (act.canal ?? 0);
  if (act.surcharge) b += 0.2;
  if (act.orbe) b += 0.25;
  if (l.mods.plume && c.pv > c.pvMax * 0.7) b += 0.1;
  if (l.mods.briseCrane && l.pv < l.pvMax * 0.4) b += 0.1;
  if (l.mods.masseGardien && ['bouclier', 'charge', 'belier'].includes(act.item?.id)) b += 0.45;
  if (l.mods.briseRempart) b += (c.boucliers.length ? 0.15 : 0) + (c.c.soinTour >= d.tour - 1 ? 0.2 : 0);
  b += actif(d, l, 'indomptable')?.valeur ?? 0;
  return b;
}

/** Valeurs actuelles d'un combattant, pour la fiche « Stats » en combat (contre son adversaire actuel). */
export function fiche(d, f) {
  const stats = Object.fromEntries(STATS.map((s) => [s.id, stat(d, f, s.id)]));
  return {
    stats,
    resPhys: reduction(d, f, f.adv, 0, { type: 'phys' }),
    resMag: reduction(d, f, f.adv, 0, { type: 'mag' }),
    tenacite: tenacite(d, f),
    va: vitesseAttaque(d, f),
    bonusBase: bonusDegats(d, f, f.adv, { estBase: true }),
    bonusComp: bonusDegats(d, f, f.adv, { estComp: true }),
    regen: (f.talent === 'flux' ? REGLES.regenFlux : REGLES.regen) + f.mods.regen,
  };
}

function reduction(d, c, l, ignoreRob = 0, { type = 'phys', base = false } = {}) {
  // Résistance : la ROB protège des dégâts physiques, l'ESP des dégâts magiques.
  let res = type === 'mag' ? stat(d, c, 'esp') : stat(d, c, 'rob');
  if (type === 'mag') { res = Math.max(0, res - l.mods.penMagFixe); ignoreRob = 1 - (1 - ignoreRob) * (1 - l.mods.penMag); }
  const robRed = (type === 'mag' ? REGLES.reducParEsp : REGLES.reducParRob) * res * (1 - ignoreRob) * (1 - l.mods.penetration);
  let garde = 1 - robRed;
  if (base) garde *= 1 - c.mods.reducBase;
  const pierre = actif(d, c, 'pierre');
  if (pierre) garde *= 1 - pierre.valeur;
  const medit = actif(d, c, 'meditation');
  if (medit) garde *= 1 - medit.valeur;
  if (type === 'mag') garde *= 1 - c.mods.reducMag;
  garde *= 1 - c.mods.reduc;
  if (c.mods.runique) garde *= 1 - 0.04 * c.c.runique[type];
  const colosse = actif(d, c, 'colosse');
  if (colosse) garde *= 1 - colosse.valeur;
  return Math.min(REGLES.reducMax, 1 - garde);
}

// Journal du tour. Chaque ligne : { acteur, action, parts } pour une action, ou { texte, k } pour un événement.
// Chaque morceau : { k, t } où k dit ce que c'est (deg, soin, bouclier, mana, effet, info) pour la couleur à l'affichage.
const P = (k, t, src) => (src ? { k, t, src } : { k, t });
function noter(d, t, k = 'effet') { if (d.act) d.act.morceaux.push(P(k, t)); else d.lignes.push({ texte: t, k }); }

/** Version texte simple d'une ligne du journal (simulation, tests). */
export const ligneTexte = (l) => (l.texte ?? `${l.acteur} · ${l.action}${l.parts.length ? ` → ${l.parts.map((p) => p.t).join(' · ')}` : ''}`);

/** Retire des PV (après les boucliers), avec les sauvetages. Renvoie les dégâts réellement encaissés. */
/** Taille de la jauge d'ultime : 70 (rapide), 100 (normal) ou 130 (lent). */
export const jaugeMax = (f) => f.ultime?.charge ?? 100;
/** Les ultimes défensifs se rechargent moins vite. */
const gainJauge = (f) => (f.ultime?.defensif ? GAIN_DEFENSIF : 1);
/** Remplissage de la jauge en % (0-100). */
export const jaugePct = (f) => Math.min(100, Math.floor(100 * f.jauge / jaugeMax(f)));

function blesser(d, g, n) {
  n = Math.max(0, Math.round(n));
  if (actif(d, g, 'stase')) return 0;
  let reste = n;
  // Croc du serpent : chaque point de dégât retire 1,6 point de bouclier.
  const croc = d.act?.f && d.act.f !== g && d.act.f.mods.croc ? 1.6 : 1;
  g.boucliers.sort((a, b) => a.fin - b.fin);
  for (const b of g.boucliers) {
    const pris = Math.min(b.montant / croc, reste);
    b.montant = Math.max(0, Math.round(b.montant - pris * croc)); reste -= pris;
  }
  reste = Math.round(reste);
  g.boucliers = g.boucliers.filter((b) => b.montant > 0);
  g.flux.absorbe += n - reste;
  if (g.talent === 'bouclier_mana' && g.mana > 0) {
    const pris = Math.min(g.mana, Math.round(reste * 0.13));
    g.mana -= pris; reste -= pris;
  }
  if (actif(d, g, 'indomptable') && g.pv - reste < 1) reste = Math.max(0, g.pv - 1);
  g.flux.perdu += Math.min(reste, Math.max(0, g.pv));
  g.c.subiTour = (g.c.subiTour ?? 0) + Math.min(reste, Math.max(0, g.pv));
  g.pv -= reste;
  if (g.pv <= 0) {
    if (g.mods.phenix && g.c.phenix) { g.c.phenix = false; g.pv = Math.round(g.pvMax * 0.25); noter(d, `🐦‍🔥 ${g.nom} renaît (${g.pv} PV)`, 'soin'); }
    else g.pv = 0;
  }
  if (g.pv > 0 && g.mods.sablier && g.c.sablier && g.pv < g.pvMax * 0.25) {
    g.c.sablier = false;
    g.effets.stase = { fin: d.tour + 1, valeur: 0 };
    noter(d, `⏳ ${g.nom} se fige : plus aucun dégât`, 'bouclier');
  }
  if (g.pv > 0 && g.mods.fiole && g.c.fiole && g.pv < g.pvMax * 0.5) {
    g.c.fiole = false;
    const s = soignerBrut(d, g, g.pvMax * 0.25);
    noter(d, `🧪 ${g.nom} boit sa fiole +${s} PV`, 'soin');
  }
  if (g.pv > 0 && g.talent === 'rempart' && g.c.rempart && g.pv < g.pvMax * 0.3) {
    g.c.rempart = false;
    const m = donnerBouclier(d, g, g.pvMax * 0.2, 3);
    noter(d, `🧱 ${g.nom} : rempart +${m}`, 'bouclier');
  }
  return n;
}

/** 💔 Blessures graves : la cible reçoit moins de soins et de boucliers (on garde le plus fort et le plus long). */
function blessuresGraves(d, g, valeur, duree) {
  const e = g.effets.antisoin;
  g.effets.antisoin = { fin: Math.max(d.tour + duree, e?.fin ?? 0), valeur: Math.max(valeur, e?.fin >= d.tour ? e.valeur : 0) };
}

function soignerBrut(d, g, n) {
  if (g.pv <= 0) return 0;
  const anti = actif(d, g, 'antisoin')?.valeur ?? 0;
  const avant = g.pv;
  g.pv = Math.min(g.pvMax, g.pv + Math.round(n * (1 - anti) * (1 + g.mods.soinsRecus) / rage(d)));
  if (g.pv > avant) g.c.soinTour = d.tour;
  g.recap.soins += g.pv - avant;
  g.flux.soins += g.pv - avant;
  return g.pv - avant;
}

function donnerBouclier(d, g, n, duree) {
  const anti = actif(d, g, 'antisoin')?.valeur ?? 0;
  const m = Math.round(n * (actif(d, g, 'maudit') ? 0.5 : 1) * (1 - anti) * (1 + g.mods.soinsRecus));
  if (m > 0) g.boucliers.push({ montant: m, fin: d.tour + duree });
  return m;
}

function appliquer(d, src, g, nom, duree, { valeur = 0, resistible = false } = {}) {
  const act = d.act;
  if (act && act.puissance < 1 && CONTROLES.has(nom)) return false;
  const hostile = g !== src;
  if (nom === 'etourdi' && g.talent === 'volonte') { noter(d, `🗿 ${g.nom} est insensible`); return false; }
  if (resistible && hostile && d.rng() < tenacite(d, g)) { noter(d, `🛡️ ${g.nom} résiste`); return false; }
  if (nom === 'etourdi') { g.etourdi = 1; noter(d, '💫 étourdi'); return true; }
  if (nom === 'epuise') { g.passe = 1; return true; }
  if (hostile && src.mods.persistance && !CONTROLES.has(nom)) duree += src.mods.persistance;
  const ex = actif(d, g, nom);
  g.effets[nom] = { fin: Math.max(d.tour + duree, ex?.fin ?? 0), valeur: Math.max(valeur, ex?.valeur ?? 0) };
  const e = EFFETS[nom];
  if (e && hostile) noter(d, `${e.emoji} ${e.nom.toLowerCase()}`);
  return true;
}

function frapper(d, act, { base, type = 'phys', ignoreRob = 0 }) {
  const l = act.f, c = l.adv;
  (act.coups ??= []).push({ base, type, ignoreRob });
  if (c.pv <= 0 || l.pv <= 0) return { touche: false, degats: 0 };
  if (actif(d, c, 'contre') && l !== c) {
    // Contre parfait : le coup est bloqué, la riposte part à la fin de l'action.
    const bloque = base * act.puissance * (act.mult ?? 1) * (1 + bonusDegats(d, l, c, act)) * rage(d);
    c.c.contreBloque += bloque;
    act.morceaux.push(P('effet', 'bloqué 🛡️', 'Contre parfait'));
    return { touche: false, degats: 0 };
  }
  let brut = base * act.puissance * (act.mult ?? 1) * (1 + bonusDegats(d, l, c, act)) * rage(d);
  const marque = actif(d, c, 'marque');
  if (marque) brut *= 1 + marque.valeur;
  const chanceCrit = (l.talent === 'critique' ? 0.03 * stat(d, l, 'agi') : 0) + l.mods.crit;
  const vent = l.mods.lameVent && ++l.c.ventCoups % 4 === 0; // Lame du vent : 1 coup sur 4 est critique
  const crit = vent || (chanceCrit > 0 && d.rng() < Math.min(0.6, chanceCrit));
  const hemo = actif(d, c, 'hemorragie');
  if (hemo) brut *= 1 + hemo.valeur;
  if (act.estBase && actif(d, l, 'aveugle')) brut *= 0.6; // Ténèbres
  const epuise = actif(d, l, 'epuisement');
  if (epuise) brut *= 1 - epuise.valeur;
  if (crit) brut *= 1.6;
  let dmg = Math.max(1, Math.round(brut * (1 - reduction(d, c, l, ignoreRob, { type, base: act.estBase }))));
  const posture = actif(d, c, 'posture');
  if (posture) { dmg = Math.max(1, Math.round(dmg * 0.7)); delete c.effets.posture; }
  const bond = actif(d, c, 'bond');
  if (bond) dmg = Math.max(1, Math.round(dmg * (1 - bond.valeur))); // Bond éclair : hors du plafond de réduction
  blesser(d, c, dmg);
  act.touche = true; act.degats += dmg;
  if (c.mods.runique) c.c.runique[type] = Math.min(3, c.c.runique[type] + 1);
  if (actif(d, c, 'mortelle')) c.c.mortelle = (c.c.mortelle ?? 0) + dmg;
  act.morceaux.push(P('deg', crit ? `💥-${dmg}` : `-${dmg}`));
  l.recap.degats += dmg; l.recap.plusGros = Math.max(l.recap.plusGros, dmg);

  if (posture) { const r = blesser(d, l, brut * 0.4); act.morceaux.push(P('deg', `🧘 -${r} renvoyés`, 'Posture d\'attente')); }
  const epines = (c.talent === 'epines' ? 0.2 : 0) + c.mods.epines;
  const miroir = actif(d, c, 'miroir');
  if (miroir && l !== c) { const r = blesser(d, l, dmg * miroir.valeur * (type === 'mag' ? 1 : 0.5)); if (r) act.morceaux.push(P('deg', `🪞 -${r} renvoyés`, 'Miroir arcanique')); }
  if (type === 'phys' && epines) {
    const r = blesser(d, l, dmg * epines); if (r) act.morceaux.push(P('deg', `🌵 -${r} renvoyés`, c.talent === 'epines' ? 'Épines' : 'Cotte d\'épines'));
    if (c.mods.epines && l !== c) blessuresGraves(d, l, 0.5, 3);
  }
  if (l.mods.fendoir) c.c.fendu = Math.min(5, c.c.fendu + 1);
  if (l.mods.faux) blessuresGraves(d, c, 0.5, 3);
  if (l.mods.dague) blessuresGraves(d, c, 0.25, 2);

  let vol = l.mods.vampire * dmg;
  if (type === 'mag') vol += dmg * l.mods.volMag;
  if (act.estComp && l.talent === 'sangsue') vol += dmg * 0.15;
  if (l.talent === 'conquerant' && l.c.conquerant >= 5) vol += dmg * 0.1;
  if (act.estBase) vol += dmg * l.mods.volBase;
  if (vol) {
    const s = soignerBrut(d, l, vol);
    const src = [l.mods.vampire && 'Vampire', act.estComp && l.talent === 'sangsue' && 'Sangsue',
      l.talent === 'conquerant' && l.c.conquerant >= 5 && 'Conquérant', act.estBase && l.mods.volBase && 'Lame assoiffée', type === 'mag' && l.mods.volMag && 'Sceptre écarlate'].filter(Boolean).join(', ');
    if (s) act.morceaux.push(P('soin', `+${s} PV`, `vol de vie · ${src}`));
  }
  if (act.estBase) soifDeSang(d, l, c, act, act.morceaux);
  return { touche: true, degats: dmg };
}

// Soif de sang : à chaque coup d'attaque de base qui touche (et le coup bonus de l'Arc tempête).
// Les attaques à plusieurs coups ont un pourcentage réduit par coup.
const SOIF_PAR_COUP = { double: 0.009, dagues: 0.007 };
function soifDeSang(d, l, c, act, parts) {
  if (l.talent !== 'soif' || c.pv <= 0 || l.pv <= 0) return;
  const n = blesser(d, c, c.pvMax * (SOIF_PAR_COUP[act.item?.id] ?? 0.011)); l.recap.degats += n;
  const ratio = l.pv < l.pvMax * 0.25 ? 1.5 : l.pv < l.pvMax * 0.5 ? 0.5 : 0;
  const s = ratio ? soignerBrut(d, l, n * ratio) : 0;
  parts.push(P('deg', `🐺 -${n}`, 'Soif de sang'));
  if (s) parts.push(P('soin', `+${s} PV`, 'Soif de sang'));
}

function outils(d, act) {
  const f = act.f;
  const flux = act.estComp && f.talent === 'flux' ? 1.15 : 1; // Flux arcanique : compétences +15 % (dégâts, soins, boucliers)
  return {
    l: f, c: f.adv, puissance: act.puissance, coutPaye: act.coutPaye ?? 0,
    s: (g, st) => stat(d, g, st),
    chance: (p) => d.rng() < p,
    altere: (g) => aUneAlteration(d, g),
    frapper: (o) => frapper(d, act, o),
    soigner: (g, n) => { const s = soignerBrut(d, g, n * act.puissance * act.mult * flux); act.morceaux.push(P('soin', `+${s} PV`)); return s; },
    /** Bouclier pour ce tour seulement ; à la fin du tour, conv × le reste devient des PV (Armure sombre). */
    bouclierConverti: (g, n, conv) => { const m = donnerBouclier(d, g, n * act.puissance * act.mult * flux, 0); if (m > 0) g.boucliers[g.boucliers.length - 1].conv = conv; act.morceaux.push(P('bouclier', `🔮 +${m}`)); return m; },
    bouclier: (g, n, duree) => { const m = donnerBouclier(d, g, n * act.puissance * act.mult * flux, duree); act.morceaux.push(P('bouclier', `🔮 +${m}`)); return m; },
    mana: (g, n) => { g.mana = Math.min(g.manaMax, g.mana + Math.round(n)); },
    voler: (n) => {
      const pris = Math.min(f.adv.mana, Math.round(n * act.puissance));
      f.adv.mana -= pris; f.mana = Math.min(f.manaMax, f.mana + pris);
      act.morceaux.push(P('mana', `💧 ${pris} Mana volés`));
    },
    appliquer: (g, nom, duree, o) => appliquer(d, f, g, nom, duree, o),
    purifier: (g) => {
      if (g.etourdi) { g.etourdi = 0; act.morceaux.push(P('effet', '✨ purifié')); return; }
      const nom = ORDRE_PURIF.find((n) => actif(d, g, n));
      if (nom) { delete g.effets[nom]; act.morceaux.push(P('effet', `✨ ${EFFETS[nom].nom.toLowerCase()} retiré${nom === 'brulure' ? 'e' : ''}`)); }
    },
    log: (t) => act.morceaux.push(P('effet', t)),
    /** Retire les boucliers et les bonus de g ; renvoie le nombre d'éléments retirés. */
    dissiper: (g) => {
      let n = g.boucliers.length;
      g.boucliers = [];
      for (const nom of Object.keys(g.effets)) if (EFFETS[nom] && !EFFETS[nom].mal && actif(d, g, nom)) { delete g.effets[nom]; n++; }
      if (n) act.morceaux.push(P('effet', `🌀 ${n} protection${n > 1 ? 's' : ''} retirée${n > 1 ? 's' : ''}`));
      return n;
    },
    concentrer: () => { f.c.concentre = true; },
    programmer: (n, fn) => { d.programmes.push({ tour: d.tour + n, f, item: act.item, fn }); },
    effet: (g, nom, duree, { valeur = 0, stats } = {}) => {
      g.effets[nom] = { fin: d.tour + duree, valeur, ...(stats ? { stats } : {}) };
      const e = EFFETS[nom];
      if (e) act.morceaux.push(P('effet', `${e.emoji} ${e.nom.toLowerCase()}`));
    },
    etourdir: (g) => {
      if (g.talent === 'volonte') { act.morceaux.push(P('effet', `🗿 ${g.nom} est insensible`)); return; }
      g.etourdi = 1; act.morceaux.push(P('effet', '💫 étourdi'));
    },
    executer: (g) => { const n = blesser(d, g, g.pv); f.recap.degats += n; act.morceaux.push(P('deg', `-${n}`)); },
    histPV: (n) => f.histPV[f.histPV.length - 1 - n] ?? f.pv,
    contrer: () => { appliquer(d, f, f, 'contre', 0); f.c.contreBloque = 0; },
  };
}

function executer(d, f, item, puissance) {
  const estComp = item.cout !== undefined || !!item.coutPV;
  const act = {
    f, item, puissance, morceaux: [], touche: false, degats: 0,
    estComp, estBase: !estComp,
    mult: estComp && puissance === 1 && f.c.concentre && !item.ultime && (item.offensive || ['soin', 'barriere', 'drain'].includes(item.id)) ? 2 : 1,
    canal: estComp && puissance === 1 ? f.c.canal : 0,
    surcharge: f.talent === 'surcharge' && estComp && f.mana >= f.manaMax * 0.8,
    orbe: f.mods.orbe && estComp && f.mana >= f.manaMax * 0.5,
  };
  return act;
}

function lancer(d, act) {
  d.act = act;
  act.item.effet(outils(d, act));
  d.act = null;
  const nom = `${act.puissance < 1 ? '🔁 Écho · ' : ''}${act.item.ultime ? '⚡ ULTIME · ' : ''}${act.item.emoji} ${act.item.nom}`;
  d.lignes.push({ acteur: act.f.nom, action: nom, parts: act.morceaux, cout: act.puissance === 1 ? { mana: act.coutPaye ?? 0, pv: act.coutPV ?? 0 } : null });
}

/** Vitesse d'attaque : chaque tranche de 100 % = l'attaque de base rejouée une fois de plus (tous ses coups), le reste = une chance de plus. */
export const vitesseAttaque = (d, f) => (actif(d, f, 'aveugle') ? 0 : REGLES.vaParAgi * stat(d, f, 'agi') + f.mods.va
  + (f.talent === 'tempo' ? 0.25 * f.c.tempo : 0) + (actif(d, f, 'danse')?.valeur ?? 0) + (actif(d, f, 'voile')?.valeur ?? 0));

function coupsBonus(d, act) {
  const l = act.f, c = l.adv;
  if (!act.coups?.length || l.pv <= 0 || c.pv <= 0) return;
  const coups = act.coups.slice();
  const va = vitesseAttaque(d, l);
  const n = Math.floor(va) + (d.rng() < va % 1 ? 1 : 0);
  for (let i = 0; i < n && c.pv > 0 && l.pv > 0; i++) {
    const sub = { f: l, item: act.item, estBase: true, puissance: 1, morceaux: [], touche: false, degats: 0 };
    d.act = sub;
    for (const o of coups) frapper(d, sub, o);
    d.act = null;
    if (sub.touche && l.talent === 'conquerant') l.c.conquerant = Math.min(5, l.c.conquerant + 1);
    if (sub.touche && l.talent === 'elan_esquive') l.c.elan = Math.min(5, l.c.elan + 1);
    d.lignes.at(-1)?.parts?.push(...sub.morceaux.map((p, j) => (j ? p : P(p.k, `⚡${p.t}`, 'Vitesse d\'attaque : coup bonus'))));
  }
  verifierFin(d);
}

/** Effets déclenchés après une action offensive qui a touché. */
function apresAction(d, act) {
  const l = act.f, c = l.adv;
  if (!act.item.offensive || !act.touche || act.puissance < 1 || l.pv <= 0) return;
  const extra = [];
  d.act = { f: l, morceaux: extra, puissance: 1 };
  if (l.talent === 'conquerant') l.c.conquerant = Math.min(5, l.c.conquerant + 1);
  if (l.mods.soinParCoup) { const s = soignerBrut(d, l, l.mods.soinParCoup); if (s) extra.push(P('soin', `+${s} PV`, 'Lame d\'apprenti')); }
  if (l.mods.torche && act.estComp && c.pv > 0) appliquer(d, l, c, 'brulure', 2, { valeur: 60 });
  if (l.mods.grimoireMaudit && act.estComp && c.pv > 0) blessuresGraves(d, c, 0.5, 3);
  if (l.talent === 'poigne' && c.pv > 0 && ++l.c.poigne % 2 === 0) {
    const n = blesser(d, c, c.pvMax * 0.021); l.recap.degats += n;
    const s = soignerBrut(d, l, l.pvMax * 0.012);
    extra.push(P('deg', `✊ -${n}`, 'Poigne de l\'immortel'));
    if (s) extra.push(P('soin', `+${s} PV`, 'Poigne de l\'immortel'));
  }
  if (l.talent === 'titan' && c.pv > 0) {
    const n = blesser(d, c, l.pvMax * 0.012); l.recap.degats += n;
    extra.push(P('deg', `🗻 -${n}`, 'Titan'));
  }
  if (l.talent === 'electrocution' && l.c.electroDernier !== d.tour) {
    l.c.electro = l.c.electroDernier === d.tour - 1 ? l.c.electro + 1 : 1;
    l.c.electroDernier = d.tour;
    if (l.c.electro >= 3 && c.pv > 0) {
      l.c.electro = 0;
      const sub = { f: l, puissance: 1, morceaux: [], touche: false, degats: 0 };
      d.act = sub;
      frapper(d, sub, { base: 80 + 16 * Math.max(stat(d, l, 'for'), stat(d, l, 'int')), type: 'mag' });
      d.act = { f: l, morceaux: extra, puissance: 1 };
      extra.push(...sub.morceaux.map((p, i) => (i ? p : P(p.k, `⚡ ${p.t}`, 'Électrocution'))));
    }
  }
  d.act = null;
  if (extra.length) d.lignes.at(-1).parts?.push(...extra);
}

/** Contre parfait : si c a bloqué des coups de l (pendant l'action qui vient de se jouer), il riposte à 150 %. */
function contreAttaque(d, c, l) {
  if (!c.c.contreBloque || c.pv <= 0 || l.pv <= 0) return;
  const n = blesser(d, l, c.c.contreBloque * (1 - reduction(d, l, c)));
  c.c.contreBloque = 0;
  delete c.effets.contre;
  c.recap.degats += n; c.recap.plusGros = Math.max(c.recap.plusGros, n);
  d.lignes.at(-1)?.parts?.push(P('deg', `🛡️ -${n} riposte`, 'Contre parfait'));
  verifierFin(d);
}

function agir(d, f, choixId) {
  if (f.pv <= 0 || f.adv.pv <= 0) return;
  if (f.passe) { f.passe = 0; d.lignes.push({ texte: `😮‍💨 ${f.nom} reprend son souffle`, k: 'effet' }); return; }
  if (f.etourdi) { f.etourdi = 0; d.lignes.push({ texte: `💫 ${f.nom} est étourdi et passe son tour`, k: 'effet' }); return; }
  let item = objet(f, choixId);
  const raison = bloque(d, f, item);
  if (raison) {
    const pourquoi = { silence: 'réduit au silence', mana: 'pas assez de Mana', pv: 'pas assez de PV', recharge: 'en recharge', jauge: 'jauge pas pleine', utilise: 'déjà utilisé' }[raison];
    d.lignes.push({ texte: `${f.nom} ne peut pas lancer ${item.nom} (${pourquoi})`, k: 'info' });
    item = f.attaque;
  }
  const act = executer(d, f, item, 1);
  const c = cout(f, item);
  act.coutPaye = c.mana; act.coutPV = c.pv ?? 0;
  f.mana -= c.mana;
  if (c.pv) { f.pv -= c.pv; f.flux.perdu += c.pv; }
  if (act.estComp && f.mods.cristal && f.c.cristal < 400) { f.c.cristal += 60; f.manaMax += 60; }
  if (item.ultime) f.jauge = 0; // réutilisable : la jauge repart de zéro
  else if (act.estComp && item.recharge) f.cd[item.id] = item.recharge + 1; // +1 : le compteur baisse au début du tour suivant
  if (act.estComp && f.mods.grimoire) f.mana = Math.min(f.manaMax, f.mana + 80);
  if (item.offensive) f.c.frappeTour = d.tour;
  lancer(d, act);
  apresAction(d, act);
  if (act.estBase && item.offensive) { coupsBonus(d, act); if (f.talent === 'tempo') f.c.tempo = Math.min(4, f.c.tempo + 1); }
  else if (act.estComp) f.c.tempo = Math.max(0, f.c.tempo - 1);
  if (act.mult > 1) f.c.concentre = false;
  if (act.estComp && act.puissance === 1) f.c.canal = 0;
  if (act.estComp && act.puissance === 1 && item.offensive) f.c.elan = 0;
  contreAttaque(d, f.adv, f);
  if (act.estComp && f.mods.echo && f.pv > 0 && f.adv.pv > 0) lancer(d, executer(d, f, item, 0.5));
}

// ─── Tour ───────────────────────────────────────────────────────────────────

/** Rage de l'arène : multiplicateur de dégâts en fin de duel. */
export const rage = (d) => 1 + REGLES.rageParTour * Math.max(0, d.tour - REGLES.rageDebut + 1);

export function debutTour(d) {
  d.tour++;
  d.lignes = [];
  if (d.tour === REGLES.rageDebut) noter(d, `🔥 Rage de l'arène : les dégâts augmentent et les soins baissent à chaque tour`);
  for (const f of d.j) {
    f.boucliers = f.boucliers.filter((b) => b.fin >= d.tour);
    for (const id of Object.keys(f.cd)) if (f.cd[id] > 0) f.cd[id]--;
    if (!f.ultUtilise) f.jauge = Math.min(jaugeMax(f), f.jauge + gainJauge(f) * REGLES.jaugeParTour);
    f.histPV.push(f.pv);
    if (f.mods.rempartVivant && f.pv > 0 && d.tour > 2 && f.c.frappeTour < d.tour - 1 && (f.c.rempartV ?? 0) < 5) {
      f.c.rempartV = (f.c.rempartV ?? 0) + 1;
      const n = Math.round(f.pvMax * 0.02); f.pvMax += n; f.pv += n;
      d.lignes.push({ acteur: f.nom, action: '🧱 Rempart vivant', parts: [P('soin', `+${n} PV max`)] });
    }
    for (const nom of ['brulure', 'poison', 'emprise']) {
      const e = actif(d, f, nom);
      if (!e || f.pv <= 0) continue;
      const n = blesser(d, f, e.valeur * (1 + (actif(d, f, 'marque')?.valeur ?? 0)));
      f.adv.recap.degats += n;
      d.lignes.push({ acteur: f.nom, action: `${EFFETS[nom].emoji} ${{ brulure: 'brûle', poison: 'poison', emprise: 'emprise' }[nom]}`, parts: [P('deg', `-${n}`)] });
    }
    if (f.mods.coeur && f.pv > 0 && d.tour > 1) { f.pvMax += 20; f.pv += 20; }
    const reg = actif(d, f, 'regeneration');
    if (reg && f.pv > 0) { const s = soignerBrut(d, f, reg.valeur); if (s) d.lignes.push({ acteur: f.nom, action: '🌿 Régénération', parts: [P('soin', `+${s} PV`)] }); }
    let regenPv = 0;
    if (f.mods.regenPv && f.pv > 0) regenPv += soignerBrut(d, f, f.pvMax * f.mods.regenPv);
    if (f.mods.regenPvFixe && f.pv > 0) regenPv += soignerBrut(d, f, f.mods.regenPvFixe);
    if (regenPv) d.lignes.push({ acteur: f.nom, action: '🌿 régénère', parts: [P('soin', `+${regenPv} PV`)] });
    const regen = (f.talent === 'flux' ? REGLES.regenFlux : REGLES.regen) + f.mods.regen;
    const gain = Math.round(f.manaMax * regen), exces = f.mana + gain - f.manaMax;
    if (f.talent === 'reservoir' && exces > 0 && f.pv > 0 && d.tour > 1) {
      const m = donnerBouclier(d, f, exces * 0.38, 1);
      d.lignes.push({ acteur: f.nom, action: '💠 Réservoir', parts: [P('bouclier', `🔮 +${m}`, 'Mana en trop')] });
    }
    f.mana = Math.min(f.manaMax, f.mana + gain);
    if (f.talent === 'granit' && f.pv > 0 && (d.tour - 1) % 4 === 0) {
      // Carapace de granit : le bouclier se reforme (il remplace l'ancien, sans se cumuler)
      f.boucliers = f.boucliers.filter((b) => !b.granit);
      const taux = 0.03 + 0.0015 * stat(d, f, 'rob');
      const m = donnerBouclier(d, f, f.pvMax * taux, 3);
      if (m) { f.boucliers.at(-1).granit = true; d.lignes.push({ acteur: f.nom, action: '🪨 Carapace de granit', parts: [P('bouclier', `🔮 +${m}`)] }); }
    }
    for (const [nom, e] of Object.entries(f.effets)) if (e.fin < d.tour) delete f.effets[nom];
  }
  // Effets différés des ultimes (Requiem, familier, explosions…).
  for (const p of d.programmes.filter((x) => x.tour === d.tour)) {
    if (p.f.pv <= 0 || p.f.adv.pv <= 0) continue;
    const act = executer(d, p.f, p.item, 1);
    act.canal = 0; act.mult = 1;
    d.act = act;
    p.fn(outils(d, act));
    d.act = null;
    d.lignes.push({ acteur: p.f.nom, action: `${p.item.emoji} ${p.item.nom}`, parts: act.morceaux });
  }
  d.programmes = d.programmes.filter((x) => x.tour > d.tour);
  verifierFin(d);
}

function ordre(d, choix) {
  const prio = (i) => {
    const f = d.j[i];
    const item = doitChoisir(f) ? objet(f, choix[i]) : null;
    return (item?.prioritaire ? 2 : 0) + (f.mods.avantGarde ? 1 : 0) - (actif(d, f, 'entrave') ? 4 : 0);
  };
  const [pa, pb] = [prio(0), prio(1)];
  const [aa, ab] = [stat(d, d.j[0], 'agi'), stat(d, d.j[1], 'agi')];
  let o, raison;
  if (pa !== pb) { o = pa > pb ? [0, 1] : [1, 0]; raison = Math.max(pa, pb) >= 2 ? 'action prioritaire' : 'Avant-garde'; }
  else if (aa !== ab) { o = aa > ab ? [0, 1] : [1, 0]; raison = `plus agile : AGI ${Math.max(aa, ab)} contre ${Math.min(aa, ab)}`; }
  else { o = d.rng() < 0.5 ? [0, 1] : [1, 0]; raison = `même Agilité (${aa}) : tirage au sort`; }
  d.ordre = { premier: d.j[o[0]].nom, raison };
  return o;
}

/** choix = ['attaque'|'compN', …] pour les deux joueurs (ignoré pour un joueur qui passe son tour). */
export function resoudreTour(d, choix) {
  for (const i of ordre(d, choix)) agir(d, d.j[i], choix[i]);
  for (const f of d.j) {
    if (f.effets.contre && f.c.contreBloque === 0 && actif(d, f, 'contre')) d.lignes.push({ texte: `🛡️ Contre de ${f.nom} dans le vide : personne n'a attaqué`, k: 'info' });
    delete f.effets.contre;
  }
  verifierFin(d);
  // Fin du tour : Armure sombre (bouclier restant → PV) et Peau d'ogre (part des PV perdus ce tour).
  if (!d.fini) for (const f of d.j) {
    for (const b of f.boucliers.filter((x) => x.conv)) {
      const s = soignerBrut(d, f, b.montant * b.conv);
      d.lignes.push({ acteur: f.nom, action: '🌘 Armure sombre', parts: [P('soin', `+${s} PV`, `bouclier restant ${b.montant}`)] });
    }
    f.boucliers = f.boucliers.filter((x) => !x.conv);
    if (f.talent === 'digestion' && f.c.subiTour > 0) {
      const s = soignerBrut(d, f, f.c.subiTour * 0.15);
      if (s > 0) d.lignes.push({ acteur: f.nom, action: "🐸 Peau d'ogre", parts: [P('soin', `+${s} PV`, `${f.c.subiTour} PV perdus ce tour`)] });
    }
    f.c.subiTour = 0;
  }
  if (!d.fini && d.tour >= REGLES.toursMax) {
    const [a, b] = d.j.map((f) => f.pv / f.pvMax);
    d.fini = true; d.raison = 'temps';
    d.gagnant = a === b ? null : a > b ? d.j[0] : d.j[1];
  }
}

function verifierFin(d) {
  if (d.fini) return;
  const vivants = d.j.filter((f) => f.pv > 0);
  if (vivants.length === 2) return;
  d.fini = true;
  d.raison = vivants.length ? 'ko' : 'double';
  d.gagnant = vivants[0] ?? null;
}

export function abandon(d, f) {
  d.fini = true; d.raison = 'abandon'; d.gagnant = f.adv;
}

// ─── Boosts ─────────────────────────────────────────────────────────────────

/** Ce qu'on choisit ce tour-ci : 'depart' | 'gros' | 'bottes' (objets) ou 'boost', sinon null. */
export const etapeDuTour = (d) => REGLES.calendrier[d.tour] ?? null;
export const tourBoost = (d) => etapeDuTour(d) === 'boost';

/** Objets que f peut choisir à cette étape (pas deux fois le même gros objet). */
export const objetsProposes = (f, cat) => objetsDe(cat).filter((o) => !f.objets.includes(o.id));

export function choisirObjet(d, f, id) {
  const o = objetDe(id);
  if (!o || f.objets.includes(id)) return false;
  f.objets.push(id);
  o.apply(f);
  return true;
}

/** Stat principale d'un combattant (celle où il a mis le plus de points). */
export function profil(f) {
  return ['for', 'int', 'vit', 'rob', 'agi', 'esp'].reduce((a, b) => (f.base[b] > f.base[a] ? b : a));
}

/** Objet choisi par l'IA : un objet de son profil, sinon le premier qui reste. */
export function choixObjetIA(d, f, cat) {
  const liste = objetsProposes(f, cat);
  const p = profil(f);
  const pour = { vit: ['vit', 'rob'], rob: ['rob', 'vit'], for: ['for'], int: ['int'], agi: ['agi'], esp: ['esp', 'int'] }[p];
  const bons = liste.filter((o) => pour.includes(o.pour));
  const pool = bons.length ? bons : liste;
  return pool[Math.floor(d.rng() * pool.length)].id;
}

/** Rareté du prochain tirage, la même pour les deux joueurs. Les hautes raretés montent au fil des tirages. */
export function rareteTirage(d) {
  const n = d.tirages++;
  const prisma = 0.1 + 0.05 * n, or = 0.3 + 0.05 * n;
  const r = d.rng();
  return r < prisma ? 'prisma' : r < prisma + or ? 'or' : 'argent';
}

/** 3 boosts jamais proposés à f (complétés par d'autres raretés si celle-ci est épuisée). */
export function offrirBoosts(d, f, rarete) {
  const ordreR = { argent: ['argent', 'or', 'prisma'], or: ['or', 'argent', 'prisma'], prisma: ['prisma', 'or', 'argent'] }[rarete];
  const offre = [];
  // D'abord des boosts jamais proposés ; si la réserve est épuisée (duel long), ceux proposés mais pas pris.
  for (const dejaVu of [false, true]) {
    for (const r of ordreR) {
      const pool = BOOSTS.filter((b) => b.rarete === r && !offre.includes(b) && !f.augments.includes(b.id)
        && (dejaVu || !f.offerts.has(b.id)) && !(b.id === 'troisieme' && f.comps.length > 2));
      while (offre.length < 3 && pool.length) offre.push(pool.splice(Math.floor(d.rng() * pool.length), 1)[0]);
      if (offre.length === 3) break;
    }
    if (offre.length === 3) break;
  }
  for (const b of offre) f.offerts.add(b.id);
  return offre.map((b) => b.id);
}

export function choisirBoost(d, f, id) {
  const b = boost(id);
  if (!b) return;
  f.augments.push(id);
  b.apply(f, {
    soigner: (g, n) => soignerBrut(d, g, n),
    competenceAleatoire: (g) => {
      // Une compétence offensive qui utilise la stat principale du build ; sinon, au moins pas de sort INT pour un guerrier.
      const motif = { for: /FOR/, int: /INT/, vit: /VIT/, rob: /ROB/, agi: /AGI/, esp: /ESP/ }[profil(g)];
      const ap = g.base.int + g.bonus.int > g.base.for + g.bonus.for;
      const libres = COMPETENCES.filter((c) => !g.comps.includes(c));
      let pool = libres.filter((c) => c.offensive && motif.test(c.type));
      if (!pool.length) pool = libres.filter((c) => c.offensive && (ap ? !/^FOR/.test(c.type) : !/^INT/.test(c.type)));
      return pool[Math.floor(d.rng() * pool.length)];
    },
  });
}

// ─── IA (simulation et adversaire d'entraînement) ───────────────────────────

export function choixIA(d, f) {
  const dispo = actionsDispo(d, f).filter((a) => a.ok);
  if (!dispo.length) return 'attaque';
  const c = f.adv, pv = f.pv / f.pvMax, pvC = c.pv / c.pvMax;
  const score = ({ id, item }) => {
    if (id === 'attaque') return item.id === 'posture' ? (d.rng() < 0.3 ? 1.3 : 0.4)
      : 1 + 0.8 * vitesseAttaque(d, f) + (actif(d, f, 'voile') || actif(d, f, 'danse') ? 1.5 : 0) + (f.talent === 'maitre_armes' ? 0.6 : 0) + (f.talent === 'tempo' ? 0.5 + 0.3 * f.c.tempo : 0);
    switch (item.id) {
      case 'soin': return pv < 0.5 ? 3 : -1;
      case 'barriere': return pv < 0.75 && !f.boucliers.length ? 2.2 : -1;
      case 'armure_sombre': return pv < 0.85 ? 2.3 : 0.5;
      case 'mur_fer': return pv < 0.8 && !f.boucliers.length ? 2.3 : -1;
      case 'regeneration': return pv < 0.75 && !actif(d, f, 'regeneration') ? 2.3 : -1;
      case 'meditation': return pv < 0.7 || f.mana < f.manaMax * 0.3 ? 2.3 : -1;
      case 'voile': return !actif(d, f, 'voile') ? 2.1 : -1;
      case 'purification': return aUneAlteration(d, f) ? 2.6 : -1;
      case 'miroir': return !actif(d, f, 'miroir') ? (profil(c) === 'int' || profil(c) === 'esp' ? 2.4 : 1.6) : -1;
      case 'epuisement': return !actif(d, c, 'epuisement') ? 2 : -1;
      case 'entrave': return !actif(d, c, 'entrave') && stat(d, c, 'agi') >= stat(d, f, 'agi') ? 2 : 0.6;
      case 'peau_pierre': return pv < 0.7 && !actif(d, f, 'pierre') ? 2.2 : -1;
      case 'cri': return !actif(d, f, 'cri') ? 2.4 : 0.9;
      case 'bond': return pv < 0.7 || d.rng() < 0.2 ? 2 : -1;
      case 'marque': return !actif(d, c, 'marque') ? 1.9 : -1;
      case 'embrasement': return !actif(d, c, 'brulure') ? 2 : -1;
      case 'malediction': return !actif(d, c, 'antisoin') ? 1.8 : -1;
      case 'guillotine': return pvC < 0.6 ? 2.8 : 1.2;
      case 'siphon': return c.mana >= 250 ? 1.7 : 1.1;
      case 'sacrifice': return pv > 0.35 ? 2.3 : -1;
      case 'drain': return pv < 0.7 ? 2.5 : 1.9;
      case 'meteore': return 2.7;
      case 'tonnerre': return 2.2;
      case 'deferlante': return f.mana >= f.manaMax * 0.8 ? 2.8 : -1;
      case 'contre': return d.rng() < 0.25 ? 2.4 : -1;
      case 'concentration': return !f.c.concentre && f.comps.some((x) => x.offensive && x.id !== 'concentration' && f.mana >= cout(f, item).mana + cout(f, x).mana) ? 2.1 : -1;
      case 'dissipation': return c.boucliers.length || Object.keys(c.effets).some((n) => EFFETS[n] && !EFFETS[n].mal && actif(d, c, n)) ? 2.6 : 1;
      default: break;
    }
    if (item.ultime) {
      switch (item.id) {
        case 'couperet': return pvC <= 0.2 ? 5 : pvC < 0.45 ? -1 : 1.5;
        case 'priere': case 'retour': return pv < 0.5 ? 4 : -1;
        case 'intervention': return pv < 0.35 ? 4 : -1;
        case 'volonte_colosse': case 'rage_indomptable': return pv < 0.6 ? 3.5 : -1;
        case 'jugement': return pvC < 0.6 ? 3.5 : -1;
        default: return 3.2;
      }
    }
    return 2;
  };
  let meilleur = dispo[0], max = -Infinity;
  for (const a of dispo) { const s = score(a) + d.rng() * 0.3; if (s > max) { max = s; meilleur = a; } }
  return meilleur.id;
}

export { ATTAQUES, COMPETENCES, TALENTS, BOOSTS, OBJETS, ULTIMES };

// ─── Aperçu pour /build ─────────────────────────────────────────────────────

/**
 * Ce que fait une attaque, une compétence ou un ultime avec les stats d'un build, au début d'un duel :
 * cible sans résistance à PV pleins, lanceur à mi-PV (pour voir les soins), sans critique ni effet aléatoire.
 * Renvoie { degats, soin, bouclier } (0 si rien).
 */
export function apercu(b, item) {
  const vide = Object.fromEntries(STATS.map((s) => [s.id, 0]));
  const cible = { id: 'b', nom: 'Cible', stats: vide, attaque: 'taillade', comps: b.comps, talent: 'flux', ultime: b.ultime };
  const d = creerDuel({ ...b, id: 'a', nom: 'A' }, cible, { rng: () => 0.999 });
  const [f, c] = d.j;
  d.tour = 1;
  f.pv = Math.round(f.pvMax / 2);
  const pvF = f.pv;
  const act = executer(d, f, item, 1);
  const k = cout(f, item);
  act.coutPaye = k.mana; act.coutPV = 0;
  f.mana -= k.mana;
  lancer(d, act);
  // Effets programmés (Requiem, Familier, Hémorragie, Marque mortelle) : on les compte tous.
  for (const p of d.programmes) {
    const a2 = executer(d, p.f, p.item, 1);
    a2.canal = 0; a2.mult = 1;
    d.act = a2; p.fn(outils(d, a2)); d.act = null;
  }
  for (const nom of ['brulure', 'poison', 'emprise']) {
    const e = c.effets[nom];
    if (e) c.pv -= e.valeur * Math.max(1, e.fin - d.tour);
  }
  const reg = f.effets.regeneration;
  return {
    degats: Math.max(0, c.pvMax - c.pv),
    soin: Math.max(0, f.pv - pvF) + (reg ? reg.valeur * 3 : 0),
    bouclier: f.boucliers.reduce((s, x) => s + x.montant, 0),
  };
}
