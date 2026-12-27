// Jeu web VirtualGacha : écrans, invocation animée et sauvegarde. Les règles viennent du bot (moteur/jeu/, voir « npm run web »).
import { attaquesSSR, reglerAttaquesSSR } from './signatures.js';
import { moderne, reglerStyle } from './style.js';
import * as db from './moteur/db.js';
import { ascender, lieuDe, demarrer, acheter, tirerDepart, garderDepart, departEnCours, BANNIERE, VEDETTES, DEPART_SSR, banniereReste, choisirVedette, acheterBanniere, acheterEclipse, ECLIPSE, rotation, acheterVedette, PITIES, attenteCoffre, ouvrirCoffre, COFFRE, NIVEAUX, groupesPrets, CALENDRIER, parcours, casePrete, aPrendre, debutsFinis, choixArme, energie, prendreObjectif, prendreCase, nomCombat, ameliorerHeros } from './moteur/web.js';
import { PERSONNAGES, personnage } from './moteur/jeu/personnages.js';
import { RARETES, ELEMENTS, ROLES, ECO, ORDRE_RARETES, eveil } from './moteur/jeu/regles.js';
import { chanceSSR, seuilsSSR, sansSSR } from './moteur/jeu/invocation.js';
import { daily, jourDe, prochainMinuit, ancienneteJours } from './moteur/jeu/compte.js';
import { puissance, slotsDe } from './moteur/jeu/equipe.js';
import { ic, MOI, $, nb, cristaux, or, grande, animee, petite, changerImages, court, calme, toast, boite, ouvrirBoite, ANNULER } from './outils.js';
import { preparer, poussiere, vitrail, cristal, VERRE } from './decor.js';
import { son, sonActif, reglerSon } from './sons.js';
import { reveler } from './revelation.js';
import { ecranBanniere, paquet, poserDos, teinteDe, tagHeros } from './rituel.js';
import { ecranEntrainement, ACTIONS_EQUIPE } from './equipe.js';
import { ecranPreparation, combatVise, ACTIONS_COMPOSER } from './composer.js';
import { ecranCombats } from './combats.js';
import { logos } from './icones.js';
import { fiche } from './fiche.js';
import { ecranZone, ecranBoss, bossDe, ACTIONS_ZONE } from './zone.js';
import { ACTIONS_CARROUSEL } from './carrousel.js';
import { ecranArsenal, ecranSalle, salleDe, ACTIONS_ARSENAL } from './arsenal.js';
import { ecranArmes, onglets, ACTIONS_ARMES } from './armes.js';
import { ecranModules, ACTIONS_MODULES } from './modules.js';
import { ACTIONS_ATELIER } from './atelier.js';
import { ouvert, prendreQuete, quete } from './moteur/tuto.js';
import { carteQuete, ligneQuete, feterTuto } from './tuto.js';
import { boutonMissions, annoncerVersement, ACTIONS_MISSIONS } from './missions.js';
import { monterArene, quitterArene } from './arene.js';
import { poserScene, oterScene, sceneAJour } from './scenes.js';

const pct = (x) => `${(x * 100).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} %`;
const simplifier = (t) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

function duree(ms) {
  const s = Math.ceil(ms / 1000), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
  return h ? `${h} h ${String(m).padStart(2, '0')}` : m ? `${m} min ${String(s % 60).padStart(2, '0')}` : `${s} s`;
}

// ── Accueil ─────────────────────────────────────────────────────────────────────────────
const dailyPret = () => db.joueur().last_daily !== jourDe();

/** Personnage en grand : le favori, sinon le plus puissant. */
function vedette() {
  const fav = db.joueur().favori;
  return (fav && db.perso(MOI, fav)) || db.persos(MOI).sort((a, b) => puissance(b) - puissance(a))[0] || null;
}

/** Récompense à prendre sur l'accueil : cierge ou coffre. */
const jour = (icone, titre, texte, attributs) => `<button class="jour" ${attributs}><svg class="${icone}" aria-hidden="true"><use href="#i-${icone}"/></svg><span><b>${titre}</b><small>${texte}</small><em></em></span></button>`;

/** Bouton des récompenses de début, avec le nombre de cadeaux à prendre. Il disparaît quand tout est pris. */
function boutonDebuts() {
  if (debutsFinis()) return '';
  const n = aPrendre();
  return `<button class="debuts${n ? ' pret' : ''}" data-a="debuts" aria-label="Récompenses de début${n ? `, ${n} à prendre` : ''}"><svg aria-hidden="true"><use href="#i-cadeau"/></svg><b>Débuts</b>${n ? `<i>${n}</i>` : ''}</button>`;
}
const gains = (g) => [g.cristaux && cristaux(g.cristaux), g.or && or(g.or)].filter(Boolean).join(' ');
function montrerDebuts() {
  const j = db.joueur(), pret = casePrete(), l = parcours(), rang = (o) => (o.fait && !o.pris ? 0 : o.pris ? 2 : 1);
  const cases = CALENDRIER.map((g, i) => {
    const pris = i < j.calendrier, jour = i === j.calendrier && pret;
    return `<li class="${pris ? 'pris' : jour ? 'jour-j' : ''}">${jour ? `<button data-a="case" aria-label="Prendre le cadeau du jour ${i + 1}">` : '<div>'}<b>Jour ${i + 1}</b><span>${pris ? 'Reçu' : gains(g)}</span>${i === CALENDRIER.length - 1 && !pris ? '<span>+ 1 arme SSR</span>' : ''}${jour ? '<em>Prendre</em></button>' : '</div>'}</li>`;
  }).join('');
  const objectifs = l.sort((a, b) => rang(a) - rang(b)).map((o) => `<li class="${o.pris ? 'pris' : ''}"><div><b>${o.nom}</b><span class="av"><i style="width:${(o.n / o.cible) * 100}%"></i></span><span>${o.pris ? 'Terminé' : `${o.n} sur ${o.cible} · ${gains(o)}`}</span></div>${o.pris ? '' : o.fait ? `<button class="bt fort" data-a="objectif" data-n="${o.id}">Prendre</button>` : `<a class="bt" href="#${o.ou}">Y aller</a>`}</li>`).join('');
  ouvrirBoite('Tes débuts', `${ligneQuete(heros() && heros().character_id)}${j.calendrier < CALENDRIER.length ? `<h3>Sept jours de cadeaux</h3><p>Un cadeau par jour où tu joues. Un jour manqué ne te fait rien perdre.</p><ol class="cal">${cases}</ol>` : choixArme() ? '<div class="lig"><div><h3>Ton arme du 7e jour</h3><p>Une arme SSR, au choix parmi les huit.</p></div><button class="bt fort" data-a="choix-arme">Choisir mon arme</button></div>' : ''}<h3>Parcours du débutant</h3><ul class="obj">${objectifs}</ul>`, '<button class="bt" data-a="annuler">Fermer</button>');
}
function recevoir(g) {
  if (!g) return toast('Cette récompense est déjà prise.');
  son('gain');
  toast(`+${[g.cristaux && `${nb(g.cristaux)} Cristaux`, g.or && `${nb(g.or)} Or`].filter(Boolean).join(' et +')}.`);
  const haut = boite.scrollTop;
  montrerDebuts();
  boite.scrollTop = haut;
  (boite.querySelector('[data-a=quete],[data-a=case],[data-a=objectif]') ?? boite.querySelector('[data-a=annuler]')).focus({ preventScroll: true });
}

let montre = null, dernier = null; // héros choisi dans les vignettes, et dernier héros affiché
/** Héros en grand sur l'accueil : celui qu'on vient de toucher, sinon le favori. */
const heros = () => (montre && db.persoParId(montre)) || vedette();

const cadeaux = () => `<div class="cadeaux">${boutonMissions()}${boutonDebuts()}</div>`;

