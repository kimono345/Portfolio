// Sauvegarde du jeu web : mêmes fonctions que src/db.js du bot, mais tout est dans le localStorage du navigateur.
// Un seul joueur par navigateur : l'identifiant demandé par les fonctions du bot est ignoré.
import { personnage } from './jeu/personnages.js';
import { boss } from './jeu/boss.js';
import { ECO, niveauMax } from './jeu/regles.js';
import { arme, coutArme, plafondArme, ARME_EVEIL_MAX, DOUBLON_ARME } from './jeu/armes.js';
import { moduleValide, pourCombatModule } from './jeu/modules.js';

const CLE = 'virtualgacha-sauvegarde';
const PREFIXE = 'VG1-';
const MAX = 1e12;

const JOUEUR = {
  user_id: 'moi', crystals: 0, gold: 0, created_at: 0, last_daily: null, daily_streak: 0, pity_counter: 0, pity_sr: 0, total_summons: 0,
  // Propres au jeu web : x10 offerte, heure du prochain coffre, héros affiché sur l'accueil (favori), et favoris, en haut de la collection
  offerte: 1, coffre: 0, favori: null, favoris: [],
  // Invocation de départ en attente (10 identifiants, ou null), et bannière débutant : SSR vedette, invocations faites, vedette obtenu
  depart: null, vedette: null, banniere: 0, vedette_eue: 0,
  // Bannière vedette : 1 si le dernier SSR tiré n'était pas la vedette (le prochain le sera)
  vedette_perdu: 0,
  // Pity des bannières autres que l'invocation permanente : [invocations sans SSR, sans SR]
  pity_debutant: [0, 0], pity_vedette: [0, 0], pity_eclipse: [0, 0],
  // Jour (AAAA-MM-JJ) de la dernière première victoire du jour dans chaque groupe de paliers, et rang du plus haut palier gagné (-1 : aucun)
  gain_facile: null, gain_normal: null, gain_difficile: null, gain_enfer: null, gain_ultime: null, palier_max: -1,
  // Armes : victoires de suite sans arme SSR (Difficile et Extrême), et arme du 7e jour déjà choisie
  sans_arme_ssr: 0, arme_choisie: 0,
  // Ancien compteur de victoires sans arme (plus utilisé), énergie restante et heure du dernier point revenu (voir energie dans web.js)
  sans_arme: 0, energie: 500, energie_t: 0,
  // Débuts : objectifs déjà payés, cases du calendrier déjà prises (0 à 7) et jour de la dernière
  parcours: [], calendrier: 0, calendrier_jour: null,
  // Zone Exclusive : étoiles gagnées (« boss:difficulté » → 1 victoire, 2 vite, 4 défi)
  zone: {},
  // Arsenal : « salle:difficulté » → 1 gagné, 3 gagné sans héros K.O., victoires de suite sans arme SSR, et arme SSR visée dans chaque salle (« salle » → arme)
  arsenal: {}, sans_ssr_arsenal: 0, visees: {},
  // Modules : recyclage automatique des nouveaux modules de cette rareté ou en dessous (null : aucun), et victoires de suite sans module SSR
  recyclage: null, sans_module_ssr: 0,
  // Éclats pour l'ascension des héros (voir ASCENSION dans web.js)
  eclats_bleus: 0, eclats_violets: 0, eclats_jaunes: 0,
  // Missions du jour et de la semaine : dates, compteurs et récompenses prises (voir missions.js), ou null avant la première fois
  missions: null,
  // Tuto : quêtes déjà prises (0 à 9). libre : 1 si la partie date d'avant le tuto (rien n'est fermé)
  tuto: 0, libre: 0,
};
const JOURS = ['calendrier_jour', 'last_daily', 'gain_facile', 'gain_normal', 'gain_difficile', 'gain_enfer', 'gain_ultime'];
/** Anciens entraînements (avant les paliers) → palier équivalent. */
const ANCIENS = { facile: 'f1', normal: 'n1', difficile: 'd1', extreme: 'e1' };
const PALIERS = ['f1', 'f2', 'f3', 'n1', 'n2', 'n3', 'd1', 'd2', 'd3', 'e1', 'e2', 'e3', 'e4', 'u'];
/** La 10e arme de suite sans SSR à l'entraînement (Difficile et au-dessus) en est une. */
export const PITY_ARME = 10;
export const ENERGIE_MAX = 500;
/** Zone Exclusive : difficultés de chaque boss. */
export const ZONE_DIFFICULTES = 5;
/** Ascensions d'un héros : niveau maximum 10 sans ascension, +5 par ascension, 35 à la dernière. */
export const ASCENSION_MAX = 5;
/** Modules gardés au plus (les suivants sont recyclés d'office). */
export const MODULES_MAX = 300;
/** 4 modules au plus, un par emplacement. */
const modulesOk = (l) => l === undefined || l === null || (Array.isArray(l) && l.length <= 4 && l.every(moduleValide) && new Set(l.map((m) => m.place)).size === l.length);
/** Combat de la Zone Exclusive : « z:<boss>:<difficulté> ». */
export const combatZone = (niveau) => { const m = /^z:([a-z]+):(\d)$/.exec(niveau ?? ''); return m && boss(m[1]) && !boss(m[1]).sbire && Number(m[2]) < ZONE_DIFFICULTES ? { id: m[1], k: Number(m[2]) } : null; };
/** Arsenal : une salle par rôle, 5 difficultés, 3 vagues par combat. La 40e victoire de suite sans arme SSR en donne une. */
export const SALLES = ['dps', 'debuffer', 'controller', 'support', 'healer'];
export const ARSENAL_DIFFICULTES = 5, VAGUES = 3, PITY_ARSENAL = 40;
/** Combat de l'Arsenal : « a:<salle>:<difficulté> ». */
export const combatArsenal = (niveau) => { const m = /^a:([a-z]+):(\d)$/.exec(niveau ?? ''); return m && SALLES.includes(m[1]) && Number(m[2]) < ARSENAL_DIFFICULTES ? { salle: m[1], k: Number(m[2]) } : null; };
const entier = (n, min, max) => Number.isSafeInteger(n) && n >= min && n <= max;

