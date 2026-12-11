import { PIECE } from '../jeu/icones.js';
import { SlashCommandBuilder, ButtonBuilder, ButtonStyle } from 'discord.js';
import { barre, capacite, revenuHeure, charger, oublier } from '../jeu/moteur.js';
import { PIOCHES, COUCHES, SACS, MINERAIS, niveau, xpPourNiveau } from '../jeu/donnees.js';
import { VOIES, QUALITES, puissance } from '../jeu/equipement.js';
import { listeTalismans } from '../jeu/talismans.js';
import { joueurExiste, inventaire, reinitialiser } from '../db.js';
import { carte, menuNav, entete, SEP, sub, abr, info, rangee } from '../jeu/ui.js';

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
    `**⭐ Niveau ${n} · ${PIECE} ${abr(j.argent)}**`,
    sub(`${barre((j.xp - debut) / (fin - debut))} ${abr(j.xp - debut)} / ${abr(fin - debut)} XP vers le niveau ${n + 1}`),
    SEP,
    sub('ÉQUIPEMENT'),
    `${PIOCHES[j.pioche].emoji} ${PIOCHES[j.pioche].nom} · ${couche.emoji} ${couche.nom}`,
    `${SACS[j.sac].emoji} ${SACS[j.sac].nom} · ${capacite(j)} places`,
    `👷 ${j.ouvriers} ouvrier${j.ouvriers > 1 ? 's' : ''} · ${abr(revenuHeure(j))} ${PIECE}/h`,
    SEP,
    sub('TALISMANS'),
    talismans.length
      ? talismans.map((t) => `${QUALITES[t.rarete].emoji} ${t.def.emoji} **${t.def.nom}${t.niveau ? ` +${t.niveau}` : ''}** · ${t.def.effet(puissance(t))}`).join('\n')
      : 'Aucun talisman équipé',
    SEP,
    sub(`⛏️ ${abr(j.coups)} coups · 🪨 ${abr(j.mines)} minerais extraits · 📖 ${decouverts} / ${MINERAIS.size} découverts`),
    menuNav(lecteur.id, 'profil'),
    cible.id === lecteur.id && rangee(new ButtonBuilder().setCustomId(`profil:reset:${lecteur.id}`)
      .setLabel('Réinitialiser ma progression').setEmoji('🗑️').setStyle(ButtonStyle.Secondary)),
  ]);
}

/** Bouton « Réinitialiser » : demande une confirmation (visible par le joueur seul), puis efface tout. */
export async function bouton(interaction, [action, proprietaire]) {
  if (interaction.user.id !== proprietaire) return interaction.reply(info('Ce n\'est pas ton bouton.'));
  if (action === 'reset') {
    return interaction.reply(carte(0xc62828, [
      '### 🗑️ Réinitialiser ta progression ?',
      '**Tout sera effacé :** argent, niveau, pioches, sac, ouvriers, inventaire, collection, talismans, voie, talents, boosts et prestige.',
      sub('⚠️ Action définitive : impossible de revenir en arrière.'),
      rangee(new ButtonBuilder().setCustomId(`profil:confirmer:${proprietaire}`).setLabel('Oui, tout effacer').setEmoji('🗑️').setStyle(ButtonStyle.Danger)),
    ], { ephemere: true }));
  }
  if (action === 'confirmer') {
    reinitialiser(proprietaire);
    oublier(proprietaire);
    return interaction.update(carte(0x9e9e9e, ['### 🗑️ Progression réinitialisée', sub('Tu repars de zéro : lance /miner pour recommencer.')]));
  }
}

export async function execute(interaction) {
  const cible = interaction.options.getUser('membre') ?? interaction.user;
  if (cible.id !== interaction.user.id && !joueurExiste(cible.id)) return interaction.reply(info(`${cible.username} n'a encore jamais miné.`));
  await interaction.reply(vue(interaction.user, cible));
}
