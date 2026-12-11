// Éléments d'interface partagés : cartes (composants V2 de Discord), boutons, barres.
import {
  ContainerBuilder, TextDisplayBuilder, SeparatorBuilder, SeparatorSpacingSize, SectionBuilder,
  ActionRowBuilder, ButtonBuilder, ButtonStyle, MessageFlags,
} from 'discord.js';
import { STATS, REGLES, pvMaxDe, manaMaxDe } from './moteur.js';
import { attaque, competence, talent } from './catalogue.js';
import { ultime, ultimeParDefaut } from './ultimes.js';

export const COULEURS = {
  arene: 0xc0392b,    // duel en cours
  build: 0x3d7ae0,    // création du personnage
  victoire: 0xf5b301,
  neutre: 0x78909c,
  info: 0x8e44ad,
};

export const sub = (t) => `-# ${t}`;
export const SEP = { separateur: true };

/** Barre de progression : ▰▰▰▱▱ */
export function barre(v, max, n = 10) {
  const plein = max > 0 ? Math.round((Math.max(0, v) / max) * n) : 0;
  return '▰'.repeat(Math.min(n, plein)) + '▱'.repeat(Math.max(0, n - plein));
}

/** Texte avec un bouton à droite. Sans bouton : simple texte. */
export function section(texte, bouton) {
  if (!bouton) return texte;
  return new SectionBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(texte)).setButtonAccessory(bouton);
}

export const rangee = (...c) => new ActionRowBuilder().addComponents(c.flat().filter(Boolean));

export function bouton(id, label, style = ButtonStyle.Secondary, emoji, desactive = false) {
  const b = new ButtonBuilder().setCustomId(id).setLabel(label).setStyle(style).setDisabled(desactive);
  return emoji ? b.setEmoji(emoji) : b;
}

/** Message « carte » : barre de couleur + blocs empilés (texte, SEP, section, rangée de boutons ou menu). */
export function carte(couleur, blocs, { ephemere = false } = {}) {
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
    else if (b instanceof ActionRowBuilder && b.components.length) c.addActionRowComponents(b);
  }
  vider();
  return { components: [c], flags: MessageFlags.IsComponentsV2 | (ephemere ? MessageFlags.Ephemeral : 0), allowedMentions: { parse: [] } };
}

/** Message court visible de l'auteur seul. */
export const info = (texte) => ({ content: texte, flags: MessageFlags.Ephemeral });

/** Nombre en français : 1,5 */
export const fr = (n) => (Math.round(n * 10) / 10).toLocaleString('fr-FR');

/** Coût lisible d'une compétence. */
export function coutTexte(item) {
  if (item.ultime) return `ultime ${{ rapide: '⚡ rapide', normal: '🔸 normal', lent: '🔶 lent' }[item.vitesse] ?? ''}`;
  const prix = item.coutPV ? `${Math.round(item.coutPV * 100)} % PV` : item.cout ? `${item.cout} Mana` : 'gratuit';
  return item.recharge ? `${prix} · ⏳${item.recharge}` : prix;
}

/** Ligne des stats : FOR 10 · INT 0 · … */
export const statsTexte = (stats) => STATS.map((s) => `${s.abr} **${stats[s.id]}**`).join(' · ');

/** Valeurs dérivées des stats : PV, Mana, vitesse d'attaque, réduction, Ténacité. */
export function derivees(stats) {
  const pct = (x) => `${fr(x * 100)} %`;
  return [
    `❤️ **${pvMaxDe(stats)}** PV`,
    `🔷 **${manaMaxDe(stats)}** Mana`,
    `⏩ ${pct(stats.agi * REGLES.vaParAgi)} vitesse d'attaque`,
    `🪨 -${pct(stats.rob * REGLES.reducParRob)} phys. · ${pct(Math.min(REGLES.tenaMax, stats.rob * REGLES.tenaParRob))} Ténacité`,
    `🔷 -${pct(stats.esp * REGLES.reducParEsp)} magiques`,
  ].join(' · ');
}