/** Combat en cours : renvoyé au propre, ou null s'il n'est pas valable (le reste de la sauvegarde est gardé). */
function verifierPartie(p) {
  const zone = combatZone(p?.niveau), arsenal = combatArsenal(p?.niveau);
  // Vagues : ce que chaque héros garde de la précédente (part de ses PV, énergie, et son bilan)
  const reprise = (x) => x && typeof x.pv === 'number' && x.pv >= 0 && x.pv <= 1 && entier(x.energie, 0, 100) && ['degats', 'soins', 'recus'].every((k) => entier(x[k], 0, 1e9));
  if (arsenal && (!entier(p.vague, 0, VAGUES - 1) || !entier(p.tours, 0, 1e6) || (p.vague && !(Array.isArray(p.equipes?.[0]) && p.equipes[0].every((x) => reprise(x?.reprise)) && p.equipes[0].some((x) => x.reprise.pv > 0))))) return null;
  const equipe = (e, i) => Array.isArray(e) && e.length >= 1 && e.length <= 4 && e.every((x) => x && (personnage(x.id) || (zone && i === 1 && boss(x.id))) && entier(x.stars, 1, ECO.etoilesMax) && entier(x.level, 1, niveauMax(ECO.etoilesMax)) && (!x.arme || (arme(x.arme.id) && entier(x.arme.stars ?? 1, 1, ARME_EVEIL_MAX) && entier(x.arme.niveau, 1, plafondArme(i === 1 ? ARME_EVEIL_MAX : x.arme.stars ?? 1)))) && modulesOk(x.modules)); // ennemis : armes plus montées que leur éveil (paliers Enfer)
  if (!p || !Array.isArray(p.equipes) || p.equipes.length !== 2 || !p.equipes.every(equipe) || !entier(p.seed, 0, 2 ** 32) || !entier(p.equilibrage, 1, 1e6)) return null;
  if (ANCIENS[p.niveau]) p.niveau = ANCIENS[p.niveau];
  if ((!PALIERS.includes(p.niveau) && !zone && !arsenal) || !Array.isArray(p.choix) || p.choix.length > 2000 || !p.choix.every((c) => /^(ia|c|[ac]:[AB][0-4])$/.test(c))) return null; // place 4 : Sire Bastien, le chevalier d'Aéline
  return { equipes: p.equipes.map((e, i) => e.map(({ id, level, stars, force, arme: a, modules: m, reprise: x }) => ({ id, level, stars, ...(arsenal && p.vague && !i && { reprise: { pv: x.pv, energie: x.energie, degats: x.degats, soins: x.soins, recus: x.recus } }), ...(m?.length && { modules: m.map(pourCombatModule) }), ...(typeof force === 'number' && force > 0.2 && force <= 5 && force !== 1 && { force }), ...(a && { arme: { id: a.id, niveau: a.niveau, stars: a.stars ?? 1 } }) }))), seed: p.seed, niveau: p.niveau, equilibrage: p.equilibrage, choix: [...p.choix], ...(arsenal && { vague: p.vague, tours: p.tours }) };
}

