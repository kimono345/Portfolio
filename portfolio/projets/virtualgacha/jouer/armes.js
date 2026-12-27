// Armes : l'écran des armes possédées, la fiche d'une arme et le choix de l'arme d'un personnage.
import * as db from './moteur/db.js';
import { NIVEAUX, ARSENAL, choixArme, choisirArme, equiperArme, ameliorerArme } from './moteur/web.js';
import { ARMES, arme, bonusArme, texteBonus, texteEffet, texteValeur, coutArme, plafondArme, ARME_EVEIL_MAX, DOUBLON_ARME } from './moteur/jeu/armes.js';
import { personnage, PERSONNAGES } from './moteur/jeu/personnages.js';
import { ROLES, ORDRE_RARETES, eveil } from './moteur/jeu/regles.js';
import { puissance } from './moteur/jeu/equipe.js';
import { IMAGES_ARMES } from './moteur/jeu/infos.js';
import { vitrail } from './decor.js';
import { son } from './sons.js';
import { COURT, declarer, ouvrirAtelier } from './atelier.js';
import { MOI, or, petite, court, toast, boite, ouvrirBoite } from './outils.js';

// Dessins provisoires, tant que l'arme n'a pas son image (illustrations/armes/<id>.png du bot). m : métal, b : bois ou poignée, r : couleur de la rareté.
const DESSINS = {
  epee: '<path class="m" d="M33 3 37 7 18 28 12 22z"/><path class="b" d="M8 20 20 32 17 35 12 30 6 37 3 34 10 28 5 23z"/>',
  bouclier: '<path class="b" d="M6 5H34V20Q34 31 20 37 6 31 6 20z"/><path class="m" d="M17 5H23V36L20 37 17 36zM6 15H34V20H6z"/>',
  marteau: '<path class="b" d="M17 14H23V38H17z"/><path class="m" d="M5 4H35V17H5z"/><path class="r" d="M16 4H24V17H16z"/>',
  dague: '<path class="m" d="M20 2 25 10V23H15V10z"/><path class="r" d="M9 23H31V27H9z"/><path class="b" d="M17 27H23V37H17z"/>',
  arc: '<path class="b" d="M12 2Q34 8 34 20 34 32 12 38L15 34Q28 29 28 20 28 11 15 6z"/><path class="t" d="M14 4V36"/><path class="m" d="M3 18.500H24V21.500H3z"/><path class="r" d="M24 15 32 20 24 25z"/>',
  grimoire: '<path class="r" d="M6 4H34V36H6z"/><path class="m" d="M10 4H13V36H10z"/><path class="m" d="M23.500 11 29 20 23.500 29 18 20z"/><path class="b" d="M23.500 16 26 20 23.500 24 21 20z"/>',
  sceptre: '<path class="b" d="M18 17H22V38H18z"/><path class="m" d="M8 9Q8 20 20 20 32 20 32 9L28 12Q27 16 20 16 13 16 12 12z"/><circle class="r" cx="20" cy="8" r="6"/>',
  egide: '<path class="m" d="M20 2 35 7V20Q35 31 20 38 5 31 5 20V7z"/><path class="r" d="M20 8 29 11V20Q29 27 20 32 11 27 11 20V11z"/><path class="m" d="M18 11H22V29H18zM12 17H28V21H12z"/>',
  crepuscule: '<path class="m" d="M38 2Q36 22 17 27L12 22Q21 18 38 2z"/><path class="r" d="M38 2Q30 18 14 24L12 22Q21 18 38 2z"/><path class="b" d="M9 18 21 30 18 33 13 29 6 37 3 34 10 26 6 21z"/>',
  sablier: '<path class="b" d="M7 2H33V7H7zM7 33H33V38H7z"/><path class="m" d="M10 7H30Q30 16 22 20 30 24 30 33H10Q10 24 18 20 10 16 10 7z"/><path class="r" d="M13 12H27Q25 16 20 18 15 16 13 12zM20 24Q26 27 27 33H13Q14 27 20 24z"/>',
  calice: '<path class="r" d="M8 4H32Q33 20 20 22 7 20 8 4z"/><path class="m" d="M7 3H33V8H7zM18 21H22V31H18zM11 31H29V37H11z"/><circle class="b" cx="20" cy="14" r="3"/>',
  chaines: '<path class="m" fill-rule="evenodd" d="M4 4H20V16H4zM8 8V12H16V8zM20 24H36V36H20zM24 28V32H32V28z"/><path class="r" fill-rule="evenodd" d="M12 11H28V29H12zM16 15V25H24V15z"/>',
  fronde: '<path class="b" d="M18 20H22V38H18zM10 4H14V16L20 22 26 16V4H30V18L22 26H18L10 18z"/><path class="t" d="M12 5Q20 14 28 5"/><circle class="r" cx="20" cy="10" r="3"/>',
  cape: '<path class="r" d="M10 4H30L36 36H4z"/><path class="m" d="M10 4H30V9H10z"/><path class="b" d="M18 9H22L24 36H16z"/>',
  torche: '<path class="b" d="M17 16H23L21 38H19z"/><path class="m" d="M14 13H26V18H14z"/><path class="r" d="M20 1Q29 8 25 13H15Q11 8 20 1z"/><path class="m" d="M20 6Q23 10 21 13H19Q17 10 20 6z"/>',
  banniere: '<path class="b" d="M8 2H12V38H8z"/><path class="r" d="M12 4H34L28 12 34 20H12z"/><path class="m" d="M18 9H24V15H18z"/>',
  miroir: '<path class="m" d="M20 3 24 8 30 6 30 12 36 16 31 20 36 24 30 28 30 34 24 32 20 37 16 32 10 34 10 28 4 24 9 20 4 16 10 12 10 6 16 8z"/><circle class="r" cx="20" cy="20" r="9"/><path class="b" d="M16 16H20V20H16z"/>',
  encensoir: '<path class="t" d="M20 2V12"/><path class="m" d="M11 12H29V16H11z"/><path class="r" d="M10 16H30Q30 32 20 32 10 32 10 16z"/><path class="b" d="M14 32H26V36H14z"/><path class="m" d="M17 20H23V24H17z"/>',
  titan: '<path class="r" d="M20 36 4 20Q2 10 10 6 16 4 20 10 24 4 30 6 38 10 36 20z"/><path class="m" d="M10 12H16V16H10zM18 16H22V28H18zM14 20H26V24H14z"/>',
  faucon: '<path class="m" d="M2 20Q20 4 38 20 20 36 2 20z"/><circle class="r" cx="20" cy="20" r="8"/><circle class="b" cx="20" cy="20" r="3"/><path class="r" d="M32 4 36 2 34 8z"/>',
  couronne: '<path class="m" d="M4 14 12 22 20 8 28 22 36 14 32 32H8z"/><path class="r" d="M8 28H32V34H8z"/><circle class="b" cx="20" cy="22" r="3"/>',
  // Troisième série : dessins provisoires
  serpe: '<path class="b" d="M8 26 14 32 9 38 3 32z"/><path class="m" d="M12 28Q34 26 30 8 26 3 18 4 38 -1 38 14 36 34 14 32z"/>',
  masse: '<path class="b" d="M4 33 21 16 25 20 8 37z"/><path class="m" d="M27 2 30 6 35 5 34 10 38 13 34 16 35 21 30 20 27 24 24 20 19 21 20 16 16 13 20 10 19 5 24 6z"/><circle class="r" cx="27" cy="13" r="5"/>',
  clochette: '<path class="b" d="M17 2H23V8H17z"/><path class="m" d="M20 7Q31 9 31 22L35 30H5L9 22Q9 9 20 7z"/><path class="r" d="M7 26H33L35 30H5z"/><circle class="b" cx="20" cy="34" r="4"/>',
  pelerin: '<path class="b" d="M18 8H22V39H18z"/><path class="m" fill-rule="evenodd" d="M20 1A8 8 0 1 0 20 17 8 8 0 1 0 20 1zM20 5A4 4 0 1 1 20 13 4 4 0 1 1 20 5z"/><path class="r" d="M22 20H31V29H22z"/>',
  sanguine: '<path class="m" d="M36 2 34 14 17 28 12 23z"/><path class="r" d="M36 2 34 14 26 20zM30 25Q35 32 30 36 25 32 30 25z"/><path class="b" d="M8 20 20 32 17 35 12 31 6 37 3 34 9 28 5 23z"/>',
  faux: '<path class="b" d="M26 4 30 6 14 39 10 37z"/><path class="m" d="M30 6Q14 0 2 16 14 9 27 12z"/><path class="r" d="M27 12Q14 9 2 16 14 12 26 14z"/>',
  fiole: '<path class="b" d="M15 2H25V7H15z"/><path class="m" d="M17 7H23V15L33 32Q33 38 27 38H13Q7 38 7 32L17 15z"/><path class="r" d="M13 25H27L31 33Q30 36 27 36H13Q10 36 9 33z"/>',
  griffe: '<path class="m" d="M10 3Q17 16 9 32 5 17 10 3zM20 2Q28 18 18 37 13 18 20 2zM31 3Q38 16 28 32 25 17 31 3z"/><path class="r" d="M4 14H36V19H4z"/>',
  tambour: '<path class="r" d="M5 12H35V32Q20 40 5 32z"/><path class="m" d="M5 12Q20 4 35 12 20 20 5 12z"/><path class="b" d="M7 18 14 34H10zM20 20 24 36H16zM33 18 30 34H26z"/>',
  plastron: '<path class="m" d="M7 4H15Q20 10 25 4H33L36 14 31 17V32Q20 40 9 32V17L4 14z"/><path class="r" d="M18 12H22V34H18zM11 18H29V22H11z"/>',
  pavillon: '<path class="b" d="M6 2H10V38H6z"/><path class="r" d="M10 4H36L31 14 36 24H10z"/><path class="m" d="M17 8H27V15H25V19H19V15H17z"/>',
  boussole: '<circle class="b" cx="20" cy="21" r="17"/><circle class="m" cx="20" cy="21" r="12"/><path class="r" d="M27 12 23 24 13 30 17 18z"/><path class="m" d="M17 0H23V5H17z"/>',
  perle: '<path class="r" d="M3 18Q20 -6 37 18L30 22H10z"/><path class="b" d="M3 24H37Q34 38 20 38 6 38 3 24z"/><circle class="m" cx="20" cy="21" r="7"/>',
  saule: '<path class="b" d="M18 6H22L23 39H17z"/><path class="m" d="M20 3Q34 2 36 20 29 9 21 10zM20 3Q6 2 4 20 11 9 19 10z"/><path class="r" d="M30 14Q37 21 33 30 28 22 30 14zM10 14Q3 21 7 30 12 22 10 14z"/>',
  crocs: '<path class="m" d="M4 3Q18 6 16 34 5 24 4 3zM36 3Q22 6 24 34 35 24 36 3z"/><path class="r" d="M4 3Q10 5 12 13L5 11zM36 3Q30 5 28 13L35 11z"/><path class="b" d="M12 5H28V9H12z"/>',
  criniere: '<path class="m" d="M20 1 25 7 33 4 33 12 39 18 34 24 35 32 27 33 20 39 13 33 5 32 6 24 1 18 7 12 7 4 15 7z"/><path class="r" d="M12 13H28V24L20 32 12 24z"/><path class="b" d="M14 17H18V20H14zM22 17H26V20H22zM18 24H22V27H18z"/>',
  lune: '<path class="m" d="M20 1 25 10V24H15V10z"/><path class="r" d="M6 18Q8 30 20 30 32 30 34 18 38 34 20 35 2 34 6 18z"/><path class="b" d="M17 33H23V40H17z"/>',
  eventail: '<path class="r" d="M20 36 2 14Q20 -4 38 14z"/><path class="m" d="M20 36 7 9 11 7zM20 36 18 4H22zM20 36 29 7 33 9z"/><circle class="b" cx="20" cy="35" r="4"/>',
  phare: '<path class="m" d="M14 14H26L30 38H10z"/><path class="r" d="M13 21H27L28 27H12zM13 3H27L29 6H11z"/><path class="b" d="M15 6H25V14H15z"/><path class="m" d="M0 8 13 10 0 13zM40 8 27 10 40 13z"/>',
  ages: '<path class="b" d="M20 3Q38 6 37 24L31 35H9L3 24Q2 6 20 3z"/><path class="m" d="M20 8 28 13V23L20 28 12 23V13z"/><path class="r" d="M30 14 34 24 30 30 22 30 30 25zM10 14 6 24 10 30 18 30 10 25z"/>',
  codex: '<path class="r" d="M2 7Q12 3 20 8 28 3 38 7V34Q28 30 20 35 12 30 2 34z"/><path class="m" d="M5 10Q13 7 18 11V31Q12 28 5 30zM35 10Q27 7 22 11V31Q28 28 35 30z"/><path class="b" fill-rule="evenodd" d="M13 15Q18 15 20 19 22 15 27 15 32 20 27 25 22 25 20 21 18 25 13 25 8 20 13 15zM13 18Q11 20 13 22 16 22 17 20 16 18 13 18zM27 18Q24 18 23 20 24 22 27 22 29 20 27 18z"/>',
  lanterne: '<path class="t" d="M12 9Q20 -4 28 9"/><path class="b" d="M10 8H30V13H10zM9 33H31V38H9z"/><path class="m" d="M11 13H29V33H11z"/><circle class="r" cx="17" cy="20" r="3"/><circle class="r" cx="24" cy="26" r="3"/>',
  harpe: '<path class="b" d="M5 4H11L14 38H6z"/><path class="m" d="M5 3Q16 1 22 9 28 15 37 9L35 16Q26 21 19 14 13 7 5 9zM35 12 14 38H8L31 13z"/><path class="t" d="M15 10V32M20 15V27M25 17V21"/>',
  ambre: '<path class="r" d="M20 37 4 20Q1 8 11 5 17 4 20 10 23 4 29 5 39 8 36 20z"/><path class="m" d="M11 9Q17 8 18 15L9 20Q5 13 11 9z"/><path class="b" d="M20 17 24 24 20 31 16 24z"/>',
  abime: '<path class="b" d="M6 6H34V34H6z"/><path class="m" d="M8 20Q20 8 32 20 20 32 8 20z"/><circle class="r" cx="20" cy="20" r="6"/><path class="b" d="M19 15H21V25H19z"/>',
};
/** Image d'une arme, avec un cadre de la couleur de sa rareté. */
export const imageArme = (id) => `<span class="ar-i k${arme(id).rarete}">${IMAGES_ARMES[id] ? `<img src="../armes/${id}.png?v=${IMAGES_ARMES[id]}" width="256" height="256" alt="">` : `<svg viewBox="0 0 40 40" aria-hidden="true">${DESSINS[id]}</svg>`}</span>`;

