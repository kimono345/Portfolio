import { SlashCommandBuilder } from 'discord.js';
import * as db from '../db.js';
import { suivre } from '../jeu/quetes.js';
import { daily } from '../jeu/compte.js';
import { ECO, CRISTAL, OR } from '../jeu/regles.js';
import { carte, sub, info, nb, COULEURS } from '../jeu/ui.js';

export const data = new SlashCommandBuilder()
  .setName('daily')
  .setDescription('Récompense quotidienne (remise à zéro à minuit)');

export async function execute(interaction) {
  const id = interaction.user.id;
  if (!db.joueur(id)) return interaction.reply(info('Crée d\'abord ton compte avec `/start`.'));
  const r = daily(id);
  if (r.erreur) return interaction.reply(info(`⏳ Déjà récupéré aujourd'hui. Prochain /daily <t:${Math.floor(r.prochain / 1000)}:R>.`));
  await interaction.reply(carte(COULEURS.succes, [
    '### 🎁 Récompense du jour',
    `+**${nb(r.cristaux)}** ${CRISTAL} Cristaux · +**${nb(r.or)}** ${OR} Or`,
    `🔥 Série : **${r.serie}** jour(s)${r.bonusSerie ? ` (+${r.bonusSerie} ${CRISTAL})` : ''}`,
    r.debutant ? sub(`Bonus des ${ECO.joursBonus} premiers jours : récompense doublée`) : null,
    sub(`Solde : ${nb(r.joueur.crystals)} ${CRISTAL} · ${nb(r.joueur.gold)} ${OR} · de quoi faire ${Math.floor(r.joueur.crystals / ECO.prixInvocation)} invocation(s)`),
  ]));
  return suivre(interaction, id, [['daily', 1]]);
}
