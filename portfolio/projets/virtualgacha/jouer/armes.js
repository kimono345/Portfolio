// Armes : l'écran des armes possédées, la fiche d'une arme et le choix de l'arme d'un personnage.
import * as db from './moteur/db.js';
import { NIVEAUX, choixArme, choisirArme, equiperArme, calculerArme, ameliorerArme, vendreArme } from './moteur/web.js';
import { ARMES, ARME_MAX, arme, texteBonus, coutArme, prixArme } from './moteur/jeu/armes.js';
import { personnage } from './moteur/jeu/personnages.js';
import { ROLES, ORDRE_RARETES } from './moteur/jeu/regles.js';
import { puissance } from './moteur/jeu/equipe.js';
import { IMAGES_ARMES } from './moteur/jeu/infos.js';
import { vitrail } from './decor.js';
import { son } from './sons.js';
import { MOI, nb, or, petite, court, toast, boite, ouvrirBoite, ANNULER } from './outils.js';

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
};
/** Image d'une arme, avec un cadre de la couleur de sa rareté. */
export const imageArme = (id) => `<span class="ar-i k${arme(id).rarete}">${IMAGES_ARMES[id] ? `<img src="../armes/${id}.png?v=${IMAGES_ARMES[id]}" width="256" height="256" alt="">` : `<svg viewBox="0 0 40 40" aria-hidden="true">${DESSINS[id]}</svg>`}</span>`;

const tri = (a, b) => ORDRE_RARETES.indexOf(arme(a.arme).rarete) - ORDRE_RARETES.indexOf(arme(b.arme).rarete) || b.niveau - a.niveau || a.arme.localeCompare(b.arme) || a.id - b.id;
const porteur = (a) => { const r = a.perso && db.persoParId(a.perso); return r ? personnage(r.character_id) : null; };
const bonus = (a) => texteBonus({ id: a.arme, niveau: a.niveau });
const pct = (x) => `${Math.round(x * 100)} %`;

/** Onglets en haut de la collection : personnages ou armes. */
export const onglets = (actif) => `<p class="ongl"><a href="#collection"${actif === 'collection' ? ' aria-current="page"' : ''}>Personnages</a><a href="#armes"${actif === 'armes' ? ' aria-current="page"' : ''}>Armes</a></p>`;

export function ecranArmes() {
  const l = db.armes().sort(tri);
  return `<div class="in">${onglets('armes')}<div class="tit"><div><h2>Armes</h2><p class="mut">Chaque héros peut porter une arme. Tu en gagnes une à la première victoire du jour de chaque entraînement.</p></div><button class="lien" data-a="chances-armes">Chances</button></div>
${choixArme() ? '<div class="lig"><div><h3>Ton arme du 7e jour t’attend</h3><p>Une arme SSR, au choix parmi les quatre.</p></div><button class="bt fort" data-a="choix-arme">Choisir mon arme</button></div>' : ''}
${l.length ? `<ul class="arms">${l.map((a) => { const p = porteur(a), d = arme(a.arme); return `<li><button class="arm k${d.rarete}" data-a="voir-arme" data-n="${a.id}">${imageArme(a.arme)}<span><b>${d.nom}</b><span>${d.rarete} · niv. ${a.niveau}</span><span>${bonus(a)}</span>${p ? `<em><img src="${petite(p.id)}" alt="" width="120" height="120">${court(p.nom)}</em>` : ''}</span></button></li>`; }).join('')}</ul>` : '<p>Tu n’as pas encore d’arme. L’entraînement Facile t’en donnera une dès ta première victoire.</p><p style="margin-top:14px"><a class="bt fort" href="#equipe">Aller combattre</a></p>'}</div>`;
}

/** Bande « arme » de la fiche d'un personnage. */
export function bandeArme(r) {
  const a = db.armes().find((x) => x.perso === r.id);
  return `<button class="arm k${a ? arme(a.arme).rarete : 'R'}" data-a="arme" data-n="${r.id}">${a ? imageArme(a.arme) : '<span class="ar-i vide">+</span>'}<span>${a ? `<b>${arme(a.arme).nom}</b><span>niv. ${a.niveau} · ${bonus(a)}</span>${arme(a.arme).effet ? `<span>${arme(a.arme).effet}.</span>` : ''}` : '<b>Aucune arme</b><span>Touche pour en équiper une</span>'}</span></button>`;
}
/** Petit bouton « arme » sous une place de l'équipe. */
export function puceArme(r) {
  const a = db.armes().find((x) => x.perso === r.id);
  return `<button class="puce" data-a="arme" data-n="${r.id}" aria-label="Arme de ${court(personnage(r.character_id).nom)} : ${a ? `${arme(a.arme).nom}, niveau ${a.niveau}` : 'aucune'}">${a ? imageArme(a.arme) : '<span class="ar-i vide">+</span>'}<span>${a ? `${arme(a.arme).nom}<small>niv. ${a.niveau}</small>` : 'Arme'}</span></button>`;
}

