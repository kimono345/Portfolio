// Armes : l'écran des armes possédées, la fiche d'une arme et le choix de l'arme d'un personnage.
import * as db from './moteur/db.js';
import { NIVEAUX, choixArme, choisirArme, equiperArme, calculerArme, ameliorerArme } from './moteur/web.js';
import { ARMES, arme, bonusArme, texteBonus, texteEffet, coutArme, plafondArme, ARME_EVEIL_MAX, DOUBLON_ARME } from './moteur/jeu/armes.js';
import { personnage, PERSONNAGES } from './moteur/jeu/personnages.js';
import { ROLES, ORDRE_RARETES, eveil } from './moteur/jeu/regles.js';
import { puissance } from './moteur/jeu/equipe.js';
import { IMAGES_ARMES } from './moteur/jeu/infos.js';
import { vitrail } from './decor.js';
import { son } from './sons.js';
import { MOI, or, petite, court, toast, boite, ouvrirBoite, ANNULER } from './outils.js';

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
  abime: '<path class="b" d="M6 6H34V34H6z"/><path class="m" d="M8 20Q20 8 32 20 20 32 8 20z"/><circle class="r" cx="20" cy="20" r="6"/><path class="b" d="M19 15H21V25H19z"/>',
};
/** Image d'une arme, avec un cadre de la couleur de sa rareté. */
export const imageArme = (id) => `<span class="ar-i k${arme(id).rarete}">${IMAGES_ARMES[id] ? `<img src="../armes/${id}.png?v=${IMAGES_ARMES[id]}" width="256" height="256" alt="">` : `<svg viewBox="0 0 40 40" aria-hidden="true">${DESSINS[id]}</svg>`}</span>`;

