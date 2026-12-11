import { SlashCommandBuilder } from 'discord.js';
import { miser, regler, MISE_MIN } from '../jeu/banque.js';
import { PARIS, tirer, affiche, nomPari } from '../jeu/roulette.js';
import { carte, rangeeRejouer, refusMise, COULEURS, sub, abr, signe, info } from '../jeu/ui.js';

export const data = new SlashCommandBuilder()
  .setName('roulette')
  .setDescription('Roulette européenne : mise sur une couleur, une douzaine ou un numéro')
  .addIntegerOption((o) => o.setName('mise').setDescription(`Combien de jetons ? (minimum ${MISE_MIN})`).setRequired(true).setMinValue(MISE_MIN))
  .addStringOption((o) => o.setName('pari').setDescription('Sur quoi mises-tu ?').setRequired(true).addChoices(
    ...Object.entries(PARIS).map(([value, p]) => ({ name: `${p.nom} · ×${p.cote}`, value }))))
  .addIntegerOption((o) => o.setName('numero').setDescription('Le numéro (seulement pour le pari « Numéro »)').setMinValue(0).setMaxValue(36));

const pause = (ms) => new Promise((r) => setTimeout(r, ms));

const enCours = (mise, pari, numero, n) => carte(COULEURS.tapis, [
  '### 🎡 Roulette',
  `## ${n === null ? '⚪ …' : affiche(n)}`,
  sub(`Mise : ${abr(mise)} 🪙 sur ${nomPari(pari, numero)} · la bille tourne…`),
]);

function fin(user, mise, pari, numero, n, net, jetons) {
  return carte(net > 0 ? COULEURS.gain : COULEURS.perte, [
    '### 🎡 Roulette',
    `## ${affiche(n)}`,
    net > 0 ? `### ✅ Gagné ! ${signe(net)} 🪙` : `### ❌ Perdu · ${signe(net)} 🪙`,
    sub(`Mise : ${abr(mise)} 🪙 sur ${nomPari(pari, numero)}${net > 0 ? ` · ×${PARIS[pari].cote}` : ''}`),
    rangeeRejouer(`roulette:rejouer:${user.id}:${mise}:${pari}:${numero ?? ''}`, jetons),
  ]);
}

async function jouer(interaction, mise, pari, numero, depuisBouton) {
  const user = interaction.user;
  if (!PARIS[pari]) return interaction.reply(info('Pari inconnu.'));
  if (pari === 'numero' && numero === null) return interaction.reply(info('Pour le pari **Numéro**, remplis aussi l\'option `numero` (0 à 36).'));
  if (pari !== 'numero') numero = null;

  const m = miser(user, mise);
  if (m.erreur) return interaction.reply(refusMise(user, m.erreur));

  // Tirage et paiement immédiats : l'animation n'est que de l'affichage
  const n = tirer();
  const retour = PARIS[pari].gagne(n, numero) ? mise * PARIS[pari].cote : 0;
  const { net, joueur: j } = regler(user, mise, retour);

  if (depuisBouton) await interaction.update(enCours(mise, pari, numero, null));
  else await interaction.reply(enCours(mise, pari, numero, null));
  for (let i = 0; i < 2; i++) {
    await pause(650);
    await interaction.editReply(enCours(mise, pari, numero, tirer()));
  }
  await pause(800);
  await interaction.editReply(fin(user, mise, pari, numero, n, net, j.jetons));
  if (pari === 'numero' && net > 0) await interaction.followUp(`🎯 **${user.username}** touche le **${affiche(n)}** plein et gagne **${abr(net)} 🪙** !`);
}

export async function execute(interaction) {
  const o = interaction.options;
  await jouer(interaction, o.getInteger('mise'), o.getString('pari'), o.getInteger('numero'), false);
}

export async function bouton(interaction, [, proprietaire, mise, pari, numero]) {
  if (interaction.user.id !== proprietaire) return interaction.reply(info('Lance ta propre partie avec `/roulette` !'));
  await jouer(interaction, Number(mise), pari, numero === '' ? null : Number(numero), true);
}
