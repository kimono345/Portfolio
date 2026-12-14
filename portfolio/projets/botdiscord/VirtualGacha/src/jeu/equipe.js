// Équipes : composition, placement, équipe automatique et préparation pour le moteur de combat.
import * as db from '../db.js';
import { personnage } from './personnages.js';
import { statsDe } from './battle.js';

/** Puissance indicative d'un exemplaire (pour trier et pour l'équipe automatique). */
export function puissance(row) {
  const def = personnage(row.character_id);
  if (!def) return 0;
  const s = statsDe({ def, level: row.level, stars: row.stars });
  return Math.round(s.pv / 4 + s.atk * 3 + s.def * 2 + s.vit);
}

const PREMIERE_LIGNE = { tank: 0, guerrier: 1, support: 2, mage: 3, soigneur: 4 };

/** Les 4 meilleurs personnages, tanks et guerriers devant. */
export function equipeAuto(userId) {
  const meilleurs = db.persos(userId).sort((a, b) => puissance(b) - puissance(a)).slice(0, 4);
  meilleurs.sort((a, b) => PREMIERE_LIGNE[personnage(a.character_id).role] - PREMIERE_LIGNE[personnage(b.character_id).role]);
  return [0, 1, 2, 3].map((i) => meilleurs[i]?.id ?? null);
}

/** Slots de l'équipe du joueur. La première fois, l'équipe automatique est enregistrée. */
export function slotsDe(userId) {
  let slots = db.equipe(userId);
  if (!slots) { slots = equipeAuto(userId); db.majEquipe(userId, slots); }
  // Un slot qui ne correspond plus à un personnage du joueur est vidé.
  return slots.map((id) => { const r = id ? db.persoParId(id) : null; return r && r.user_id === userId ? id : null; });
}

/** Lignes possédées dans l'équipe, dans l'ordre des slots (null pour un slot vide). */
export const lignesEquipe = (userId) => slotsDe(userId).map((id) => (id ? db.persoParId(id) : null));

/** Équipe prête pour le moteur (slots vides retirés) : [{ def, level, stars }]. */
export function pourCombat(userId) {
  return lignesEquipe(userId).filter(Boolean).map((r) => ({ id: r.character_id, level: r.level, stars: r.stars }));
}

/** Instantané JSON → entrées du moteur. */
export const versMoteur = (instantane) => instantane.map((x) => ({ def: personnage(x.id), level: x.level, stars: x.stars, force: x.force ?? 1 }));

/** Place un personnage dans un slot ; s'il était déjà dans un autre slot, les deux s'échangent. */
export function placer(userId, slot, rowId) {
  const slots = slotsDe(userId);
  const ancien = slots.indexOf(rowId);
  if (ancien >= 0) slots[ancien] = slots[slot];
  slots[slot] = rowId;
  db.majEquipe(userId, slots);
  return slots;
}
