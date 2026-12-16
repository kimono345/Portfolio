// Affichage d'un combat : résumé (vainqueur, MVP, dégâts par personnage) et journal tour par tour.
import { ButtonStyle } from 'discord.js';
import { mvp } from './battle.js';
import { ELEMENTS, ROLES, RARETES } from './regles.js';
import { carte, sub, SEP, rangee, bouton, nb, COULEURS } from './ui.js';

const icone = (u) => `${ELEMENTS[u.element].emoji}${ROLES[u.role].emoji}`;

/** Lignes du résumé d'une équipe. */
function blocEquipe(res, camp, titre) {
  const us = res.unites.filter((u) => u.camp === camp);
  return [
    `**${titre}**`,
    ...us.map((u) => {
      const etat = u.pv > 0 ? `❤️ ${nb(u.pv)}/${nb(u.pvMax)}` : '💀';
      const soins = u.stats.soins ? ` · 💚 ${nb(u.stats.soins)}` : '';
      return `${RARETES[u.def.rarete].emoji} ${icone(u)} ${u.nom} · ⚔️ ${nb(u.stats.degats)}${soins} · ${etat}`;
    }),
  ];
}

/** Résumé d'un combat. noms = [attaquant, défenseur] ; image = { bloc, fichier } de l'arène (facultatif). */
export function resume(res, { titre, noms, recompense, boutons = [], image = null }) {
  const g = res.gagnant;
  const m = mvp(res);
  const couleur = g === 'A' ? COULEURS.succes : g === 'B' ? COULEURS.erreur : COULEURS.neutre;
  return carte(couleur, [
    `### ${titre}`,
    g ? `🏆 **${noms[g === 'A' ? 0 : 1]}** gagne en ${res.tours} tours` : `🤝 Match nul après ${res.tours} tours`,
    sub(`⭐ MVP : ${m.nom} (${nb(m.stats.degats)} dégâts${m.stats.soins ? `, ${nb(m.stats.soins)} soins` : ''})`),
    image?.bloc,
    SEP,
    blocEquipe(res, 'A', `🔵 ${noms[0]}`),
    SEP,
    blocEquipe(res, 'B', `🔴 ${noms[1]}`),
    recompense ? [SEP, recompense] : null,
    boutons.length ? rangee(boutons) : null,
  ], { fichiers: [image?.fichier] });
}

/** Pages du journal : les tours sont regroupés jusqu'à environ 3 000 caractères par page. */
export function pagesJournal(res) {
  const pages = [];
  let page = '';
  let tour = 0;
  for (const l of res.journal) {
    let ligne = '';
    if (l.tour !== tour) { tour = l.tour; ligne += `\n**Tour ${tour}**\n`; }
    ligne += `${l.t}\n`;
    if (page.length + ligne.length > 3000) { pages.push(page); page = ''; }
    page += ligne;
  }
  if (page) pages.push(page);
  return pages.length ? pages : ['*Journal vide.*'];
}

/** Écran d'une page du journal (message visible par le joueur seul). */
export function ecranJournal(res, idCombat, page, titre) {
  const pages = pagesJournal(res);
  const p = Math.max(0, Math.min(page, pages.length - 1));
  return carte(COULEURS.info, [
    `### 📜 ${titre}`,
    sub(`Combat n°${idCombat} · page ${p + 1}/${pages.length} · 🔵 attaquant · 🔴 défenseur · 💥 critique · ⬆️ avantage d'élément · ⬇️ désavantage`),
    pages[p].trim(),
    rangee(
      bouton(`defi:journal:${idCombat}:${p - 1}`, '◀', ButtonStyle.Secondary, null, p === 0),
      bouton(`defi:journal:${idCombat}:${p + 1}`, '▶', ButtonStyle.Secondary, null, p >= pages.length - 1),
    ),
  ], { ephemere: true });
}