/**
 * Une seule arme de chaque sorte. Les premières sauvegardes (stars absent) pouvaient en avoir plusieurs : les doublons deviennent des éveils,
 * la meilleure garde son niveau, et l'Or dépensé en trop est rendu (les niveaux coûtaient le double).
 */
function fusionner(armes, j) {
  const r = [];
  for (const id of new Set(armes.map((a) => a.arme))) {
    const l = armes.filter((a) => a.arme === id).sort((a, b) => b.niveau - a.niveau || (b.perso !== null) - (a.perso !== null) || a.id - b.id), m = l[0];
    const somme = (n) => { let t = 0; for (let i = 1; i < n; i++) t += coutArme(id, i); return t; };
    let rendu = l.reduce((t, a) => t + (a.stars === null ? 2 : 1) * somme(a.niveau), 0) - somme(m.niveau);
    const copies = l.reduce((t, a) => t + (a.stars ?? 1), 0);
    rendu += Math.max(0, copies - ARME_EVEIL_MAX) * DOUBLON_ARME[arme(id).rarete];
    j.gold = Math.min(MAX, j.gold + rendu);
    r.push({ ...m, stars: Math.min(ARME_EVEIL_MAX, copies), perso: m.perso ?? l.find((a) => a.perso !== null)?.perso ?? null });
  }
  return r;
}

/** Missions remises au propre, ou null si elles ne sont pas valables : elles repartent alors de zéro, sans toucher au reste de la partie. */
function verifierMissions(m) {
  const n = (v) => entier(v, 0, 1e9), date = (v) => typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v) && !Number.isNaN(Date.parse(v));
  const ids = (l) => Array.isArray(l) && l.length <= 200 && l.every((x) => typeof x === 'string' && /^[a-z0-9-]{1,30}$/.test(x));
  const { jour: j, semaine: s, verse: v } = m ?? {};
  if (!j || !s || !date(m.date) || !date(m.lundi) || !entier(m.modules, 0, 99) || !ids(j.pris) || !ids(s.pris) || !ids(s.boss) || !ids(s.heros)) return null;
  if (!['signal', 'combats', 'boss', 'ameliorations', 'energie', 'bonus'].every((k) => n(j[k])) || !['jours', 'combats', 'invocations', 'bonus'].every((k) => n(s[k]))) return null;
  return {
    date: m.date, lundi: m.lundi, modules: m.modules, verse: v && n(v.cristaux) && n(v.or) ? { cristaux: v.cristaux, or: v.or } : null,
    jour: { signal: j.signal, combats: j.combats, boss: j.boss, ameliorations: j.ameliorations, energie: j.energie, bonus: j.bonus, pris: [...j.pris] },
    semaine: { jours: s.jours, combats: s.combats, boss: [...s.boss], heros: [...s.heros], invocations: s.invocations, bonus: s.bonus, pris: [...s.pris] },
  };
}