const tri = (a, b) => ORDRE_RARETES.indexOf(arme(a.arme).rarete) - ORDRE_RARETES.indexOf(arme(b.arme).rarete) || b.niveau - a.niveau || a.arme.localeCompare(b.arme) || a.id - b.id;
const porteur = (a) => { const r = a.perso && db.persoParId(a.perso); return r ? personnage(r.character_id) : null; };
const effet = (a) => texteEffet({ id: a.arme, stars: a.stars });
const rang = (a) => `niv. ${a.niveau}${a.stars > 1 ? ` · +${eveil(a.stars)}` : ''}`;
const losanges = (stars) => `<div class="ev"><span>Éveil +${eveil(stars)}</span>${Array.from({ length: ARME_EVEIL_MAX - 1 }, (_, i) => `<i${i < eveil(stars) ? ' class="on"' : ''}></i>`).join('')}</div>`;
/** Ce qu'une arme gagnée a apporté : nouvelle, éveil ou Or. */
export const apport = (r) => (r.nouveau ? 'Nouvelle arme !' : r.or ? `<span>Éveil max : +${or(r.or)}</span>` : `Éveil +${eveil(r.stars)}`);
/** Bonus d'une arme, chaque stat en bandeau coloré, comme la stat principale d'un module. */
const bandes = (id, niveau) => Object.entries(bonusArme({ id, niveau })).map(([s, v]) => `<span class="mo-main s-${s}"><i>${COURT[s]}</i><b>+${String(v).replace('.', ',')} %</b></span>`).join('');
/** Carte d'une arme, sur le modèle des modules. a : l'arme possédée ({ niveau, stars }), ou null si elle reste à obtenir. */
export const carteArme = (id, a, attrs = '', fin = '', balise = 'button') => {
  const d = arme(id);
  return `<${balise} class="arm mo-c k${d.rarete}${a ? '' : ' non'}" ${attrs}><span class="mo-img">${imageArme(id)}${a ? `<span class="mo-niv">Nv ${a.niveau}</span>` : ''}</span><span class="mo-d"><span class="mo-l1"><b>${d.nom}</b><span class="mo-rar">${d.rarete}</span>${a?.stars > 1 ? `<span class="mo-rar ev">Éveil +${eveil(a.stars)}</span>` : ''}</span>${bandes(id, a?.niveau ?? 1)}${d.effet ? `<span class="ar-eff">${texteEffet({ id, stars: a?.stars ?? 1 })}.</span>` : ''}${fin}</span></${balise}>`;
};
/** Carte d'une arme gagnée. */
export const carteButin = (r) => carteArme(r.arme, db.armeParId(r.id), 'href="#armes"', `<em>${apport(r)}</em>`, 'a').replace('class="arm mo-c', 'class="arm butin mo-c');
const pourcent = (v) => `+${String(v).replace('.', ',')} %`;
const pct = (x) => `${Math.round(x * 100)} %`;

