// Missions du jour et de la semaine (jeu web seulement). Les compteurs sont dans joueur.missions, remis à zéro à minuit et le lundi (heure de Paris).
// Une récompense gagnée mais pas prise est versée d'office à la remise à zéro : on ne perd jamais ce qu'on a terminé.
import * as db from './db.js';
import { jourDe } from './jeu/compte.js';
import { SETS, tirerModule } from './jeu/modules.js';
import { ouvert } from './tuto.js';

const MOI = 'moi';
const GAIN_JOUR = { cristaux: 30, or: 1000 }, GAIN_SEMAINE = { cristaux: 150, or: 5000 };
/** Missions du jour à finir pour le bonus : une de moins que le total, pour qu'un débutant puisse l'avoir sans battre de boss. */
export const POUR_BONUS = 4;
/** ou : écran où avancer. etat(compteurs) → avancement. */
export const MISSIONS = {
  jour: [
    { id: 'signal', nom: 'Prendre le Signal du jour', cible: 1, etat: (c) => c.signal },
    { id: 'combats', nom: 'Gagner 3 combats', cible: 3, ou: 'combats', etat: (c) => c.combats },
    { id: 'boss', nom: 'Battre un boss de la Zone', cible: 1, ou: 'zone', etat: (c) => c.boss },
    { id: 'ameliorer', nom: 'Améliorer 3 fois un héros, une arme ou un module', cible: 3, ou: 'collection', etat: (c) => c.ameliorations },
    { id: 'energie', nom: 'Dépenser 100 d’énergie', cible: 100, ou: 'combats', etat: (c) => c.energie },
  ].map((m) => ({ ...m, ...GAIN_JOUR })),
  semaine: [
    { id: 'jours', nom: 'Avoir le bonus du jour 5 fois', cible: 5, etat: (c) => c.jours },
    { id: 'combats', nom: 'Gagner 30 combats', cible: 30, ou: 'combats', etat: (c) => c.combats },
    { id: 'boss', nom: 'Battre 3 boss différents', cible: 3, ou: 'zone', etat: (c) => c.boss.length },
    { id: 'heros', nom: 'Gagner avec 10 héros différents', cible: 10, ou: 'combats', etat: (c) => c.heros.length },
    { id: 'invocations', nom: 'Faire 20 invocations', cible: 20, ou: 'invocation', etat: (c) => c.invocations },
  ].map((m) => ({ ...m, ...GAIN_SEMAINE })),
};
const BONUS = { id: 'bonus', nom: `Bonus : ${POUR_BONUS} missions du jour sur ${MISSIONS.jour.length}`, cible: POUR_BONUS, cristaux: 100, or: 3000 };