/** Vérifie une sauvegarde (navigateur ou code collé) et la remet au propre. Renvoie null si elle n'est pas valable. */
export function verifier(s) {
  if (!s || typeof s !== 'object' || s.v !== 1 || !s.joueur || typeof s.joueur !== 'object' || !Array.isArray(s.persos)) return null;
  const j = { ...JOUEUR };
  for (const k of Object.keys(JOUEUR)) if (Object.hasOwn(s.joueur, k)) j[k] = s.joueur[k];
  j.user_id = 'moi';
  // Sauvegarde d'avant les paliers : chaque entraînement déjà gagné compte comme son premier palier, Extrême comme Enfer 1
  if (!Object.hasOwn(s.joueur, 'palier_max')) {
    j.palier_max = [['gain_extreme', 9], ['gain_difficile', 6], ['gain_normal', 3], ['gain_facile', 0]].find(([k]) => s.joueur[k])?.[1] ?? -1;
    if (s.joueur.gain_extreme) j.gain_enfer = s.joueur.gain_extreme;
  }
  j.missions = verifierMissions(j.missions);
  if (!Object.hasOwn(s.joueur, 'tuto')) j.libre = 1;
  if (!entier(j.tuto, 0, 9)) j.tuto = 0;
  if (!entier(j.libre, 0, 1)) j.libre = 1;
  if (!Array.isArray(j.parcours) || !entier(j.calendrier, 0, 7)) return null;
  j.parcours = [...new Set(j.parcours.filter((x) => typeof x === 'string' && /^[a-z0-9]{1,20}$/.test(x)))].slice(0, 50);
  for (const k of ['crystals', 'gold', 'daily_streak', 'total_summons', 'eclats_bleus', 'eclats_violets', 'eclats_jaunes']) if (!entier(j[k], 0, MAX)) return null;
  if (!entier(j.pity_counter, 0, ECO.pity - 1) || !entier(j.pity_sr, 0, ECO.pitySR - 1) || !entier(j.offerte, 0, 1)) return null;
  if (!entier(j.sans_arme_ssr, 0, PITY_ARME - 1) || !entier(j.arme_choisie, 0, 1)) return null;
  if (!entier(j.palier_max, -1, 13)) return null;
  if (j.recyclage !== null && !['R', 'SR'].includes(j.recyclage)) j.recyclage = null;
  if (!entier(j.sans_module_ssr, 0, 1e6)) j.sans_module_ssr = 0;
  if (!j.zone || typeof j.zone !== 'object' || Array.isArray(j.zone)) return null;
  j.zone = Object.fromEntries(Object.entries(j.zone).filter(([k, v]) => combatZone(`z:${k}`) && entier(v, 1, 7)));
  j.arsenal = Object.fromEntries(Object.entries(j.arsenal && typeof j.arsenal === 'object' && !Array.isArray(j.arsenal) ? j.arsenal : {}).filter(([k, v]) => combatArsenal(`a:${k}`) && (v === 1 || v === 3)));
  if (!entier(j.sans_ssr_arsenal, 0, PITY_ARSENAL - 1)) j.sans_ssr_arsenal = 0;
  j.visees = Object.fromEntries(Object.entries(j.visees && typeof j.visees === 'object' && !Array.isArray(j.visees) ? j.visees : {}).filter(([s, a]) => SALLES.includes(s) && typeof a === 'string' && arme(a)?.rarete === 'SSR' && arme(a).roles.includes(s)));
  if (!entier(j.banniere, 0, 20) || !entier(j.vedette_eue, 0, 1)) return null;
  if (!entier(j.vedette_perdu, 0, 1)) j.vedette_perdu = 0;
  for (const k of ['pity_debutant', 'pity_vedette', 'pity_eclipse']) if (!(Array.isArray(j[k]) && j[k].length === 2 && entier(j[k][0], 0, ECO.pity - 1) && entier(j[k][1], 0, ECO.pitySR - 1))) j[k] = [0, 0];
  if (j.depart !== null && !(Array.isArray(j.depart) && j.depart.length === 10 && j.depart.every((id) => personnage(id)) && j.depart.filter((id) => personnage(id).rarete === 'SSR').length === 1 && j.depart.every((id) => { const p = personnage(id); return p.rarete !== 'SSR' || (p.role === 'dps' && p.element !== 'lumiere' && p.element !== 'ombre'); }))) j.depart = null; // un tirage d'avant le contenu fixe est à refaire
  if (j.vedette !== null && personnage(j.vedette)?.rarete !== 'SSR') j.vedette = null;
  if (!entier(j.sans_arme, 0, PITY_ARME - 1) || !entier(j.energie, 0, ENERGIE_MAX)) return null;
  for (const k of ['created_at', 'coffre', 'energie_t']) if (!entier(j[k], 0, 1e14)) return null;
  for (const k of JOURS) if (j[k] !== null && !/^\d{4}-\d\d-\d\d$/.test(j[k])) return null;
  const persos = [], vus = new Set(), ids = new Set();
  for (const p of s.persos) {
    if (!p || typeof p !== 'object') return null;
    if (!personnage(p.character_id)) continue; // personnage retiré du jeu depuis
    if (!entier(p.id, 1, 1e9) || ids.has(p.id) || vus.has(p.character_id)) return null;
    // Partie d'avant l'ascension : chaque éveil compte comme une ascension déjà faite
    const ascension = p.ascension === undefined && entier(p.stars, 1, ECO.etoilesMax) ? p.stars - 1 : p.ascension;
    if (!entier(p.stars, 1, ECO.etoilesMax) || !entier(ascension, 0, ASCENSION_MAX) || !entier(p.level, 1, niveauMax(ascension + 1)) || !entier(p.obtained_at, 0, 1e14)) return null;
    ids.add(p.id); vus.add(p.character_id);
    persos.push({ id: p.id, user_id: 'moi', character_id: p.character_id, level: p.level, stars: p.stars, ascension, obtained_at: p.obtained_at });
  }
  if (!vus.has(j.favori)) j.favori = null;
  j.favoris = Array.isArray(j.favoris) ? [...new Set(j.favoris)].filter((id) => vus.has(id)) : [];
  const equipe = Array.isArray(s.equipe) ? [0, 1, 2, 3].map((i) => (ids.has(s.equipe[i]) ? s.equipe[i] : null)) : null;
  const armes = [], idsA = new Set(), portees = new Set();
  if (s.armes !== undefined && (!Array.isArray(s.armes) || s.armes.length > 5000)) return null;
  for (const a of s.armes ?? []) {
    if (!a || typeof a !== 'object') return null;
    if (!arme(a.arme)) continue; // arme retirée du jeu depuis
    if (!entier(a.id, 1, 1e9) || idsA.has(a.id) || !entier(a.stars ?? 1, 1, ARME_EVEIL_MAX) || !entier(a.niveau, 1, plafondArme(a.stars ?? 1)) || !entier(a.obtained_at, 0, 1e14)) return null;
    const porteur = ids.has(a.perso) && !portees.has(a.perso) ? a.perso : null;
    idsA.add(a.id); if (porteur) portees.add(porteur);
    armes.push({ id: a.id, arme: a.arme, niveau: a.niveau, stars: a.stars ?? null, perso: porteur, obtained_at: a.obtained_at });
  }
  const uniques = fusionner(armes, j);
  // Modules : un seul par emplacement et par héros (en trop : retiré du héros)
  const modules = [], idsM = new Set(), places = new Set();
  if (s.modules !== undefined && (!Array.isArray(s.modules) || s.modules.length > MODULES_MAX)) return null;
  for (const m of s.modules ?? []) {
    if (!moduleValide(m) || !entier(m.id, 1, 1e9) || idsM.has(m.id) || !entier(m.obtained_at, 0, 1e14)) return null;
    const cle = `${m.perso}:${m.place}`, porteur = ids.has(m.perso) && !places.has(cle) ? m.perso : null;
    idsM.add(m.id); if (porteur) places.add(cle);
    modules.push({ id: m.id, ...pourCombatModule(m), perso: porteur, obtained_at: m.obtained_at });
  }
  return { v: 1, joueur: j, persos, armes: uniques, modules, equipe, partie: verifierPartie(s.partie) };
}

