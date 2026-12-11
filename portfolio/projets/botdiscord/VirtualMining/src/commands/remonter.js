import { PIECE } from '../jeu/icones.js';
import { SlashCommandBuilder, MessageFlags } from 'discord.js';
import { remonter } from '../jeu/moteur.js';
import { abr } from '../jeu/ui.js';

export const data = new SlashCommandBuilder()
  .setName('remonter')
  .setDescription('Remonte à la surface pour vendre tout ton sac au prix fort');

export async function execute(interaction) {
  const r = remonter(interaction.user);
  if (r.erreur) return interaction.reply({ content: r.erreur, flags: MessageFlags.Ephemeral });
  await interaction.reply(`🛗 Tu remontes avec **${abr(r.nb)}** minerais… arrivée <t:${Math.ceil(r.fin / 1000)}:R> : tu recevras **${abr(r.gain)} ${PIECE}**.`);
}
