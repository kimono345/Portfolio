// Éléments d'interface partagés : cartes (composants V2 de Discord), boutons, nombres.
import {
  ContainerBuilder, TextDisplayBuilder, SeparatorBuilder, SeparatorSpacingSize, SectionBuilder,
  ActionRowBuilder, ButtonBuilder, ButtonStyle, MessageFlags,
} from 'discord.js';
import { joueur } from '../db.js';
import { secoursDispo, SECOURS, MISE_MIN } from './banque.js';

export const COULEURS = {
  tapis: 0x1b7a43,   // partie en cours
  gain: 0xf5b301,    // gagné
  perte: 0xc62828,   // perdu
  egalite: 0x78909c, // égalité / remboursé
  jackpot: 0xff00aa,
};

/** Nombre abrégé : 950 · 9 999 · 12,5 k · 3,4 M · 1,2 Md */
export function abr(n) {
  const a = Math.abs(n);
  const f = (x, u) => `${(Math.round(x * 10) / 10).toLocaleString('fr-FR')} ${u}`;
  if (a < 10_000) return Math.round(n).toLocaleString('fr-FR');
  if (a < 1e6) return f(n / 1e3, 'k');
  if (a < 1e9) return f(n / 1e6, 'M');
  return f(n / 1e9, 'Md');
}

/** Montant signé : +1 200 / −300 */
export const signe = (n) => (n > 0 ? `+${abr(n)}` : n < 0 ? `−${abr(-n)}` : '±0');

export const sub = (t) => `-# ${t}`;
export const SEP = { separateur: true };

/** Texte avec un bouton à droite. Sans bouton : simple texte. */
export function section(texte, bouton) {
  if (!bouton) return texte;
  return new SectionBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(texte)).setButtonAccessory(bouton);
}

export const rangee = (...c) => new ActionRowBuilder().addComponents(c.flat().filter(Boolean));

export const bouton = (id, label, style = ButtonStyle.Secondary, emoji) => {
  const b = new ButtonBuilder().setCustomId(id).setLabel(label).setStyle(style);
  return emoji ? b.setEmoji(emoji) : b;
};

/** Message « carte » : barre de couleur + blocs empilés (texte, SEP, section, rangée). */
export function carte(couleur, blocs, { ephemere = false } = {}) {
  const c = new ContainerBuilder().setAccentColor(couleur);
  let texte = [];
  const vider = () => {
    if (texte.length) c.addTextDisplayComponents(new TextDisplayBuilder().setContent(texte.join('\n')));
    texte = [];
  };
  for (const b of blocs) {
    if (b === null || b === undefined || b === false || b === '') continue;
    if (typeof b === 'string') { texte.push(b); continue; }
    vider();
    if (b.separateur) c.addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small));
    else if (b instanceof SectionBuilder) c.addSectionComponents(b);
    else if (b instanceof ActionRowBuilder && b.components.length) c.addActionRowComponents(b);
  }
  vider();
  return { components: [c], flags: MessageFlags.IsComponentsV2 | (ephemere ? MessageFlags.Ephemeral : 0) };
}

/** Message court visible de l'auteur seul. */
export const info = (texte) => ({ content: texte, flags: MessageFlags.Ephemeral });

/**
 * Réponse quand une mise est refusée. Si le joueur est fauché, on lui propose l'aide de secours.
 */
export function refusMise(user, erreur) {
  const j = joueur(user);
  if (!secoursDispo(j)) return info(`❌ ${erreur}${j.jetons < MISE_MIN ? ' Reviens plus tard ou prends ton `/daily`.' : ''}`);
  return carte(COULEURS.perte, [
    `❌ ${erreur}`,
    section(`🆘 **Aide de secours** · +${SECOURS.montant} 🪙\n${sub('Une fois par heure, quand tu n\'as plus rien')}`,
      bouton(`solde:secours:${user.id}`, 'Réclamer', ButtonStyle.Success)),
  ], { ephemere: true });
}

/** Rangée de fin de partie : rejouer la même mise, (boutons en plus), solde actuel. */
export function rangeeRejouer(id, jetons, ...extra) {
  return rangee(
    bouton(id, 'Rejouer', ButtonStyle.Primary, '🔁'),
    ...extra,
    new ButtonBuilder().setCustomId('solde:rien').setLabel(`Solde : ${abr(jetons)} 🪙`).setStyle(ButtonStyle.Secondary).setDisabled(true),
  );
}

/** Rang : 1ᵉʳ, 2ᵉ, 3ᵉ… */
export const ordinal = (r) => (r === 1 ? '1ᵉʳ' : `${r}ᵉ`);