/** 'ok' ; 'bloque' : le navigateur refuse d'enregistrer ; 'abimee' : la sauvegarde trouvée était illisible (gardée à part). */
export let stockage = 'ok';
let etat = null, profondeur = 0;

/** Relit la sauvegarde : un autre onglet a pu la changer. */
export function relire() {
  if (stockage === 'bloque') return;
  let texte;
  try { texte = localStorage.getItem(CLE); } catch { stockage = 'bloque'; return; }
  if (!texte) { etat = null; return; }
  let lu = null;
  try { lu = verifier(JSON.parse(texte)); } catch { /* illisible */ }
  if (!lu) {
    stockage = 'abimee';
    try { localStorage.setItem(`${CLE}-abimee`, texte); localStorage.removeItem(CLE); } catch { stockage = 'bloque'; }
  }
  etat = lu;
}

function enregistrer() {
  if (profondeur || stockage === 'bloque') return;
  try { if (etat) localStorage.setItem(CLE, JSON.stringify(etat)); else localStorage.removeItem(CLE); }
  catch { stockage = 'bloque'; }
}

/** Tout ou rien : si fn échoue, la sauvegarde revient à son état d'avant. Peut contenir une autre transaction. */
export function transaction(fn) {
  if (!profondeur) relire();
  const avant = structuredClone(etat);
  profondeur++;
  let r;
  try { r = fn(); } catch (e) { etat = avant; throw e; } finally { profondeur--; }
  enregistrer();
  return r;
}

