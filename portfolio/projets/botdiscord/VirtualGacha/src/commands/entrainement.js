import { SlashCommandBuilder, ButtonStyle } from 'discord.js';
import { randomInt } from 'node:crypto';
import * as db from '../db.js';
import { suivre, degatsDe } from '../jeu/quetes.js';
import { combat } from '../jeu/battle.js';
import { PERSONNAGES } from '../jeu/personnages.js';
import { pourCombat, versMoteur, puissance } from '../jeu/equipe.js';
import { resume } from '../jeu/rapport.js';
import { bouton as btn, info, sub } from '../jeu/ui.js';

// Combat amical contre une équipe générée : aucune récompense, aucune limite.

const NIVEAUX = {
  facile: { nom: 'Facile', emoji: '🟢', facteur: 0.82 },
  normal: { nom: 'Normal', emoji: '🟡', facteur: 0.95 },
  difficile: { nom: 'Difficile', emoji: '🔴', facteur: 1.02 },
};

export const data = new SlashCommandBuilder()
  .setName('entrainement')
  .setDescription('Combat amical contre une équipe générée (sans récompense)')
  .addStringOption((o) => o.setName('difficulte').setDescription('Force de l\'équipe adverse (Normal par défaut)')
    .addChoices(...Object.entries(NIVEAUX).map(([v, x]) => ({ name: `${x.emoji} ${x.nom}`, value: v }))));

const PLACE = { tank: 0, guerrier: 1, support: 2, mage: 3, soigneur: 4 };

/** Équipe adverse : 4 personnages au hasard, dont la force est ajustée à la puissance visée. */
function equipeAdverse(cible) {
  const pool = [...PERSONNAGES];
  const choix = [];
  for (let i = 0; i < 4; i++) choix.push(pool.splice(randomInt(pool.length), 1)[0]);
  choix.sort((a, b) => PLACE[a.role] - PLACE[b.role]);
  const total = choix.reduce((a, p) => a + puissance({ character_id: p.id, level: 1, stars: 1 }), 0);
  const force = Math.round((cible / total) * 100) / 100;
  return choix.map((p) => ({ id: p.id, level: 1, stars: 1, force }));
}

async function lancer(interaction, niveau, repondre) {
  const id = interaction.user.id;
  if (!db.joueur(id)) return interaction.reply(info('Crée d\'abord ton compte avec `/start`.'));
  const moi = pourCombat(id);
  if (!moi.length) return interaction.reply(info('Ton équipe est vide : `/equipe`.'));
  const N = NIVEAUX[niveau] ?? NIVEAUX.normal;
  const mapuissance = moi.reduce((a, m) => a + puissance({ character_id: m.id, level: m.level, stars: m.stars }), 0);
  const adverse = equipeAdverse(mapuissance * N.facteur);
  const equipes = [moi, adverse];
  const seed = randomInt(2 ** 31);
  const res = combat(versMoteur(moi), versMoteur(adverse), seed);
  const idCombat = db.noterCombat({ attaquant: id, defenseur: null, mode: 'amical', seed, gagnant: res.gagnant, equipes });
  const nomAdverse = `Équipe d'entraînement ${N.emoji}`;
  await repondre(resume(res, {
    titre: `🎯 Entraînement ${N.nom} : ${interaction.user.displayName} contre l'équipe d'entraînement`,
    noms: [interaction.user.displayName, nomAdverse],
    recompense: sub(`Combat amical : pas de récompense. Force adverse : ×${adverse[0].force.toLocaleString('fr-FR')}.`),
    boutons: [
      btn(`defi:journal:${idCombat}:0`, 'Voir le détail', ButtonStyle.Secondary, '📜'),
      ...Object.entries(NIVEAUX).map(([v, x]) => btn(`entrainement:rejouer:${id}:${v}`, x.nom, v === niveau ? ButtonStyle.Primary : ButtonStyle.Secondary, x.emoji)),
    ],
  }));
  return suivre(interaction, id, [['entrainement', niveau === 'difficile' && res.gagnant === 'A' ? 1 : 0], ['degats', degatsDe(res)]]);
}

export async function execute(interaction) {
  const niveau = interaction.options.getString('difficulte') ?? 'normal';
  return lancer(interaction, niveau, (m) => interaction.reply(m));
}

export async function bouton(interaction, [action, proprio, niveau]) {
  if (action !== 'rejouer') return;
  if (interaction.user.id !== proprio) return interaction.reply(info('Lance ton propre `/entrainement`.'));
  return lancer(interaction, niveau, (m) => interaction.reply(m));
}
