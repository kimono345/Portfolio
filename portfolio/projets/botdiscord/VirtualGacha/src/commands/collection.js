import { SlashCommandBuilder, StringSelectMenuBuilder, ButtonStyle, AttachmentBuilder, MediaGalleryBuilder, MediaGalleryItemBuilder } from 'discord.js';
import * as db from '../db.js';
import { PERSONNAGES, personnage } from '../jeu/personnages.js';
import { RARETES, ELEMENTS, ROLES, ORDRE_RARETES } from '../jeu/regles.js';
import { carte, sub, SEP, rangee, bouton as btn, info, ligneCourte, COULEURS } from '../jeu/ui.js';
import { fiche } from '../jeu/fiche.js';
import { plancheCollection } from '../jeu/planche.js';

export const data = new SlashCommandBuilder()
  .setName('collection')
  .setDescription('Tes personnages, avec filtres par rareté, élément et rôle');

const PAR_PAGE = 10;
const TOUS = 'tous';

/** État encodé dans les customId : proprio, rareté, élément, rôle, page, vue (p = possédés, par défaut ; t = tous les personnages). */
const etat = (e) => `${e.u}:${e.r}:${e.e}:${e.o}:${e.p}:${e.v}`;
const lire = ([u, r = TOUS, el = TOUS, o = TOUS, p = '0', v = 'p']) => ({ u, r, e: el, o, p: Number(p), v });

/** Image de la page : cartes comme au x10 (pas encore obtenus : dans l'ombre, avec « ? »). */
function image(morceau, possedes) {
  try {
    const png = plancheCollection(morceau.map((p) => (possedes.has(p.id) ? { perso: p, etoiles: possedes.get(p.id).stars } : { perso: p, inconnu: true })));
    return new AttachmentBuilder(png, { name: 'collection.png' });
  } catch (e) { console.error('Planche de collection :', e); return null; }
}

function menu(e, champ, placeholder, options) {
  return rangee(new StringSelectMenuBuilder()
    .setCustomId(`collection:filtre:${champ}:${etat({ ...e, p: 0 })}`)
    .setPlaceholder(placeholder)
    .addOptions([{ label: 'Tous', value: TOUS, default: e[champ] === TOUS },
      ...options.map(([v, label, emoji]) => ({ label, value: v, emoji, default: e[champ] === v }))]));
}

function ecran(e, nom, ephemere = false) {
  const possedes = new Map(db.persos(e.u).map((x) => [x.character_id, x]));
  const base = e.v === 'p' ? [...possedes.keys()].map(personnage).filter(Boolean) : PERSONNAGES;
  const liste = base
    .filter((p) => (e.r === TOUS || p.rarete === e.r) && (e.e === TOUS || p.element === e.e) && (e.o === TOUS || p.role === e.o))
    .sort((a, b) => ORDRE_RARETES.indexOf(a.rarete) - ORDRE_RARETES.indexOf(b.rarete) || a.nom.localeCompare(b.nom));
  const pages = Math.max(1, Math.ceil(liste.length / PAR_PAGE));
  const p = Math.min(e.p, pages - 1);
  const morceau = liste.slice(p * PAR_PAGE, (p + 1) * PAR_PAGE);
  const parRarete = ORDRE_RARETES.map((r) => `${RARETES[r].emoji} ${[...possedes.keys()].filter((c) => personnage(c)?.rarete === r).length}/${PERSONNAGES.filter((x) => x.rarete === r).length}`).join(' · ');
  const fichier = morceau.length ? image(morceau, possedes) : null;
  const miens = morceau.filter((x) => possedes.has(x.id));
  return carte(COULEURS.info, [
    `### 📚 Collection de ${nom}`,
    sub(`${possedes.size}/${PERSONNAGES.length} personnages · ${parRarete}`),
    fichier ? new MediaGalleryBuilder().addItems(new MediaGalleryItemBuilder().setURL('attachment://collection.png')) : null,
    morceau.length ? null : '*Aucun personnage avec ces filtres.*',
    // Secours si l'image n'a pas pu être faite : la liste en texte
    morceau.length && !fichier ? morceau.map((x) => ligneCourte(x, possedes.get(x.id))) : null,
    miens.length ? rangee(new StringSelectMenuBuilder()
      .setCustomId(`collection:fiche:${e.u}`)
      .setPlaceholder('🔍 Voir la fiche d\'un personnage…')
      .addOptions(miens.map((x) => ({ label: x.nom, value: x.id, emoji: RARETES[x.rarete].emoji, description: `Niv. ${possedes.get(x.id).level} · éveil +${possedes.get(x.id).stars - 1}` })))) : null,
    SEP,
    menu(e, 'r', 'Rareté…', ORDRE_RARETES.map((r) => [r, r, RARETES[r].emoji])),
    menu(e, 'e', 'Élément…', Object.entries(ELEMENTS).map(([k, x]) => [k, x.nom, x.emojiMenu])),
    menu(e, 'o', 'Classe…', Object.entries(ROLES).map(([k, x]) => [k, x.nom, x.emojiMenu])),
    rangee(
      btn(`collection:page:${etat({ ...e, p: p - 1 })}`, '◀', ButtonStyle.Secondary, null, p === 0),
      btn(`collection:rien:${etat(e)}`, `Page ${p + 1}/${pages}`, ButtonStyle.Secondary, null, true),
      btn(`collection:page:${etat({ ...e, p: p + 1 })}`, '▶', ButtonStyle.Secondary, null, p >= pages - 1),
      btn(`collection:page:${etat({ ...e, p: 0, v: e.v === 'p' ? 't' : 'p' })}`, e.v === 'p' ? 'Tout voir' : 'Mes persos', ButtonStyle.Primary, e.v === 'p' ? '👁️' : '🎒'),
    ),
  ], { ephemere, fichiers: [fichier] });
}

export async function execute(interaction) {
  const id = interaction.user.id;
  if (!db.joueur(id)) return interaction.reply(info('Crée d\'abord ton compte avec `/start`.'));
  return interaction.reply(ecran(lire([id]), interaction.user.displayName));
}

export async function bouton(interaction, [action, ...args]) {
  if (action === 'voir') {
    // Depuis l'autel : ouvre la collection dans un nouveau message visible par le joueur seul.
    if (interaction.user.id !== args[0]) return interaction.reply(info('Lance `/collection` pour voir la tienne.'));
    return interaction.reply(ecran(lire([args[0]]), interaction.user.displayName, true));
  }
  if (action === 'fiche') {
    // Fiche visible par celui qui clique ; seul le propriétaire peut l'améliorer.
    const row = db.perso(args[0], interaction.values[0]);
    if (!row) return interaction.reply(info('Ce personnage n\'est plus dans la collection.'));
    return interaction.reply(fiche(row, { ephemere: true }));
  }
  const champ = action === 'filtre' ? args.shift() : null;
  const e = lire(args);
  if (interaction.user.id !== e.u) return interaction.reply(info('Ce n\'est pas ta collection : lance `/collection`.'));
  if (champ) { e[champ] = interaction.values[0]; e.p = 0; }
  return interaction.update(ecran(e, interaction.user.displayName));
}