export const joueur = () => (etat ? { ...etat.joueur } : null);
export function creerJoueur(champs = {}) { etat = { v: 1, joueur: { ...JOUEUR, ...champs, created_at: Date.now() }, persos: [], armes: [], modules: [], equipe: null, partie: null }; enregistrer(); return joueur(); }
/** Copie d'un personnage, avec l'arme qu'il porte : { id, niveau, stars }, ou null. */
const copie = (p) => { if (!p) return null; const a = etat.armes.find((x) => x.perso === p.id); return { ...p, arme: a ? { id: a.arme, niveau: a.niveau, stars: a.stars } : null, modules: (etat.modules ?? []).filter((m) => m.perso === p.id).map((m) => ({ ...m, secondaires: m.secondaires.map((s) => ({ ...s })) })) }; };
export const persos = () => (etat?.persos ?? []).map(copie);
export const perso = (_, charId) => copie(etat?.persos.find((p) => p.character_id === charId));
export const persoParId = (rowId) => copie(etat?.persos.find((p) => p.id === rowId));
export function ajouterPerso(_, charId) {
  etat.persos.push({ id: Math.max(0, ...etat.persos.map((p) => p.id)) + 1, user_id: 'moi', character_id: charId, level: 1, stars: 1, ascension: 0, obtained_at: Date.now() });
  enregistrer();
}
export function eveiller(rowId) { etat.persos.find((p) => p.id === rowId).stars++; enregistrer(); }
export function majAscension(rowId, ascension) { etat.persos.find((p) => p.id === rowId).ascension = ascension; enregistrer(); }
export function majNiveau(rowId, level) { etat.persos.find((p) => p.id === rowId).level = level; enregistrer(); }
/** Armes possédées, une seule de chaque sorte : { id, arme, niveau, stars, perso, obtained_at }. perso : numéro de celui qui la porte, ou null. */
export const armes = () => (etat?.armes ?? []).map((a) => ({ ...a }));
export const armeParId = (id) => armes().find((a) => a.id === id) ?? null;
export function ajouterArme(id) {
  const a = { id: Math.max(0, ...etat.armes.map((x) => x.id)) + 1, arme: id, niveau: 1, stars: 1, perso: null, obtained_at: Date.now() };
  etat.armes.push(a); enregistrer();
  return { ...a };
}
export function majArme(id, champs) { Object.assign(etat.armes.find((a) => a.id === id), champs); enregistrer(); }
/** Modules possédés : { id, set, place, rarete, niveau, principale, secondaires, perso, obtained_at }. perso : numéro du héros qui le porte, ou null. */
export const modules = () => (etat?.modules ?? []).map((m) => ({ ...m, secondaires: m.secondaires.map((s) => ({ ...s })) }));
export const moduleParId = (id) => modules().find((m) => m.id === id) ?? null;
export function ajouterModule(m) {
  etat.modules ??= [];
  const n = { id: Math.max(0, ...etat.modules.map((x) => x.id)) + 1, ...pourCombatModule(m), perso: null, obtained_at: Date.now() };
  etat.modules.push(n); enregistrer();
  return { ...n };
}
export function majModule(id, champs) { Object.assign(etat.modules.find((m) => m.id === id), structuredClone(champs)); enregistrer(); }
export function retirerModule(id) { etat.modules = etat.modules.filter((m) => m.id !== id); enregistrer(); }
export const noterInvocation = () => {}; // pas d'historique dans le jeu web
export const equipe = () => etat?.equipe?.slice() ?? null;
export function majEquipe(_, slots) { etat.equipe = [0, 1, 2, 3].map((i) => slots[i] ?? null); enregistrer(); }
/** Combat en cours : { equipes, seed, niveau, equilibrage, choix }, ou null. */
export const partie = () => (etat?.partie ? structuredClone(etat.partie) : null);
export function majPartie(_, p) { etat.partie = structuredClone(p); enregistrer(); }
export function supprimerPartie() { etat.partie = null; enregistrer(); }
export function majJoueur(_, champs) {
  for (const k of Object.keys(champs)) if (!Object.hasOwn(JOUEUR, k)) throw new Error(`Champ inconnu dans la sauvegarde : ${k}`);
  Object.assign(etat.joueur, champs);
  enregistrer();
}
export function supprimerCompte() { etat = null; enregistrer(); }

/** Code à copier pour reprendre la partie sur un autre appareil. */
export const exporter = () => PREFIXE + btoa(JSON.stringify(etat));
/** Lit un code de sauvegarde, sans rien changer. Renvoie la sauvegarde, ou null si le code n'est pas valable. */
export function lireCode(code) {
  const t = String(code).replace(/\s/g, '');
  if (!t.startsWith(PREFIXE)) return null;
  try { return verifier(JSON.parse(atob(t.slice(PREFIXE.length)))); } catch { return null; }
}
export function remplacer(sauvegarde) { etat = verifier(sauvegarde); enregistrer(); }

/** Appelle fn quand un autre onglet change la sauvegarde. */
export function surveiller(fn) {
  addEventListener('storage', (e) => { if (e.key === CLE || e.key === null) { relire(); fn(); } });
}
