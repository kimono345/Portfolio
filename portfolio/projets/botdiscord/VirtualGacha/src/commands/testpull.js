import { SlashCommandBuilder, PermissionFlagsBits } from 'discord.js';
import * as db from '../db.js';
import { invoquer } from '../jeu/invocation.js';
import { animer } from '../jeu/autel.js';
import { info } from '../jeu/ui.js';

// Commande de TEST : invocation x10 gratuite (aucun cristal débité, quêtes non comptées).
// Réservée aux administrateurs du serveur. À retirer avant une mise en production.
export const data = new SlashCommandBuilder()
  .setName('testpull')
  .setDescription('[TEST] Invocation x10 gratuite')
  .setDefaultMemberPermissions(PermissionFlagsBits.Administrator);

export async function execute(interaction) {
  const id = interaction.user.id;
  if (!interaction.memberPermissions?.has(PermissionFlagsBits.Administrator)) {
    return interaction.reply(info('Commande réservée aux administrateurs (test).'));
  }
  if (!db.joueur(id)) return interaction.reply(info('Crée d\'abord ton compte avec `/start`.'));
  const res = invoquer(id, 10);
  await animer(id, res, 'Invocation x10 (test gratuit)',
    (m) => interaction.reply(m), (m) => interaction.editReply(m));
}
