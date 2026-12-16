// Éléments d'interface partagés : cartes (composants V2 de Discord), boutons, textes des personnages.
import {
  ContainerBuilder, TextDisplayBuilder, SeparatorBuilder, SeparatorSpacingSize, SectionBuilder,
  ActionRowBuilder, ButtonBuilder, ButtonStyle, MessageFlags, AttachmentBuilder, ThumbnailBuilder,
  MediaGalleryBuilder, MediaGalleryItemBuilder,
} from 'discord.js';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { RARETES, ELEMENTS, ROLES, etoilesRarete, txtEveil } from './regles.js';

export const COULEURS = {
  neutre: 0x2c2f33,
  info: 0x8e44ad,
  succes: 0x2ecc71,
  erreur: 0xe74c3c,
};

export const sub = (t) => `-# ${t}`;
export const SEP = { separateur: true };

export const rangee = (...c) => new ActionRowBuilder().addComponents(c.flat().filter(Boolean));

export function bouton(id, label, style = ButtonStyle.Secondary, emoji, desactive = false) {
  const b = new ButtonBuilder().setCustomId(id).setLabel(label).setStyle(style).setDisabled(desactive);
  return emoji ? b.setEmoji(emoji) : b;
}

// ── Portraits animés (images/<id>.gif ; voir scripts/portraits.mjs et scripts/illustrations.mjs)
const IMAGES = path.join(import.meta.dirname, '..', '..', 'images');
/** Nom du fichier du portrait, ou null s'il manque. */
const nomPortrait = (id) => (existsSync(path.join(IMAGES, `${id}.gif`)) ? `${id}.gif` : null);

/** Fichier du portrait à joindre au message (null s'il n'existe pas). */
export function fichierPortrait(id) {
  const nom = nomPortrait(id);
  return nom ? new AttachmentBuilder(path.join(IMAGES, nom), { name: nom }) : null;
}

/** Bloc de texte avec le portrait en vignette à droite (texte seul si l'image manque). */
export function avecPortrait(id, lignes) {
  const texte = [lignes].flat().filter(Boolean).join('\n');
  const nom = nomPortrait(id);
  if (!nom) return texte;
  return new SectionBuilder()
    .addTextDisplayComponents(new TextDisplayBuilder().setContent(texte))
    .setThumbnailAccessory(new ThumbnailBuilder().setURL(`attachment://${nom}`));
}

/** Le personnage a une illustration (npm run illustrations) : portrait affiché en grand. */
export const illustre = (id) => existsSync(path.join(IMAGES, 'cartes', `${id}.png`));

/** Illustration en grand (personnages illustrés) ; null si l'image manque. */
export function grandPortrait(id) {
  const nom = nomPortrait(id);
  return nom ? new MediaGalleryBuilder().addItems(new MediaGalleryItemBuilder().setURL(`attachment://${nom}`)) : null;
}

/**
 * Message « carte » : barre de couleur + blocs empilés (texte, SEP, section, rangée de boutons ou menu).
 * fichiers : pièces jointes (portraits). Les anciennes pièces jointes d'un message modifié sont retirées.
 */
export function carte(couleur, blocs, { ephemere = false, fichiers = [] } = {}) {
  const c = new ContainerBuilder().setAccentColor(couleur);
  let texte = [];
  const vider = () => {
    if (texte.length) c.addTextDisplayComponents(new TextDisplayBuilder().setContent(texte.join('\n')));
    texte = [];
  };
  for (const b of blocs.flat()) {
    if (b === null || b === undefined || b === false || b === '') continue;
    if (typeof b === 'string') { texte.push(b); continue; }
    vider();
    if (b.separateur) c.addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small));
    else if (b instanceof SectionBuilder) c.addSectionComponents(b);
    else if (b instanceof MediaGalleryBuilder) c.addMediaGalleryComponents(b);
    else if (b instanceof ActionRowBuilder && b.components.length) c.addActionRowComponents(b);
  }
  vider();
  return {
    components: [c], flags: MessageFlags.IsComponentsV2 | (ephemere ? MessageFlags.Ephemeral : 0), allowedMentions: { parse: [] },
    files: fichiers.filter(Boolean), attachments: [],
  };
}

/** Message court visible de l'auteur seul. */
export const info = (texte) => ({ content: texte, flags: MessageFlags.Ephemeral });

/** Nombre lisible : 12 500 */
export const nb = (n) => Math.round(n).toLocaleString('fr-FR');

/** Classe et touches secondaires : ⚔️ DPS (+ 💚 Healer) */
export const classes = (p) => `${ROLES[p.role].emoji} ${ROLES[p.role].nom}${p.touches.length ? ` (+ ${p.touches.map((t) => `${ROLES[t].emoji} ${ROLES[t].nom}`).join(', ')})` : ''}`;

/** Étiquettes d'un personnage : 🌟 SSR ★★★★★ · 🔥 Feu · ⚔️ DPS */
export const etiquettes = (p) => `${RARETES[p.rarete].emoji} ${p.rarete} ${etoilesRarete(p.rarete)} · ${ELEMENTS[p.element].emoji} ${ELEMENTS[p.element].nom} · ${classes(p)}`;

/** Ligne courte : 🌟 🔥⚔️ **Valka l'Embrasée** · éveil +1 · niv. 1 */
export const ligneCourte = (p, possede) =>
  `${RARETES[p.rarete].emoji} ${ELEMENTS[p.element].emoji}${ROLES[p.role].emoji} **${p.nom}**${possede ? ` · ${txtEveil(possede.stars)} · niv. ${possede.level}` : ''}`;

export const pause = (ms) => new Promise((r) => setTimeout(r, ms));