function accueil() {
  const j = db.joueur(), v = heros(), p = v && personnage(v.character_id), gains = groupesPrets().length;
  const lames = '<i class="la"></i><i class="la"></i><i class="la"></i>';
  const offre = j.offerte ? '<a class="bt fort grand" href="#invocation">Synchroniser les premiers héros<small>Invocation de départ offerte</small></a>' : '';
  const jours = `<div class="jours">${jour('cierge', 'Signal du jour', `${nb(ECO.daily * (ancienneteJours(j) < ECO.joursBonus ? 2 : 1))} Cristaux ou plus, ${nb(ECO.dailyOr)} Or`, 'data-a="daily" id="bd"')}${jour('coffre', 'Coffre', `${nb(COFFRE.cristaux)} Cristaux, ${nb(COFFRE.or)} Or`, 'data-a="coffre" id="bc"')}</div>`;
  if (!p) {
    dernier = null;
    return `<div class="acc vide"><div class="decor" aria-hidden="true"><div class="scn">${cristal(0)}</div>${lames}</div><div class="qui"><h2>Le Nexus est en veille</h2><p class="epi">Aucun héros n’est encore réveillé.</p>${offre || '<a class="bt fort grand" href="#invocation">Aller invoquer</a>'}</div>${ouvert() ? `${jours}${cadeaux()}` : carteQuete(null, true)}</div>`;
  }
  // L'illustration remplit l'écran. Son entrée n'est jouée que si le héros change.
  const nom = court(p.nom), suite = p.nom.slice(nom.length).replace(/^,?\s*/, ''), entre = dernier !== v.id;
  dernier = v.id;
  const combat = db.partie();
  const vignettes = slotsDe(MOI).map((id) => id && db.persoParId(id)).map((r) => {
    if (!r) return '<li><a class="vig" href="#combats" aria-label="Place vide, à remplir avant un combat"><span class="plus">+</span></a></li>';
    const q = personnage(r.character_id);
    return `<li><button class="vig k${q.rarete}" data-a="montrer" data-n="${r.id}" aria-pressed="${r.id === v.id}" aria-label="Voir ${q.nom}"><span><img src="${grande(q.id)}" alt=""></span></button></li>`;
  }).join('');
  return `<div class="acc${entre ? ' entre' : ''}" style="--a:${VERRE[p.element][0]};--b:${VERRE[p.element][1]};--c:${VERRE[p.element][2]}"><div class="decor" aria-hidden="true"><img class="flou" src="${grande(p.id)}" alt=""><div class="scn"><img src="${grande(p.id)}" alt=""><i class="eclair"></i></div>${lames}</div>
<div class="qui k${p.rarete}"><ul class="bad"><li class="${p.rarete}">${p.rarete}</li><li><img class="ic" src="../icones/el_${p.element}.png" alt="">${ELEMENTS[p.element].nom}</li><li><img class="ic" src="../icones/ro_${p.role}.png" alt="">${ROLES[p.role].nom}</li></ul>
<h2>${nom}</h2>${suite ? `<p class="epi">${suite[0].toUpperCase()}${suite.slice(1)}</p>` : ''}<p class="etat"><span>Niveau <b>${v.level}</b></span><span>Éveil <b>+${eveil(v.stars)}</b></span><a href="#${p.id}">Voir sa fiche</a></p>
<div class="agir">${offre}${combat ? `<a class="bt${offre ? '' : ' fort'} grand go" href="#combat">Reprendre le combat<small>${nomCombat(combat.niveau)}</small></a>` : `<a class="bt${offre ? '' : ' fort'} grand go" href="#combats">Combattre<small>${gains ? `${gains} récompense${gains > 1 ? 's' : ''} à gagner` : `${energie().n} d’énergie`}</small></a>`}</div>
<ul class="vigs" aria-label="Ton équipe">${vignettes}</ul></div>${ouvert() ? `${jours}${cadeaux()}` : carteQuete(p.id)}</div>`;
}

const MENU = `<h3>Son</h3><p><button class="bt" data-a="son" id="ts"></button></p><p class="mut">Sons : Helton Yan, ViRiX, cynicmusic et Kenney. <a href="sons/CREDITS.txt" target="_blank" rel="noopener">Crédits</a></p><h3>Style du jeu</h3><div class="diffs styles" role="group" aria-label="Style du jeu"><button class="diff" data-a="style" data-n="retro">Rétro</button><button class="diff" data-a="style" data-n="moderne">Moderne</button></div><h3>Animations</h3><p><label class="case"><input type="checkbox" id="asr"> Une attaque animée pour chaque SSR <span class="beta">Bêta</span></label></p><p class="mut">Décoche pour revenir aux effets d’attaque communs à tous les héros.</p><h3>Ta sauvegarde</h3><p>Ta partie s’enregistre toute seule dans ce navigateur. Elle est séparée du bot Discord. Pour changer d’appareil, ou pour ne pas la perdre si tu vides ton navigateur, copie ton code.</p>
<div class="bts gauche"><button class="bt" data-a="code">Copier mon code</button><button class="bt" data-a="coller">J’ai un code</button><button class="bt" data-a="effacer">Recommencer à zéro</button></div>
<h3>Guide</h3><p>Tous les personnages en détail, la tier list et les meilleures équipes.</p><div class="bts gauche"><a class="bt" href="../">Ouvrir le guide</a></div>`;

let energieVue = null;
/** Textes qui changent chaque seconde : les deux récompenses de l'accueil et l'énergie. */
function minuteries() {
  const { perso: rv, fin } = rotation();
  for (const e of document.querySelectorAll('.rot-t')) e.textContent = enJours(fin - Date.now());
  if (ecran === 'invocation' && rotationVue && rv.id !== rotationVue && !scene.open && !boite.open) { rotationVue = null; afficher(); return; }
  if ($('en-h')) $('en-h').textContent = energie().n;
  const f = $('en-t');
  if (f) {
    const { attente } = energie();
    f.textContent = attente ? `+1 dans ${duree(attente)}` : 'C’est plein !';
  }
  const d = $('bd'), c = $('bc');
  if (!d) return;
  const poser = (b, pret, texte, attente) => { b.disabled = !pret; b.querySelector('em').textContent = pret ? texte : `Dans ${duree(attente)}`; };
  poser(d, dailyPret(), 'Récupérer', prochainMinuit() - Date.now());
  poser(c, attenteCoffre() === 0, 'Ouvrir', attenteCoffre());
}

