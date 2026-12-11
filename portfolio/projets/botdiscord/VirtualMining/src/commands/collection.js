import { SlashCommandBuilder } from 'discord.js';
import { RARETES, COUCHES, MINERAIS } from '../jeu/donnees.js';
import { inventaire, joueurExiste } from '../db.js';
import { carte, menuNav, entete, SEP, sub, abr } from '../jeu/ui.js';
import { barre } from '../jeu/moteur.js';

export const data = new SlashCommandBuilder()
  .setName('collection')
  .setDescription('Les minerais que tu as découverts')
  .addUserOption((o) => o.setName('membre').setDescription('Le mineur (toi par défaut)'));

/** Collection de `cible`, vue par `lecteur`. */
export function vue(lecteur, cible) {
  const totaux = new Map(inventaire(cible.id).filter((l) => l.total > 0).map((l) => [l.minerai, l.total]));
  const nb = [...MINERAIS.keys()].filter((id) => totaux.has(id)).length;
  const j = joueurExiste(cible.id);

  const blocs = [entete(lecteur.id, `📖 Collection${cible.id === lecteur.id ? '' : ` de ${cible.username}`}`, `${barre(nb / MINERAIS.size)} ${nb} / ${MINERAIS.size} minerais découverts`)];
  for (const couche of COUCHES) {
    const trouves = couche.minerais.filter(([id]) => totaux.has(id)).length;
    blocs.push(SEP, `**${couche.emoji} ${couche.nom}** · ${trouves === 6 ? '✅ complète' : `${trouves}/6`}`,
      sub(couche.minerais.map(([id, nom, emoji], r) => (totaux.has(id)
        ? `${RARETES[r].emoji} ${emoji} ${nom} ×${abr(totaux.get(id))}`
        : `${RARETES[r].emoji} ❓`)).join(' · ')));
  }
  blocs.push(SEP, menuNav(lecteur.id, 'collection'));
  return carte(COUCHES[j?.couche ?? 0].couleur, blocs);
}

export async function execute(interaction) {
  await interaction.reply(vue(interaction.user, interaction.options.getUser('membre') ?? interaction.user));
}
