import { SlashCommandBuilder } from 'discord.js';
import * as db from '../db.js';
import { suivre } from '../jeu/quetes.js';
import { fiche, autocompletePersos, trouverPerso } from '../jeu/fiche.js';
import { ameliorer } from '../jeu/progression.js';
import { OR } from '../jeu/regles.js';
import { info, nb, sub } from '../jeu/ui.js';

export const data = new SlashCommandBuilder()
  .setName('perso')
  .setDescription('Fiche d\'un de tes personnages : stats, capacités, niveaux')
  .addStringOption((o) => o.setName('personnage').setDescription('Le personnage').setRequired(true).setAutocomplete(true));

export const autocomplete = autocompletePersos;

export async function execute(interaction) {
  const id = interaction.user.id;
  if (!db.joueur(id)) return interaction.reply(info('Crée d\'abord ton compte avec `/start`.'));
  const row = trouverPerso(id, interaction.options.getString('personnage'));
  if (!row) return interaction.reply(info('Tu ne possèdes pas ce personnage. Regarde ta `/collection`.'));
  return interaction.reply(fiche(row));
}

/** Texte du résultat d'une amélioration. */
export function messageAmelioration(r) {
  if (r.ok) return sub(`✅ Niveau ${r.avant} → **${r.apres}** pour ${nb(r.cout)} ${OR}`);
  if (r.raison === 'plafond') return sub('🔒 Niveau maximum pour ses étoiles.');
  if (r.raison === 'or') return sub(`❌ Pas assez d'Or : il manque ${nb(r.manque)} ${OR}.`);
  return sub('❌ Personnage introuvable.');
}

export async function bouton(interaction, [action, proprio, rowId, n]) {
  if (action !== 'up') return;
  if (interaction.user.id !== proprio) return interaction.reply(info('Ce n\'est pas ton personnage : lance `/perso`.'));
  const r = ameliorer(proprio, Number(rowId), n === 'max' ? 'max' : Number(n));
  const row = db.persoParId(Number(rowId));
  if (!row || row.user_id !== proprio) return interaction.reply(info('Ce personnage n\'existe plus.'));
  await interaction.update(fiche(row, { message: messageAmelioration(r) }));
  if (r.ok) await suivre(interaction, proprio, [['ameliorer', 1]]);
}