// ── Invocation ──────────────────────────────────────────────────────────────────────────
/** Boutons x1 et x10. */
function boutonsInvoquer(encore = '') {
  const j = db.joueur();
  const b = (n, prix) => {
    const manque = prix - j.crystals;
    return `<button class="bt${n === 10 ? ' fort' : ''}" data-a="invoquer" data-n="${n}"${manque > 0 ? ' disabled' : ''}>${encore}x${n}<small>${manque > 0 ? `Il manque ${cristaux(manque)}` : cristaux(prix)}</small></button>`;
  };
  return b(1, ECO.prixInvocation) + b(10, ECO.prixX10);
}
/** Boutons x1 et x10 d'une bannière : action et multiplicateur de prix. */
function boutonsPrix(action, mult, encore = '') {
  const j = db.joueur();
  return [[1, ECO.prixInvocation], [10, ECO.prixX10]].map(([n, p]) => {
    const prix = p * mult, manque = prix - j.crystals;
    return `<button class="bt${n === 10 ? ' fort' : ''}" data-a="${action}" data-n="${n}"${manque > 0 ? ' disabled' : ''}>${encore}x${n}<small>${manque > 0 ? `Il manque ${cristaux(manque)}` : cristaux(prix)}</small></button>`;
  }).join('');
}
const boutonsEclipse = (encore = '') => boutonsPrix('eclipse', ECLIPSE.prix, encore);
const boutonsVedette = (encore = '') => boutonsPrix('rotation', 1, encore);
/** Temps restant d'une rotation : « 9 j 14 h », puis « 5 h ». */
const enJours = (ms) => { const h = Math.max(1, Math.ceil(ms / 36e5)), d = Math.floor(h / 24); return d ? `${d} j ${h % 24} h` : `${h} h`; };
// Teinte du cristal (bleu au départ) pour l'élément de la vedette
const TEINTE = { feu: '165deg', eau: '25deg', nature: '-75deg', lumiere: '-150deg', ombre: '62deg' };
/** Invocations sans SSR sur une bannière : chacune a sa propre jauge. */
const pityDe = (type) => (PITIES[type] ? db.joueur()[PITIES[type]][0] : db.joueur().pity_counter);
let typeInv = 'perm', rotationVue = null; // type d'invocation choisi à gauche, vedette affichée
/** Colonne de gauche : invocation permanente, vedette, Éclipse, et bannière débutant tant qu'elle dure. */
function typesInvocation() {
  const j = db.joueur(), { perso: v, fin } = rotation(), bv = j.vedette && personnage(j.vedette);
  const carte = (n, image, tag, titre, texte) => `<button class="typ${n === typeInv ? ' on' : ''} t-${n}" data-a="type-inv" data-n="${n}" aria-pressed="${n === typeInv}"${n === 'vedette' ? ` style="--vc:${VERRE[v.element][0]}"` : ''}>${image}<span>${tag}<b>${titre}</b><small>${texte}</small></span></button>`;
  const img = (p) => `<img class="typ-i" src="${petite(p.id)}" alt="" width="72" height="72">`;
  return `<nav class="types" aria-label="Types d’invocation"><h3>Invocations</h3>
${carte('perm', `<span class="typ-i">${ic('cristal')}</span>`, '', 'Invocation permanente', `Tous les personnages. ${pct(RARETES.SSR.taux)} de SSR, garanti à la ${ECO.pity}e.`)}
${carte('vedette', img(v), `<em>Vedette · ${ELEMENTS[v.element].nom}</em>`, court(v.nom), `50 % de chances à chaque SSR, garanti au 2e. Encore <span class="rot-t">${enJours(fin - Date.now())}</span>.`)}
${carte('eclipse', `<span class="typ-i ecl-i">${ic('cristal')}</span>`, '<em>Lumière · Ombre</em>', 'Éclipse', 'Chaque SR et SSR est de Lumière ou d’Ombre. Prix double.')}
${!j.offerte && banniereReste() > 0 ? carte('debutant', bv ? img(bv) : '<span class="typ-i">?</span>', '<em class="d">Débutant</em>', 'Bannière débutant', `${banniereReste()} invocation${banniereReste() > 1 ? 's' : ''} à moitié prix, ton SSR vedette garanti.`) : ''}
</nav>`;
}
/** Boutons de la bannière débutant : x1 et x10 (ou ce qui reste). */
function boutonsBanniere(encore = '') {
  const j = db.joueur(), reste = banniereReste();
  return [1, Math.min(10, reste)].filter((n, i) => n >= 1 && (i === 0 || n > 1)).map((n) => {
    const prix = n * BANNIERE.prix, manque = prix - j.crystals;
    return `<button class="bt${n > 1 ? ' fort' : ''}" data-a="banniere" data-n="${n}"${manque > 0 || !j.vedette ? ' disabled' : ''}>${encore}x${n}<small>${manque > 0 ? `Il manque ${cristaux(manque)}` : cristaux(prix)}</small></button>`;
  }).join('');
}
/** Encart de la bannière débutant, sous l'invocation normale. */
function banniere() {
  const j = db.joueur(), reste = banniereReste();
  if (j.offerte || reste <= 0) return '';
  const v = j.vedette && personnage(j.vedette), garantie = BANNIERE.n - j.banniere;
  return `<div class="ban"><button class="ban-v${v ? '' : ' vide'}" data-a="vedette"${j.vedette_eue ? ' disabled' : ''} aria-label="${v ? `SSR vedette : ${v.nom}${j.vedette_eue ? '' : ', changer'}` : 'Choisir le SSR vedette'}">${v ? `<img src="${petite(v.id)}" alt="" width="120" height="120">` : '<span>?</span>'}</button>
<div class="ban-t"><b>Bannière débutant</b><span>${reste} invocation${reste > 1 ? 's' : ''} à moitié prix.${v ? (j.vedette_eue ? ` ${court(v.nom)} obtenu !` : ` ${court(v.nom)} garanti dans ${garantie} au plus.`) : ' Choisis ton SSR vedette : il sera garanti.'}</span></div>
<div class="bts">${v ? boutonsBanniere() : '<button class="bt fort" data-a="vedette">Choisir mon SSR</button>'}</div></div>`;
}

/** SSR du jour sur les affiches : ils changent chaque jour, toujours d'éléments différents. */
const duJour = (elements) => { const n = Math.floor(Date.now() / 864e5); return elements.map((e, i) => { const l = PERSONNAGES.filter((p) => p.rarete === 'SSR' && p.element === e); return l[(n + i * 3) % l.length]; }); };
/** Le paquet d'un tirage : les héros de l'affiche de sa bannière. Il ne dit rien de ce qu'il contient. */
function paquetDe(sorte) {
  const seul = (p) => ({ heros: [p], couleur: teinteDe(p), titre: court(p.nom) }), astres = duJour(['lumiere', 'ombre']);
  if (sorte === 'rotation') return seul(rotation().perso);
  if (sorte === 'banniere') return seul(personnage(db.joueur().vedette));
  if (sorte === 'eclipse') return { heros: astres, couleur: teinteDe(astres[1]), titre: 'Éclipse' };
  return sorte === 'depart' ? { heros: DEPART_SSR, couleur: teinteDe(), titre: 'Départ' } : { heros: duJour(['feu', 'eau', 'nature']), couleur: teinteDe(), titre: 'Permanente' };
}
/** Écran d'invocation du style Moderne : l'affiche de la bannière, ses onglets et sa jauge. */
function invocationModerne() {
  const j = db.joueur(), lien = (a, t) => `<button class="lien" data-a="${a}">${t}</button>`;
  if (j.offerte) {
    return ecranBanniere({ onglets: [], heros: DEPART_SSR, couleur: teinteDe(), tag: 'Invocation de départ', titre: '10 héros offerts', texte: 'Toujours 1 SSR DPS, 2 SR et 7 R, avec au moins un healer et un soutien ou contrôleur. Relance-la autant de fois que tu veux, puis garde le tirage qui te plaît.', liens: '',
      boutons: j.depart ? '<button class="bt" data-a="depart">Relancer</button><button class="bt fort" data-a="revoir">Revoir mon tirage</button>' : '<button class="bt fort" data-a="depart">Invoquer x10<small>Offerte</small></button>' });
  }
  if (typeInv === 'debutant' && banniereReste() <= 0) typeInv = 'perm';
  const { perso: v, fin } = rotation(), bv = j.vedette && personnage(j.vedette), jour = ['feu', 'eau', 'nature'], astres = ['lumiere', 'ombre'], reste = banniereReste();
  rotationVue = v.id;
  const premier = sansSSR(MOI), { dure } = seuilsSSR(premier), pc = pityDe(typeInv), encore = dure - pc;
  const jauge = { n: pc, max: dure, texte: `${premier ? 'Premier SSR' : 'SSR'} garanti ${encore > 1 ? `dans ${encore} invocations au plus` : 'à la prochaine invocation'}` };
  const onglets = [
    { id: 'perm', titre: 'Permanente', sous: 'Tous les héros', perso: duJour(jour)[0] },
    { id: 'vedette', titre: court(v.nom), sous: `Vedette ${ELEMENTS[v.element].nom}`, perso: v },
    { id: 'eclipse', titre: 'Éclipse', sous: 'Lumière et Ombre', perso: duJour(astres)[0] },
    ...(reste > 0 ? [{ id: 'debutant', titre: 'Débutant', sous: 'À moitié prix', perso: bv || VEDETTES[0].perso }] : []),
  ].map((t) => ({ ...t, actif: t.id === typeInv }));
  const o = {
    perm: () => ({ heros: duJour(jour), couleur: teinteDe(), tag: 'Tous les personnages', titre: 'Invocation permanente', texte: `${pct(RARETES.SSR.taux)} de chances d’avoir un SSR à chaque invocation.`, jauge, boutons: boutonsInvoquer('Invoquer ') }),
    vedette: () => ({ heros: [v], couleur: teinteDe(v), tag: tagHeros(v), fin: enJours(fin - Date.now()), titre: court(v.nom), texte: j.vedette_perdu ? `Ton dernier SSR n’était pas ${court(v.nom)} : le prochain le sera.` : `Chaque SSR a 50 % de chances d’être ${court(v.nom)}. Sinon, le suivant l’est forcément.`, jauge, boutons: boutonsVedette('Invoquer ') }),
    eclipse: () => ({ heros: duJour(astres), couleur: teinteDe(duJour(astres)[1]), tag: 'Lumière et Ombre', titre: 'Éclipse', texte: 'Chaque SR et SSR est de Lumière ou d’Ombre. Prix double.', jauge, boutons: boutonsEclipse('Invoquer ') }),
    debutant: () => ({ heros: bv ? [bv] : VEDETTES.slice(0, 3).map((x) => x.perso), couleur: teinteDe(bv), tag: 'Bannière débutant', titre: bv ? court(bv.nom) : 'Choisis ton SSR', texte: `${reste} invocation${reste > 1 ? 's' : ''} à moitié prix. ${bv ? (j.vedette_eue ? `${court(bv.nom)} a rejoint ta collection.` : `Ton premier SSR sera ${court(bv.nom)}.`) : 'Le héros que tu choisis est garanti.'}`,
      jauge: bv && !j.vedette_eue ? { n: j.banniere, max: BANNIERE.n, texte: `Garanti dans ${reste} invocation${reste > 1 ? 's' : ''} au plus` } : null, boutons: bv ? boutonsBanniere('Invoquer ') : '<button class="bt fort" data-a="vedette">Voir les 8 héros</button>' }),
  }[typeInv]();
  const pauvre = j.crystals < (typeInv === 'debutant' ? BANNIERE.prix : ECO.prixInvocation * (typeInv === 'eclipse' ? ECLIPSE.prix : 1));
  return ecranBanniere({ ...o, onglets, liens: `<p class="im-l">${typeInv === 'debutant' && bv && !j.vedette_eue ? lien('vedette', 'Changer de héros') : ''}${lien('regles', 'Chances et règles')}</p>${pauvre ? '<p class="im-p">Plus assez de Cristaux ? <a href="#accueil">Le signal du jour et le coffre</a> en donnent.</p>' : ''}` });
}

