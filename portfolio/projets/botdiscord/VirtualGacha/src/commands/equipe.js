import { SlashCommandBuilder, StringSelectMenuBuilder, ButtonStyle } from 'discord.js';
import * as db from '../db.js';
import { personnage } from '../jeu/personnages.js';
import { RARETES, ELEMENTS, ROLES, etoiles } from '../jeu/regles.js';
import { slotsDe, placer, equipeAuto, puissance } from '../jeu/equipe.js';
import { statsDe } from '../jeu/battle.js';
import { carte, sub, SEP, rangee, bouton as btn, info, nb, COULEURS } from '../jeu/ui.js';

export const data = new SlashCommandBuilder()
  .setName('equipe')
  .setDescription('Composer ton équipe de 4 et choisir le placement');

const PLACES = ['🛡️ Avant gauche', '🛡️ Avant droit', '🏹 Arrière gauche', '🏹 Arrière droit'];

function lignePerso(r) {
  if (!r) return '*vide*';
  const p = personnage(r.character_id);
  const s = statsDe({ def: p, level: r.level, stars: r.stars });
  return `${RARETES[p.rarete].emoji} ${ELEMENTS[p.element].emoji}${ROLES[p.role].emoji} **${p.nom}** · ${etoiles(r.stars)} · niv. ${r.level}\n`
    + sub(`❤️ ${nb(s.pv)} · ⚔️ ${s.atk} · 🛡️ ${s.def} · 💨 ${s.vit} · 🎯 ${s.crit} %`);
}

function ecran(userId, nom) {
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
        label: `${p.nom} ${'★'.repeat(r.stars)}`.slice(0, 100), value: String(r.id), emoji: ELEMENTS[p.element].emojiMenu, default: ou === i,
        description: `${p.rarete} · ${ROLES[p.role].nom} · puissance ${nb(puissance(r))}${ou >= 0 && ou !== i ? ` · déjà ${PLACES[ou].slice(3).toLowerCase()}` : ''}`,
      };
    })));
  return carte(COULEURS.info, [
    `### ⚔️ Équipe de ${nom}`,
    sub(`Puissance totale : ${nb(total)} · les ennemis frappent la première ligne tant qu'elle tient debout`),
    SEP,
    '**Première ligne**',
    `${PLACES[0]} · ${lignePerso(rows[0])}`,
    `${PLACES[1]} · ${lignePerso(rows[1])}`,
    '**Seconde ligne**',
    `${PLACES[2]} · ${lignePerso(rows[2])}`,
    `${PLACES[3]} · ${lignePerso(rows[3])}`,
    SEP,
    [0, 1, 2, 3].map(menu),
    rangee(btn(`equipe:auto:${userId}`, 'Équipe automatique', ButtonStyle.Primary, '✨')),
  ]);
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
  if (action === 'slot') {
    const r = db.persoParId(Number(interaction.values[0]));
    if (!r || r.user_id !== proprio) return interaction.reply(info('Ce personnage n\'est pas à toi.'));
    placer(proprio, Number(slot), r.id);
  }
  return interaction.update(ecran(proprio, interaction.user.displayName));
}