/** Le kit d'un personnage, élément par élément (pour /profil et /build). */
export function kitTexte(p) {
  const ligne = (titre, item, extra = '') => item
    ? `**${titre}** · ${item.emoji} ${item.nom}${extra}\n${sub(item.texte)}`
    : `**${titre}** · *à choisir*`;
  const comps = p.comps.map(competence);
  return [
    ligne('Attaque', attaque(p.attaque)),
    ...[0, 1].map((i) => ligne(`Compétence ${i + 1}`, comps[i], comps[i] ? ` · ${coutTexte(comps[i])}` : '')),
    ligne('Talent', talent(p.talent)),
    ligne('Ultime', ultime(p.ultime) ?? ultime(ultimeParDefaut(p.stats ?? {}))),
  ].join('\n');
}

// ─── Texte en couleurs (bloc ```ansi de Discord : couleurs sur PC, texte simple sur téléphone) ──

const ESC = '\u001b[';
export const TEINTES = {
  deg: '1;31',      // rouge : dégâts
  soin: '1;32',     // vert : soins
  bouclier: '1;34', // bleu : boucliers
  mana: '1;36',     // cyan : Mana
  effet: '0;33',    // jaune : étourdissements, résistances…
  info: null,       // couleur normale du texte : détails (le gris de Discord est illisible sur fond sombre)
  nom: '1;37',      // blanc gras : noms
  bonus: '0;36',    // cyan : effets positifs
};
export const teinte = (k, t) => (TEINTES[k] ? `${ESC}${TEINTES[k]}m${t}${ESC}0m` : t);
export const blocAnsi = (lignes) => `\`\`\`ansi\n${lignes.join('\n').replaceAll('`', "'")}\n\`\`\``;

// Largeur affichée dans un bloc de code : un emoji prend environ 2 caractères.
const graphemes = new Intl.Segmenter('fr', { granularity: 'grapheme' });
export function largeur(t) {
  let n = 0;
  for (const { segment } of graphemes.segment(t)) n += /\p{Extended_Pictographic}/u.test(segment) ? 2 : 1;
  return n;
}
export function caler(t, w) {
  if (largeur(t) <= w) return t + ' '.repeat(w - largeur(t));
  let out = '';
  for (const { segment } of graphemes.segment(t)) { if (largeur(out + segment) > w - 1) break; out += segment; }
  return `${out}…${' '.repeat(Math.max(0, w - 1 - largeur(out)))}`;
}

/** Couleur d'une barre de PV selon ce qu'il reste : vert, jaune, rouge. */
export const teintePV = (pv, max) => (pv > max / 2 ? '1;32' : pv > max / 4 ? '1;33' : '1;31');
export const barreTeinte = (v, max, code, n = 10) => `${ESC}${code}m${barre(v, max, n)}${ESC}0m`;

/**
 * Barre fine en trait (━ plein, ╸ demi, ─ vide), précise à la demi-case. Dans l'ordre : la valeur (couleur `code`),
 * le bouclier en blanc, puis ce qui vient d'être perdu ce tour en rouge. Si PV + bouclier dépassent le max,
 * la barre est mise à l'échelle pour tout montrer.
 */
export function barreFine(v, max, code, { n = 20, perdu = 0, bouclier = 0 } = {}) {
  const total = n * 2;
  const echelle = Math.max(max, v + bouclier);
  const niveau = (x) => (echelle > 0 ? Math.max(0, Math.min(total, Math.round((x / echelle) * total))) : 0);
  const p = v > 0 ? Math.max(1, niveau(v)) : 0;
  const b = bouclier > 0 ? Math.max(1, niveau(v + bouclier) - p) : 0;
  const r = perdu > 0 ? Math.max(1, niveau(v + bouclier + perdu) - p - b) : 0;
  const moities = [...Array(p).fill(code), ...Array(b).fill('1;37'), ...Array(r).fill('0;31')].slice(0, total);
  let out = '', avant = null;
  for (let k = 0; k < n; k++) {
    const g = moities[2 * k], d = moities[2 * k + 1], c = g ?? '0;30';
    if (c !== avant) { out += `${ESC}${c}m`; avant = c; } // on ne change de couleur que si besoin
    out += !g ? '─' : d ? '━' : '╸';
  }
  return `${out}${ESC}0m`;
}
