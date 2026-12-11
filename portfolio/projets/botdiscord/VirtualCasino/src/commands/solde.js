import { SlashCommandBuilder, ButtonStyle } from 'discord.js';
import { joueur, rang } from '../db.js';
import { etatDaily, secours, secoursDispo, SECOURS } from '../jeu/banque.js';
import { carte, section, bouton as btn, COULEURS, SEP, sub, abr, signe, info, ordinal } from '../jeu/ui.js';

export const data = new SlashCommandBuilder()
  .setName('solde')
  .setDescription('Tes jetons et tes statistiques (ou ceux d\'un autre joueur)')
  .addUserOption((o) => o.setName('membre').setDescription('Le joueur (toi par défaut)'));

function vue(lecteur, cible) {
  const j = joueur(cible);
  const moi = lecteur.id === cible.id;
  const d = etatDaily(j);
  const bilan = j.gagne_total - j.perdu_total;

  return carte(COULEURS.tapis, [
    `### 🪙 ${abr(j.jetons)}`,
    sub(`${cible.username} · ${ordinal(rang(j.jetons))} du classement`),
    SEP,
    `🎲 **${abr(j.parties)}** partie${j.parties > 1 ? 's' : ''} · ${abr(j.mise_totale)} 🪙 misés`,
    `📈 Bilan des parties : **${signe(bilan)} 🪙**`,
    `🏆 Plus gros gain : **${abr(j.plus_gros_gain)} 🪙**`,
    SEP,
    `🔥 Série de daily : **${d.serieCassee ? 0 : j.serie}** · ${d.dispo ? '✅ `/daily` disponible !' : `prochain <t:${Math.ceil(d.prochain / 1000)}:R>`}`,
    moi && secoursDispo(j) && section(`🆘 **Aide de secours** · +${SECOURS.montant} 🪙\n${sub('Tu n\'as plus de quoi miser')}`,
      btn(`solde:secours:${lecteur.id}`, 'Réclamer', ButtonStyle.Success)),
  ]);
}

export async function execute(interaction) {
  const cible = interaction.options.getUser('membre') ?? interaction.user;
  if (cible.bot) return interaction.reply(info('Les bots ne jouent pas au casino.'));
  await interaction.reply(vue(interaction.user, cible));
}

export async function bouton(interaction, [action, proprietaire]) {
  if (action !== 'secours') return;
  if (interaction.user.id !== proprietaire) return interaction.reply(info('Ce bouton n\'est pas pour toi.'));
  const r = secours(interaction.user);
  if (r.erreur) return interaction.reply(info(r.erreur));
  await interaction.reply(info(`🆘 +${SECOURS.montant} 🪙 · tu as maintenant **${abr(r.joueur.jetons)} 🪙**. Bonne chance !`));
}
