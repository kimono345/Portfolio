import { PIECE } from '../jeu/icones.js';
import { SlashCommandBuilder, MessageFlags } from 'discord.js';
import { collecter, revenuHeure } from '../jeu/moteur.js';
import { abr } from '../jeu/ui.js';

export const data = new SlashCommandBuilder()
  .setName('collecter')
  .setDescription('Récupère l\'argent gagné par tes ouvriers');

export async function execute(interaction) {
  const { gain, joueur: j } = collecter(interaction.user);
  if (!j.ouvriers && !gain) return interaction.reply({ content: 'Tu n\'as pas encore d\'ouvrier. Embauche-en un à la `/boutique` !', flags: MessageFlags.Ephemeral });
  await interaction.reply(`👷 Tes ${j.ouvriers} ouvrier(s) te rapportent **${abr(gain)} ${PIECE}** (${abr(revenuHeure(j))} ${PIECE}/h). Porte-monnaie : **${abr(j.argent)} ${PIECE}**`);
}
