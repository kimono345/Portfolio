import { SlashCommandBuilder, ButtonStyle } from 'discord.js';
import { randomInt } from 'node:crypto';
import * as db from '../db.js';
import { suivre, degatsDe } from '../jeu/quetes.js';
import { combat, REGLES_COMMUNES } from '../jeu/battle.js';
import { personnage } from '../jeu/personnages.js';
import { pourCombat, versMoteur, puissance } from '../jeu/equipe.js';
import { resume } from '../jeu/rapport.js';
import { equipeEtage, recompenseEtage, victoiresDuJour, noterEtage, estBoss, estPalier } from '../jeu/tour.js';
import { prochainMinuit } from '../jeu/compte.js';
import { ECO, OR, CRISTAL, RARETES, ELEMENTS, ROLES, txtEveil } from '../jeu/regles.js';
import { carte, sub, SEP, rangee, bouton as btn, info, nb, COULEURS } from '../jeu/ui.js';

export const data = new SlashCommandBuilder()
  .setName('tour')
  .setDescription('La Tour : monte les étages pour gagner de l\'Or et des Cristaux');

const MEDAILLES = ['🥇', '🥈', '🥉'];
const puissanceEquipe = (l) => l.reduce((a, m) => a + puissance({ character_id: m.id, level: m.level, stars: m.stars }) * (m.force ?? 1), 0);
const nomEtage = (f) => `Étage ${f}${estBoss(f) ? ' 👑' : ''}`;

function texteRecompense(f, premiereFois) {
  const r = recompenseEtage(f, premiereFois);
  return `${nb(r.or)} ${OR}${r.cristaux ? ` + ${r.cristaux} ${CRISTAL} (première victoire)` : ''}`;
}

/** Écran principal de la Tour. */
function ecran(userId, nom, message = null) {
  const j = db.joueur(userId);
  const f = j.tower_best + 1;
  const victoires = victoiresDuJour(j);
  const fini = victoires >= ECO.tourVictoiresJour;
  const ennemis = equipeEtage(f);
  const moi = pourCombat(userId);
  const rang = j.tower_best ? ` · Rang #${db.rangTour(j.tower_best)}` : '';
  return carte(estBoss(f) ? 0xc0392b : COULEURS.info, [
    message,
    `### 🗼 La Tour de ${nom} · ${nomEtage(f)}`,
    sub(`Record : ${j.tower_best ? `étage ${j.tower_best}` : 'aucun'}${rang} · Victoires récompensées aujourd'hui : ${victoires}/${ECO.tourVictoiresJour}`),
    SEP,
    `**${estBoss(f) ? '👑 Boss' : 'Équipe ennemie'}**`,
    ennemis.map((e) => {
      const p = personnage(e.id);
      return `${RARETES[p.rarete].emoji} ${ELEMENTS[p.element].emoji}${ROLES[p.role].emoji} **${p.nom}** · ${txtEveil(e.stars)} · niv. ${e.level}`;
    }),
    sub(`Puissance ennemie ${nb(puissanceEquipe(ennemis))} · la tienne ${nb(puissanceEquipe(moi))}`),
    SEP,
    `🎁 Récompense : ${texteRecompense(f, true)}`,
    !estPalier(f) ? sub(`Prochain palier de ${CRISTAL} : étage ${Math.ceil(f / ECO.tourPalier) * ECO.tourPalier}`) : null,
    fini ? `⏳ Tu as remporté tes ${ECO.tourVictoiresJour} victoires du jour. Retour <t:${Math.floor(prochainMinuit() / 1000)}:R>.` : null,
    rangee(
      btn(`tour:combat:${userId}:${f}`, `Combattre l'étage ${f}`, ButtonStyle.Danger, '⚔️', fini || !moi.length),
      j.tower_best ? btn(`tour:combat:${userId}:${j.tower_best}`, `Refaire l'étage ${j.tower_best} (${nb(recompenseEtage(j.tower_best, false).or)} ${OR})`, ButtonStyle.Secondary, '🔁', fini || !moi.length) : null,
      btn(`tour:classement:${userId}`, 'Classement', ButtonStyle.Secondary, '🏆'),
    ),
    !moi.length ? sub('Ton équipe est vide : `/equipe`.') : null,
  ]);
}

