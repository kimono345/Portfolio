import { SlashCommandBuilder } from 'discord.js';
import { MODELES } from '../jeu/modeles.js';
import { entrainer, NIVEAUX } from './duel.js';

export const data = new SlashCommandBuilder()
  .setName('entrainement')
  .setDescription('Duel contre le bot pour t\'entraîner (ne compte pas dans tes victoires)')
  .addStringOption((o) => o.setName('adversaire').setDescription('Le personnage du bot (au hasard par défaut)')
    .addChoices(...MODELES.map((m) => ({ name: `${m.emoji} ${m.nom} · ${m.texte}`, value: m.id }))))
  .addStringOption((o) => o.setName('niveau').setDescription('Difficulté (normal par défaut)')
    .addChoices(...Object.entries(NIVEAUX).map(([id, n]) => ({ name: `${n.emoji} ${n.nom[0].toUpperCase()}${n.nom.slice(1)} · ${n.texte}`, value: id }))));

export async function execute(interaction) {
  await entrainer(interaction, {
    modeleId: interaction.options.getString('adversaire'),
    niveau: interaction.options.getString('niveau') ?? 'normal',
  });
}
