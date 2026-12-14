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

export async function execute(interaction) {
  const cible = interaction.options.getUser('joueur') ?? interaction.user;
  const j = db.joueur(cible.id);
  if (!j) {
    return interaction.reply(info(cible.id === interaction.user.id
      ? 'Crée d\'abord ton compte avec `/start`.'
      : `${cible.displayName} n'a pas encore de compte VirtualGacha.`));
  }
  const persos = db.persos(cible.id);
  const meilleur = persos.reduce((a, b) => (!a || puissance(b) > puissance(a) ? b : a), null);
  const equipe = lignesEquipe(cible.id).filter(Boolean);
  const pEquipe = equipe.reduce((a, r) => a + puissance(r), 0);
  const parRarete = ORDRE_RARETES.map((r) => `${RARETES[r].emoji} ${persos.filter((x) => personnage(x.character_id)?.rarete === r).length}/${PERSONNAGES.filter((x) => x.rarete === r).length}`).join(' · ');
  const duels = db.statsDuels(cible.id);
  const arrivee = Math.floor(j.created_at / 1000);
  const soi = cible.id === interaction.user.id;

  return interaction.reply(carte(COULEURS.info, [
    avecPortrait(meilleur?.character_id ?? '-', [
      `### 👤 Profil de ${cible.displayName}`,
      sub(`Arrivé <t:${arrivee}:D> · 🔥 série de /daily : ${j.daily_streak} jour(s)`),
      `📚 Collection : **${persos.length}/${PERSONNAGES.length}** · ${parRarete}`,
      meilleur ? `⭐ Meilleur : ${ligneCourte(personnage(meilleur.character_id), meilleur)}` : null,
    ]),
    SEP,
    `**🛡️ Équipe** · puissance ${nb(pEquipe)}`,
    equipe.length ? equipe.map((r) => ligneCourte(personnage(r.character_id), r)) : '*Équipe vide.*',
    SEP,
    `🗼 Tour : ${j.tower_best ? `étage **${j.tower_best}** · rang #${db.rangTour(j.tower_best)}` : 'aucun étage passé'}`,
    `⚔️ Duels : **${duels.gagnes}** gagné(s) · ${duels.perdus} perdu(s)`,
    `🔮 Invocations : **${nb(j.total_summons)}** · pity ${j.pity_counter}/${ECO.pity}`,
    soi ? sub(`Solde : ${nb(j.crystals)} ${CRISTAL} · ${nb(j.gold)} ${OR}`) : null,
  ], { fichiers: [meilleur ? fichierPortrait(meilleur.character_id) : null] }));
}
