import { SlashCommandBuilder, StringSelectMenuBuilder, ButtonStyle, AttachmentBuilder, MediaGalleryBuilder, MediaGalleryItemBuilder } from 'discord.js';
import * as db from '../db.js';
import { personnage } from '../jeu/personnages.js';
import { RARETES, ELEMENTS, ROLES, txtEveil } from '../jeu/regles.js';
import { slotsDe, placer, equipeAuto, puissance } from '../jeu/equipe.js';
import { statsDe } from '../jeu/battle.js';
import { imageEquipe } from '../jeu/image-equipe.js';
import { carte, classes, sub, SEP, rangee, bouton as btn, info, nb, COULEURS } from '../jeu/ui.js';

export const data = new SlashCommandBuilder()
  .setName('equipe')
  .setDescription('Composer ton équipe de 4 personnages');

const PLACES = ['Place 1', 'Place 2', 'Place 3', 'Place 4'];

function lignePerso(r) {
  if (!r) return '*vide*';
  const p = personnage(r.character_id);
  const s = statsDe({ def: p, level: r.level, stars: r.stars });
  return `${RARETES[p.rarete].emoji} ${ELEMENTS[p.element].emoji}${ROLES[p.role].emoji} **${p.nom}** · ${txtEveil(r.stars)} · niv. ${r.level}\n`
    + sub(`❤️ ${nb(s.pv)} · ⚔️ ${s.atk} · 🛡️ ${s.def} · 💨 ${s.vit} · 🎯 ${s.crit} %`);
}

/** Image des 4 cartes : { bloc, fichier }, ou null si elle n'a pas pu être faite (l'équipe s'affiche alors en texte). */
function illustration(rows, choisie) {
  try {
    const fichier = new AttachmentBuilder(imageEquipe(rows, choisie), { name: 'equipe.png' });
    return { fichier, bloc: new MediaGalleryBuilder().addItems(new MediaGalleryItemBuilder().setURL('attachment://equipe.png')) };
  } catch (err) { console.error('Image de l\'équipe :', err); return null; }
}

/** Personnage de la place choisie : ses capacités, pour décider sans ouvrir sa fiche. */
function detail(r) {
  if (!r) return '*Place vide : choisis un personnage dans le menu.*';
  const p = personnage(r.character_id);
  return [
    `${ELEMENTS[p.element].emoji} **${p.nom}** · ${classes(p)} · ${txtEveil(r.stars)} · niv. ${r.level}`,
    sub(`⚔️ **Attaque de base** : ${p.basique}`),
    sub(`⚡ **${p.active.nom}** : ${p.active.texte}`),
    sub(`🔸 **${p.passive.nom}** : ${p.passive.texte}`),
  ];
}

/** choisie : place (0 à 3) que le menu remplit. Un seul menu : avec 4 menus de 25 choix, Discord refuse le message (trop lourd). */
function ecran(userId, nom, choisie = 0) {
  const slots = slotsDe(userId);
  const rows = slots.map((id) => (id ? db.persoParId(id) : null));
  // Discord limite un menu à 25 choix : l'équipe actuelle d'abord, puis les plus puissants.
  const tries = db.persos(userId).sort((a, b) => puissance(b) - puissance(a));
  const possedes = [...tries.filter((r) => slots.includes(r.id)), ...tries.filter((r) => !slots.includes(r.id))].slice(0, 25)
    .sort((a, b) => puissance(b) - puissance(a));
  const total = rows.filter(Boolean).reduce((a, r) => a + puissance(r), 0);
  const menu = (i) => rangee(new StringSelectMenuBuilder()
    .setCustomId(`equipe:slot:${userId}:${i}`)
    .setPlaceholder(`${PLACES[i]} : choisir…`)
    .addOptions(possedes.map((r) => {
      const p = personnage(r.character_id);
      const ou = slots.indexOf(r.id);
      return {
        label: `${p.nom} · ${txtEveil(r.stars)}`.slice(0, 100), value: String(r.id), emoji: ELEMENTS[p.element].emojiMenu, default: ou === i,
        description: `${p.rarete} · ${ROLES[p.role].nom} · puissance ${nb(puissance(r))}${ou >= 0 && ou !== i ? ` · déjà ${PLACES[ou].toLowerCase()}` : ''}`,
      };
    })));
  const image = illustration(rows, choisie);
  return carte(COULEURS.info, [
    `### ⚔️ Équipe de ${nom}`,
    sub(`Puissance totale : ${nb(total)}`),
    image ? image.bloc : [
      SEP,
      `${PLACES[0]} · ${lignePerso(rows[0])}`,
      `${PLACES[1]} · ${lignePerso(rows[1])}`,
      `${PLACES[2]} · ${lignePerso(rows[2])}`,
      `${PLACES[3]} · ${lignePerso(rows[3])}`,
      SEP,
    ],
    detail(rows[choisie]),
    rangee(PLACES.map((x, i) => btn(`equipe:place:${userId}:${i}`, x, i === choisie ? ButtonStyle.Success : ButtonStyle.Secondary))),
    menu(choisie),
    rangee(btn(`equipe:auto:${userId}`, 'Équipe automatique', ButtonStyle.Primary, '✨'), ...(rows[choisie] && rows.filter(Boolean).length > 1 ? [btn(`equipe:vider:${userId}:${choisie}`, 'Vider la place', ButtonStyle.Secondary)] : [])),
  ], { fichiers: [image?.fichier] });
}

export async function execute(interaction) {
  const id = interaction.user.id;
  if (!db.joueur(id)) return interaction.reply(info('Crée d\'abord ton compte avec `/start`.'));
  if (!db.persos(id).length) return interaction.reply(info('Tu n\'as encore aucun personnage : `/invoquer`.'));
  return interaction.reply(ecran(id, interaction.user.displayName));
}

export async function bouton(interaction, [action, proprio, slot]) {
  if (interaction.user.id !== proprio) return interaction.reply(info('Ce n\'est pas ton équipe : lance `/equipe`.'));
  if (action === 'auto') db.majEquipe(proprio, equipeAuto(proprio));
  if (action === 'vider' && PLACES[slot]) { const slots = slotsDe(proprio); if (slots.filter(Boolean).length > 1) db.majEquipe(proprio, slots.map((x, i) => (i === Number(slot) ? null : x))); } // un héros peut partir seul (Ombo)
  if (action === 'slot') {
    const r = db.persoParId(Number(interaction.values[0]));
    if (!r || r.user_id !== proprio) return interaction.reply(info('Ce personnage n\'est pas à toi.'));
    placer(proprio, Number(slot), r.id);
  }
  return interaction.update(ecran(proprio, interaction.user.displayName, PLACES[slot] ? Number(slot) : 0));
}
