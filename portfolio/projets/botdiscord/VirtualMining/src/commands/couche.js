import { SlashCommandBuilder, MessageFlags } from 'discord.js';
import { changerCouche } from '../jeu/moteur.js';
import { COUCHES } from '../jeu/donnees.js';

export const data = new SlashCommandBuilder()
  .setName('couche')
  .setDescription('Choisis la couche où tu mines')
  .addIntegerOption((o) => o.setName('couche').setDescription('Où descendre ?').setRequired(true)
    .addChoices(...COUCHES.map((c, i) => ({ name: `${c.emoji} ${c.nom} (${c.profondeur})`, value: i }))));

export async function execute(interaction) {
  const res = changerCouche(interaction.user, interaction.options.getInteger('couche'));
  if (res.erreur) return interaction.reply({ content: `🔒 ${res.erreur}`, flags: MessageFlags.Ephemeral });
  await interaction.reply(`🛗 Tu descends jusqu'à : **${res.couche.emoji} ${res.couche.nom}** (${res.couche.profondeur}). Bon minage !`);
}
