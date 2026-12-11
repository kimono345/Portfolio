import { SlashCommandBuilder } from 'discord.js';
import { classement, joueur, rang } from '../db.js';
import { carte, COULEURS, SEP, sub, abr, ordinal } from '../jeu/ui.js';

export const data = new SlashCommandBuilder()
  .setName('classement')
  .setDescription('Les 10 joueurs les plus riches');

export async function execute(interaction) {
  const medailles = ['🥇', '🥈', '🥉'];
  const lignes = classement().map((j, i) => `${medailles[i] ?? `\`${i + 1}.\``} **${j.nom || 'Inconnu'}** · ${abr(j.jetons)} 🪙`);
  const moi = joueur(interaction.user);
  await interaction.reply(carte(COULEURS.gain, [
    '### 🏆 Les plus riches du casino',
    SEP,
    lignes.join('\n'),
    SEP,
    sub(`Toi : ${ordinal(rang(moi.jetons))} avec ${abr(moi.jetons)} 🪙`),
  ]));
}
