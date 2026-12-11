import { SlashCommandBuilder, ButtonStyle } from 'discord.js';
import { ATTAQUES, COMPETENCES, TALENTS } from '../jeu/catalogue.js';
import { BOOSTS, RARETES } from '../jeu/boosts.js';
import { REGLES } from '../jeu/moteur.js';
import { OBJETS, CATEGORIES } from '../jeu/objets.js';
import { ULTIMES } from '../jeu/ultimes.js';
import { carte, rangee, bouton as btn, sub, COULEURS, coutTexte } from '../jeu/ui.js';

export const data = new SlashCommandBuilder()
  .setName('catalogue')
  .setDescription('Toutes les attaques, compétences, talents et boosts avec leurs effets');

const moitie = Math.ceil(COMPETENCES.length / 2);
const PAGES = {
  attaques: { titre: '🗡️ Attaques de base', label: 'Attaques', intro: 'Gratuites, mais petites : les compétences font le gros des dégâts. ⏩ Vitesse d\'attaque (AGI, Arc tempête, Tempo mortel) : chaque tranche de 100 % rejoue ton attaque une fois de plus, le reste est une chance d\'un coup en plus.', items: ATTAQUES },
  comps1: { titre: `✨ Compétences · 1/2`, label: 'Compétences 1', intro: 'Tu en choisis 2. Elles coûtent du Mana (ou des PV).', items: COMPETENCES.slice(0, moitie) },
  comps2: { titre: `✨ Compétences · 2/2`, label: 'Compétences 2', intro: 'Tu en choisis 2. Elles coûtent du Mana (ou des PV).', items: COMPETENCES.slice(moitie) },
  talents: { titre: '🌟 Talents passifs', label: 'Talents', intro: 'Tu en choisis 1. Toujours actif.', items: TALENTS },
  ultimes: { titre: '⚡ Ultimes', label: 'Ultimes', intro: 'Tu en choisis 1. Tu le lances à chaque fois que ta jauge est pleine, puis elle repart de zéro. Elle monte de 17 par tour : ⚡ rapide (jauge de 70) tous les 5 tours · 🔸 normal (100) tous les 6 tours · 🔶 lent (130) tous les 8 tours. Les ultimes défensifs (Prière, Rage indomptable, Volonté du colosse) se rechargent 35 % moins vite.', items: ULTIMES },
  objets: { titre: '🛒 Objets', label: 'Objets',
    intro: 'Pendant un duel, chacun choisit dans la liste : tour 1 objet de départ · tour 5 gros objet · tour 7 bottes · tour 10 2e gros objet.', items: OBJETS },
  boosts: { titre: '🎁 Boosts de combat', label: 'Boosts',
    intro: `Après les objets, aux tours ${Object.entries(REGLES.calendrier).filter(([, e]) => e === 'boost').map(([t]) => t).join(', ')} : chacun choisit 1 boost parmi 3 tirés au hasard. 1 relance par duel.`, items: BOOSTS },
};

function ecran(page) {
  const p = PAGES[page] ?? PAGES.attaques;
  const ligne = (x) => {
    const tete = x.ultime ? [x.pour ? x.pour.toUpperCase() : 'tous profils', x.prioritaire ? 'joue en premier' : null].filter(Boolean).join(' · ')
      : [x.type, x.cout !== undefined || x.coutPV ? coutTexte(x) : null, x.prioritaire ? 'joue en premier' : null].filter(Boolean).join(' · ');
    return `${x.emoji} **${x.nom}**${tete ? ` · ${tete}` : ''}\n${sub(x.texte)}`;
  };
  let corps;
  if (page === 'objets') {
    const liste = (os) => os.map((o) => `${o.emoji} **${o.nom}** · ${o.texte}`).join('\n');
    corps = Object.entries(CATEGORIES).flatMap(([c, info]) => (c === 'gros'
      ? [`**${info.emoji} Gros objets spécialistes** (une stat, beaucoup)\n${liste(p.items.filter((o) => o.cat === c && o.famille === 'spe'))}`,
        `**${info.emoji} Gros objets polyvalents** (plusieurs stats)\n${liste(p.items.filter((o) => o.cat === c && o.famille !== 'spe'))}`]
      : [`**${info.emoji} ${info.nom}**\n${liste(p.items.filter((o) => o.cat === c))}`]));
  } else if (page === 'boosts') {
    corps = Object.entries(RARETES).map(([r, info]) =>
      `**${info.emoji} ${info.nom}**\n${p.items.filter((b) => b.rarete === r).map((b) => `${b.emoji} **${b.nom}** · ${b.texte}`).join('\n')}`);
  } else corps = p.items.map(ligne);
  return carte(COULEURS.info, [
    `### ${p.titre}`,
    sub(p.intro),
    ...corps,
    ...[Object.entries(PAGES).slice(0, 4), Object.entries(PAGES).slice(4)].map((ligne) =>
      rangee(ligne.map(([id, x]) => btn(`catalogue:page:${id}`, x.label, id === page ? ButtonStyle.Primary : ButtonStyle.Secondary)))),
  ], { ephemere: true });
}

export async function execute(interaction) {
  await interaction.reply(ecran('attaques'));
}

export async function bouton(interaction, [action, page]) {
  if (action === 'page') await interaction.update(ecran(page));
}