/** Avant la fin du tuto : ce qui ouvrira les invocations. */
const invocationFermee = () => `<div class="in ferme"><h2>Invocation</h2><p class="mut">Les invocations s’ouvrent à la fin du tuto, avec de quoi en faire 400 d’un coup.</p>${carteQuete(heros() && heros().character_id)}</div>`;

function invocation() {
  if (!ouvert() && !db.joueur().offerte) return invocationFermee();
  if (moderne()) return invocationModerne();
  if (db.joueur().offerte) {
    const enCours = !!db.joueur().depart;
    return `<section class="rite"><h2 class="vh">Invocation</h2><div class="portail">${cristal(80)}</div>
<div class="bas"><p class="garde"><b>Invocation de départ : 10 héros offerts</b><span>Toujours 1 SSR DPS, 2 SR et 7 R, avec au moins un healer et un soutien ou contrôleur. Relance-la autant de fois que tu veux, puis garde le tirage qui te plaît.</span></p>
<div class="bts">${enCours ? '<button class="bt fort" data-a="revoir">Revoir mon tirage</button><button class="bt" data-a="depart">Relancer</button>' : '<button class="bt fort" data-a="depart">Invoquer x10<small>Offerte</small></button>'}</div></div></section>`;
  }
  if (typeInv === 'debutant' && banniereReste() <= 0) typeInv = 'perm';
  const j = db.joueur(), pc = pityDe(typeInv), premier = sansSSR(MOI), { dure } = seuilsSSR(premier), reste = dure - pc, quoi = premier ? 'Premier SSR' : 'SSR', verres = Math.min(80, Math.round((pc / dure) * 80));
  const garantie = reste > 1 ? `${quoi} garanti dans ${reste} invocations au plus` : `${quoi} garanti à la prochaine invocation`;
  const { perso: v, fin } = rotation(); rotationVue = v.id;
  const corps = typeInv === 'debutant' ? banniere()
    : typeInv === 'vedette' ? `<p class="inv-t">Vedette : ${court(v.nom)}</p><p class="garde"><b>${garantie}</b><span>${j.vedette_perdu ? `Ton dernier SSR n’était pas ${court(v.nom)} : le prochain le sera.` : `Chaque SSR a 50 % de chances d’être ${court(v.nom)}.`}</span></p>
<div class="bts">${boutonsVedette('Invoquer ')}</div>`
    : typeInv === 'eclipse' ? `<p class="inv-t">Éclipse</p><p class="garde"><b>${garantie}</b><span>Chaque SR et SSR est de Lumière ou d’Ombre. Prix double.</span></p>
<div class="bts">${boutonsEclipse('Invoquer ')}</div>`
    : `<p class="inv-t">Invocation permanente</p><p class="garde"><b>${garantie}</b><span>${premier ? 'Pour ton premier SSR, chaque invocation remplit la jauge du cristal deux fois plus vite' : 'Chaque invocation sans SSR remplit la jauge du cristal'} : ${verres} sur 80.</span></p>
<div class="bts">${boutonsInvoquer('Invoquer ')}</div>`;
  const portrait = typeInv === 'vedette' ? `<div class="ved-v"><img src="${grande(v.id)}" alt="" width="230" height="230"><div><b>${court(v.nom)}</b><span>SSR ${ELEMENTS[v.element].nom}</span><span class="chrono">Se termine dans <span class="rot-t">${enJours(fin - Date.now())}</span></span></div></div>` : '';
  const style = typeInv === 'vedette' ? ` style="--vc:${VERRE[v.element][0]};--teinte:${TEINTE[v.element]}"` : '';
  return `<section class="rite inv${typeInv === 'vedette' ? ' ved' : typeInv === 'eclipse' ? ' ecl' : ''}"${style}><h2 class="vh">Invocation</h2>${typesInvocation()}<div class="inv-d">${portrait}<div class="portail">${cristal(verres)}</div>
<div class="bas">${corps}
${j.crystals < ECO.prixInvocation * (typeInv === 'eclipse' ? ECLIPSE.prix : 1) ? '<p>Plus assez de Cristaux ? <a href="#accueil">Le signal du jour et le coffre</a> en donnent.</p>' : ''}<button class="lien" data-a="regles">Chances et règles</button></div></section>`;
}

function regles() {
  const premier = sansSSR(MOI), { douce, dure } = seuilsSSR(premier);
  const part = (r) => pct(RARETES[r].taux);
  return `<table class="bilan"><tr><th>Rareté<th>Par invocation</tr><tr><td>SSR<td>${part('SSR')}</tr><tr><td>SR<td>${part('SR')}</tr><tr><td>R<td>${part('R')}</tr></table>
<ul class="regles"><li>Ta chance d’avoir un SSR à la prochaine invocation : <b>${pct(chanceSSR(pityDe(typeInv), premier))}</b> sur cette bannière. Elle monte à partir de la ${douce}e invocation sans SSR, jusqu’à 100 % à la ${dure}e.${premier ? ` Après ton premier SSR, ce sera à partir de la ${ECO.pityDouce}e et jusqu’à la ${ECO.pity}e.` : ''}</li>
<li>Tu as toujours au moins un SR ou un SSR toutes les ${ECO.pitySR} invocations. La chance de SR du tableau est un minimum.</li>
<li>Dans chaque rareté, 1 personnage sur 4 est de Lumière ou d’Ombre.</li>
<li>Bannière vedette : chaque SSR a 50 % de chances d’être la vedette. Si ce n’est pas elle, ton SSR suivant sur cette bannière l’est forcément. La vedette change toutes les 2 semaines.</li>
<li>Éclipse : chaque SR et SSR est de Lumière ou d’Ombre ; elle coûte deux fois plus de Cristaux.</li>
<li>Les chances de SSR sont les mêmes sur toutes les bannières, mais chaque bannière a sa propre jauge du cristal : les invocations faites sur l’une ne comptent pas pour les autres.</li>
<li>Un personnage que tu as déjà gagne +1 éveil. À l’éveil +5, il rapporte des Cristaux : ${ORDRE_RARETES.map((r) => `${RARETES[r].doublon} pour un ${r}`).join(', ')}.</li></ul>`;
}

// Scène animée. Le tirage est déjà payé et enregistré quand elle commence : la fermer ne fait rien perdre.
const scene = $('scene');
let jeton = 0, saut = false, avancer = null;
let demandes = [], reveil = null, tout = false; // cartes touchées, dans l'ordre ; tout : elles se retournent toutes seules
const LUEURS = { R: '#59b7ff', SR: '#c27bff', SSR: '#ff9f2e' };
/** Attend, sauf si le joueur touche l'écran, passe ou ferme. */
const attendre = (ms) => new Promise((fin) => {
  if (saut) return fin();
  const suite = () => { clearTimeout(t); if (avancer === suite) avancer = null; fin(); };
  const t = ms === Infinity ? 0 : setTimeout(suite, ms);
  avancer = suite;
});
function passer() { saut = true; avancer?.(); reveil?.(); }
/** Retourne toutes les cartes restantes, une par une. */
function retourner() { tout = true; scene.querySelector('.bas-sc').innerHTML = ''; reveil?.(); }

