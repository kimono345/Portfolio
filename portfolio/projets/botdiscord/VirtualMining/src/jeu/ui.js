// Éléments d'interface partagés : cartes (composants V2 de Discord), navigation, nombres.
import {
  ContainerBuilder, TextDisplayBuilder, SeparatorBuilder, SeparatorSpacingSize, SectionBuilder, ThumbnailBuilder,
  ActionRowBuilder, ButtonBuilder, ButtonStyle, StringSelectMenuBuilder, MessageFlags,
} from 'discord.js';
import { joueurExiste } from '../db.js';
import { debloque } from './deblocage.js';

/** Nombre abrégé : 950 · 9 999 · 12,5 k · 3,4 M · 1,2 Md */
export function abr(n) {
  const a = Math.abs(n);
  const f = (x, u) => `${(Math.round(x * 10) / 10).toLocaleString('fr-FR')} ${u}`;
  if (a < 10_000) return Math.round(n).toLocaleString('fr-FR');
  if (a < 1e6) return f(n / 1e3, 'k');
  if (a < 1e9) return f(n / 1e6, 'M');
  return f(n / 1e9, 'Md');
}

/** Petit texte gris. */
export const sub = (t) => `-# ${t}`;

/** Séparateur entre deux blocs d'une carte. */
export const SEP = { separateur: true };
export const ESPACE = { separateur: true, invisible: true };

/** Ligne de texte avec un bouton (ou une vignette) à droite. Sans accessoire : simple texte. */
export function section(texte, accessoire) {
  if (!accessoire) return texte;
  const s = new SectionBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(texte));
  if (accessoire instanceof ButtonBuilder) s.setButtonAccessory(accessoire);
  else s.setThumbnailAccessory(new ThumbnailBuilder().setURL(accessoire));
  return s;
}

/**
 * En-tête commun à tous les écrans : grand titre, sous-titre gris, et un bouton « Mine » à droite pour revenir.
 * Passer userId = null pour ne pas mettre de bouton.
 */
export function entete(userId, titre, sousTitre) {
  const texte = [`### ${titre}`, sousTitre && sub(sousTitre)].filter(Boolean).join('\n');
  return section(texte, userId && new ButtonBuilder().setCustomId(`miner:retour:${userId}`).setLabel('Mine').setEmoji('⛏️').setStyle(ButtonStyle.Secondary));
}

/** Message de retour après une action (achat, forge…), mis en évidence. */
export const note = (t) => (t ? t.split('\n').map((l) => `> ${l}`).join('\n') : null);

/** Rangée de boutons ou un menu. */
export const rangee = (...composants) => new ActionRowBuilder().addComponents(composants.flat().filter(Boolean));

/**
 * Construit un message « carte » : une barre de couleur + des blocs empilés.
 * Blocs acceptés : texte (string), SEP / ESPACE, section(), rangee(). Les valeurs vides sont ignorées.
 */
export function carte(couleur, blocs, { ephemere = false } = {}) {
  const c = new ContainerBuilder().setAccentColor(couleur);
  let texte = [];
  const viderTexte = () => {
    if (texte.length) c.addTextDisplayComponents(new TextDisplayBuilder().setContent(texte.join('\n')));
    texte = [];
  };
  for (const b of blocs) {
    if (b === null || b === undefined || b === false || b === '') continue;
    if (typeof b === 'string') { texte.push(b); continue; }
    viderTexte();
    if (b.separateur) c.addSeparatorComponents(new SeparatorBuilder().setDivider(!b.invisible).setSpacing(SeparatorSpacingSize.Small));
    else if (b instanceof SectionBuilder) c.addSectionComponents(b);
    else if (b instanceof ActionRowBuilder) { if (b.components.length) c.addActionRowComponents(b); }
  }
  viderTexte();
  return { components: [c], flags: MessageFlags.IsComponentsV2 | (ephemere ? MessageFlags.Ephemeral : 0) };
}

/** Rend un message visible de l'auteur seul. */
export const ephemere = (msg) => ({ ...msg, flags: msg.flags | MessageFlags.Ephemeral });

/** Message court d'erreur / d'info (visible de l'auteur seul). */
export const info = (texte) => ({ content: texte, flags: MessageFlags.Ephemeral });

// ─── Navigation entre les écrans ────────────────────────────────────────────

export const ECRANS = [
  ['mine', 'Mine', '⛏️', 'Miner, vendre, collecter'],
  ['inventaire', 'Inventaire', '🎒', 'Ce que contient ton sac'],
  ['boutique', 'Boutique', '🏪', 'Pioches, sacs et ouvriers'],
  ['etabli', 'Établi', '🔨', 'Objets de boost et forge à talismans'],
  ['talismans', 'Talismans', '📿', 'Équiper, sertir, améliorer'],
  ['talents', 'Talents', '🌳', 'Ta voie et tes points de talent'],
  ['profil', 'Profil', '👤', 'Tes statistiques'],
  ['collection', 'Collection', '📖', 'Les minerais découverts'],
];

/** Menu déroulant pour passer d'un écran à l'autre dans le même message (seulement les écrans débloqués). */
export function menuNav(userId, actuel) {
  const ici = ECRANS.find(([id]) => id === actuel);
  const j = joueurExiste(userId);
  return rangee(new StringSelectMenuBuilder().setCustomId(`miner:nav:${userId}`)
    .setPlaceholder(ici ? `${ici[2]} ${ici[1]} · aller ailleurs…` : '📂 Menu')
    .addOptions(ECRANS.filter(([id]) => id !== actuel && debloque(j, id)).map(([value, label, emoji, description]) => ({ value, label, emoji, description }))));
}
