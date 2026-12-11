import { SlashCommandBuilder, ButtonStyle } from 'discord.js';
import { randomUUID } from 'node:crypto';
import { miser, rajouter, regler, MISE_MIN } from '../jeu/banque.js';
import { sabot, total, blackjack, mainTexte, jeuCroupier, issue } from '../jeu/blackjack.js';
import { carte, rangee, rangeeRejouer, bouton as btn, refusMise, COULEURS, SEP, sub, abr, signe, info } from '../jeu/ui.js';
import { joueur } from '../db.js';

export const data = new SlashCommandBuilder()
  .setName('blackjack')
  .setDescription('Blackjack contre le croupier : approche-toi de 21 sans dépasser')
  .addIntegerOption((o) => o.setName('mise').setDescription(`Combien de jetons ? (minimum ${MISE_MIN})`).setRequired(true).setMinValue(MISE_MIN));

const INACTIVITE_MS = 2 * 60 * 1000; // sans action pendant 2 min, on « reste » automatiquement
const pause = (ms) => new Promise((r) => setTimeout(r, ms));

/** Parties en cours, une par joueur. Gardées en mémoire : un redémarrage du bot pendant une main fait perdre la mise. */
const parties = new Map();

// ─── Affichage ──────────────────────────────────────────────────────────────

function ecran(partie, { fin, croupierVisible = !!fin } = {}) {
  const tJ = total(partie.joueur);
  const tD = total(croupierVisible ? partie.croupier : partie.croupier.slice(0, 1));
  const valeur = (t, souple) => `${t}${souple && t < 21 ? ' (souple)' : ''}`;
  const couleur = !fin ? COULEURS.tapis : fin.type === 'egalite' ? COULEURS.egalite : fin.retour > 0 ? COULEURS.gain : COULEURS.perte;
  const id = `${partie.userId}:${partie.id}`;
  const peutDoubler = partie.joueur.length === 2 && !partie.double;
  const mise = `mise ${abr(partie.miseTotale)} 🪙${partie.double ? ' (doublée)' : ''}`;

  // Résultat ou consigne, lisible d'un coup d'œil
  let statut;
  if (fin) {
    const net = signe(fin.retour - partie.miseTotale);
    statut = fin.type === 'blackjack' ? `### 🎉 Blackjack ! ${net} 🪙`
      : fin.type === 'egalite' ? '### 🤝 Égalité · mise rendue'
        : fin.retour > 0 ? `### ✅ Gagné ! ${net} 🪙` : `### ❌ Perdu · ${net} 🪙`;
  } else statut = partie.enCours ? '**Le croupier tire…**' : '👉 **À toi !**';

  // Total du joueur mis en avant quand il compte : 21 ou dépassé
  const totalJoueur = tJ.t > 21 ? `**${tJ.t}** · sauté` : tJ.t === 21 ? `**21**` : valeur(tJ.t, tJ.souple);

  return carte(couleur, [
    // Chaque main : un petit titre gris (qui et combien), puis les cartes en grand, seules sur leur ligne
    sub(`CROUPIER — ${croupierVisible ? tD.t : `${tD.t} + ?`}`),
    `## ${mainTexte(partie.croupier, !croupierVisible)}`,
    sub(`TOI — ${totalJoueur}`),
    `## ${mainTexte(partie.joueur)}`,
    SEP,
    statut,
    sub(mise),
    fin
      ? rangeeRejouer(`blackjack:rejouer:${partie.userId}:${partie.miseBase}`, joueur({ id: partie.userId, username: partie.nom }).jetons)
      : !partie.enCours && rangee(
        btn(`blackjack:tirer:${id}`, 'Tirer', ButtonStyle.Primary, '🃏'),
        btn(`blackjack:rester:${id}`, 'Rester', ButtonStyle.Success, '✋'),
        peutDoubler && btn(`blackjack:doubler:${id}`, `Doubler · +${abr(partie.miseBase)}`, ButtonStyle.Secondary, '💰'),
      ),
  ]);
}

// ─── Déroulement ────────────────────────────────────────────────────────────

/** Relance le compte à rebours d'inactivité. */
function armerMinuteur(partie) {
  clearTimeout(partie.minuteur);
  partie.minuteur = setTimeout(() => terminer(partie, null).catch(console.error), INACTIVITE_MS);
}

/**
 * Fin de partie : le croupier joue (carte par carte), on paie, on affiche.
 * interaction = null quand c'est le minuteur d'inactivité qui termine la partie.
 */