/** Prochaine carte à retourner : celle que le joueur touche, ou la suivante s'il a choisi « Tout retourner ». */
async function prochaine(lis) {
  const libre = () => lis.findIndex((li) => !li.classList.contains('vu'));
  while (!saut) {
    const i = demandes.shift();
    if (i !== undefined && !lis[i].classList.contains('vu')) return i;
    if (i === undefined) { if (tout) return libre(); await new Promise((f) => { reveil = f; }); reveil = null; }
  }
  return -1;
}
/** La carte tremble et change de couleur : bleu, puis violet, puis or. On ne sait jamais si elle va encore monter. */
async function suspense(li, rarete) {
  const paliers = { R: [['R', 300]], SR: [['R', 420], ['SR', 560]], SSR: [['R', 420], ['SR', 640], ['SSR', 900]] }[rarete];
  for (const [p, ms] of paliers) {
    if (saut) break;
    li.dataset.palier = p; scene.style.setProperty('--c', LUEURS[p]); son(`palier${p}`);
    await attendre(ms);
  }
  delete li.dataset.palier;
}

const gain = (r) => (r.nouveau ? '<span class="neuf">Nouveau !</span>' : r.cristaux ? `<span>+${cristaux(r.cristaux)}</span>` : `<span>Éveil +${eveil(r.etoiles)}</span>`);

async function jouerScene(res, sorte = 'normal') {
  const moi = ++jeton, fini = () => moi !== jeton, neuf = moderne();
  const meilleure = ORDRE_RARETES.find((r) => res.some((x) => x.perso.rarete === r));
  saut = calme.matches; avancer = null; demandes = []; tout = false;
  scene.innerHTML = `<div class="haut-sc"><button class="bt" data-a="passer">Tout passer</button></div><div class="sc">${neuf ? '' : `<div class="portail">${cristal(80)}</div>`}</div><div class="bas-sc"></div>`;
  scene.style.setProperty('--c', LUEURS.R); // toujours la même couleur : le cristal n'annonce rien
  const lot = neuf ? paquetDe(sorte) : null; // style Moderne : la couleur de la bannière, jamais celle de la rareté tirée
  if (lot) { scene.style.setProperty('--a', lot.couleur); poserDos(scene, lot.couleur); }
  if (!scene.open) scene.showModal();
  // Les SR et les SSR apparaissent avec leur portrait animé ; les R gardent leur image fixe (plus légère)
  const src = (p) => (p.rarete === 'R' ? grande(p.id) : animee(p.id));
  const images = Promise.all(res.map((r) => { const i = new Image(); i.src = src(r.perso); return i.decode().catch(() => {}); }));

  // 1. Rétro : le cristal s'élève, ses éclats se resserrent et il éclate. Moderne : le joueur déchire un paquet de cartes
  if (neuf && !saut) {
    const pq = paquet(scene.querySelector('.sc'), { ...lot, n: res.length, geste: () => avancer?.(), bruit: () => son('dechire') });
    son('paquet');
    scene.querySelector('.bas-sc').innerHTML = '<p class="invite">Glisse sur le paquet pour le déchirer<small>ou touche-le</small></p>';
    scene.querySelector('.pq').focus({ preventScroll: true });
    await attendre(Infinity);
    if (fini()) return;
    scene.querySelector('.bas-sc').innerHTML = '';
    if (!saut) await pq.ouvrir(attendre);
  } else if (!neuf) {
    if (!saut) son('portail');
    await attendre(250);
    if (fini()) return;
    scene.querySelector('.portail').classList.add('vif');
    await attendre(1750);
  }
  if (!saut) await Promise.race([images, attendre(4000)]); // connexion lente : on n'attend pas plus
  if (fini()) return;

  // 2. Des cartes toutes pareilles, face cachée : le joueur les retourne dans l'ordre qu'il veut
  const zone = scene.querySelector('.sc');
  zone.innerHTML = `<ul class="cartes${res.length === 1 ? ' seul' : ''}">${res.map((r, i) => `<li class="k${r.perso.rarete}" style="--i:${i}"><div class="ca">${vitrail(r.perso, `src="${src(r.perso)}"`)}<button class="dos" data-i="${i}" aria-label="Retourner la carte ${i + 1}"><i><u></u></i></button></div><b>${court(r.perso.nom)}</b>${gain(r)}</li>`).join('')}</ul>`;
  const lis = [...zone.querySelectorAll('li')], liste = zone.firstElementChild;
  if (neuf && !saut) { // les cartes partent de la pile laissée par le paquet
    for (const li of lis) { const c = li.getBoundingClientRect(); li.style.setProperty('--dx', `${innerWidth / 2 - c.x - c.width / 2}px`); li.style.setProperty('--dy', `${innerHeight / 2 - c.y - c.height / 2}px`); }
    if (res.length > 1) son('donne');
  }
  if (!saut) {
    scene.querySelector('.bas-sc').innerHTML = res.length === 1 ? '<p class="invite">Touche la carte</p>' : '<div class="bts"><button class="bt" data-a="retourner">Tout retourner</button></div>';
    zone.querySelector('.dos').focus({ preventScroll: true });
  }
  /** Découverte d'un SSR en plein écran. Faux si la scène a été fermée. */
  const decouvrir = async ({ perso, ...r }) => {
    liste.hidden = true;
    await reveler(zone, perso, { src: src(perso), gain: gain(r), attendre, arretee: () => saut || fini() });
    if (fini()) return false;
    liste.hidden = false;
    return true;
  };
  for (let n = 0; n < res.length && !saut; n++) {
    const i = await prochaine(lis);
    if (fini()) return;
    if (i < 0) break;
    lis[i].scrollIntoView({ block: 'nearest' });
    const auClavier = lis[i].contains(document.activeElement);
    await suspense(lis[i], res[i].perso.rarete);
    if (fini()) return;
    if (saut) break; // passé pendant le suspense : un SSR sera montré juste après
    const { perso } = res[i];
    if (perso.rarete === 'SSR') { if (!await decouvrir(res[i])) return; } else son(perso.rarete);
    lis[i].classList.add('vu');
    scene.style.setProperty('--c', LUEURS.R);
    if (auClavier) lis.find((li) => !li.classList.contains('vu'))?.querySelector('.dos').focus({ preventScroll: true });
    if (n === res.length - 1 || tout) await attendre(perso.rarete === 'R' ? 220 : 650);
  }
  if (fini()) return;

  // « Tout passer » s'arrête quand même sur chaque SSR pas encore découvert. Un second « Tout passer » saute aussi ceux-là.
  const restants = calme.matches ? [] : lis.map((li, i) => i).filter((i) => !lis[i].classList.contains('vu') && res[i].perso.rarete === 'SSR');
  if (restants.length) {
    saut = false; liste.hidden = true;
    scene.querySelector('.bas-sc').innerHTML = '';
    scene.style.setProperty('--c', LUEURS.SSR);
    await Promise.race([images, attendre(4000)]);
    for (const i of restants) {
      if (fini()) return;
      if (saut) break;
      if (!await decouvrir(res[i])) return;
      lis[i].classList.add('vu');
    }
    if (fini()) return;
    liste.hidden = false;
  }

  // 3. Résultat
  for (const li of lis) li.classList.add('vu');
  scene.style.setProperty('--c', LUEURS[meilleure]);
  saut = true;
  scene.querySelector('.haut-sc').innerHTML = `<p class="reste">${cristaux(db.joueur().crystals)}</p>`;
  scene.querySelector('.bas-sc').innerHTML = sorte === 'depart'
    ? '<div class="bts"><button class="bt" data-a="depart">Relancer</button><button class="bt fort" data-a="garder">Garder ce tirage</button></div>'
    : `<div class="bts"><button class="bt" data-a="fermer">Terminer</button>${sorte === 'banniere' && banniereReste() > 0 ? boutonsBanniere('Encore ') : sorte === 'banniere' ? '' : sorte === 'eclipse' ? boutonsEclipse('Encore ') : sorte === 'rotation' ? boutonsVedette('Encore ') : boutonsInvoquer('Encore ')}</div>`;
  scene.querySelector(sorte === 'depart' ? '[data-a=garder]' : '[data-a=fermer]').focus();
}
scene.addEventListener('cancel', (e) => { if (!saut) { e.preventDefault(); passer(); } });
scene.addEventListener('close', () => { if (scene.open) return; /* déjà rouverte par une nouvelle invocation : l'événement arrive en retard */ jeton++; passer(); scene.innerHTML = ''; afficher(); });
scene.addEventListener('click', (e) => { const dos = e.target.closest('.dos'); if (dos) { demandes.push(+dos.dataset.i); reveil?.(); } if (!e.target.closest('[data-a]')) avancer?.(); });

