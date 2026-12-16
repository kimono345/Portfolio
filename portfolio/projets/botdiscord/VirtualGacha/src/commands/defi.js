import { SlashCommandBuilder, ButtonStyle } from 'discord.js';
import { randomInt } from 'node:crypto';
import * as db from '../db.js';
import { suivre, degatsDe } from '../jeu/quetes.js';
import { combat, rejouable, REGLES_COMMUNES } from '../jeu/battle.js';
import { pourCombat, versMoteur } from '../jeu/equipe.js';
import { recompenseDuel } from '../jeu/compte.js';
import { resume, ecranJournal } from '../jeu/rapport.js';
import { ECO, CRISTAL, OR } from '../jeu/regles.js';
import { bouton as btn, info, sub } from '../jeu/ui.js';

export const data = new SlashCommandBuilder()
  .setName('defi')
  .setDescription('Défier l\'équipe d\'un autre joueur (combat automatique)')
  .addUserOption((o) => o.setName('joueur').setDescription('Le joueur à défier').setRequired(true));

/** Lance un duel : attaquant contre l'équipe enregistrée du défenseur. */
async function duel(interaction, attaquant, defenseur, envoyer) {
  if (defenseur.bot) return interaction.reply(info('Les bots n\'ont pas d\'équipe.'));
  if (defenseur.id === attaquant.id) return interaction.reply(info('Tu ne peux pas te défier toi-même.'));
  if (!db.joueur(attaquant.id)) return interaction.reply(info('Crée d\'abord ton compte avec `/start`.'));
  if (!db.joueur(defenseur.id)) return interaction.reply(info(`${defenseur.displayName} n'a pas encore de compte VirtualGacha.`));
  const equipes = [pourCombat(attaquant.id), pourCombat(defenseur.id)];
  if (!equipes[0].length) return interaction.reply(info('Ton équipe est vide : `/equipe`.'));
  if (!equipes[1].length) return interaction.reply(info(`${defenseur.displayName} n'a aucun personnage dans son équipe.`));

  const seed = randomInt(2 ** 31);
  const res = combat(versMoteur(equipes[0]), versMoteur(equipes[1]), seed, null, REGLES_COMMUNES);
  const idCombat = db.noterCombat({ attaquant: attaquant.id, defenseur: defenseur.id, mode: 'duel', seed, gagnant: res.gagnant, equipes: [...equipes, null, REGLES_COMMUNES] });
  const r = recompenseDuel(attaquant.id, res.gagnant === 'A');
  const recompense = r.limite
    ? sub(`Plus de récompense aujourd'hui (${ECO.duelsRecompenses} duels récompensés par jour). Le duel compte quand même.`)
    : `🎁 ${attaquant.displayName} : +${r.cristaux} ${CRISTAL} · +${r.or} ${OR}\n${sub(`encore ${r.restants} duel(s) récompensé(s) aujourd'hui`)}`;
  const message = resume(res, {
    titre: `⚔️ Duel : ${attaquant.displayName} contre ${defenseur.displayName}`,
    noms: [attaquant.displayName, defenseur.displayName],
    recompense: `${recompense}\n🔔 <@${defenseur.id}>, ton équipe a été défiée.`,
    boutons: [
      btn(`defi:journal:${idCombat}:0`, 'Voir le détail', ButtonStyle.Secondary, '📜'),
      btn(`defi:revanche:${defenseur.id}:${attaquant.id}`, `Revanche (${defenseur.displayName})`.slice(0, 80), ButtonStyle.Primary, '🔁'),
    ],
  });
  // Le défenseur est mentionné (et seulement lui) pour être prévenu du résultat.
  await envoyer({ ...message, allowedMentions: { users: [defenseur.id] } });
  return suivre(interaction, attaquant.id, [['duel', 1], ['degats', degatsDe(res)]]);
}

export async function execute(interaction) {
  const cible = interaction.options.getUser('joueur');
  return duel(interaction, interaction.user, cible, (m) => interaction.reply(m));
}

export async function bouton(interaction, [action, a, b]) {
  if (action === 'journal') {
    const c = db.combat(Number(a));
    if (!c) return interaction.reply(info('Ce combat n\'existe plus.'));
    const equipes = JSON.parse(c.teams);
    if (!rejouable(equipes[3])) return interaction.reply(info('Ce combat date d\'une ancienne version du jeu : son détail n\'est plus disponible.'));
    const res = combat(versMoteur(equipes[0]), versMoteur(equipes[1]), c.seed, equipes[2] ?? null, equipes[3]);
    const ecran = ecranJournal(res, c.id, Number(b), 'Journal du combat');
    // Premier clic : nouveau message éphémère ; ◀ ▶ : mise à jour de ce message.
    return interaction.message?.flags?.has?.(64) ? interaction.update(ecran) : interaction.reply(ecran);
  }
  if (action === 'revanche') {
    if (interaction.user.id !== a) return interaction.reply(info('Seul le joueur défié peut demander la revanche.'));
    const cible = await interaction.client.users.fetch(b);
    return duel(interaction, interaction.user, cible, (m) => interaction.reply(m));
  }
}
