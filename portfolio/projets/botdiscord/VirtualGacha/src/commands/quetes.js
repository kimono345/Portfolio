import { SlashCommandBuilder } from 'discord.js';
import * as db from '../db.js';
import { QUETES, quetesDuJour } from '../jeu/quetes.js';
import { prochainMinuit } from '../jeu/compte.js';
import { ECO, CRISTAL, OR } from '../jeu/regles.js';
import { carte, sub, SEP, info, nb, COULEURS } from '../jeu/ui.js';

export const data = new SlashCommandBuilder()
  .setName('quetes')
  .setDescription('Tes quêtes du jour');

/** Barre de progression : ▰▰▰▱▱ */
function barre(n, cible) {
  const plein = Math.round((n / cible) * 10);
  return '▰'.repeat(plein) + '▱'.repeat(10 - plein);
}

export async function execute(interaction) {
  const id = interaction.user.id;
  if (!db.joueur(id)) return interaction.reply(info('Crée d\'abord ton compte avec `/start`.'));
  const l = quetesDuJour(id);
  const faites = l.filter((q) => q.fait).length;
  return interaction.reply(carte(faites === l.length ? COULEURS.succes : COULEURS.info, [
    `### 🎯 Quêtes du jour · ${faites}/${l.length}`,
    sub(`+${ECO.queteCristaux} ${CRISTAL} par quête · +${nb(ECO.quetesBonusOr)} ${OR} quand les ${l.length} sont faites · nouvelles quêtes <t:${Math.floor(prochainMinuit() / 1000)}:R>`),
    SEP,
    l.map((q) => {
      const Q = QUETES[q.id];
      const avance = Q.cible > 1 ? ` · ${nb(q.n)}/${nb(Q.cible)}` : '';
      return q.fait
        ? `✅ ~~${Q.texte}~~`
        : `${Q.emoji} ${Q.texte}${avance}\n${sub(barre(q.n, Q.cible))}`;
    }),
    faites === l.length ? [SEP, `🏅 Tout est fait pour aujourd'hui.`] : null,
  ], { ephemere: true }));
}