// ── Collection ──────────────────────────────────────────────────────────────────────────
const filtres = { q: '', possede: '', rarete: '', element: '', role: '', tri: '' };

/** Retour à la collection, et les héros précédent et suivant, dans l'ordre de la collection (filtres compris). */
function navHeros(p) {
  let { liste, aMoi } = listeCollection();
  if (!liste.some((x) => x.id === p.id)) liste = listeCollection({ q: '', possede: '', rarete: '', element: '', role: '', tri: '' }).liste;
  // Depuis un héros obtenu, on reste parmi les héros obtenus.
  if (aMoi.has(p.id)) liste = liste.filter((x) => aMoi.has(x.id));
  const i = liste.findIndex((x) => x.id === p.id), n = liste.length;
  const lien = (q, sens) => `<a class="bt pn" href="#${q.id}" aria-label="Héros ${sens} : ${court(q.nom)}">${sens === 'précédent' ? '<span aria-hidden="true">‹</span>' : ''}${court(q.nom)}${sens === 'suivant' ? '<span aria-hidden="true">›</span>' : ''}</a>`;
  return `<div class="nav-h"><a class="ret" href="#${retourFiche?.[0] ?? 'collection'}">${retourFiche?.[1] ?? 'Retour à la collection'}</a>${n > 1 && i >= 0 ? `<span>${lien(liste[(i - 1 + n) % n], 'précédent')}${lien(liste[(i + 1) % n], 'suivant')}</span>` : ''}</div>`;
}
const options = (nom, liste) => liste.map(([v, t]) => `<option value="${v}"${filtres[nom] === v ? ' selected' : ''}>${t}</option>`).join('');
const choix = (nom, titre, liste) => `<label><span class="vh">${titre}</span><select name="${nom}">${options(nom, liste)}</select></label>`;
const noms = (objet) => Object.entries(objet).map(([k, v]) => [k, v.nom]);

function collection() {
  return `<div class="in">${onglets('collection')}<div class="tit"><h2>Collection</h2><div id="compte"></div></div><form>
<label><span class="vh">Rechercher</span><input type="search" name="q" placeholder="Nom du personnage"></label>
${choix('possede', 'Afficher', [['', 'Tous'], ['oui', 'Obtenus'], ['non', 'Manquants']])}
${choix('rarete', 'Rareté', [['', 'Rareté'], ...ORDRE_RARETES.map((r) => [r, r])])}
${choix('element', 'Élément', [['', 'Élément'], ...noms(ELEMENTS)])}
${choix('role', 'Classe', [['', 'Classe'], ...noms(ROLES)])}
${choix('tri', 'Trier par', [['', 'Tri : rareté'], ['puissance', 'Tri : puissance'], ['niveau', 'Tri : niveau'], ['recent', 'Tri : plus récents'], ['nom', 'Tri : nom']])}
</form><ul class="gr" id="gr"></ul><p id="rien" hidden>Aucun personnage ne correspond. Enlève un filtre.</p></div>`;
}

/** Les personnages de la collection, filtrés et triés comme dans la grille. */
function listeCollection(f = filtres) {
  const aMoi = new Map(db.persos(MOI).map((r) => [r.character_id, r]));
  const favoris = new Set(db.joueur().favoris), rang = (p) => ORDRE_RARETES.indexOf(p.rarete), mot = simplifier(f.q.trim());
  const val = { puissance: (r) => puissance(r), niveau: (r) => r.level, recent: (r) => r.obtained_at * 1000 + r.id }[f.tri];
  const liste = PERSONNAGES.filter((p) => (!f.possede || aMoi.has(p.id) === (f.possede === 'oui')) && (!f.rarete || p.rarete === f.rarete)
    && (!f.element || p.element === f.element) && (!f.role || p.role === f.role) && simplifier(p.nom).includes(mot));
  // Les favoris tout en haut, les personnages obtenus, puis le tri choisi, puis la rareté et le nom
  liste.sort((a, b) => {
    const x = aMoi.get(a.id), y = aMoi.get(b.id), tete = favoris.has(b.id) - favoris.has(a.id);
    if (tete) return tete;
    if (f.tri === 'nom') return a.nom.localeCompare(b.nom, 'fr');
    return !x - !y || (val && x ? val(y) - val(x) : 0) || rang(a) - rang(b) || a.nom.localeCompare(b.nom, 'fr');
  });
  return { liste, aMoi, favoris };
}

function grille() {
  const { liste, aMoi, favoris } = listeCollection();
  $('gr').innerHTML = liste.map((p) => {
    const r = aMoi.get(p.id);
    return `<li><a class="k${p.rarete}${r ? '' : ' non'}" href="#${p.id}">${vitrail(p, `src="${petite(p.id)}" srcset="${petite(p.id)} 120w, ${grande(p.id)} 720w" sizes="200px" loading="lazy"`, { eteint: !r })}${favoris.has(p.id) ? '<i class="gr-f"><span aria-hidden="true">★</span><span class="vh">Favori</span></i>' : ''}<b>${p.nom.split(',')[0]}</b><span>${r ? `niv. ${r.level}${r.stars > 1 ? ` · +${eveil(r.stars)}` : ''}` : 'à obtenir'}</span></a></li>`;
  }).join('');
  $('rien').hidden = liste.length > 0;
  $('compte').innerHTML = `<p><b>${aMoi.size} héros sur ${PERSONNAGES.length}</b></p><ul class="bad cpt">${ORDRE_RARETES.map((r) => { const t = PERSONNAGES.filter((p) => p.rarete === r); return `<li class="${r}">${r} ${t.filter((p) => aMoi.has(p.id)).length}/${t.length}</li>`; }).join('')}</ul><progress max="${PERSONNAGES.length}" value="${aMoi.size}" aria-label="Héros synchronisés"></progress>`;
}

// ── Affichage ───────────────────────────────────────────────────────────────────────────
/** Sur téléphone, les gros nombres sont raccourcis : 999 999 → 999k. */
const montant = (n, f) => (innerWidth > 480 || n < 1e5 ? f(n) : f(0).replace('0 ', n < 1e6 ? `${Math.floor(n / 1e3)}k ` : `${Math.floor(n / 1e5) / 10}M `.replace('.', ',')));
function bourse() { const j = db.joueur(); $('bourse').innerHTML = `<button data-a="energie" aria-label="Énergie : ${energie().n} sur ${db.ENERGIE_MAX}. Recharger">${ic('i-energie')}<b id="en-h">${energie().n}</b><small>/${db.ENERGIE_MAX}</small></button><span>${montant(j.crystals, cristaux)}</span><span>${montant(j.gold, or)}</span>`; }
let ecran = null, defilement = 0, jourAffiche = jourDe();
let queteDite = 0;
let preparation = '', retourFiche = null; // adresse de la dernière préparation, et où ramène la fiche ouverte : [adresse, texte]
/** Tuto : une quête vient d'être remplie ailleurs que sur l'accueil. Un mot une fois, et un point sur l'onglet Accueil. */
function signalerQuete(ou) {
  const q = ouvert() ? null : quete(), pret = !!q?.pret && ou !== 'accueil';
  document.querySelector('#dock a[href="#accueil"]').classList.toggle('point', pret);
  if (pret && ou !== 'invocation' && queteDite !== q.n) toast(`Quête terminée : ${q.nom}. Ta récompense t’attend sur l’accueil.`);
  if (q?.pret) queteDite = q.n;
}

/** Derrière les parcours : l'arène pour l'entraînement, le lieu du boss choisi pour la Zone. */
function decorDuParcours(e) {
  if (!['entrainement', 'boss', 'salle'].includes(e) || !db.persos(MOI).length) return;
  const id = e === 'boss' ? bossDe(location.hash.slice(1)) : e === 'salle' ? lieuDe(`a:${salleDe(location.hash.slice(1))}:0`) : undefined;
  if (!sceneAJour(id)) poserScene(id);
}