/** Lundi de la semaine d'un jour AAAA-MM-JJ. */
export function lundi(jour) {
  const d = new Date(`${jour}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}
const nouveauJour = () => ({ signal: 0, combats: 0, boss: 0, ameliorations: 0, energie: 0, bonus: 0, pris: [] });
const nouvelleSemaine = () => ({ jours: 0, combats: 0, boss: [], heros: [], invocations: 0, bonus: 0, pris: [] });

const finies = (l, c) => l.filter((m) => m.etat(c) >= m.cible);
/** Gains en Cristaux et en Or terminés et pas encore pris. */
function aPayer(m, periode) {
  const c = m[periode], l = finies(MISSIONS[periode], c);
  if (periode === 'jour' && c.bonus) l.push(BONUS);
  return l.filter((x) => !c.pris.includes(x.id));
}
/** Bonus tout juste atteints : celui du jour compte pour la semaine, celui de la semaine donne un module à choisir. */
function noterBonus(m) {
  if (!m.jour.bonus && finies(MISSIONS.jour, m.jour).length >= POUR_BONUS) { m.jour.bonus = 1; m.semaine.jours++; }
  if (!m.semaine.bonus && finies(MISSIONS.semaine, m.semaine).length === MISSIONS.semaine.length) { m.semaine.bonus = 1; m.modules = Math.min(99, m.modules + 1); }
}
const verser = (l) => {
  const g = l.reduce((t, x) => ({ cristaux: t.cristaux + x.cristaux, or: t.or + x.or }), { cristaux: 0, or: 0 }), j = db.joueur();
  db.majJoueur(MOI, { crystals: j.crystals + g.cristaux, gold: Math.min(1e12, j.gold + g.or) });
  return g;
};

/** Remet les missions à la bonne date, applique fn(missions), et n'enregistre que si quelque chose change. */
function changer(fn) {
  return db.transaction(() => {
    const j = db.joueur();
    if (!j) return null;
    const jour = jourDe(), semaine = lundi(jour), avant = JSON.stringify(j.missions);
    const m = j.missions ? structuredClone(j.missions) : { date: jour, lundi: semaine, jour: nouveauJour(), semaine: nouvelleSemaine(), modules: 0, verse: null };
    if (m.date !== jour) {
      const l = aPayer(m, 'jour');
      m.date = jour; m.jour = nouveauJour();
      if (m.lundi !== semaine) { l.push(...aPayer(m, 'semaine')); m.lundi = semaine; m.semaine = nouvelleSemaine(); }
      if (l.length) { const g = verser(l); m.verse = { cristaux: (m.verse?.cristaux ?? 0) + g.cristaux, or: (m.verse?.or ?? 0) + g.or }; }
    }
    if (j.last_daily === jour) m.jour.signal = 1;
    const r = fn?.(m);
    noterBonus(m);
    if (JSON.stringify(m) !== avant) db.majJoueur(MOI, { missions: m });
    return r;
  });
}
/** À appeler avant toute lecture : nouvelle journée, nouvelle semaine, Signal du jour. */
export const actualiser = () => { changer(); };

/** Compte ce que le joueur vient de faire : { combats, boss (identifiant), heros (identifiants), ameliorations, energie, invocations }. */
export function noter({ combats = 0, boss = null, heros = [], ameliorations = 0, energie = 0, invocations = 0 }) {
  if (!ouvert()) return; // les missions commencent après le tuto
  changer(({ jour, semaine }) => {
    jour.combats += combats; jour.ameliorations += ameliorations; jour.energie += energie; if (boss) jour.boss++;
    semaine.combats += combats; semaine.invocations += invocations;
    if (boss) semaine.boss = [...new Set([...semaine.boss, boss])];
    semaine.heros = [...new Set([...semaine.heros, ...heros])];
  });
}

/** Missions d'une période ('jour' ou 'semaine') avec leur avancement : { ...mission, n, fait, pris }. Le bonus vient en dernier. */
export function avancement(periode) {
  actualiser();
  const m = db.joueur().missions, c = m[periode];
  const l = MISSIONS[periode].map((x) => { const n = Math.min(x.cible, x.etat(c)); return { ...x, n, fait: n >= x.cible, pris: c.pris.includes(x.id) }; });
  const n = l.filter((x) => x.fait).length;
  return [...l, periode === 'jour'
    ? { ...BONUS, n: Math.min(POUR_BONUS, n), fait: !!c.bonus, pris: c.pris.includes('bonus') }
    : { id: 'bonus', nom: 'Bonus : les 5 missions de la semaine', cible: l.length, n, fait: !!c.bonus, pris: !!c.bonus && !m.modules, module: true }];
}
/** Modules SSR à choisir (bonus de la semaine, gardés tant qu'ils ne sont pas pris). */
export const modulesAChoisir = () => db.joueur().missions?.modules ?? 0;
/** Récompenses à prendre tout de suite, dans une période ou en tout. */
export const nbAPrendre = (periode) => avancement(periode).filter((x) => x.fait && !x.pris && !x.module).length + (periode === 'semaine' ? modulesAChoisir() : 0);

/** Prend une récompense, ou toutes celles qui sont prêtes (id absent). → { cristaux, or }, ou null s'il n'y a rien à prendre. */
export function prendre(periode = null, id = null) {
  return changer((m) => {
    noterBonus(m);
    let l = [];
    for (const p of periode ? [periode] : ['jour', 'semaine']) for (const x of aPayer(m, p)) if (!id || x.id === id) { m[p].pris.push(x.id); l.push(x); }
    return l.length ? verser(l) : null;
  });
}
/** Module SSR du set choisi, emplacement au hasard. → le module, 'plein' si l'inventaire est complet, ou null s'il n'y en a pas à prendre. */
export function choisirModule(set, rng = Math.random) {
  return changer((m) => {
    if (!m.modules || !Object.hasOwn(SETS, set)) return null;
    if (db.modules().length >= db.MODULES_MAX) return 'plein';
    m.modules--;
    return db.ajouterModule(tirerModule(set, 'SSR', rng));
  });
}
/** Ce qui a été versé d'office depuis la dernière fois, à annoncer une seule fois : { cristaux, or } ou null. */
export const verseDOffice = () => changer((m) => { const v = m.verse; m.verse = null; return v; });
