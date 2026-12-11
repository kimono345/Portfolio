import { PIECE } from '../jeu/icones.js';
import { SlashCommandBuilder, ButtonBuilder, ButtonStyle } from 'discord.js';
import { acheter, offres, capacite, revenuOuvriers, heuresCaisse, stats, charger as joueur } from '../jeu/moteur.js';
import { PIOCHES, SACS, COUCHES } from '../jeu/donnees.js';
import { carte, section, menuNav, entete, note as encadre, SEP, sub, abr, info } from '../jeu/ui.js';

export const data = new SlashCommandBuilder()
  .setName('boutique')
  .setDescription('Pioches, sacs et ouvriers');

/** Bouton d'achat : vert si on peut payer, sinon gris avec ce qu'il manque. */
function boutonAchat(user, j, rayon, offre) {
  const b = new ButtonBuilder().setCustomId(`boutique:${rayon}:${user.id}`);
  if (!offre) return b.setLabel('Max').setEmoji('🏆').setStyle(ButtonStyle.Secondary).setDisabled(true);
  const assez = j.argent >= offre.prix;
  return b.setLabel(assez ? `${abr(offre.prix)} 🪙` : `Manque ${abr(offre.prix - j.argent)} 🪙`).setEmoji(assez ? '🛒' : '🔒')
    .setStyle(assez ? ButtonStyle.Success : ButtonStyle.Secondary).setDisabled(!assez);
}

export function vue(user, note) {
  const j = joueur(user);
  const o = offres(j);
  const st = stats(j);
  const p = o.pioche;

  const fourchette = (q) => (q[0] === q[1] ? `${q[0]}` : `${q[0]}–${q[1]}`);

  return carte(COUCHES[j.couche].couleur, [
    entete(user.id, '🏪 Boutique', 'Les achats sont définitifs'),
    encadre(note),
    SEP,
    `### ${PIECE} ${abr(j.argent)}`,
    SEP,
    section(p
      ? `${p.emoji} **${p.nom}**\n${sub(`${COUCHES[p.coucheMax].emoji} jusqu'à ${COUCHES[p.coucheMax].nom} · ${fourchette(p.qte)} par coup · chance +${Math.round(p.chance * 100)} %`)}\n${sub(`Actuelle : ${PIOCHES[j.pioche].nom}`)}`
      : `${PIOCHES[j.pioche].emoji} **${PIOCHES[j.pioche].nom}**\n${sub('Meilleure pioche du jeu')}`, boutonAchat(user, j, 'pioche', p)),
    section(o.sac
      ? `${o.sac.emoji} **${o.sac.nom}**\n${sub(`${capacite(j)} → **${o.sac.capacite}** places`)}`
      : `${SACS[j.sac].emoji} **${SACS[j.sac].nom}**\n${sub('Plus grand sac du jeu')}`, boutonAchat(user, j, 'sac', o.sac)),
    section(`👷 **Ouvrier n°${j.ouvriers + 1}**\n${sub(`+${abr(revenuOuvriers({ ...j, ouvriers: 1 }, st))} ${PIECE}/h, même hors ligne · caisse max ${heuresCaisse(st)} h`)}`,
      boutonAchat(user, j, 'ouvrier', o.ouvrier)),
    SEP,
    menuNav(user.id, 'boutique'),
  ]);
}

export async function execute(interaction) {
  await interaction.reply(vue(interaction.user));
}

export async function bouton(interaction, [action, proprietaire]) {
  if (interaction.user.id !== proprietaire) return interaction.reply(info('Ouvre ta propre `/boutique` !'));
  if (action === 'ouvrir') return interaction.update(vue(interaction.user));

  const res = acheter(interaction.user, action);
  if (res.erreur) return interaction.reply(info(res.erreur));
  let note = `✅ **${res.offre.nom}** acheté !`;
  if (res.nouvelleCouche) note += `\n🔓 Nouvelle couche : **${res.nouvelleCouche.emoji} ${res.nouvelleCouche.nom}** · utilise \`/couche\` pour y descendre.`;
  if (action === 'ouvrier') note += '\nIl se met au travail tout de suite.';
  await interaction.update(vue(interaction.user, note));
}