const tri = (a, b) => ORDRE_RARETES.indexOf(arme(a.arme).rarete) - ORDRE_RARETES.indexOf(arme(b.arme).rarete) || b.niveau - a.niveau || a.arme.localeCompare(b.arme) || a.id - b.id;
const porteur = (a) => { const r = a.perso && db.persoParId(a.perso); return r ? personnage(r.character_id) : null; };
const bonus = (a) => texteBonus({ id: a.arme, niveau: a.niveau });
const effet = (a) => texteEffet({ id: a.arme, stars: a.stars });
const rang = (a) => `niv. ${a.niveau}${a.stars > 1 ? ` · +${eveil(a.stars)}` : ''}`;
const losanges = (stars) => `<div class="ev"><span>Éveil +${eveil(stars)}</span>${Array.from({ length: ARME_EVEIL_MAX - 1 }, (_, i) => `<i${i < eveil(stars) ? ' class="on"' : ''}></i>`).join('')}</div>`;
/** Ce qu'une arme gagnée a apporté : nouvelle, éveil ou Or. */
export const apport = (r) => (r.nouveau ? 'Nouvelle arme !' : r.or ? `<span>Éveil max : +${or(r.or)}</span>` : `Éveil +${eveil(r.stars)}`);
const COURT = { pv: 'PV', atk: 'ATK', def: 'DEF', vit: 'VIT', crit: 'Taux crit.' };
/** Bonus d'une arme, chaque stat en bandeau coloré, comme la stat principale d'un module. */
const bandes = (id, niveau) => Object.entries(bonusArme({ id, niveau })).map(([s, v]) => `<span class="mo-main s-${s}"><i>${COURT[s]}</i><b>+${String(v).replace('.', ',')} %</b></span>`).join('');
/** Carte d'une arme, sur le modèle des modules. a : l'arme possédée ({ niveau, stars }), ou null si elle reste à obtenir. */
const carteArme = (id, a, attrs = '', fin = '', balise = 'button') => {
  const d = arme(id);
  return `<${balise} class="arm mo-c k${d.rarete}${a ? '' : ' non'}" ${attrs}><span class="mo-img">${imageArme(id)}${a ? `<span class="mo-niv">Nv ${a.niveau}</span>` : ''}</span><span class="mo-d"><span class="mo-l1"><b>${d.nom}</b><span class="mo-rar">${d.rarete}</span>${a?.stars > 1 ? `<span class="mo-rar ev">Éveil +${eveil(a.stars)}</span>` : ''}</span>${bandes(id, a?.niveau ?? 1)}${d.effet ? `<span class="ar-eff">${texteEffet({ id, stars: a?.stars ?? 1 })}.</span>` : ''}${fin}</span></${balise}>`;
};
/** Carte d'une arme gagnée. */
export const carteButin = (r) => carteArme(r.arme, db.armeParId(r.id), 'href="#armes"', `<em>${apport(r)}</em>`, 'a').replace('class="arm mo-c', 'class="arm butin mo-c');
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
  return `<div class="in">${onglets('armes')}<div class="tit"><div><h2>Armes</h2><p class="mut">${l.length} sur ${ARMES.length}. Tu les gagnes à l’entraînement. Une arme que tu as déjà gagne +1 éveil.</p></div><button class="lien" data-a="chances-armes">Chances</button></div>
${choixArme() ? '<div class="lig"><div><h3>Ton arme du 7e jour t’attend</h3><p>Une arme SSR, au choix parmi les huit.</p></div><button class="bt fort" data-a="choix-arme">Choisir mon arme</button></div>' : ''}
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

// ── Boîtes de dialogue
let pour = null; // personnage dont on choisit l'arme
function montrerArme(id) {
  const a = db.armeParId(id), d = arme(a.arme), p = porteur(a), gold = db.joueur().gold, plafond = plafondArme(a.stars), max = a.niveau >= plafond;
  const monter = max ? '' : [[1, '+1 niveau'], [5, '+5 niveaux'], ['max', 'Niveau max']].map(([n, nom]) => { const c = calculerArme(a, gold, n), ok = c.niveau > a.niveau; return `<button class="bt haut" data-a="monter-arme" data-n="${id}" data-q="${n}"${ok ? '' : ' disabled'}>${nom}<small>${ok ? `niv. ${c.niveau} · ${or(c.cout)}` : or(coutArme(a.arme, a.niveau))}</small></button>`; }).join('');
  ouvrirBoite(d.nom, `<div class="ar-f">${imageArme(a.arme)}<div>${losanges(a.stars)}<p><b>${d.rarete}</b> · Niveau <b>${a.niveau}</b> sur ${plafond}</p><p class="ar-bd">${bandes(a.arme, a.niveau)}</p>${max ? '' : `<p class="mut">${texteBonus({ id: a.arme, niveau: plafond })} au niveau ${plafond}</p>`}${d.effet ? `<p>${effet(a)}.</p>${[3, 5].map((s) => `<p class="bonus${a.stars >= s ? ' on' : ''}">Éveil +${eveil(s)}${a.stars >= s ? ' (actif)' : ''} : ${d.valeurs[(s - 1) / 2]} % au lieu de ${d.valeurs[0]} %</p>`).join('')}` : ''}${max ? `<p class="mut">${a.stars < ARME_EVEIL_MAX ? `Niveau maximum pour l’éveil +${eveil(a.stars)}. Regagne cette arme pour monter jusqu’au niveau ${plafondArme(a.stars + 1)}.` : 'Niveau maximum atteint.'}</p>` : ''}<p class="mut">Va bien à : ${d.roles.map((r) => ROLES[r].nom).join(', ')}.</p><p>${p ? `Portée par <b>${court(p.nom)}</b>.` : 'Personne ne la porte.'}</p></div></div>
