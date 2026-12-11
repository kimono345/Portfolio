import { SlashCommandBuilder, ButtonStyle } from 'discord.js';
import { miser, regler, montantCagnotte, alimenterCagnotte, gagnerCagnotte, CAGNOTTE, MISE_MIN } from '../jeu/banque.js';
import { tirer, resultat, gain, SYMBOLES } from '../jeu/machine.js';
import { joueur } from '../db.js';
import { carte, rangee, bouton as btn, refusMise, COULEURS, SEP, sub, abr, signe, info } from '../jeu/ui.js';

const SERIE = 10; // nombre de tours pour « ×10 »

export const data = new SlashCommandBuilder()
  .setName('machine')
  .setDescription('Machine à sous : aligne trois symboles identiques, ⭐ est un joker')
  .addIntegerOption((o) => o.setName('mise').setDescription(`Mise par tour (minimum ${MISE_MIN})`).setRequired(true).setMinValue(MISE_MIN))
  .addIntegerOption((o) => o.setName('tours').setDescription('Combien de tours d\'un coup ?')
    .addChoices({ name: '1 tour', value: 1 }, { name: `${SERIE} tours`, value: SERIE }));

const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const ETAPE_MS = 800; // entre l'arrêt de deux rouleaux
const virgule = (x) => String(x).replace('.', ',');

/** Les rouleaux : les `arretes` premiers montrent leur symbole, les autres tournent encore (❔). */
const ligne = (rouleaux, arretes = 3) => rouleaux.map((x, i) => (i < arretes ? x.s : '❔')).join('  ');
const cagnotteTexte = () => `💰 Cagnotte : ${abr(montantCagnotte())} 🪙`;

/** Boutons de fin : rejouer pareil, changer 1 ↔ 10 tours, table des gains, solde. */
function boutons(user, mise, tours, jetons) {
  const autre = tours === 1 ? SERIE : 1;
  return rangee(
    btn(`machine:rejouer:${user.id}:${mise}:${tours}`, tours === 1 ? 'Rejouer' : `Rejouer ×${tours}`, ButtonStyle.Primary, '🔁'),
    btn(`machine:rejouer:${user.id}:${mise}:${autre}`, `×${autre} · ${abr(mise * autre)} 🪙`, ButtonStyle.Secondary, '🎰'),
    btn(`machine:gains:${user.id}`, 'Gains', ButtonStyle.Secondary, '📋'),
    btn('solde:rien', `Solde : ${abr(jetons)} 🪙`).setDisabled(true),
  );
}

/** Couleur de la carte selon le bénéfice. */
const couleurDe = (net, jackpot) => (jackpot ? COULEURS.jackpot : net > 0 ? COULEURS.gain : net === 0 ? COULEURS.egalite : COULEURS.perte);

// ─── Un seul tour : les rouleaux s'arrêtent un par un ───────────────────────

const enCours = (mise, rouleaux, arretes) => carte(COULEURS.tapis, [
  `## ${ligne(rouleaux, arretes)}`,
  sub(`🎰 ça tourne… · mise ${abr(mise)} 🪙 · ${cagnotteTexte()}`),
]);

function finUnTour(user, mise, t, partCagnotte, jetons) {
  const net = gain(mise, t.res) - mise + partCagnotte;
  const titre = t.res.jackpot ? `### 🎉 JACKPOT ! ${signe(net)} 🪙`
    : t.res.multi > 1 ? `### ✅ ${t.res.texte} ${signe(net)} 🪙`
      : t.res.multi === 1 ? `### ↩️ ${t.res.texte}`
        : `### ❌ Perdu · ${signe(net)} 🪙`;
  return carte(couleurDe(net, t.res.jackpot), [
    `## ${ligne(t.rouleaux)}`,
    titre,
    partCagnotte > 0 && `💰 dont **${abr(partCagnotte)} 🪙** de la cagnotte !`,
    sub(`mise ${abr(mise)} 🪙${t.res.multi > 1 ? ` · ×${virgule(t.res.multi)}` : ''} · ${cagnotteTexte()}`),
    boutons(user, mise, 1, jetons),
  ]);
}

// ─── Plusieurs tours d'un coup : la liste des tirages et le bilan ───────────

/** Une ligne de la liste : le bénéfice réel du tour (pas ce que la machine rend). */
function ligneSerie(mise, t) {
  if (t.res.jackpot) return `${ligne(t.rouleaux)}  **${signe(gain(mise, t.res) - mise)}** 🎉`;
  if (t.res.multi > 1) return `${ligne(t.rouleaux)}  **${signe(gain(mise, t.res) - mise)}**`;
  if (t.res.multi === 1) return `${ligne(t.rouleaux)}  ↩️`;
  return ligne(t.rouleaux);
}

