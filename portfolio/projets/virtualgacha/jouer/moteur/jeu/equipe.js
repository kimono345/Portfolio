// Copie de src/jeu/equipe.js du bot, faite par « npm run web » : ne pas modifier ici.
// Équipes : composition, placement, équipe automatique et préparation pour le moteur de combat.
import * as db from '../db.js';
import { personnage, SOLITAIRES } from './personnages.js';
import { boss } from './boss.js';
import { statsDe } from './battle.js';
import { parClasse } from './regles.js';
import { pourCombatModule } from './modules.js';

/** Puissance indicative d'un exemplaire (pour trier et pour l'équipe automatique). */
export function puissance(row) {
  const def = personnage(row.character_id);
  if (!def) return 0;
  const s = statsDe({ def, level: row.level, stars: row.stars, arme: row.arme, modules: row.modules });
  return Math.round(s.pv / 4 + s.atk * 3 + s.def * 2 + s.vit);
}

/** Places d'une équipe type (4 places) : chacune remplie vaut un bonus dans l'équipe automatique. */
const TYPE = [['dps'], ['debuffer'], ['controller', 'support'], ['healer']];
const BONUS = 0.08;

/** Meilleure équipe possible : la puissance d'abord, avec un bonus pour chaque place de l'équipe type qui est remplie. */
export function equipeAuto(userId) {
  const lignes = db.persos(userId), equipiers = lignes.filter((r) => !SOLITAIRES.has(r.character_id)); // un héros solitaire n'y va que s'il n'y a personne d'autre
  const tries = (equipiers.length ? equipiers : lignes).map((r) => ({ r, role: personnage(r.character_id)?.role, n: puissance(r) })).filter((x) => x.role).sort((a, b) => b.n - a.n);
  // Candidats : les 8 plus puissants, et les 2 meilleurs de chaque place.
  const pool = [...new Set([...tries.slice(0, 8), ...TYPE.flatMap((roles) => tries.filter((x) => roles.includes(x.role)).slice(0, 2))])];
  const taille = Math.min(4, pool.length);
  let meilleure = [], score = -1;
  const essayer = (debut, eq) => {
    if (eq.length === taille) {
      const s = eq.reduce((a, x) => a + x.n, 0) * (1 + BONUS * TYPE.filter((roles) => eq.some((x) => roles.includes(x.role))).length);
      if (s > score) { score = s; meilleure = eq; }
      return;
    }
    for (let i = debut; i < pool.length; i++) essayer(i + 1, [...eq, pool[i]]);
  };
  essayer(0, []);
  meilleure = [...meilleure].sort(parClasse);
  return [0, 1, 2, 3].map((i) => meilleure[i]?.r.id ?? null);
}

/** Slots de l'équipe du joueur. La première fois qu'il a des personnages, l'équipe automatique est enregistrée. */
export function slotsDe(userId) {
  let slots = db.equipe(userId);
  if (!slots) { slots = equipeAuto(userId); if (slots.some(Boolean)) db.majEquipe(userId, slots); }
  // Un slot qui ne correspond plus à un personnage du joueur est vidé.
  return slots.map((id) => { const r = id ? db.persoParId(id) : null; return r && r.user_id === userId ? id : null; });
}

/** Lignes possédées dans l'équipe, dans l'ordre des slots (null pour un slot vide). */
export const lignesEquipe = (userId) => slotsDe(userId).map((id) => (id ? db.persoParId(id) : null));

/** Équipe prête pour le moteur (slots vides retirés) : [{ id, level, stars, arme, modules }] (modules : jeu web seulement). */
export function pourCombat(userId) {
  return lignesEquipe(userId).filter(Boolean).map((r) => ({ id: r.character_id, level: r.level, stars: r.stars, ...(r.arme && { arme: r.arme }), ...(r.modules?.length && { modules: r.modules.map(pourCombatModule) }) }));
}

/** Instantané JSON → entrées du moteur. */
export const versMoteur = (instantane) => instantane.map((x) => ({ def: personnage(x.id) ?? boss(x.id), level: x.level, stars: x.stars, force: x.force ?? 1, arme: x.arme ?? null, modules: x.modules ?? null, ...(x.reprise && { reprise: x.reprise }) }));

/** Place un personnage dans un slot ; s'il était déjà dans un autre slot, les deux s'échangent. */
export function placer(userId, slot, rowId) {
  const slots = slotsDe(userId);
  const ancien = slots.indexOf(rowId);
  if (ancien >= 0) slots[ancien] = slots[slot];
  slots[slot] = rowId;
  db.majEquipe(userId, slots);
  return slots;
}
