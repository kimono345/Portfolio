import { SlashCommandBuilder } from 'discord.js';
import * as db from '../db.js';
import { invoquer } from '../jeu/invocation.js';
import { animer } from '../jeu/autel.js';
import { info } from '../jeu/ui.js';

export const data = new SlashCommandBuilder()
  .setName('start')
  .setDescription('Crée ton compte et reçois une invocation x10 offerte');

export async function execute(interaction) {
  const id = interaction.user.id;
  if (db.joueur(id)) return interaction.reply(info('Tu as déjà un compte ! Utilise `/invoquer`, `/daily` ou `/collection`.'));
  db.creerJoueur(id);
  const res = invoquer(id, 10);
  await animer(id, res, `Bienvenue ${interaction.user.displayName} ! Invocation x10 offerte`,
    (m) => interaction.reply(m), (m) => interaction.editReply(m));
}