function afficher() {
  const h = location.hash.slice(1), p = personnage(h);
  let nouveau = p ? p.id : ['invocation', 'collection', 'armes', 'modules', 'combats', 'entrainement', 'zone', 'arsenal', 'combat'].includes(h) ? h : 'accueil';
  if (bossDe(h)) nouveau = 'boss';
  if (salleDe(h)) nouveau = 'salle';
  const vise = h.startsWith('preparation:') ? combatVise(h) : null;
  if (vise) nouveau = 'preparation';
  else if (h === 'equipe' || h.startsWith('preparation')) { nouveau = 'combats'; history.replaceState(null, '', '#combats'); }
  if (nouveau === 'combat' && ecran !== 'combat' && !db.partie()) { nouveau = 'combats'; history.replaceState(null, '', '#combats'); }
  const change = nouveau !== ecran;
  // Une fiche ouverte depuis la préparation y ramène
  if (p && change && !personnage(ecran)) retourFiche = ecran === 'preparation' ? [preparation, 'Retour à la préparation'] : null;
  if (change && ecran === 'collection') defilement = $('mn').scrollTop;
  // Garde le bouton sélectionné au clavier quand on réaffiche le même écran
  const actif = !change && document.activeElement?.closest('#mn [data-a]'), repere = actif && `[data-a="${actif.dataset.a}"]${actif.dataset.n ? `[data-n="${actif.dataset.n}"]` : ''}`;
  bourse();
  // La lumière de la nef prend la couleur du personnage à l'écran
  const eclaire = p ?? (nouveau === 'accueil' && heros() && personnage(heros().character_id));
  if (change || !['preparation', 'entrainement', 'boss', 'salle'].includes(nouveau)) document.body.style.setProperty('--lum', eclaire ? VERRE[eclaire.element][1] : '#ffd98a');
  document.body.dataset.ecran = p ? 'fiche' : nouveau;
  if (change && ecran === 'combat') quitterArene();
  if (change && ['preparation', 'entrainement', 'boss', 'salle'].includes(ecran)) oterScene();
  if (vise && (change || h !== preparation)) poserScene(lieuDe(vise));
  decorDuParcours(nouveau);
  if (nouveau === 'combat') {
    // L'arène se met à jour toute seule ensuite
    if (change && !monterArene($('mn'), bourse)) { toast('Ce combat datait d’une ancienne version du jeu.'); location.hash = 'combats'; return; }
  } else if (change || nouveau !== 'collection') $('mn').innerHTML = p ? fiche(p, navHeros(p)) : { accueil, invocation, collection, armes: ecranArmes, modules: ecranModules, preparation: () => ecranPreparation(vise), combats: ecranCombats, entrainement: ecranEntrainement, zone: ecranZone, boss: () => ecranBoss(bossDe(h)), arsenal: ecranArsenal, salle: () => ecranSalle(salleDe(h)) }[nouveau]();
  if (nouveau === 'collection') { if (change) $('mn').querySelector('[name=q]').value = filtres.q; grille(); }
  if (nouveau === 'accueil') annoncerVersement();
  signalerQuete(nouveau);
  minuteries();
  const onglet = p || nouveau === 'armes' || nouveau === 'modules' ? 'collection' : ['combat', 'zone', 'boss', 'arsenal', 'salle', 'entrainement', 'preparation'].includes(nouveau) ? 'combats' : nouveau;
  for (const a of document.querySelectorAll('#dock a')) if (a.hash === `#${onglet}`) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  $('alerte').hidden = db.stockage === 'ok';
  $('alerte').textContent = db.stockage === 'bloque'
    ? 'Ton navigateur refuse d’enregistrer la partie : elle sera perdue en fermant la page. Copie ton code de sauvegarde dans le menu.'
    : 'Ta sauvegarde était illisible : une nouvelle partie a commencé. Si tu as un code de sauvegarde, colle-le dans le menu.';
  document.title = `${p ? p.nom : { accueil: 'Jouer', invocation: 'Invocation', collection: 'Collection', armes: 'Armes', modules: 'Modules', combats: 'Combat', entrainement: 'Entraînement', zone: 'Zone Exclusive', boss: 'Zone Exclusive', arsenal: 'Arsenal', salle: 'Arsenal', preparation: 'Préparation', combat: 'Combat' }[nouveau]} : VirtualGacha`;
  if (change) {
    if (ecran !== null) $('mn').focus({ preventScroll: true });
    $('mn').scrollTop = (nouveau === 'collection' && ecran && personnage(ecran) ? defilement : 0);
    if (ecran !== null) son('clic');
  } else if (repere) ($('mn').querySelector(`${repere}:not(:disabled)`) ?? $('mn')).focus({ preventScroll: true });
  ecran = nouveau;
  if (vise) preparation = h;
  jourAffiche = jourDe();
}

// ── Boîtes de dialogue ──────────────────────────────────────────────────────────────────
const resume = (s) => `${s.persos.length} personnage${s.persos.length > 1 ? 's' : ''}, ${s.armes.length} arme${s.armes.length > 1 ? 's' : ''}, ${nb(s.joueur.crystals)} Cristaux et ${nb(s.joueur.gold)} Or`;
const enCours = () => resume({ persos: db.persos(MOI), armes: db.armes(), joueur: db.joueur() });
let aCharger = null;

