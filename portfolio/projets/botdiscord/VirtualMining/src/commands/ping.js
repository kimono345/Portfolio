import { SlashCommandBuilder } from 'discord.js';

export const data = new SlashCommandBuilder()
  .setName('ping')
  .setDescription('Répond pong et affiche la latence');

export async function execute(interaction) {
  const { resource } = await interaction.reply({ content: 'Pong…', withResponse: true });
  const latence = resource.message.createdTimestamp - interaction.createdTimestamp;
  await interaction.editReply(`🏓 Pong ! Latence : ${latence} ms · API : ${interaction.client.ws.ping} ms`);
}
