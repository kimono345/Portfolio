import { SlashCommandBuilder, ButtonStyle } from 'discord.js';
import * as db from '../db.js';
import { carte, sub, rangee, bouton as btn, info, nb, COULEURS } from '../jeu/ui.js';
import { CRISTAL, OR } from '../jeu/regles.js';

export const data = new SlashCommandBuilder()
  .setName('supprimer')
  .setDescription('Supprimer définitivement ton compte et toute ta progression');

export async function execute(interaction) {
  const id = interaction.user.id;
  const j = db.joueur(id);
  if (!j) return interaction.reply(info('Tu n\'as pas de compte.'));
  return interaction.reply(carte(COULEURS.erreur, [
    '### 🗑️ Supprimer ton compte ?',
    `Tu perdras **${db.persos(id).length}** personnage(s), **${nb(j.crystals)}** ${CRISTAL}, **${nb(j.gold)}** ${OR}, ton pity et ta série de /daily.`,
    sub('C\'est définitif. Tu pourras recommencer avec /start, mais sans retrouver ta progression.'),
    rangee(
      btn(`supprimer:oui:${id}`, 'Oui, tout supprimer', ButtonStyle.Danger, '🗑️'),
      btn(`supprimer:non:${id}`, 'Annuler', ButtonStyle.Secondary),
    ),
  ], { ephemere: true }));
}

export async function bouton(interaction, [action, proprio]) {
  if (interaction.user.id !== proprio) return interaction.reply(info('Ce n\'est pas ton bouton.'));
  if (action === 'non') return interaction.update(carte(COULEURS.neutre, ['Suppression annulée. Ton compte est intact.']));
  if (!db.joueur(proprio)) return interaction.update(carte(COULEURS.neutre, ['Ce compte est déjà supprimé.']));
  db.supprimerCompte(proprio);
  return interaction.update(carte(COULEURS.neutre, ['### 🗑️ Compte supprimé', 'Toute ta progression a été effacée. `/start` pour recommencer.']));
}