function finSerie(user, mise, tirages, partCagnotte, jetons) {
  const net = tirages.reduce((s, t) => s + gain(mise, t.res) - mise, 0) + partCagnotte;
  const gagnants = tirages.filter((t) => t.res.multi > 1).length;
  const rendus = tirages.filter((t) => t.res.multi === 1).length;
  return carte(couleurDe(net, tirages.some((t) => t.res.jackpot)), [
    sub(`🎰 ${tirages.length} tours · ${abr(mise)} 🪙 chacun · ↩️ = mise rendue`),
    tirages.map((t) => ligneSerie(mise, t)).join('\n'),
    SEP,
    `### ${net > 0 ? '✅' : net === 0 ? '🤝' : '❌'} Bilan : ${signe(net)} 🪙`,
    partCagnotte > 0 && `💰 dont **${abr(partCagnotte)} 🪙** de la cagnotte !`,
    sub(`${gagnants} gagnant${gagnants > 1 ? 's' : ''} · ${rendus} remboursé${rendus > 1 ? 's' : ''} · ${cagnotteTexte()}`),
    boutons(user, mise, tirages.length, jetons),
  ]);
}

// ─── Partie ─────────────────────────────────────────────────────────────────

async function jouer(interaction, mise, tours, depuisBouton) {
  const user = interaction.user;
  const m = miser(user, mise, tours);
  if (m.erreur) return interaction.reply(refusMise(user, m.erreur));
  alimenterCagnotte(mise * tours);

  // Les résultats sont tirés et payés tout de suite : l'animation n'est que de l'affichage
  const tirages = Array.from({ length: tours }, () => {
    const rouleaux = tirer();
    return { rouleaux, res: resultat(rouleaux) };
  });
  const retour = tirages.reduce((s, t) => s + gain(mise, t.res), 0);
  const meilleur = Math.max(0, ...tirages.map((t) => gain(mise, t.res) - mise));
  regler(user, mise * tours, retour, { plusGros: meilleur });
  let partCagnotte = 0;
  for (const t of tirages) if (t.res.jackpot) partCagnotte += gagnerCagnotte(user, mise);
  const jetons = joueur(user).jetons;

  const afficher = (msg) => (depuisBouton ? interaction.update(msg) : interaction.reply(msg));
  if (tours === 1) {
    const t = tirages[0];
    await afficher(enCours(mise, t.rouleaux, 0));
    for (const arretes of [1, 2]) {
      await pause(ETAPE_MS);
      await interaction.editReply(enCours(mise, t.rouleaux, arretes));
    }
    await pause(ETAPE_MS);
    await interaction.editReply(finUnTour(user, mise, t, partCagnotte, jetons));
  } else {
    await afficher(carte(COULEURS.tapis, ['## ❔  ❔  ❔', sub(`🎰 ${tours} tours en cours… · ${abr(mise)} 🪙 chacun`)]));
    await pause(ETAPE_MS * 1.5);
    await interaction.editReply(finSerie(user, mise, tirages, partCagnotte, jetons));
  }

  if (partCagnotte > 0) {
    await interaction.followUp(`🎉 **JACKPOT !** **${user.username}** aligne 7️⃣ 7️⃣ 7️⃣ et rafle **${abr(partCagnotte)} 🪙** de la cagnotte commune !`);
  }
}

export async function execute(interaction) {
  await jouer(interaction, interaction.options.getInteger('mise'), interaction.options.getInteger('tours') ?? 1, false);
}

export async function bouton(interaction, [action, proprietaire, mise, tours]) {
  if (action === 'gains') {
    const lignes = [...SYMBOLES].reverse().map((x) => `${x.s} ${x.s} ${x.s} → **×${x.triple}**${x.paire > 1 ? ` · ${x.s} ${x.s} → ×${virgule(x.paire)}` : x.paire === 1 ? ` · ${x.s} ${x.s} → mise rendue` : ''}`);
    return interaction.reply(info([
      '**📋 Table des gains** (multiplie ta mise)',
      ...lignes,
      '',
      '⭐ **Joker** : complète un triple (🍒 ⭐ 🍒 = trois cerises), mais ne fait pas de paire.',
      'Une paire compte n\'importe où sur la ligne.',
      `💰 **Cagnotte** : 1 % de chaque mise y part. Trois **vrais** 7️⃣ (sans joker) la gagnent : entière dès ${abr(CAGNOTTE.miseEntiere)} 🪙 de mise, sinon une part (mise 100 → 10 %).`,
    ].join('\n')));
  }
  if (interaction.user.id !== proprietaire) return interaction.reply(info('Lance ta propre partie avec `/machine` !'));
  await jouer(interaction, Number(mise), Number(tours) || 1, true);
}
