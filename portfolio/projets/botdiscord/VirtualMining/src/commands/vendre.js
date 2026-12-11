import { PIECE } from '../jeu/icones.js';
import { SlashCommandBuilder, MessageFlags } from 'discord.js';
import { sac, vendre, vendreTout, prixMarchand, charger } from '../jeu/moteur.js';

const TOUT = '__tout__';
import { abr } from '../jeu/ui.js';

export const data = new SlashCommandBuilder()
  .setName('vendre')
  .setDescription('Vends tes minerais au marchand des profondeurs (avec commission, sans remonter)')
  .addStringOption((o) => o.setName('minerai').setDescription('Le minerai à vendre (ou tout)').setRequired(true).setAutocomplete(true))
  .addIntegerOption((o) => o.setName('quantite').setDescription('Combien ? (tout par défaut)').setMinValue(1));

export async function autocomplete(interaction) {
  const texte = interaction.options.getFocused().toLowerCase();
  const j = charger(interaction.user);
  const items = sac(interaction.user.id)
    .filter((m) => m.nom.toLowerCase().includes(texte))
    .map((m) => ({ name: `${m.nom} ×${m.qte} (${abr(prixMarchand(j, m.prix * m.qte))} 🪙)`, value: m.id }));
  await interaction.respond([{ name: '🤝 Tout vendre au marchand (sauf les 🔒 gardés)', value: TOUT }, ...items].slice(0, 25));
}

export async function execute(interaction) {
  const choix = interaction.options.getString('minerai');
  if (choix === TOUT) {
    const { gain, nb, argent } = vendreTout(interaction.user);
    if (!nb) return interaction.reply({ content: 'Rien à vendre (sac vide ou tout est gardé 🔒).', flags: MessageFlags.Ephemeral });
    return interaction.reply(`🤝 Le marchand t'achète **${abr(nb)}** minerais pour **${abr(gain)} ${PIECE}**. Porte-monnaie : **${abr(argent)} ${PIECE}**`);
  }
  const res = vendre(interaction.user, choix, interaction.options.getInteger('quantite'));
  if (res.erreur) return interaction.reply({ content: res.erreur, flags: MessageFlags.Ephemeral });
  await interaction.reply(`🤝 Le marchand t'achète **${abr(res.qte)} ${res.minerai.emoji} ${res.minerai.nom}** pour **${abr(res.gain)} ${PIECE}**. Porte-monnaie : **${abr(res.argent)} ${PIECE}**`);
}