async function terminer(partie, interaction, { croupierJoue = true } = {}) {
  if (partie.termine) return;
  partie.termine = true;
  partie.enCours = true;
  clearTimeout(partie.minuteur);
  parties.delete(partie.userId);

  const afficher = (msg) => (interaction && !interaction.replied && !interaction.deferred
    ? interaction.update(msg)
    : partie.derniere.editReply(msg));
  if (interaction) partie.derniere = interaction;

  // Le croupier ne tire que si le joueur n'a pas déjà sauté et n'a pas un blackjack
  const doitJouer = croupierJoue && total(partie.joueur).t <= 21 && !blackjack(partie.joueur);
  if (doitJouer) {
    // Une seule étape intermédiaire (carte cachée retournée), puis le résultat : fluide, sans saccades
    const avant = partie.croupier.length;
    jeuCroupier(partie);
    const tirees = partie.croupier.splice(avant);
    await afficher(ecran(partie, { croupierVisible: true }));
    await pause(900);
    partie.croupier.push(...tirees);
  }

  const fin = issue(partie);
  regler({ id: partie.userId, username: partie.nom }, partie.miseTotale, fin.retour);
  const msg = ecran(partie, { fin });
  if (doitJouer) await partie.derniere.editReply(msg).catch(() => {});
  else await afficher(msg).catch(() => {});
  if (fin.type === 'blackjack' && partie.miseTotale >= 1000) {
    await partie.derniere.followUp(`🃏 **${partie.nom}** sort un **blackjack** et empoche **${abr(fin.retour - partie.miseTotale)} 🪙** !`).catch(() => {});
  }
}

async function nouvellePartie(interaction, mise, depuisBouton) {
  const user = interaction.user;
  if (parties.has(user.id)) return interaction.reply(info('Tu as déjà une partie de blackjack en cours : termine-la d\'abord !'));
  const m = miser(user, mise);
  if (m.erreur) return interaction.reply(refusMise(user, m.erreur));

  const partie = {
    id: randomUUID().slice(0, 8), userId: user.id, nom: user.username,
    miseBase: mise, miseTotale: mise, double: false, sabot: sabot(), joueur: [], croupier: [],
    derniere: interaction,
  };
  const s = partie.sabot;
  partie.joueur.push(s.pop()); partie.croupier.push(s.pop()); partie.joueur.push(s.pop()); partie.croupier.push(s.pop());
  parties.set(user.id, partie);

  // Blackjack d'entrée (joueur ou croupier) : la partie est réglée tout de suite
  if (blackjack(partie.joueur) || blackjack(partie.croupier)) {
    if (depuisBouton) await interaction.deferUpdate(); else await interaction.deferReply();
    return terminer(partie, null, { croupierJoue: false });
  }
  armerMinuteur(partie);
  if (depuisBouton) return interaction.update(ecran(partie));
  return interaction.reply(ecran(partie));
}

export async function execute(interaction) {
  await nouvellePartie(interaction, interaction.options.getInteger('mise'), false);
}

export async function bouton(interaction, [action, proprietaire, arg]) {
  if (interaction.user.id !== proprietaire) return interaction.reply(info('Lance ta propre partie avec `/blackjack` !'));
  if (action === 'rejouer') return nouvellePartie(interaction, Number(arg), true);

  const partie = parties.get(proprietaire);
  if (!partie || partie.id !== arg || partie.termine) return interaction.reply(info('Cette partie est terminée.'));
  partie.derniere = interaction;

  if (action === 'doubler') {
    if (partie.joueur.length !== 2 || partie.double) return interaction.reply(info('On ne double que sur les deux premières cartes.'));
    const r = rajouter(interaction.user, partie.miseBase);
    if (r.erreur) return interaction.reply(info(`❌ ${r.erreur}`));
    partie.double = true;
    partie.miseTotale += partie.miseBase;
    partie.joueur.push(partie.sabot.pop()); // une seule carte, puis on reste
    return terminer(partie, interaction);
  }

  if (action === 'tirer') {
    partie.joueur.push(partie.sabot.pop());
    if (total(partie.joueur).t >= 21) return terminer(partie, interaction); // sauté, ou 21 : on reste d'office
    armerMinuteur(partie);
    return interaction.update(ecran(partie));
  }

  if (action === 'rester') return terminer(partie, interaction);
}
