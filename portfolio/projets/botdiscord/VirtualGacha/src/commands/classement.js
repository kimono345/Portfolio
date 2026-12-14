import { SlashCommandBuilder } from 'discord.js';
import { classement } from './tour.js';

export const data = new SlashCommandBuilder()
  .setName('classement')
  .setDescription('Classement de la Tour');

export async function execute(interaction) {
  return interaction.reply(classement(interaction.user.id, false));
}
