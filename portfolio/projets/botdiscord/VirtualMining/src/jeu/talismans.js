import { PIECE } from './icones.js';
// Règles des talismans (forge, équipement, gemmes, amélioration) et des voies (talents).
import * as db from '../db.js';
import { charger, fmt } from './moteur.js';
import { talentsDe } from './stats.js';
import { MINERAIS, niveau } from './donnees.js';
import {
  QUALITES, BONUS_FORGE_PAR_PIOCHE, NB_EMPLACEMENTS, TALISMAN, GEMMES, NIVEAU_MAX,
  coutAmelioration, prixFonte, VOIES, NIVEAU_VOIE, RANG_MAX, prixChangementVoie,
} from './equipement.js';

const stockDe = (id) => new Map(db.inventaire(id).map((l) => [l.minerai, l.qte]));

/** Talisman enrichi : définition + gemmes décodées. */
const enrichir = (t) => ({ ...t, def: TALISMAN[t.type], gemmes: JSON.parse(t.gemmes) });

export const listeTalismans = (id) => db.talismans(id).filter((t) => TALISMAN[t.type]).map(enrichir);

function talismanDe(j, tid) {
  const t = db.talisman(Number(tid));
  if (!t || t.joueur !== j.id || !TALISMAN[t.type]) return null;
  return enrichir(t);
}
const sauverTalisman = (t) => db.majTalisman({ ...t, gemmes: JSON.stringify(t.gemmes) });

// ─── Forge ──────────────────────────────────────────────────────────────────

/** Chances de qualité à la forge (meilleures avec une meilleure pioche). */
export function chancesForge(j) {
  const poids = QUALITES.map((q, i) => q.poids * (i === 0 ? 1 : 1 + BONUS_FORGE_PAR_PIOCHE * j.pioche));
  const total = poids.reduce((a, b) => a + b, 0);
  return poids.map((p) => p / total);
}

/** État d'une recette de talisman pour ce joueur. */
export function recetteTalisman(j, type) {
  const def = TALISMAN[type];
  const stock = stockDe(j.id);
  const ingredients = Object.entries(def.recette.ingredients)
    .map(([mid, n]) => ({ ...MINERAIS.get(mid), requis: n, possede: stock.get(mid) ?? 0 }));
  const faisable = ingredients.every((i) => i.possede >= i.requis) && j.argent >= def.recette.prix;
  return { def, ingredients, prix: def.recette.prix, faisable };
}

export function forger(user, type) {
  return db.transaction(() => {
    const j = charger(user);
    if (!TALISMAN[type]) return { erreur: 'Talisman inconnu.' };
    const r = recetteTalisman(j, type);
    if (!r.faisable) return { erreur: 'Il te manque des minerais ou de l\'argent.' };
    for (const i of r.ingredients) db.retirerMinerai(j.id, i.id, i.requis);
    j.argent -= r.prix;
    db.sauver(j);

    let x = Math.random();
    const rarete = chancesForge(j).findIndex((p) => (x -= p) < 0);
    const tid = db.ajouterTalisman(j.id, type, rarete === -1 ? 0 : rarete);
    return { talisman: talismanDe(j, tid) };
  });
}

// ─── Équipement ─────────────────────────────────────────────────────────────

export function equiper(user, tid) {
  const j = charger(user);
  const t = talismanDe(j, tid);
  if (!t) return { erreur: 'Talisman introuvable.' };
  if (t.equipe) return { erreur: 'Ce talisman est déjà équipé.' };
  const equipes = listeTalismans(j.id).filter((x) => x.equipe);
  if (equipes.length >= NB_EMPLACEMENTS) return { erreur: `Tes ${NB_EMPLACEMENTS} emplacements sont pris : retire d'abord un talisman.` };
  if (equipes.some((x) => x.type === t.type)) return { erreur: `Tu portes déjà un ${t.def.nom}. Chaque talisman ne peut être porté qu'une fois.` };
  t.equipe = 1;
  sauverTalisman(t);
  return { talisman: t };
}

export function desequiper(user, tid) {
  const j = charger(user);
  const t = talismanDe(j, tid);
  if (!t) return { erreur: 'Talisman introuvable.' };
  t.equipe = 0;
  sauverTalisman(t);
  return { talisman: t };
}

export function fondre(user, tid) {
  return db.transaction(() => {
    const j = charger(user);
    const t = talismanDe(j, tid);
    if (!t) return { erreur: 'Talisman introuvable.' };
    if (t.equipe) return { erreur: 'Retire ce talisman avant de le fondre.' };
    const gain = prixFonte(t);
    db.supprimerTalisman(t.id);
    j.argent += gain;
    db.sauver(j);
    return { talisman: t, gain };
  });
}

// ─── Amélioration ───────────────────────────────────────────────────────────

