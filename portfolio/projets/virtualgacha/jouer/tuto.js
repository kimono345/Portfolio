// Tuto des nouveaux joueurs : la quête en cours, et la fenêtre du cadeau de fin. Les règles sont dans moteur/tuto.js.
import { TUTO, CADEAU, quete } from './moteur/tuto.js';
import { ECO } from './moteur/jeu/regles.js';
import { nb, cristaux, or, ouvrirBoite } from './outils.js';

const invocations = nb(CADEAU.cristaux / ECO.prixInvocation);
const bouton = (q, heros) => (q.pret ? '<button class="bt fort" data-a="quete">Prendre</button>' : `<a class="bt fort" href="#${q.ou === 'heros' ? heros ?? 'collection' : q.ou}">Y aller</a>`);

/** Carte de la quête en cours. heros : identifiant du héros dont ouvrir la fiche. seule : sans bouton « Y aller », quand l'écran en a déjà un. */
export function carteQuete(heros, seule = false) {
  const q = quete();
  if (!q) return '';
  return `<section class="tuto${q.pret ? ' pret' : ''}" aria-label="Quête en cours"><p class="tu-n"><span>Quête ${q.n} sur ${TUTO.length}</span><span class="tu-p" aria-hidden="true">${TUTO.map((_, i) => `<i${i < q.n - 1 ? ' class="ok"' : ''}></i>`).join('')}</span></p>
<div class="tu-q"><div><h3>${q.nom}</h3><p>${q.pret ? `Terminé ! Ta récompense : ${or(q.or)}` : q.aide}</p></div>${seule && !q.pret ? '' : bouton(q, heros)}</div>
<p class="tu-c">À la fin : <b>${invocations} invocations</b> ${cristaux(CADEAU.cristaux)} ${or(CADEAU.or)}, le combat auto et la vitesse x5</p></section>`;
}
/** Même quête, en ligne dans « Tes débuts » : pour les parties commencées avant le tuto. */
export function ligneQuete(heros) {
  const q = quete();
  return q ? `<h3>Tuto</h3><ul class="obj"><li><div><b>${q.nom}</b><span class="av"><i style="width:${((q.n - 1) / TUTO.length) * 100}%"></i></span><span>Quête ${q.n} sur ${TUTO.length} · à la fin : ${cristaux(CADEAU.cristaux)} ${or(CADEAU.or)}</span></div>${bouton(q, heros)}</li></ul>` : '';
}
/** Fenêtre de fin. g : ce qui vient d'être reçu ; ancien : le jeu était déjà ouvert. */
export function feterTuto(g, ancien) {
  ouvrirBoite('Tuto terminé !', `<div class="tu-fin"><p><b>${nb(g.cristaux)}</b>Cristaux</p><p><b>${nb(g.or)}</b>Or</p></div><p>De quoi faire <b>${invocations} invocations</b>, et monter tes nouveaux héros.</p>${ancien ? '' : `<h3>Tout le jeu est ouvert</h3><ul class="regles"><li>Invocations : commence par la bannière débutant, à moitié prix, avec un SSR que tu choisis.</li><li>En combat : Auto, « Passer à la fin » et la vitesse x5.</li><li>Signal du jour et coffre, sur l’accueil.</li><li>Missions du jour et de la semaine.</li><li>Débuts : sept jours de cadeaux et de nouveaux objectifs.</li></ul>`}`, '<button class="bt" data-a="annuler">Plus tard</button><a class="bt fort" href="#invocation">Invoquer</a>');
}
