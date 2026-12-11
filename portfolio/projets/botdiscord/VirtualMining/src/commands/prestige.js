import { SlashCommandBuilder, ButtonBuilder, ButtonStyle } from 'discord.js';
import { prestige, peutPrestige, charger as joueur } from '../jeu/moteur.js';
import { PIOCHES, PRESTIGE } from '../jeu/donnees.js';
import { carte, rangee, SEP, sub, info } from '../jeu/ui.js';

export const data = new SlashCommandBuilder()
  .setName('prestige')
  .setDescription('Recommence à zéro contre un bonus permanent');

const pct = (p) => Math.round(PRESTIGE.bonus * p * 100);

export async function execute(interaction) {
  const j = joueur(interaction.user);
  const requise = PIOCHES[PRESTIGE.piocheRequise];
  await interaction.reply(carte(0xffd700, [
    `### 🌟 Prestige ${j.prestige} → ${j.prestige + 1}`,
    `Bonus sur les ventes et les ouvriers : **+${pct(j.prestige)} %** → **+${pct(j.prestige + 1)} %**`,
    SEP,
    '**Tu perds** ton argent, tes pioches, ton sac, tes ouvriers, ton inventaire et tes boosts.',
    '**Tu gardes** ton niveau, ta collection, tes talismans, ta voie et tes talents.',
    SEP,
    sub(peutPrestige(j) ? '⚠️ Cette action est définitive.' : `🔒 Il te faut la ${requise.nom} pour passer prestige.`),
    rangee(new ButtonBuilder().setCustomId(`prestige:confirmer:${interaction.user.id}`)
      .setLabel('Passer prestige').setEmoji('🌟').setStyle(ButtonStyle.Danger).setDisabled(!peutPrestige(j))),
  ], { ephemere: true }));
}

export async function bouton(interaction, [, proprietaire]) {
  if (interaction.user.id !== proprietaire) return interaction.reply(info('Ce n\'est pas ton bouton.'));
  const res = prestige(interaction.user);
  if (res.erreur) return interaction.reply(info(res.erreur));
  await interaction.update(carte(0xffd700, [`### 🌟 Prestige ${res.joueur.prestige} !`, sub('Tout recommence… lance /miner.')]));
  await interaction.followUp(`🌟 **${interaction.user.username}** passe **Prestige ${res.joueur.prestige}** ! Tout recommence… avec +${pct(res.joueur.prestige)} % de gains.`);
}
