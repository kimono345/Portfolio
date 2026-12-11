// Calcule les statistiques finales d'un joueur : talismans + gemmes + panoplies + voie/talents.
import * as db from '../db.js';
import { COOLDOWN_MS, COMMISSION_MARCHAND } from './donnees.js';
import { TALISMAN, PANOPLIES, GEMMES, VOIES, RANG_MAX, puissance } from './equipement.js';

function statsDeBase() {
  return {
    cooldownBase: COOLDOWN_MS, cooldownMult: 1, qteFixe: null,
    chance: 0, qteMult: 1, qteProfonde: 1, xpMult: 1,
    venteMult: 1, commission: COMMISSION_MARCHAND, boutiqueMult: 1,
    remonteeMult: 1, sacBonus: 0,
    ouvriersMult: 1, ouvriersActif: 0, primeMinage: 0, prixOuvrierMult: 1, caisseHeures: 0, caisseMax: null, interets: 0,
    evenementMult: 1, filonProbaMult: 1, filonReussite: 0, esquiveMs: 0, coffreMult: 1, gazReussite: 0,
    immuneEboulement: false, resisteEboulement: 0, evenementsPositifs: false,
    doubleRare: 0, doubleLegendaire: false, critique: 0, seisme: 0, enchainement: 0, secondSouffle: 0,
    panoplies: {},
  };
}

export const talentsDe = (j) => { try { return JSON.parse(j.talents || '{}'); } catch { return {}; } };

export function stats(j) {
  const st = statsDeBase();

  // Talismans équipés + leurs gemmes
  for (const t of db.talismansEquipes(j.id)) {
    const def = TALISMAN[t.type];
    if (!def) continue;
    def.appliquer(st, puissance(t));
    for (const g of JSON.parse(t.gemmes)) GEMMES[g]?.appliquer(st);
    st.panoplies[def.panoplie] = (st.panoplies[def.panoplie] ?? 0) + 1;
  }
  // Panoplies
  for (const [id, n] of Object.entries(st.panoplies)) {
    if (n >= 2) PANOPLIES[id].bonus2.appliquer(st);
    if (n >= 3) PANOPLIES[id].bonus3.appliquer(st);
  }
  // Voie + talents (+ ultime si les 3 talents sont au max)
  const voie = VOIES[j.voie];
  if (voie) {
    voie.appliquer(st);
    const rangs = talentsDe(j);
    for (const t of voie.talents) if (rangs[t.id]) t.appliquer(st, rangs[t.id]);
    if (voie.talents.every((t) => (rangs[t.id] ?? 0) >= RANG_MAX)) voie.ultime.appliquer(st);
  }

  // Limites
  st.commission = Math.max(0.05, st.commission);
  st.boutiqueMult = Math.max(0.5, st.boutiqueMult);
  st.remonteeMult = Math.max(0.2, st.remonteeMult);
  st.prixOuvrierMult = Math.max(0.4, st.prixOuvrierMult);
  st.filonReussite = Math.min(0.23, st.filonReussite);
  return st;
}
