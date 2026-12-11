import { PIECE } from '../jeu/icones.js';
import { SlashCommandBuilder, ButtonBuilder, ButtonStyle, StringSelectMenuBuilder } from 'discord.js';
import {
  sac, capacite, prixMarchand, dureeRemontee, enVoyage, barre, gardes, aVendre, choisirGardes, vendre, charger as joueur,
} from '../jeu/moteur.js';
import { RARETES, COUCHES } from '../jeu/donnees.js';
import { carte, rangee, menuNav, entete, note as encadre, SEP, sub, abr, info } from '../jeu/ui.js';

export const data = new SlashCommandBuilder()
  .setName('inventaire')
  .setDescription('Affiche les minerais que tu transportes');

export function vue(user, note) {
  const j = joueur(user);
  const items = sac(user.id);
  const g = gardes(j);
  const vendables = aVendre(j);
  const nb = items.reduce((s, m) => s + m.qte, 0);
  const total = vendables.reduce((s, m) => s + m.prix * m.qte, 0);
  const marchand = vendables.reduce((s, m) => s + prixMarchand(j, m.prix * m.qte), 0);
  const voyage = !!enVoyage(j);
  const cap = capacite(j);

  const blocs = [entete(user.id, '🎒 Inventaire', `${barre(nb / cap)} ${nb} / ${cap} places`), encadre(note)];
  if (!items.length) {
    blocs.push(SEP, sub('Ton sac est vide. Va miner !'), menuNav(user.id, 'inventaire'));
    return carte(COUCHES[j.couche].couleur, blocs);
  }

  blocs.push(SEP, `💰 **${abr(total)} ${PIECE}** à vendre`, sub(`en remontant · ${abr(marchand)} ${PIECE} au marchand${g.size ? ' · les 🔒 ne sont pas vendus' : ''}`));
  for (const [c, couche] of COUCHES.entries()) {
    // Du plus précieux au moins précieux
    const ici = items.filter((m) => m.couche === c).sort((a, b) => b.prix * b.qte - a.prix * a.qte);
    if (!ici.length) continue;
    blocs.push(SEP, sub(`${couche.emoji} ${couche.nom.toUpperCase()}`),
      ...ici.map((m) => `${RARETES[m.rarete].emoji} ${m.emoji} **${m.nom}** ×${m.qte} · ${abr(m.prix * m.qte)} ${PIECE}${g.has(m.id) ? ' · 🔒' : ''}`));
  }

  // Les 25 minerais les plus précieux (limite des menus Discord)
  const choix = [...items].sort((a, b) => b.prix * b.qte - a.prix * a.qte).slice(0, 25);
  blocs.push(SEP,
    rangee(new StringSelectMenuBuilder().setCustomId(`inventaire:garder:${user.id}`)
      .setPlaceholder('🔒 Garder pour l\'établi (pas vendus)…')
      .setMinValues(0).setMaxValues(choix.length)
      .addOptions(choix.map((m) => ({
        label: `${m.nom} ×${m.qte}`, value: m.id, emoji: m.emoji, default: g.has(m.id),
        description: g.has(m.id) ? 'Gardé · décoche pour le vendre à nouveau' : 'Coche pour le garder',
      })))),
    rangee(new StringSelectMenuBuilder().setCustomId(`inventaire:vendre:${user.id}`)
      .setPlaceholder('🤝 Vendre un seul minerai au marchand…').setDisabled(voyage)
      .addOptions(choix.map((m) => ({
        label: `${m.nom} ×${m.qte}`, value: m.id, emoji: m.emoji,
        description: `${abr(prixMarchand(j, m.prix * m.qte))} 🪙${g.has(m.id) ? ' · 🔒 gardé' : ''}`,
      })))),
    rangee(
      new ButtonBuilder().setCustomId(`miner:remonter:${user.id}`).setLabel(`Remonter vendre · ${dureeRemontee(j)} s`).setEmoji('🛗')
        .setStyle(ButtonStyle.Success).setDisabled(voyage || !total),
      new ButtonBuilder().setCustomId(`miner:vendre:${user.id}`).setLabel(`Marchand · ${abr(marchand)} 🪙`).setEmoji('🤝')
        .setStyle(ButtonStyle.Secondary).setDisabled(voyage || !total),
    ),
    menuNav(user.id, 'inventaire'));
  return carte(COUCHES[j.couche].couleur, blocs);
}

export async function execute(interaction) {
  await interaction.reply(vue(interaction.user));
}

export async function bouton(interaction, [action, proprietaire]) {
  const user = interaction.user;
  if (user.id !== proprietaire) return interaction.reply(info('Ce n\'est pas ton sac !'));

  if (action === 'garder') {
    const j = choisirGardes(user, interaction.values);
    const n = gardes(j).size;
    return interaction.update(vue(user, n ? `🔒 ${n} minerai${n > 1 ? 's' : ''} gardé${n > 1 ? 's' : ''} · ils ne partiront plus à la vente` : '🔓 Plus rien n\'est gardé'));
  }
  if (action === 'vendre') {
    if (enVoyage(joueur(user))) return interaction.reply(info('Tu es en pleine remontée.'));
    const res = vendre(user, interaction.values[0]);
    if (res.erreur) return interaction.reply(info(res.erreur));
    return interaction.update(vue(user, `🤝 ${res.qte} ${res.minerai.emoji} ${res.minerai.nom} vendu${res.qte > 1 ? 's' : ''} · +${abr(res.gain)} ${PIECE}`));
  }
  await interaction.update(vue(user));
}