export function ameliorer(user, tid) {
  return db.transaction(() => {
    const j = charger(user);
    const t = talismanDe(j, tid);
    if (!t) return { erreur: 'Talisman introuvable.' };
    if (t.niveau >= NIVEAU_MAX) return { erreur: 'Ce talisman est déjà au niveau maximum.' };
    const cout = coutAmelioration(t);
    if (j.argent < cout.prix) return { erreur: `Il te manque ${fmt(cout.prix - j.argent)} ${PIECE}.` };
    if ((stockDe(j.id).get(cout.minerai) ?? 0) < cout.qte) {
      const m = MINERAIS.get(cout.minerai);
      return { erreur: `Il te faut ${cout.qte} ${m.emoji} ${m.nom} dans ton sac.` };
    }
    j.argent -= cout.prix;
    db.retirerMinerai(j.id, cout.minerai, cout.qte);
    db.sauver(j);
    const reussi = Math.random() < cout.chance;
    if (reussi) { t.niveau += 1; sauverTalisman(t); }
    return { talisman: t, reussi };
  });
}

// ─── Gemmes ─────────────────────────────────────────────────────────────────

/** Gemmes que le joueur peut sertir (présentes dans son sac). */
export function gemmesDisponibles(id) {
  const stock = stockDe(id);
  return Object.keys(GEMMES).filter((g) => (stock.get(g) ?? 0) > 0).map((g) => ({ ...MINERAIS.get(g), ...GEMMES[g], qte: stock.get(g) }));
}

export function sertir(user, tid, gemme) {
  return db.transaction(() => {
    const j = charger(user);
    const t = talismanDe(j, tid);
    if (!t) return { erreur: 'Talisman introuvable.' };
    if (!GEMMES[gemme]) return { erreur: 'Ce minerai ne peut pas être serti.' };
    if (t.gemmes.length >= QUALITES[t.rarete].gemmes) return { erreur: 'Plus d\'emplacement de gemme libre sur ce talisman.' };
    if ((stockDe(j.id).get(gemme) ?? 0) < 1) return { erreur: 'Tu n\'as pas cette gemme dans ton sac.' };
    db.retirerMinerai(j.id, gemme, 1);
    t.gemmes.push(gemme);
    sauverTalisman(t);
    return { talisman: t, gemme: MINERAIS.get(gemme) };
  });
}

export function desertir(user, tid, index) {
  const j = charger(user);
  const t = talismanDe(j, tid);
  if (!t) return { erreur: 'Talisman introuvable.' };
  const i = Number(index);
  if (!(i >= 0 && i < t.gemmes.length)) return { erreur: 'Gemme introuvable.' };
  const [g] = t.gemmes.splice(i, 1);
  sauverTalisman(t);
  return { talisman: t, gemme: MINERAIS.get(g) };
}

// ─── Voies et talents ───────────────────────────────────────────────────────

export const pointsTotal = (j) => Math.max(0, niveau(j.xp) - NIVEAU_VOIE);
export const pointsDepenses = (j) => Object.values(talentsDe(j)).reduce((a, b) => a + b, 0);
export const pointsLibres = (j) => pointsTotal(j) - pointsDepenses(j);

export function choisirVoie(user, voie) {
  const j = charger(user);
  if (niveau(j.xp) < NIVEAU_VOIE) return { erreur: `Les voies se débloquent au niveau ${NIVEAU_VOIE}.` };
  if (j.voie) return { erreur: 'Tu as déjà choisi une voie.' };
  if (!VOIES[voie]) return { erreur: 'Voie inconnue.' };
  j.voie = voie;
  j.talents = '{}';
  db.sauver(j);
  return { voie: VOIES[voie] };
}

export function monterTalent(user, talentId) {
  const j = charger(user);
  const voie = VOIES[j.voie];
  const talent = voie?.talents.find((t) => t.id === talentId);
  if (!talent) return { erreur: 'Talent inconnu.' };
  const rangs = talentsDe(j);
  if ((rangs[talentId] ?? 0) >= RANG_MAX) return { erreur: 'Ce talent est déjà au maximum.' };
  if (pointsLibres(j) < 1) return { erreur: 'Tu n\'as plus de point de talent. Monte de niveau !' };
  rangs[talentId] = (rangs[talentId] ?? 0) + 1;
  j.talents = JSON.stringify(rangs);
  db.sauver(j);
  const ultime = voie.talents.every((t) => (rangs[t.id] ?? 0) >= RANG_MAX);
  return { talent, rang: rangs[talentId], ultime: ultime ? voie.ultime : null };
}

export function changerVoie(user) {
  const j = charger(user);
  if (!j.voie) return { erreur: 'Tu n\'as pas encore de voie.' };
  const prix = prixChangementVoie(niveau(j.xp));
  if (j.argent < prix) return { erreur: `Il te manque ${fmt(prix - j.argent)} ${PIECE}.` };
  j.argent -= prix;
  j.voie = '';
  j.talents = '{}';
  db.sauver(j);
  return { prix };
}
