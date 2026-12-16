import { SlashCommandBuilder, PermissionFlagsBits } from 'discord.js';
import * as db from '../db.js';
import { invoquer } from '../jeu/invocation.js';
import { animer } from '../jeu/autel.js';
import { info } from '../jeu/ui.js';

// Commande de TEST : invocation x10 gratuite avec uniquement des SSR (pity inchangée, quêtes non comptées).
// Réservée aux administrateurs du serveur. À retirer avant une mise en production.
export const data = new SlashCommandBuilder()
  .setName('testssr')
  .setDescription('[TEST] Invocation x10 gratuite, uniquement des SSR')
  .setDefaultMemberPermissions(PermissionFlagsBits.Administrator);

export async function execute(interaction) {
  const id = interaction.user.id;
  if (!interaction.memberPermissions?.has(PermissionFlagsBits.Administrator)) {
    return interaction.reply(info('Commande réservée aux administrateurs (test).'));
  }
  if (!db.joueur(id)) return interaction.reply(info('Crée d\'abord ton compte avec `/start`.'));
  const res = invoquer(id, 10, Math.random, { rarete: 'SSR' });
  await animer(id, res, 'Invocation x10 SSR (test gratuit)',
    (m) => interaction.reply(m), (m) => interaction.editReply(m));
}