${monter ? `<div class="bts gauche">${monter}</div>` : ''}`,
  `${p ? `<button class="bt" data-a="retirer-arme" data-n="${id}">Retirer</button>` : ''}<button class="bt fort" data-a="donner-arme" data-n="${id}">${p ? 'Donner à un autre' : 'Équiper'}</button><button class="bt" data-a="annuler">Fermer</button>`);
}
const focus = (s) => (boite.querySelector(`${s}:not(:disabled)`) ?? boite.querySelector('[data-a=annuler]'))?.focus({ preventScroll: true });

export const ACTIONS_ARMES = {
  'voir-arme': (b) => montrerArme(Number(b.dataset.n)),
  'monter-arme'(b) {
    const r = ameliorerArme(Number(b.dataset.n), b.dataset.q === 'max' ? 'max' : Number(b.dataset.q));
    if (r) son('niveau'); else toast('Pas assez d’Or pour l’instant.');
    montrerArme(Number(b.dataset.n)); focus(`[data-q="${b.dataset.q}"]`);
  },
  'retirer-arme'(b) { equiperArme(Number(b.dataset.n), null); montrerArme(Number(b.dataset.n)); focus('[data-a=donner-arme]'); },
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
    ouvrirBoite(`Arme de ${court(p.nom)}`, l.length ? `<ul class="arms">${l.map((a) => { const q = porteur(a), d = arme(a.arme), sien = a.perso === pour; return `<li>${carteArme(a.arme, a, `data-a="porter" data-n="${a.id}" data-p="${pour}"${sien ? ' aria-pressed="true"' : ''}`, sien ? '<em>Équipée</em>' : q ? `<em>Portée par ${court(q.nom)}</em>` : bien(a) ? `<em>Conseillée pour un ${ROLES[p.role].nom}</em>` : '')}</li>`; }).join('')}</ul>` : '<p>Tu n’as pas encore d’arme. Tu les gagnes à l’entraînement.</p>',
    `${r.arme ? `<button class="bt" data-a="voir-arme" data-n="${l.find((a) => a.perso === pour).id}">Améliorer</button><button class="bt" data-a="desarmer" data-n="${l.find((a) => a.perso === pour).id}">Retirer son arme</button>` : ''}<button class="bt" data-a="annuler">Fermer</button>`);
  },
  desarmer(b) { equiperArme(Number(b.dataset.n), null); boite.close(); toast('Arme retirée.'); },
  'choix-arme'() {
    ouvrirBoite('Choisis ton arme SSR', `<ul class="arms">${ARMES.filter((a) => a.rarete === 'SSR').map((d) => `<li>${carteArme(d.id, null, `data-a="prendre-arme" data-n="${d.id}"`, `<span class="mut">${texteBonus({ id: d.id, niveau: 10 })} au niveau 10</span><em>Va bien à : ${d.roles.map((r) => ROLES[r].nom).join(', ')}${db.armes().some((a) => a.arme === d.id) ? ' · déjà à toi : +1 éveil' : ''}</em>`).replace(' non"', '"')}</li>`).join('')}</ul>`, '<button class="bt" data-a="annuler">Plus tard</button>');
  },
  'prendre-arme'(b) {
    const a = choisirArme(b.dataset.n);
    if (!a) { boite.close(); return toast('Cette récompense est déjà prise.'); }
    son('SSR'); montrerArme(a.id);
    if (!a.nouveau) toast(`Tu l’avais déjà : éveil +${eveil(a.stars)}.`);
  },
  'chances-armes'() {
    const j = db.joueur(), reste = db.PITY_ARME - j.sans_arme_ssr, avant = db.PITY_ARME - j.sans_arme;
    ouvrirBoite('Gagner des armes', `<p>La première victoire du jour de chaque entraînement donne toujours une arme. Les suivantes ont une chance d’en donner une. Chaque victoire consomme 10 d’énergie.</p><table class="bilan"><tr><th>Combat<th>Arme<th>R<th>SR<th>SSR</tr>${Object.values(NIVEAUX).map(({ nom, armes: c, victoire: v }) => `<tr><td>${nom}<td>${pct(v.arme)}<td>${pct(1 - c.SR - c.SSR)}<td>${pct(c.SR)}<td>${pct(c.SSR)}</tr>`).join('')}</table>
<ul class="regles"><li>Une arme est garantie au plus tard à la ${db.PITY_ARME}e victoire de suite sans en avoir. ${avant > 1 ? `Au plus ${avant} victoires avant la prochaine.` : 'Elle est garantie à la prochaine.'}</li><li>En Difficile et en Extrême, une arme SSR est garantie au plus tard à la ${db.PITY_ARME}e arme. ${reste > 1 ? `Au plus ${reste} armes avant la prochaine.` : 'Elle est garantie à la prochaine.'}</li><li>Les armes progressent comme les personnages : une arme que tu as déjà gagne +1 éveil, et chaque éveil débloque 5 niveaux. Aux éveils +2 et +4, son effet devient plus fort.</li><li>À l’éveil +5, une arme de plus rapporte de l’Or : ${ORDRE_RARETES.map((r) => `${DOUBLON_ARME[r]} pour une ${r}`).join(', ')}.</li></ul>`, '<button class="bt" data-a="annuler">Fermer</button>');
  },
};
