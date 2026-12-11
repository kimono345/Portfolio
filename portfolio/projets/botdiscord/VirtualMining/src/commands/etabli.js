import { PIECE } from '../jeu/icones.js';
import { SlashCommandBuilder, ButtonBuilder, ButtonStyle, StringSelectMenuBuilder } from 'discord.js';
import { recettes, fabriquer, boostsActifs, charger as joueur } from '../jeu/moteur.js';
import { verrou, debloque } from '../jeu/deblocage.js';
import { forger, recetteTalisman, chancesForge } from '../jeu/talismans.js';
import { QUALITES, PANOPLIES, TALISMANS, puissance } from '../jeu/equipement.js';
import { COUCHES } from '../jeu/donnees.js';
import { carte, section, rangee, menuNav, entete, note as encadre, ephemere, SEP, sub, abr, info } from '../jeu/ui.js';

export const data = new SlashCommandBuilder()
  .setName('etabli')
  .setDescription('Fabrique des objets de boost et forge des talismans');

/** Liste d'ingrédients : en gras ce qui manque. */
const ingredients = (liste) => liste.map((i) => (i.possede >= i.requis
  ? `${i.emoji} ${i.nom} ×${i.requis}`
  : `${i.emoji} ${i.nom} **${i.possede}/${i.requis}**`)).join(' · ');

const onglets = (user, actif) => rangee(
  new ButtonBuilder().setCustomId(`etabli:onglet:${user.id}:objets`).setLabel('Objets').setEmoji('🧪')
    .setStyle(actif === 'objets' ? ButtonStyle.Primary : ButtonStyle.Secondary).setDisabled(actif === 'objets'),
  new ButtonBuilder().setCustomId(`etabli:onglet:${user.id}:forge`).setLabel('Forge à talismans').setEmoji('📿')
    .setStyle(actif === 'forge' ? ButtonStyle.Primary : ButtonStyle.Secondary).setDisabled(actif === 'forge'),
);

/** Onglet Objets : boosts temporaires fabriqués avec des minerais. */
export function vueObjets(user, note) {
  const j = joueur(user);
  const actifs = boostsActifs(user.id);
  return carte(COUCHES[j.couche].couleur, [
    entete(user.id, '🔨 Établi', 'Bonus temporaires fabriqués avec tes minerais'),
    encadre(note),
    debloque(j, 'talismans') && onglets(user, 'objets'),
    SEP,
    actifs.length && sub(`Actifs : ${actifs.map((b) => `${b.emoji} ${b.nom} (${b.charges} coups)`).join(' · ')}`),
    ...recettes(user.id).map((r) => section(
      `${r.emoji} **${r.nom}** · ${r.effet} · ${r.charges} coups\n${sub(ingredients(r.ingredients))}`,
      new ButtonBuilder().setCustomId(`etabli:fabriquer:${user.id}:${r.id}`).setLabel('Fabriquer')
        .setStyle(r.faisable ? ButtonStyle.Success : ButtonStyle.Secondary).setDisabled(!r.faisable),
    )),
    SEP,
    menuNav(user.id, 'etabli'),
  ]);
}

/** Onglet Forge : les 3 talismans d'une panoplie. */
export function vueForge(user, panoplie = 'prospecteur', note) {
  const j = joueur(user);
  const id = PANOPLIES[panoplie] ? panoplie : 'prospecteur';
  const pan = PANOPLIES[id];
  const chances = chancesForge(j);
  const pctForge = (x) => `${(Math.round(x * 1000) / 10).toLocaleString('fr-FR')} %`;

  return carte(COUCHES[j.couche].couleur, [
    entete(user.id, '🔨 Établi', `Forge à talismans · tu as ${abr(j.argent)} ${PIECE}`),
    encadre(note),
    onglets(user, 'forge'),
    SEP,
    rangee(new StringSelectMenuBuilder().setCustomId(`etabli:panoplie:${user.id}`)
      .addOptions(Object.entries(PANOPLIES).map(([v, p]) => ({ label: `Panoplie ${p.nom}`, description: p.theme, emoji: p.emoji, value: v, default: v === id })))),
    `**${pan.emoji} Panoplie ${pan.nom}**`,
    sub(`${pan.theme} · 2 pièces : ${pan.bonus2.texte} · 3 pièces : ${pan.bonus3.texte}`),
    ...TALISMANS.filter((t) => t.panoplie === id).map((t) => {
      const r = recetteTalisman(j, t.id);
      return section(
        `${t.emoji} **${t.nom}**\n${t.effet(puissance({ rarete: 0, niveau: 0 }))}\n${sub(`${ingredients(r.ingredients)} · ${j.argent >= r.prix ? `${abr(r.prix)} ${PIECE}` : `**${abr(r.prix)} ${PIECE}**`}`)}`,
        new ButtonBuilder().setCustomId(`etabli:forger:${user.id}:${t.id}`).setLabel('Forger').setEmoji('🔥')
          .setStyle(r.faisable ? ButtonStyle.Success : ButtonStyle.Secondary).setDisabled(!r.faisable),
      );
    }),
    SEP,
    sub(`Qualité tirée au hasard : ${QUALITES.map((q, i) => `${q.emoji} ${pctForge(chances[i])}`).join(' · ')} · meilleure avec une meilleure pioche`),
    menuNav(user.id, 'etabli'),
  ]);
}

export async function execute(interaction) {
  const ferme = verrou(joueur(interaction.user), 'etabli');
  if (ferme) return interaction.reply(info(ferme));
  await interaction.reply(ephemere(vueObjets(interaction.user)));
}

export async function bouton(interaction, [action, proprietaire, arg]) {
  const user = interaction.user;
  if (user.id !== proprietaire) return interaction.reply(info('Ouvre ton propre `/etabli` !'));

  switch (action) {
    case 'ouvrir': return interaction.update(vueObjets(user));
    case 'onglet': return interaction.update(arg === 'forge' ? vueForge(user) : vueObjets(user));
    case 'panoplie': return interaction.update(vueForge(user, interaction.values[0]));
    case 'fabriquer': {
      const res = fabriquer(user, arg);
      if (res.erreur) return interaction.reply(info(res.erreur));
      return interaction.update(vueObjets(user, `✅ **${res.recette.emoji} ${res.recette.nom}** fabriqué · +${res.recette.charges} coups`));
    }
    case 'forger': {
      const res = forger(user, arg);
      if (res.erreur) return interaction.reply(info(res.erreur));
      const t = res.talisman;
      const q = QUALITES[t.rarete];
      const note = `🔥 Forgé : **${q.emoji} ${t.def.emoji} ${t.def.nom}** (${q.nom}${q.gemmes ? `, ${q.gemmes} emplacement(s) de gemme` : ''})\n`
        + sub(`${t.def.effet(puissance(t))} · à équiper dans 📿 Talismans`);
      await interaction.update(vueForge(user, t.def.panoplie, note));
      if (t.rarete === QUALITES.length - 1) await interaction.followUp(`🟠 **${user.username}** a forgé un talisman **légendaire** : ${t.def.emoji} **${t.def.nom}** !`);
    }
  }
}