// ── Boîtes de dialogue
let pour = null; // personnage dont on choisit l'arme
function montrerArme(id) {
  const a = db.armeParId(id), d = arme(a.arme), p = porteur(a), gold = db.joueur().gold, max = a.niveau >= ARME_MAX;
  const monter = max ? '' : [[1, '+1 niveau'], ['max', 'Niveau max']].map(([n, nom]) => { const c = calculerArme(a, gold, n), ok = c.niveau > a.niveau; return `<button class="bt haut" data-a="monter-arme" data-n="${id}" data-q="${n}"${ok ? '' : ' disabled'}>${nom}<small>${ok ? `niv. ${c.niveau} · ${or(c.cout)}` : or(coutArme(a.arme, a.niveau))}</small></button>`; }).join('');
  ouvrirBoite(d.nom, `<div class="ar-f">${imageArme(a.arme)}<div><p><b>${d.rarete}</b> · Niveau <b>${a.niveau}</b> sur ${ARME_MAX}</p><p class="gros">${bonus(a)}</p>${max ? '' : `<p class="mut">${texteBonus({ id: a.arme, niveau: ARME_MAX })} au niveau ${ARME_MAX}</p>`}${d.effet ? `<p>${d.effet}.</p>` : ''}<p class="mut">Va bien à : ${d.roles.map((r) => ROLES[r].nom).join(', ')}.</p><p>${p ? `Portée par <b>${court(p.nom)}</b>.` : 'Personne ne la porte.'}</p></div></div>
${monter ? `<div class="bts gauche">${monter}</div>` : ''}`,
  `${p ? `<button class="bt" data-a="retirer-arme" data-n="${id}">Retirer</button>` : `<button class="bt" data-a="vendre-arme" data-n="${id}">Vendre</button>`}<button class="bt fort" data-a="donner-arme" data-n="${id}">${p ? 'Donner à un autre' : 'Équiper'}</button><button class="bt" data-a="annuler">Fermer</button>`);
}
const focus = (s) => (boite.querySelector(`${s}:not(:disabled)`) ?? boite.querySelector('[data-a=annuler]'))?.focus({ preventScroll: true });

