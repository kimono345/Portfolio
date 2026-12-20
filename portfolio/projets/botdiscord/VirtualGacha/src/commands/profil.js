// /profil [joueur] : collection, équipe, Tour, duels et invocations d'un joueur.
import { SlashCommandBuilder } from 'discord.js';
import * as db from '../db.js';
import { PERSONNAGES, personnage } from '../jeu/personnages.js';
import { lignesEquipe, puissance } from '../jeu/equipe.js';
import { ECO, RARETES, CRISTAL, OR, ORDRE_RARETES } from '../jeu/regles.js';
import { carte, sub, SEP, info, nb, ligneCourte, COULEURS, avecPortrait, fichierPortrait } from '../jeu/ui.js';

export const data = new SlashCommandBuilder()
  .setName('profil')
  .setDescription('Profil d\'un joueur : collection, équipe, Tour, duels')
  .addUserOption((o) => o.setName('joueur').setDescription('Le joueur (toi par défaut)'));

/** Personnage le plus puissant de la collection, ou null. */
function plusPuissant(persos) {
  let meilleur = null;
  for (const p of persos) {
    if (!meilleur || puissance(p) > puissance(meilleur)) meilleur = p;
  }
  return meilleur;
}

/** « R 3/20 · SR 2/18 · SSR 1/20 » : personnages possédés par rareté. */
function parRarete(persos) {
  const morceaux = [];
  for (const r of ORDRE_RARETES) {
    const possedes = persos.filter((x) => personnage(x.character_id)?.rarete === r).length;
    const total = PERSONNAGES.filter((x) => x.rarete === r).length;
    morceaux.push(`${RARETES[r].emoji} ${possedes}/${total}`);
  }
  return morceaux.join(' · ');
}

/** Ligne de la Tour : meilleur étage et rang, ou rien de passé. */
function ligneTour(j) {
  if (!j.tower_best) return '🗼 Tour : aucun étage passé';
  return `🗼 Tour : étage **${j.tower_best}** · rang #${db.rangTour(j.tower_best)}`;
}

/** Bloc du haut : portrait du meilleur personnage, arrivée, série et collection. */
function enTete(cible, j, persos, meilleur) {
  const arrivee = Math.floor(j.created_at / 1000);
  const lignes = [
    `### 👤 Profil de ${cible.displayName}`,
    sub(`Arrivé <t:${arrivee}:D> · 🔥 série de /daily : ${j.daily_streak} jour(s)`),
    `📚 Collection : **${persos.length}/${PERSONNAGES.length}** · ${parRarete(persos)}`,
  ];
  lignes.push(meilleur ? `⭐ Meilleur : ${ligneCourte(personnage(meilleur.character_id), meilleur)}` : null);
  return avecPortrait(meilleur?.character_id ?? '-', lignes);
}

/** Bloc de l'équipe : puissance totale et une ligne par personnage. */
function blocEquipe(cible) {
  const equipe = lignesEquipe(cible.id).filter(Boolean);
  let total = 0;
  for (const r of equipe) total += puissance(r);
  const lignes = equipe.length ? equipe.map((r) => ligneCourte(personnage(r.character_id), r)) : '*Équipe vide.*';
  return [`**🛡️ Équipe** · puissance ${nb(total)}`, lignes];
}

export async function execute(interaction) {
  const cible = interaction.options.getUser('joueur') ?? interaction.user;
  const soi = cible.id === interaction.user.id;
  const j = db.joueur(cible.id);
  if (!j) {
    const texte = soi ? 'Crée d\'abord ton compte avec `/start`.' : `${cible.displayName} n'a pas encore de compte VirtualGacha.`;
    return interaction.reply(info(texte));
  }

  const persos = db.persos(cible.id);
  const meilleur = plusPuissant(persos);
  const duels = db.statsDuels(cible.id);

  const contenu = [
    enTete(cible, j, persos, meilleur),
    SEP,
    ...blocEquipe(cible),
    SEP,
    ligneTour(j),
    `⚔️ Duels : **${duels.gagnes}** gagné(s) · ${duels.perdus} perdu(s)`,
    `🔮 Invocations : **${nb(j.total_summons)}** · pity ${j.pity_counter}/${ECO.pity}`,
    soi ? sub(`Solde : ${nb(j.crystals)} ${CRISTAL} · ${nb(j.gold)} ${OR}`) : null,
  ];
  const fichiers = [meilleur ? fichierPortrait(meilleur.character_id) : null];
  return interaction.reply(carte(COULEURS.info, contenu, { fichiers }));
}
