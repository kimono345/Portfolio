// Quêtes journalières : 3 tirées au hasard chaque jour, récompense versée automatiquement.
import { MessageFlags } from 'discord.js';
import * as db from '../db.js';
import { ECO, CRISTAL, OR } from './regles.js';
import { jourDe } from './compte.js';
import { nb } from './ui.js';

/** Catalogue : type d'action suivi → texte et objectif. */
export const QUETES = {
  daily: { texte: 'Récupérer ton `/daily`', cible: 1, emoji: '🎁' },
  invoquer: { texte: 'Faire une invocation', cible: 1, emoji: '🔮' },
  ameliorer: { texte: 'Monter un personnage de niveau', cible: 1, emoji: '⬆️' },
  tour: { texte: 'Gagner 3 combats dans la Tour', cible: 3, emoji: '🗼' },
  duel: { texte: 'Lancer 2 duels', cible: 2, emoji: '⚔️' },
  entrainement: { texte: 'Gagner un entraînement en Difficile', cible: 1, emoji: '🎯' },
  degats: { texte: 'Infliger 30 000 dégâts au total', cible: 30000, emoji: '💥' },
};

/** Quêtes du jour du joueur (tirées et enregistrées au premier appel de la journée). → [{ id, n, fait }] */
export function quetesDuJour(userId) {
  const j = db.joueur(userId);
  const jour = jourDe();
  if (j.quests_day === jour && j.quests) return JSON.parse(j.quests);
  const ids = Object.keys(QUETES);
  for (let i = ids.length - 1; i > 0; i--) { const k = Math.floor(Math.random() * (i + 1)); [ids[i], ids[k]] = [ids[k], ids[i]]; }
  const l = ids.slice(0, ECO.quetesParJour).map((id) => ({ id, n: 0, fait: false }));
  db.majJoueur(userId, { quests_day: jour, quests: JSON.stringify(l) });
  return l;
}

/**
 * Fait avancer une quête du jour. Verse les Cristaux d'une quête terminée, et l'Or quand les 3 sont faites.
 * → { terminees: [texte], bonus: bool } (vide si rien de nouveau)
 */
export function progresser(userId, type, n = 1) {
  if (!n || !QUETES[type]) return { terminees: [], bonus: false };
  return db.transaction(() => {
    if (!db.joueur(userId)) return { terminees: [], bonus: false };
    const l = quetesDuJour(userId);
    const q = l.find((x) => x.id === type && !x.fait);
    if (!q) return { terminees: [], bonus: false };
    q.n = Math.min(QUETES[type].cible, q.n + n);
    const terminees = [];
    let bonus = false;
    const j = db.joueur(userId);
    let { crystals, gold } = j;
    if (q.n >= QUETES[type].cible) {
      q.fait = true;
      crystals += ECO.queteCristaux;
      terminees.push(QUETES[type].texte);
      if (l.every((x) => x.fait)) { bonus = true; gold += ECO.quetesBonusOr; }
    }
    db.majJoueur(userId, { quests: JSON.stringify(l), crystals, gold });
    return { terminees, bonus };
  });
}

/** Message éphémère « quête terminée », envoyé après la réponse principale. */
export async function annoncer(interaction, r) {
  if (!r?.terminees?.length) return;
  const lignes = r.terminees.map((t) => `🎯 Quête terminée : ${t} · +${ECO.queteCristaux} ${CRISTAL}`);
  if (r.bonus) lignes.push(`🏅 Les ${ECO.quetesParJour} quêtes du jour sont faites : +${nb(ECO.quetesBonusOr)} ${OR}`);
  await interaction.followUp({ content: lignes.join('\n'), flags: MessageFlags.Ephemeral }).catch(() => {});
}

/** Progresse puis annonce (raccourci pour les commandes). Plusieurs types : [['tour', 1], ['degats', 1234]]. */
export async function suivre(interaction, userId, actions) {
  const r = { terminees: [], bonus: false };
  for (const [type, n] of actions) {
    const x = progresser(userId, type, n);
    r.terminees.push(...x.terminees);
    r.bonus ||= x.bonus;
  }
  return annoncer(interaction, r);
}

/** Dégâts infligés par le camp A d'un combat. */
export const degatsDe = (res) => res.unites.filter((u) => u.camp === 'A').reduce((a, u) => a + u.stats.degats, 0);