export const ACTIONS_ARMES = {
  'voir-arme': (b) => montrerArme(Number(b.dataset.n)),
  'monter-arme'(b) {
    const r = ameliorerArme(Number(b.dataset.n), b.dataset.q === 'max' ? 'max' : 1);
    if (r) son('niveau'); else toast('Pas assez d’Or pour l’instant.');
    montrerArme(Number(b.dataset.n)); focus(`[data-q="${b.dataset.q}"]`);
  },
  'retirer-arme'(b) { equiperArme(Number(b.dataset.n), null); montrerArme(Number(b.dataset.n)); focus('[data-a=donner-arme]'); },
  'vendre-arme'(b) {
    const a = db.armeParId(Number(b.dataset.n));
    ouvrirBoite('Vendre cette arme ?', `<p>${arme(a.arme).nom}, niveau ${a.niveau}, contre ${or(prixArme({ id: a.arme, niveau: a.niveau }))}. Tu ne pourras pas la récupérer.</p>`, `${ANNULER}<button class="bt fort" data-a="vendre-oui" data-n="${a.id}">Vendre</button>`);
  },
  'vendre-oui'(b) { const n = vendreArme(Number(b.dataset.n)); boite.close(); if (n) { son('gain'); toast(`Arme vendue : +${nb(n)} Or.`); } },
  /** Depuis une arme : choisir qui la porte. */
  'donner-arme'(b) {
    const a = db.armeParId(Number(b.dataset.n)), { roles } = arme(a.arme);
    const l = db.persos(MOI).map((r) => ({ r, p: personnage(r.character_id) })).sort((x, y) => roles.includes(y.p.role) - roles.includes(x.p.role) || puissance(y.r) - puissance(x.r));
    ouvrirBoite(`${arme(a.arme).nom} : pour qui ?`, `<p class="mut">D’abord ceux à qui elle va le mieux.</p><ul class="gr">${l.map(({ r, p }) => `<li><button class="k${p.rarete}" data-a="porter" data-n="${a.id}" data-p="${r.id}"${a.perso === r.id ? ' aria-pressed="true"' : ''}>${vitrail(p, `src="${petite(p.id)}"`, { format: 'b' })}<b>${court(p.nom)}</b><span>${ROLES[p.role].nom}</span><span>niv. ${r.level}</span>${r.arme ? `<em>${arme(r.arme.id).nom}</em>` : ''}</button></li>`).join('')}</ul>`, ANNULER);
  },
  porter(b) {
    const p = personnage(db.persoParId(Number(b.dataset.p)).character_id), a = db.armeParId(Number(b.dataset.n));
    if (!equiperArme(a.id, Number(b.dataset.p))) return;
    boite.close(); son('lame'); toast(`${court(p.nom)} porte maintenant « ${arme(a.arme).nom} ».`);
  },
  /** Depuis un personnage : choisir son arme. */
  arme(b) {
    pour = Number(b.dataset.n);
    const r = db.persoParId(pour), p = personnage(r.character_id), bien = (a) => arme(a.arme).roles.includes(p.role);
    const l = db.armes().sort((x, y) => (y.perso === pour) - (x.perso === pour) || bien(y) - bien(x) || tri(x, y));
    ouvrirBoite(`Arme de ${court(p.nom)}`, l.length ? `<ul class="arms">${l.map((a) => { const q = porteur(a), d = arme(a.arme), sien = a.perso === pour; return `<li><button class="arm k${d.rarete}" data-a="porter" data-n="${a.id}" data-p="${pour}"${sien ? ' aria-pressed="true"' : ''}>${imageArme(a.arme)}<span><b>${d.nom}</b><span>${d.rarete} · niv. ${a.niveau} · ${bonus(a)}</span>${d.effet ? `<span>${d.effet}.</span>` : ''}${sien ? '<em>Équipée</em>' : q ? `<em>Portée par ${court(q.nom)}</em>` : bien(a) ? `<em>Conseillée pour un ${ROLES[p.role].nom}</em>` : ''}</span></button></li>`; }).join('')}</ul>` : '<p>Tu n’as pas encore d’arme. Tu en gagnes une à la première victoire du jour de chaque entraînement.</p>',
    `${r.arme ? `<button class="bt" data-a="voir-arme" data-n="${l.find((a) => a.perso === pour).id}">Améliorer</button><button class="bt" data-a="desarmer" data-n="${l.find((a) => a.perso === pour).id}">Retirer son arme</button>` : ''}<button class="bt" data-a="annuler">Fermer</button>`);
  },
  desarmer(b) { equiperArme(Number(b.dataset.n), null); boite.close(); toast('Arme retirée.'); },
  'choix-arme'() {
    ouvrirBoite('Choisis ton arme SSR', `<ul class="arms">${ARMES.filter((a) => a.rarete === 'SSR').map((d) => `<li><button class="arm kSSR" data-a="prendre-arme" data-n="${d.id}">${imageArme(d.id)}<span><b>${d.nom}</b><span>${texteBonus({ id: d.id, niveau: 1 })}, puis ${texteBonus({ id: d.id, niveau: ARME_MAX })} au niveau ${ARME_MAX}</span><span>${d.effet}.</span><em>Va bien à : ${d.roles.map((r) => ROLES[r].nom).join(', ')}</em></span></button></li>`).join('')}</ul>`, '<button class="bt" data-a="annuler">Plus tard</button>');
  },
  'prendre-arme'(b) {
    const a = choisirArme(b.dataset.n);
    if (!a) { boite.close(); return toast('Cette récompense est déjà prise.'); }
    son('SSR'); montrerArme(a.id);
  },
  'chances-armes'() {
    const sans = db.joueur().sans_arme_ssr, reste = db.PITY_ARME - sans;
    ouvrirBoite('Gagner des armes', `<p>Une arme à la première victoire du jour de chaque entraînement.</p><table class="bilan"><tr><th>Entraînement<th>R<th>SR<th>SSR</tr>${Object.values(NIVEAUX).map(({ nom, armes: c }) => `<tr><td>${nom}<td>${pct(1 - c.SR - c.SSR)}<td>${pct(c.SR)}<td>${pct(c.SSR)}</tr>`).join('')}</table>
<ul class="regles"><li>En Difficile et en Extrême, une arme SSR est garantie au plus tard à la ${db.PITY_ARME}e arme. ${reste > 1 ? `Au plus ${reste} armes avant la prochaine.` : 'Elle est garantie à la prochaine.'}</li><li>Une arme monte jusqu’au niveau ${ARME_MAX} avec de l’Or. Ses statistiques doublent entre le niveau 1 et le niveau ${ARME_MAX}, son effet ne change pas.</li><li>Tu peux vendre une arme que personne ne porte. La moitié de l’Or dépensé dessus est rendue.</li></ul>`, '<button class="bt" data-a="annuler">Fermer</button>');
  },
};
