// Petites fonctions partagées par les écrans du jeu web.
import { INFOS } from './moteur/jeu/infos.js';
import { moderne } from './style.js';

export const MOI = 'moi';
export const $ = (id) => document.getElementById(id);
export const nb = (n) => n.toLocaleString('fr-FR');
export const ic = (nom) => `<svg class="ic" aria-hidden="true"><use href="#${nom}"/></svg>`;
export const cristaux = (n) => `<span class="nb">${nb(n)} ${ic('cristal')}<span class="vh">Cristaux</span></span>`;
export const or = (n) => `<span class="nb">${nb(n)} ${ic('or')}<span class="vh">Or</span></span>`;
/** Image d'un boss de la Zone Exclusive. */
const imageBoss = (id) => `./boss/${id}.${INFOS[id].img}?v=${INFOS[id].v}`;
/** Illustration nette d'un héros, dans le style Moderne seulement (jouer/moderne/heros). null : son image pixel sert aux deux styles. */
const nette = (id) => (moderne() && INFOS[id].net ? `./moderne/heros/${id}.webp?v=${INFOS[id].net}` : null);
export const grande = (id) => (INFOS[id].boss ? imageBoss(id) : nette(id) ?? `../img/${id}.jpg?v=${INFOS[id].v}`);
/** Portrait animé (GIF du bot, publié avec le portfolio) : invocation des SR et des SSR. */
export const animee = (id) => (INFOS[id].boss ? imageBoss(id) : nette(id) ?? `../../botdiscord/VirtualGacha/images/${id}.gif?v=${INFOS[id].v}`);
export const petite = (id) => (INFOS[id].boss ? imageBoss(id) : nette(id) ?? `../cartes/${id}.png?v=${INFOS[id].v}`);
/** Après un changement de style : les héros déjà à l'écran prennent l'image du nouveau style. */
export function changerImages() {
  for (const im of document.images) {
    const id = /\/(?:img|cartes|heros)\/([a-z-]+)\.(?:jpg|png|webp)/.exec(im.getAttribute('src'))?.[1];
    if (!INFOS[id]?.net) continue;
    im.removeAttribute('srcset'); im.src = grande(id);
  }
}
/** « Malrik, Seigneur des Ombres » → « Malrik » */
export const court = (nom) => nom.split(/,| l['’]/)[0];
/** Le joueur a demandé moins d'animations à son appareil. */
export const calme = matchMedia('(prefers-reduced-motion: reduce)');

let finToast;
export function toast(texte) {
  $('toast').textContent = texte;
  $('toast').classList.add('on');
  clearTimeout(finToast);
  finToast = setTimeout(() => $('toast').classList.remove('on'), 3200);
}

export const boite = $('boite');
export function ouvrirBoite(titre, contenu, boutons) {
  boite.innerHTML = `<h2 id="tb">${titre}</h2>${contenu}<div class="bts">${boutons}</div>`;
  boite.setAttribute('aria-labelledby', 'tb');
  if (!boite.open) boite.showModal();
}
export const ANNULER = '<button class="bt" data-a="annuler">Annuler</button>';
