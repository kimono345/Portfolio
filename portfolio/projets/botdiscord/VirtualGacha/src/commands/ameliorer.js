import { SlashCommandBuilder } from 'discord.js';
import * as db from '../db.js';
import { suivre } from '../jeu/quetes.js';
import { fiche, autocompletePersos, trouverPerso } from '../jeu/fiche.js';
import { ameliorer } from '../jeu/progression.js';
import { info } from '../jeu/ui.js';
import { messageAmelioration } from './perso.js';

export const data = new SlashCommandBuilder()
  .setName('ameliorer')
  .setDescription('Monte un personnage de niveau avec de l\'Or')
  .addStringOption((o) => o.setName('personnage').setDescription('Le personnage').setRequired(true).setAutocomplete(true))
  .addIntegerOption((o) => o.setName('niveaux').setDescription('Nombre de niveaux (1 par défaut, 0 = le maximum possible)').setMinValue(0).setMaxValue(29));

export const autocomplete = autocompletePersos;

export async function execute(interaction) {
  const id = interaction.user.id;
  if (!db.joueur(id)) return interaction.reply(info('Crée d\'abord ton compte avec `/start`.'));
  const row = trouverPerso(id, interaction.options.getString('personnage'));
  if (!row) return interaction.reply(info('Tu ne possèdes pas ce personnage. Regarde ta `/collection`.'));
  const n = interaction.options.getInteger('niveaux') ?? 1;
  const r = ameliorer(id, row.id, n === 0 ? 'max' : n);
  if (!r.ok) return interaction.reply(info(messageAmelioration(r).replace(/^-# /, '')));
  await interaction.reply(fiche(db.persoParId(row.id), { message: messageAmelioration(r) }));
  return suivre(interaction, id, [['ameliorer', 1]]);
}
