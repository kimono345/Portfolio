import { SlashCommandBuilder } from 'discord.js';
import { donner } from '../jeu/banque.js';
import { abr, info } from '../jeu/ui.js';

export const data = new SlashCommandBuilder()
  .setName('donner')
  .setDescription('Donne des jetons à un autre joueur')
  .addUserOption((o) => o.setName('membre').setDescription('À qui ?').setRequired(true))
  .addIntegerOption((o) => o.setName('montant').setDescription('Combien de jetons ?').setRequired(true).setMinValue(1));

export async function execute(interaction) {
  const cible = interaction.options.getUser('membre');
  const montant = interaction.options.getInteger('montant');
  if (cible.id === interaction.user.id) return interaction.reply(info('Tu ne peux pas te donner des jetons à toi-même.'));
  if (cible.bot) return interaction.reply(info('Les bots ne jouent pas au casino.'));

  const r = donner(interaction.user, cible, montant);
  if (r.erreur) return interaction.reply(info(`❌ ${r.erreur}`));
  await interaction.reply(`🤝 **${interaction.user.username}** donne **${abr(montant)} 🪙** à ${cible} !`);
}
