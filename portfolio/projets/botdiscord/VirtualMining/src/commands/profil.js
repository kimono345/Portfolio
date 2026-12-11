import { SlashCommandBuilder } from 'discord.js';
import { barre, capacite, revenuHeure, charger } from '../jeu/moteur.js';
import { PIOCHES, COUCHES, SACS, MINERAIS, niveau, xpPourNiveau } from '../jeu/donnees.js';
import { VOIES, QUALITES, puissance } from '../jeu/equipement.js';
import { listeTalismans } from '../jeu/talismans.js';
import { joueurExiste, inventaire } from '../db.js';
import { carte, menuNav, entete, SEP, sub, abr, info } from '../jeu/ui.js';

export const data = new SlashCommandBuilder()
  .setName('profil')
  .setDescription('Affiche le profil d\'un mineur')
  .addUserOption((o) => o.setName('membre').setDescription('Le mineur (toi par défaut)'));

/** Profil de `cible`, vu par `lecteur` (le menu de navigation appartient au lecteur). */
export function vue(lecteur, cible) {
  const j = cible.id === lecteur.id ? charger(cible) : joueurExiste(cible.id);
  const n = niveau(j.xp);
  const debut = xpPourNiveau(n), fin = xpPourNiveau(n + 1);
  const decouverts = inventaire(j.id).filter((l) => l.total > 0 && MINERAIS.has(l.minerai)).length;
  const couche = COUCHES[j.couche];
  const voie = VOIES[j.voie];
  const talismans = listeTalismans(j.id).filter((t) => t.equipe);

  return carte(couche.couleur, [
    entete(lecteur.id, `👤 ${cible.username}`,
      [voie ? `${voie.emoji} ${voie.nom}` : 'Sans voie', j.prestige && `🌟 Prestige ${j.prestige}`].filter(Boolean).join(' · ')),
    SEP,
    `**⭐ Niveau ${n} · 🪙 ${abr(j.argent)}**`,
    sub(`${barre((j.xp - debut) / (fin - debut))} ${abr(j.xp - debut)} / ${abr(fin - debut)} XP vers le niveau ${n + 1}`),
    SEP,
    sub('ÉQUIPEMENT'),
    `⛏️ ${PIOCHES[j.pioche].nom} · ${couche.emoji} ${couche.nom}`,
    `🎒 ${SACS[j.sac].nom} · ${capacite(j)} places`,
    `👷 ${j.ouvriers} ouvrier${j.ouvriers > 1 ? 's' : ''} · ${abr(revenuHeure(j))} 🪙/h`,
    SEP,
    sub('TALISMANS'),
    talismans.length
      ? talismans.map((t) => `${QUALITES[t.rarete].emoji} ${t.def.emoji} **${t.def.nom}${t.niveau ? ` +${t.niveau}` : ''}** · ${t.def.effet(puissance(t))}`).join('\n')
      : 'Aucun talisman équipé',
    SEP,
    sub(`⛏️ ${abr(j.coups)} coups · 🪨 ${abr(j.mines)} minerais extraits · 📖 ${decouverts} / ${MINERAIS.size} découverts`),
    menuNav(lecteur.id, 'profil'),
  ]);
}

export async function execute(interaction) {
  const cible = interaction.options.getUser('membre') ?? interaction.user;
  if (cible.id !== interaction.user.id && !joueurExiste(cible.id)) return interaction.reply(info(`${cible.username} n'a encore jamais miné.`));
  await interaction.reply(vue(interaction.user, cible));
}