/** Onglets en haut de la collection : personnages, armes ou modules. */
/** Onglets de la collection, chacun avec son compte. */
export const onglets = (actif) => {
  const n = { collection: `${new Set(db.persos(MOI).map((r) => r.character_id)).size}/${PERSONNAGES.length}`, armes: `${db.armes().length}/${ARMES.length}`, modules: `${db.modules().length}` };
  return `<p class="ongl">${[['collection', 'Personnages'], ['armes', 'Armes'], ['modules', 'Modules']].map(([k, t]) => `<a href="#${k}"${actif === k ? ' aria-current="page"' : ''}>${t}<small>${n[k]}</small></a>`).join('')}</p>`;
};

// La section « À obtenir » de l'écran Armes reste ouverte ou fermée d'un affichage à l'autre.
let manqueOuvert = false;
document.addEventListener('toggle', (e) => { if (e.target.matches?.('details.manque')) manqueOuvert = e.target.open; }, true);

export function ecranArmes() {
  const l = db.armes().sort(tri), manque = ARMES.filter((d) => !l.some((a) => a.arme === d.id)).sort((a, b) => ORDRE_RARETES.indexOf(a.rarete) - ORDRE_RARETES.indexOf(b.rarete));
  return `<div class="in">${onglets('armes')}<div class="tit"><div><h2>Armes</h2><p class="mut">${l.length} sur ${ARMES.length}. Tu les gagnes dans l’Arsenal. Une arme que tu as déjà gagne +1 éveil.</p></div><button class="lien" data-a="chances-armes">Chances</button></div>
${choixArme() ? '<div class="lig"><div><h3>Ton arme du 7e jour t’attend</h3><p>Une arme SSR, au choix.</p></div><button class="bt fort" data-a="choix-arme">Choisir mon arme</button></div>' : ''}
${l.length ? '' : '<p style="margin:14px 0">Tu n’as pas encore d’arme. L’entraînement Facile t’en donnera une dès ta première victoire.</p><p><a class="bt fort" href="#entrainement">Aller combattre</a></p>'}<ul class="arms">${l.map((a) => { const p = porteur(a); return `<li>${carteArme(a.arme, a, `data-a="voir-arme" data-n="${a.id}"`, p ? `<em><img src="${petite(p.id)}" alt="" width="120" height="120">Portée par ${court(p.nom)}</em>` : '')}</li>`; }).join('')}</ul>${manque.length ? `<details class="manque"${manqueOuvert ? ' open' : ''}><summary>À obtenir <small>${manque.length}</small></summary><ul class="arms">${manque.map((d) => `<li>${carteArme(d.id, null, '', '', 'div')}</li>`).join('')}</ul></details>` : ''}</div>`;
}

