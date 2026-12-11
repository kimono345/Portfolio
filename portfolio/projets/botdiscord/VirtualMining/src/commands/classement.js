import { PIECE } from '../jeu/icones.js';
import { SlashCommandBuilder } from 'discord.js';
import { classement } from '../db.js';
import { niveau } from '../jeu/donnees.js';
import { carte, SEP, sub, abr } from '../jeu/ui.js';

const TYPES = {
  argent: { titre: `${PIECE} Les plus riches`, valeur: (j) => `${abr(j.argent)} ${PIECE}` },
  xp: { titre: '⭐ Les plus expérimentés', valeur: (j) => `niveau ${niveau(j.xp)}` },
  mines: { titre: '🪨 Les plus gros extracteurs', valeur: (j) => `${abr(j.mines)} minerais` },
  prestige: { titre: '🌟 Les légendes de la mine', valeur: (j) => `prestige ${j.prestige}` },
};

export const data = new SlashCommandBuilder()
  .setName('classement')
  .setDescription('Le top 10 des mineurs')
  .addStringOption((o) => o.setName('type').setDescription('Classer par…').addChoices(
    { name: 'Argent', value: 'argent' }, { name: 'Niveau', value: 'xp' }, { name: 'Minerais extraits', value: 'mines' }, { name: 'Prestige', value: 'prestige' }));

export async function execute(interaction) {
  const type = interaction.options.getString('type') ?? 'argent';
  const medailles = ['🥇', '🥈', '🥉'];
  const lignes = classement(type).map((j, i) => `${medailles[i] ?? `\`${i + 1}.\``} **${j.nom || 'Inconnu'}** · ${TYPES[type].valeur(j)}`);
  await interaction.reply(carte(0xffc107, [
    `### 🏆 ${TYPES[type].titre}`, SEP,
    lignes.join('\n') || sub('Personne n\'a encore miné.'),
    SEP, sub('Change de classement avec l\'option « type » de /classement'),
  ]));
}
