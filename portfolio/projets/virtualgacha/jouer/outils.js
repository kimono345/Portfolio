// Petites fonctions partagées par les écrans du jeu web.
import { INFOS } from './moteur/jeu/infos.js';

export const MOI = 'moi';
export const $ = (id) => document.getElementById(id);
export const nb = (n) => n.toLocaleString('fr-FR');
export const ic = (nom) => `<svg class="ic" aria-hidden="true"><use href="#${nom}"/></svg>`;
export const cristaux = (n) => `<span class="nb">${nb(n)} ${ic('cristal')}<span class="vh">Cristaux</span></span>`;
export const or = (n) => `<span class="nb">${nb(n)} ${ic('or')}<span class="vh">Or</span></span>`;
/** Image d'un boss de la Zone Exclusive (dessin provisoire). */
const imageBoss = (id) => `./boss/${id}.svg?v=${INFOS[id].v}`;
export const grande = (id) => (INFOS[id].boss ? imageBoss(id) : `../img/${id}.jpg?v=${INFOS[id].v}`);
/** Portrait animé (GIF du bot, publié avec le portfolio) : invocation des SR et des SSR. */
export const animee = (id) => (INFOS[id].boss ? imageBoss(id) : `../../botdiscord/VirtualGacha/images/${id}.gif?v=${INFOS[id].v}`);
export const petite = (id) => (INFOS[id].boss ? imageBoss(id) : `../cartes/${id}.png?v=${INFOS[id].v}`);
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