/** Bande « arme » de la fiche d'un personnage. */
export function bandeArme(r) {
  const a = db.armes().find((x) => x.perso === r.id);
  return a ? carteArme(a.arme, a, `data-a="arme" data-n="${r.id}"`) : `<button class="arm kR" data-a="arme" data-n="${r.id}"><span class="ar-i vide">+</span><span><b>Aucune arme</b><span>Touche pour en équiper une</span></span></button>`;
}
/** Petit bouton « arme » sous une place de l'équipe. */
export function puceArme(r) {
  const a = db.armes().find((x) => x.perso === r.id);
  return `<button class="puce" data-a="arme" data-n="${r.id}" aria-label="Arme de ${court(personnage(r.character_id).nom)} : ${a ? `${arme(a.arme).nom}, niveau ${a.niveau}` : 'aucune'}">${a ? imageArme(a.arme) : '<span class="ar-i vide">+</span>'}<span>${a ? `${arme(a.arme).nom}<small>${rang(a)}</small>` : 'Arme'}</span></button>`;
}

// ── Atelier : fiche d'une arme, choix de l'arme d'un héros, amélioration (atelier.js)
const bien = (a, r) => arme(a.arme).roles.includes(personnage(r.character_id).role);
declarer('arme', {
  e: 'e', donner: 'donner-arme',
  lire: (id) => db.armeParId(id),
  rarete: (a) => arme(a.arme).rarete,
  liste: (v) => { const r = db.persoParId(v.perso); return db.armes().sort((x, y) => (y.perso === v.perso) - (x.perso === v.perso) || bien(y, r) - bien(x, r) || tri(x, y)); },
  portee: (v) => db.armes().find((a) => a.perso === v.perso) ?? null,
  avec: (r, a) => ({ ...r, arme: { id: a.arme, niveau: a.niveau, stars: a.stars } }),
  perdu: (r, a, ancien) => `À la place de ${arme(ancien.arme).nom}${arme(ancien.arme).effet ? ` (${effet(ancien)})` : ''}.`,
  titre: (v, p, a) => (p ? `Arme de ${court(p.nom)}` : arme(a.arme).nom),
  entete: (v) => `<p class="at-t1">Tes armes <small>les plus adaptées à un ${ROLES[personnage(db.persoParId(v.perso).character_id).role].nom} d’abord</small></p>`,
  vide: () => 'Tu n’as pas encore d’arme. Tu les gagnes dans l’Arsenal.',
  tuile: (a) => `<span class="mo-img">${imageArme(a.arme)}<span class="mo-niv">Nv ${a.niveau}</span></span><span class="at-x1"><b>${arme(a.arme).nom}</b>${Object.entries(bonusArme({ id: a.arme, niveau: a.niveau })).map(([s, v]) => `<span class="at-s s-${s}">${COURT[s]} ${pourcent(v)}</span>`).join('')}</span>`,
  suite: () => '',
  fiche(a, etat) {
    const d = arme(a.arme);
    return `<div class="at-h"><span class="mo-img">${imageArme(a.arme)}<span class="mo-niv">Nv ${a.niveau}</span></span><div><span class="mo-l1"><b>${d.nom}</b><span class="mo-rar">${d.rarete}</span></span>${etat}${losanges(a.stars)}<p class="mut">Va bien à : ${d.roles.map((r) => ROLES[r].nom).join(', ')}</p></div></div>${bandes(a.arme, a.niveau)}${d.effet ? `<span class="ar-eff">${effet(a)}.</span>${[3, 5].filter((s) => a.stars < s).slice(0, 1).map((s) => `<p class="mut">À l’éveil +${eveil(s)} : ${texteValeur(a.arme, s)} au lieu de ${texteValeur(a.arme, a.stars)}.</p>`).join('')}` : ''}`;
  },
  rang: (n) => `niv. ${n}`,
  plafond: (a) => plafondArme(a.stars),
  etape: (a) => Math.min(plafondArme(a.stars), a.niveau + 5),
  cout: (a, n) => { let t = 0; for (let i = a.niveau; i < n; i++) t += coutArme(a.arme, i); return t; },
  gains: (a, n) => { const apres = bonusArme({ id: a.arme, niveau: n }); return Object.entries(bonusArme({ id: a.arme, niveau: a.niveau })).map(([stat, avant]) => ({ stat, avant, apres: apres[stat] })); },
  note: (a, n) => (n < plafondArme(a.stars) ? '' : a.stars < ARME_EVEIL_MAX ? `Niveau ${n} : maximum pour l’éveil +${eveil(a.stars)}. Regagne cette arme pour monter jusqu’au niveau ${plafondArme(a.stars + 1)}.` : `Niveau ${n} : le maximum.`),
  monter: (id, n) => { const r = ameliorerArme(id, n - db.armeParId(id).niveau); return r && `Niveau ${r.niveau} atteint !`; },
  equiper: (id, perso) => equiperArme(id, perso),
  plus: () => '',
});

