import { SlashCommandBuilder } from 'discord.js';
import { daily, DAILY } from '../jeu/banque.js';
import { carte, COULEURS, SEP, sub, abr, info } from '../jeu/ui.js';

export const data = new SlashCommandBuilder()
  .setName('daily')
  .setDescription('Récupère tes jetons du jour (bonus si tu reviens chaque jour)');

/** Série en pastilles : 🟩🟩🟩⬜⬜⬜⬜ */
const pastilles = (serie) => '🟩'.repeat(Math.min(serie, DAILY.serieMax)) + '⬜'.repeat(Math.max(0, DAILY.serieMax - serie));

export async function execute(interaction) {
  const r = daily(interaction.user);
  if (r.erreur) return interaction.reply(info(`⏳ Ton prochain daily sera prêt <t:${Math.ceil(r.prochain / 1000)}:R>.`));

  const max = r.serie >= DAILY.serieMax;
  await interaction.reply(carte(COULEURS.gain, [
    `### 🎁 +${abr(r.montant)} 🪙`,
    `🔥 **Série : ${r.serie} jour${r.serie > 1 ? 's' : ''}** ${pastilles(r.serie)}`,
    r.serieCassee && sub('Ta série précédente s\'est arrêtée : il faut revenir dans les 48 h.'),
    sub(max ? 'Bonus maximum atteint, garde ta série !' : `Demain : ${abr(r.montant + DAILY.parJour)} 🪙 si tu reviens`),
    SEP,
    `Solde : **${abr(r.joueur.jetons)} 🪙** · prochain daily <t:${Math.ceil((Date.now() + DAILY.attenteMs) / 1000)}:R>`,
  ]));
}