// ── Actions ─────────────────────────────────────────────────────────────────────────────
const ACTIONS = {
  entrer() { $('titre').remove(); $('jeu').inert = false; son('entrer'); $('mn').focus({ preventScroll: true }); },
  son() { reglerSon(!sonActif()); montrerSon(); son('SR'); },
  menu() { ouvrirBoite('Menu', MENU, '<button class="bt" data-a="annuler">Fermer</button>'); montrerSon(); montrerStyle(); const c = $('asr'); c.checked = attaquesSSR(); c.onchange = () => reglerAttaquesSSR(c.checked); },
  style(b) { reglerStyle(b.dataset.n === 'moderne'); changerImages(); montrerStyle(); decorDuParcours(ecran); },
  regles() { ouvrirBoite('Chances et règles', regles(), '<button class="bt" data-a="annuler">Fermer</button>'); },
  ...ACTIONS_EQUIPE, ...ACTIONS_COMPOSER, ...ACTIONS_ARMES, ...ACTIONS_MODULES, ...ACTIONS_ATELIER, ...ACTIONS_ZONE, ...ACTIONS_ARSENAL, ...ACTIONS_CARROUSEL, ...ACTIONS_MISSIONS,
  daily() {
    if (!ouvert()) return;
    const r = daily(MOI);
    if (!r.erreur) son('gain');
    toast(r.erreur ? 'Tu as déjà reçu la récompense du jour.' : `+${nb(r.cristaux)} Cristaux et +${nb(r.or)} Or. Série : ${r.serie} jour${r.serie > 1 ? 's' : ''}.`);
  },
  debuts: montrerDebuts,
  quete() {
    const ancien = ouvert(), g = prendreQuete();
    if (g?.fini) { son('SSR'); if (banniereReste()) typeInv = 'debutant'; return feterTuto(g, ancien); }
    if (boite.open) return recevoir(g);
    if (g) son('gain');
    toast(g ? `+${nb(g.or)} Or.` : 'Cette récompense est déjà prise.');
  },
  objectif(b) { recevoir(prendreObjectif(b.dataset.n)); },
  case() { recevoir(prendreCase()); },
  montrer(b) { montre = Number(b.dataset.n); son('SR'); },
  coffre() { if (ouvrirCoffre()) { son('gain'); toast(`+${COFFRE.cristaux} Cristaux et +${COFFRE.or} Or.`); } },
  invoquer(b) {
    const res = acheter(Number(b.dataset.n));
    if (!res) return toast('Tu n’as pas assez de Cristaux.');
    jouerScene(res);
  },
  depart() { const res = tirerDepart(); if (res) jouerScene(res, 'depart'); else scene.close(); },
  revoir() { const res = departEnCours(); if (res) jouerScene(res, 'depart'); },
  garder() {
    const res = garderDepart();
    scene.close();
    if (res) { son('gain'); toast(`Tirage gardé : ${res.filter((r) => r.nouveau).length} héros rejoignent ta collection.`); }
  },
  'type-inv'(b) { typeInv = b.dataset.n; },
  eclipse(b) {
    const res = acheterEclipse(Number(b.dataset.n));
    if (!res) return toast('Tu n’as pas assez de Cristaux.');
    jouerScene(res, 'eclipse');
  },
  rotation(b) {
    const res = acheterVedette(Number(b.dataset.n));
    if (!res) return toast('Tu n’as pas assez de Cristaux.');
    jouerScene(res, 'rotation');
  },
  banniere(b) {
    const res = acheterBanniere(Number(b.dataset.n));
    if (!res) return toast(db.joueur().vedette ? 'Tu n’as pas assez de Cristaux.' : 'Choisis d’abord ton SSR vedette.');
    jouerScene(res, 'banniere');
  },
  vedette() {
    const j = db.joueur();
    const autre = j.vedette && !VEDETTES.some((v) => v.perso.id === j.vedette) && court(personnage(j.vedette).nom);
    ouvrirBoite('Choisis ton SSR vedette', `<p>Un bon héros pour chaque rôle. Celui que tu choisis est garanti au plus tard à la ${BANNIERE.n}e invocation de la bannière débutant. Tant que tu ne l’as pas obtenu, tu peux changer.${autre ? ` Ton choix actuel, ${autre}, n’est plus dans la liste : si tu changes, tu ne pourras pas le reprendre.` : ''}</p><ul class="vedettes">${VEDETTES.map(({ perso: p, role, texte, quand }) => `<li><button class="vit-b${p.id === j.vedette ? ' choisi' : ''}" style="--vc:${VERRE[p.element][0]}" data-a="prendre-vedette" data-n="${p.id}" aria-pressed="${p.id === j.vedette}"><img src="${grande(p.id)}" alt="" width="230" height="230"><em>${role}</em><b>${court(p.nom)}</b><small>${ELEMENTS[p.element].nom}${quand ? ` · ${quand}` : ''}</small><span>${texte}</span></button></li>`).join('')}</ul>`, '<button class="bt" data-a="annuler">Fermer</button>');
  },
  'prendre-vedette'(b) { if (choisirVedette(b.dataset.n)) { boite.close(); son('SR'); toast(`${court(personnage(b.dataset.n).nom)} est ton SSR vedette.`); } },
  passer, retourner, suite: () => avancer?.(), fermer: () => scene.close(),
  monter(b) {
    const r = ameliorerHeros(db.perso(MOI, ecran)?.id, b.dataset.n === 'max' ? 'max' : Number(b.dataset.n));
    if (r.ok) { son('niveau'); queueMicrotask(() => document.querySelector('.hero .vit')?.classList.add('monte')); }
    toast(r.ok ? `${personnage(ecran).nom} passe au niveau ${r.apres}.` : 'Impossible de monter ce personnage pour l’instant.');
  },
  /** Ascension d'un héros, depuis sa fiche ou la préparation d'un combat. */
  ascension(b) {
    const id = Number(b.dataset.n), max = ascender(id);
    if (max) son('niveau');
    toast(max ? `${court(personnage(db.persoParId(id).character_id).nom)} peut monter jusqu’au niveau ${max}.` : 'Ascension impossible pour l’instant.');
  },
  /** Met le héros en haut de la collection, ou l'en retire. */
  favoris() {
    const l = db.joueur().favoris, mis = !l.includes(ecran);
    db.transaction(() => db.majJoueur(MOI, { favoris: mis ? [...l, ecran] : l.filter((id) => id !== ecran) }));
    toast(mis ? `${court(personnage(ecran).nom)} est en favori : en haut de ta collection.` : `${court(personnage(ecran).nom)} n’est plus en favori.`);
  },
  favori() {
    const fav = db.joueur().favori === ecran ? null : ecran;
    db.transaction(() => db.majJoueur(MOI, { favori: fav }));
    montre = null;
    toast(fav ? `${personnage(fav).nom} est maintenant sur ton accueil.` : 'L’accueil montre de nouveau ton héros le plus puissant.');
  },
  async code() {
    const code = db.exporter();
    ouvrirBoite('Ton code de sauvegarde', `<p>Garde-le de côté, puis colle-le sur ton autre appareil avec « J’ai un code ». Il contient ta partie telle qu’elle est maintenant.</p><textarea readonly aria-label="Code de sauvegarde">${code}</textarea>`, '<button class="bt" data-a="annuler">Fermer</button><button class="bt fort" data-a="copier">Copier</button>');
  },
  async copier() {
    const t = boite.querySelector('textarea');
    try { await navigator.clipboard.writeText(t.value); boite.close(); toast('Code copié.'); }
    catch { t.focus(); t.select(); toast('Copie bloquée par le navigateur : le code est sélectionné, copie-le à la main.'); }
  },
  coller() {
    ouvrirBoite('Charger une partie', '<p>Colle ici le code copié sur ton autre appareil.</p><textarea aria-label="Code de sauvegarde" spellcheck="false" autocapitalize="off"></textarea><p class="err" role="alert"></p>', `${ANNULER}<button class="bt fort" data-a="verifier">Vérifier le code</button>`);
  },
  verifier() {
    aCharger = db.lireCode(boite.querySelector('textarea').value);
    if (!aCharger) { boite.querySelector('.err').textContent = 'Ce code n’est pas valable. Vérifie que tu l’as copié en entier.'; return; }
    ouvrirBoite('Remplacer ta partie ?', `<p>Partie du code : ${resume(aCharger)}.</p><p>Partie de ce navigateur, qui sera effacée : ${enCours()}.</p>`, `${ANNULER}<button class="bt fort" data-a="charger">Remplacer</button>`);
  },
  charger() { db.remplacer(aCharger); aCharger = null; boite.close(); toast('Partie chargée.'); },
  effacer() {
    ouvrirBoite('Recommencer à zéro ?', `<p>Ta partie sera effacée : ${enCours()}. Sans code de sauvegarde, tu ne pourras pas la retrouver.</p>`, `${ANNULER}<button class="bt fort" data-a="zero">Tout effacer</button>`);
  },
  zero() { db.supprimerCompte(); demarrer(); boite.close(); toast('Nouvelle partie commencée.'); },
  annuler: () => boite.close(),
};

document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-a]');
  if (!b || b.disabled) return;
  demarrer(); // relit la sauvegarde, au cas où un autre onglet l'a changée
  ACTIONS[b.dataset.a](b);
  if (!scene.open && !boite.open) afficher();
  else bourse();
});
// Fermeture d'une boîte au clavier : l'écran montre ce qui a changé (récompense prise, arme équipée)
boite.addEventListener('close', () => { if (ecran !== 'combat' && !scene.open) afficher(); });
document.addEventListener('submit', (e) => e.preventDefault());
document.addEventListener('input', (e) => { if (e.target.form && e.target.name in filtres) { filtres[e.target.name] = e.target.value; grille(); } });
addEventListener('hashchange', () => { if ($('titre')) ACTIONS.entrer(); if (scene.open) scene.close(); if (boite.open) boite.close(); afficher(); });
setInterval(() => {
  if (ecran === 'accueil' && jourAffiche !== jourDe()) afficher(); else minuteries();
  // L'énergie remonte : les boutons de combat changent avec elle
  const { n } = energie(), change = energieVue !== null && n !== energieVue;
  energieVue = n;
  if (change && ['entrainement', 'boss', 'salle'].includes(ecran) && !boite.open && !scene.open) afficher();
}, 1000);
db.surveiller(() => { demarrer(); if (!scene.open) afficher(); });

function montrerSon() {
  document.body.classList.toggle('sans-son', !sonActif());
  for (const b of document.querySelectorAll('[data-a=son]')) b.setAttribute('aria-pressed', sonActif());
  if ($('ts')) $('ts').textContent = `Son : ${sonActif() ? 'activé' : 'coupé'}`;
}

/** Dans le menu : le style choisi. */
function montrerStyle() { for (const b of boite.querySelectorAll('[data-a=style]')) { const oui = (b.dataset.n === 'moderne') === moderne(); b.setAttribute('aria-pressed', oui); b.classList.toggle('on', oui); } }

preparer();
logos($('dock'));
poussiere(calme);
montrerSon();
// Écran titre à l'arrivée, sauf si l'adresse mène à un écran précis
if (location.hash) $('titre').remove();
else { document.querySelector('.ti-r').innerHTML = cristal(80); $('titre').hidden = false; $('jeu').inert = true; $('titre').querySelector('.bt').focus(); }
demarrer();
afficher();