export const ACTIONS_ARMES = {
  'voir-arme': (b) => ouvrirAtelier({ genre: 'arme', choix: Number(b.dataset.n) }),
  /** Depuis une arme : choisir qui la porte. */
  'donner-arme'(b) {
    const a = db.armeParId(Number(b.dataset.n)), { roles } = arme(a.arme);
    const l = db.persos(MOI).map((r) => ({ r, p: personnage(r.character_id) })).sort((x, y) => roles.includes(y.p.role) - roles.includes(x.p.role) || puissance(y.r) - puissance(x.r));
    ouvrirBoite(`${arme(a.arme).nom} : pour qui ?`, `<p class="mut">D’abord ceux à qui elle va le mieux.</p><ul class="gr">${l.map(({ r, p }) => `<li><button class="k${p.rarete}" data-a="porter" data-n="${a.id}" data-p="${r.id}"${a.perso === r.id ? ' aria-pressed="true"' : ''}>${vitrail(p, `src="${petite(p.id)}"`, { format: 'b' })}<b>${court(p.nom)}</b><span>${ROLES[p.role].nom}</span><span>niv. ${r.level}</span>${r.arme ? `<em>${arme(r.arme.id).nom}</em>` : ''}</button></li>`).join('')}</ul>`, `<button class="bt" data-a="voir-arme" data-n="${a.id}">Retour</button>`);
  },
  porter(b) {
    const p = personnage(db.persoParId(Number(b.dataset.p)).character_id), a = db.armeParId(Number(b.dataset.n));
    if (!equiperArme(a.id, Number(b.dataset.p))) return;
    boite.close(); son('lame'); toast(`${court(p.nom)} porte maintenant « ${arme(a.arme).nom} ».`);
  },
  /** Depuis un personnage : son arme. */
  arme: (b) => ouvrirAtelier({ genre: 'arme', perso: Number(b.dataset.n) }),
  'choix-arme'() {
    ouvrirBoite('Choisis ton arme SSR', `<ul class="arms">${ARMES.filter((a) => a.rarete === 'SSR').map((d) => `<li>${carteArme(d.id, null, `data-a="prendre-arme" data-n="${d.id}"`, `<span class="mut">${texteBonus({ id: d.id, niveau: 10 })} au niveau 10</span><em>Va bien à : ${d.roles.map((r) => ROLES[r].nom).join(', ')}${db.armes().some((a) => a.arme === d.id) ? ' · déjà à toi : +1 éveil' : ''}</em>`).replace(' non"', '"')}</li>`).join('')}</ul>`, '<button class="bt" data-a="annuler">Plus tard</button>');
  },
  'prendre-arme'(b) {
    const a = choisirArme(b.dataset.n);
    if (!a) { boite.close(); return toast('Cette récompense est déjà prise.'); }
    son('SSR'); ouvrirAtelier({ genre: 'arme', choix: a.id, msg: a.nouveau ? 'Elle est à toi !' : `Tu l’avais déjà : éveil +${eveil(a.stars)}.` });
  },
  'chances-armes'() {
    const j = db.joueur(), reste = db.PITY_ARME - j.sans_arme_ssr, avant = db.PITY_ARSENAL - j.sans_ssr_arsenal, lignes = (l) => l.map(({ nom, armes: c }) => `<tr><td>${nom}<td>${pct(1 - c.SR - c.SSR)}<td>${pct(c.SR)}<td>${pct(c.SSR)}</tr>`).join('');
    ouvrirBoite('Gagner des armes', `<h3>Arsenal</h3><p>Chaque victoire donne une arme du rôle de la salle. Elle consomme 10 d’énergie. Tu peux viser une arme SSR par salle : 1 SSR sur 2 sera celle-là.</p><table class="bilan"><tr><th>Difficulté<th>R<th>SR<th>SSR</tr>${lignes(ARSENAL)}</table><p>À partir de Difficile, une arme SSR est garantie au plus tard à la ${db.PITY_ARSENAL}e victoire. ${avant > 1 ? `Au plus ${avant} victoires avant la prochaine.` : 'Elle est garantie à la prochaine.'}</p>
<h3>Entraînement</h3><p>Une seule arme par jour et par groupe (Facile, Normal, Difficile, Enfer, Ultime), à la première victoire du jour.</p><table class="bilan"><tr><th>Combat<th>R<th>SR<th>SSR</tr>${lignes(Object.values(NIVEAUX))}</table>
<ul class="regles"><li>À partir de Difficile, une arme SSR est garantie au plus tard à la ${db.PITY_ARME}e arme de l’entraînement. ${reste > 1 ? `Au plus ${reste} armes avant la prochaine.` : 'Elle est garantie à la prochaine.'}</li><li>Les armes progressent comme les personnages : une arme que tu as déjà gagne +1 éveil, et chaque éveil débloque 5 niveaux. Aux éveils +2 et +4, son effet devient plus fort.</li><li>À l’éveil +5, une arme de plus rapporte de l’Or : ${ORDRE_RARETES.map((r) => `${DOUBLON_ARME[r]} pour une ${r}`).join(', ')}.</li></ul>`, '<button class="bt" data-a="annuler">Fermer</button>');
  },
};