/** Classement des records de la Tour (aussi utilisé par /classement). */
export function classement(userId, ephemere = true) {
  const top = db.classementTour(10);
  const j = db.joueur(userId);
  const lignes = top.map((x, i) => `${MEDAILLES[i] ?? `**${i + 1}.**`} <@${x.user_id}> · étage **${x.tower_best}**`);
  const moi = j?.tower_best && !top.some((x) => x.user_id === userId)
    ? sub(`Toi : rang #${db.rangTour(j.tower_best)} · étage ${j.tower_best}`) : null;
  return carte(COULEURS.info, [
    '### 🏆 Classement de la Tour',
    lignes.length ? lignes : '*Personne n\'a encore passé le premier étage.*',
    moi,
  ], { ephemere });
}

async function combattre(interaction, userId, f) {
  const j = db.joueur(userId);
  if (f > j.tower_best + 1) return interaction.reply(info(`Tu dois d'abord passer l'étage ${j.tower_best + 1}.`));
  if (victoiresDuJour(j) >= ECO.tourVictoiresJour) return interaction.reply(info(`Tu as déjà remporté tes ${ECO.tourVictoiresJour} victoires du jour. Reviens après minuit.`));
  const moi = pourCombat(userId);
  if (!moi.length) return interaction.reply(info('Ton équipe est vide : `/equipe`.'));
  const ennemis = equipeEtage(f);
  const seed = randomInt(2 ** 31);
  const res = combat(versMoteur(moi), versMoteur(ennemis), seed, null, REGLES_COMMUNES);
  const idCombat = db.noterCombat({ attaquant: userId, defenseur: null, mode: 'tour', seed, gagnant: res.gagnant, equipes: [moi, ennemis, null, REGLES_COMMUNES] });
  const r = noterEtage(userId, f, res.gagnant === 'A');

  let recompense;
  if (r.gagne) {
    recompense = [
      `🎁 +${nb(r.or)} ${OR}${r.cristaux ? ` · +${r.cristaux} ${CRISTAL}` : ''}${r.nouveau ? ` · 🆕 Nouveau record : étage ${r.record}` : ''}`,
      sub(`Victoires récompensées restantes aujourd'hui : ${r.restantes}/${ECO.tourVictoiresJour}`),
    ];
  } else {
    recompense = sub('Défaite : elle ne compte pas dans tes victoires du jour. Monte tes personnages (`/perso`) ou change ton `/equipe`.');
  }
  const suivant = r.gagne ? r.record + 1 : f;
  const peutRejouer = r.gagne ? r.restantes > 0 : true;
  await interaction.reply(resume(res, {
    titre: `🗼 Tour · ${nomEtage(f)}`,
    noms: [interaction.user.displayName, nomEtage(f)],
    recompense,
    boutons: [
      btn(`defi:journal:${idCombat}:0`, 'Voir le détail', ButtonStyle.Secondary, '📜'),
      peutRejouer ? btn(`tour:combat:${userId}:${suivant}`, r.gagne ? `Étage ${suivant}` : 'Réessayer', r.gagne ? ButtonStyle.Danger : ButtonStyle.Primary, r.gagne ? '⚔️' : '🔁') : null,
      btn(`tour:voir:${userId}`, 'La Tour', ButtonStyle.Secondary, '🗼'),
    ].filter(Boolean),
  }));
  return suivre(interaction, userId, [['tour', r.gagne ? 1 : 0], ['degats', degatsDe(res)]]);
}

export async function execute(interaction) {
  const id = interaction.user.id;
  if (!db.joueur(id)) return interaction.reply(info('Crée d\'abord ton compte avec `/start`.'));
  return interaction.reply(ecran(id, interaction.user.displayName));
}

export async function bouton(interaction, [action, proprio, f]) {
  if (action === 'classement') return interaction.reply(classement(interaction.user.id));
  if (interaction.user.id !== proprio) return interaction.reply(info('Lance ta propre `/tour`.'));
  if (!db.joueur(proprio)) return interaction.reply(info('Crée d\'abord ton compte avec `/start`.'));
  if (action === 'voir') return interaction.reply(ecran(proprio, interaction.user.displayName));
  if (action === 'combat') return combattre(interaction, proprio, Number(f));
}
