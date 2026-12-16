import { SlashCommandBuilder } from 'discord.js';
import * as db from '../db.js';
import { suivre } from '../jeu/quetes.js';
import { invoquer, payer } from '../jeu/invocation.js';
import { animer, piedInvocation } from '../jeu/autel.js';
import { ECO, RARETES, CRISTAL } from '../jeu/regles.js';
import { carte, sub, info, COULEURS } from '../jeu/ui.js';

export const data = new SlashCommandBuilder()
  .setName('invoquer')
  .setDescription('Invoquer des personnages (x1 ou x10)');

const pct = (x) => `${(x * 100).toLocaleString('fr-FR')} %`;

export async function execute(interaction) {
  const id = interaction.user.id;
  if (!db.joueur(id)) return interaction.reply(info('Crée d\'abord ton compte avec `/start`.'));
  return interaction.reply(carte(COULEURS.info, [
    '### 🔮 Autel des invocations',
    `x1 : **${ECO.prixInvocation}** ${CRISTAL} · x10 : **${ECO.prixX10}** ${CRISTAL}`,
    sub(`Taux : ${Object.entries(RARETES).map(([r, x]) => `${x.emoji} ${r} ${pct(x.taux)}`).join(' · ')} · Lumière / Ombre : 25 % de chaque rareté`),
    sub(`Pity : chances de SSR en hausse à chaque essai dès la ${ECO.pityDouce}e invocation sans SSR, SSR garanti à la ${ECO.pity}e (la ${ECO.premierSSR}e pour ton premier SSR) · SR ou mieux garanti toutes les ${ECO.pitySR} invocations`),
    ...piedInvocation(id),
  ]));
}

export async function bouton(interaction, [action, proprio]) {
  if (interaction.user.id !== proprio) return interaction.reply(info('Ce n\'est pas ton autel : lance `/invoquer`.'));
  const n = action === 'x10' ? 10 : 1;
  const prix = n === 10 ? ECO.prixX10 : ECO.prixInvocation;
  if (!payer(proprio, prix)) return interaction.reply(info(`Il te faut ${prix} ${CRISTAL} pour cette invocation.`));
  const res = invoquer(proprio, n);
  await animer(proprio, res, n === 10 ? 'Invocation x10' : 'Invocation',
    (m) => interaction.update(m), (m) => interaction.editReply(m));
  return suivre(interaction, proprio, [['invoquer', n]]);
}
