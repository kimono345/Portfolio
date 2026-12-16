// Jeu web VirtualGacha : écrans, invocation animée et sauvegarde. Les règles viennent du bot (moteur/jeu/, voir « npm run web »).
import * as db from './moteur/db.js';
import { demarrer, acheter, attenteCoffre, ouvrirCoffre, COFFRE } from './moteur/web.js';
import { PERSONNAGES, personnage } from './moteur/jeu/personnages.js';
import { RARETES, ELEMENTS, ROLES, ECO, ORDRE_RARETES, eveil, niveauMax, coutNiveau } from './moteur/jeu/regles.js';
import { chanceSSR } from './moteur/jeu/invocation.js';
import { calculer, ameliorer } from './moteur/jeu/progression.js';
import { daily, jourDe, prochainMinuit, ancienneteJours } from './moteur/jeu/compte.js';
import { statsDe } from './moteur/jeu/battle.js';
import { puissance } from './moteur/jeu/equipe.js';
import { INFOS } from './moteur/jeu/infos.js';

const MOI = 'moi';
const $ = (id) => document.getElementById(id);
const nb = (n) => n.toLocaleString('fr-FR');
const pct = (x) => `${(x * 100).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} %`;
const ic = (nom) => `<svg class="ic" aria-hidden="true"><use href="#${nom}"/></svg>`;
const cristaux = (n) => `<span class="nb">${nb(n)} ${ic('cristal')}<span class="vh">Cristaux</span></span>`;
const or = (n) => `<span class="nb">${nb(n)} ${ic('or')}<span class="vh">Or</span></span>`;
const grande = (id) => `../img/${id}.jpg?v=${INFOS[id].v}`;
const petite = (id) => `../cartes/${id}.png?v=${INFOS[id].v}`;
const simplifier = (t) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const FOND = { feu: '#8c2a16', eau: '#12507a', nature: '#1f5b34', lumiere: '#855407', ombre: '#43266b' };
const calme = matchMedia('(prefers-reduced-motion: reduce)');

function duree(ms) {
  const s = Math.ceil(ms / 1000), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
  return h ? `${h} h ${String(m).padStart(2, '0')}` : m ? `${m} min ${String(s % 60).padStart(2, '0')}` : `${s} s`;
}
let finToast;
function toast(texte) {
  $('toast').textContent = texte;
  $('toast').classList.add('on');
  clearTimeout(finToast);
  finToast = setTimeout(() => $('toast').classList.remove('on'), 3200);
}

// ── Accueil ─────────────────────────────────────────────────────────────────────────────
const dailyPret = () => db.joueur().last_daily !== jourDe();

/** Personnage en grand : le favori, sinon le plus puissant. */
function vedette() {
  const fav = db.joueur().favori;
  return (fav && db.perso(MOI, fav)) || db.persos(MOI).sort((a, b) => puissance(b) - puissance(a))[0] || null;
}

const PORTAIL = '<div class="portail"><i></i><i></i><i></i></div>';
const ligne = (titre, texte, bouton) => `<div class="lig"><div><h3>${titre}</h3><p>${texte}</p></div>${bouton}</div>`;

function accueil() {
  const j = db.joueur(), v = vedette(), p = v && personnage(v.character_id), n = db.persos(MOI).length;
  const reste = ECO.pity - j.pity_counter;
  return `<div class="in"><div class="acc">
${p ? `<a class="vedette k${p.rarete}" href="#${p.id}"><img src="${grande(p.id)}" alt="" width="720" height="720"><b>${p.nom}</b><span class="mut">Niveau ${v.level}, éveil +${eveil(v.stars)}</span></a>` : `<div class="vide">${PORTAIL}</div>`}
<div>
${ligne('Invocation', j.offerte ? 'Ta première invocation x10 est offerte, avec au moins un SR.' : `SSR garanti dans ${reste} invocation${reste > 1 ? 's' : ''} au plus.`, `<a class="bt fort" href="#invocation">${j.offerte ? 'Ouvrir le portail' : 'Invoquer'}</a>`)}
${ligne('Récompense du jour', dailyPret() ? `${nb(ECO.daily * (ancienneteJours(j) < ECO.joursBonus ? 2 : 1))} Cristaux au moins et ${nb(ECO.dailyOr)} Or. Reviens chaque jour pour gagner plus.` : `Reçue. Série : ${j.daily_streak} jour${j.daily_streak > 1 ? 's' : ''}.`, '<button class="bt" data-a="daily" id="bd"></button>')}
${ligne('Coffre', `${COFFRE.cristaux} Cristaux et ${COFFRE.or} Or, toutes les 4 heures.`, '<button class="bt" data-a="coffre" id="bc"></button>')}
${ligne('Collection', `${n} personnage${n > 1 ? 's' : ''} sur ${PERSONNAGES.length}.`, '<a class="bt" href="#collection">Voir</a>')}
</div></div>
<section class="sauv"><h2>Ta sauvegarde</h2><p>Ta partie s’enregistre toute seule dans ce navigateur. Elle est séparée du bot Discord. Pour changer d’appareil, ou pour ne pas la perdre si tu vides ton navigateur, copie ton code de sauvegarde.</p>
<div class="bts"><button class="bt" data-a="code">Copier mon code</button><button class="bt" data-a="coller">J’ai un code</button><button class="bt" data-a="effacer">Recommencer à zéro</button><a class="bt" href="../">Guide des personnages</a></div></section></div>`;
}

/** Textes qui changent chaque seconde : les deux récompenses de l'accueil. */
function minuteries() {
  const d = $('bd'), c = $('bc');
  if (!d) return;
  const poser = (b, pret, texte, attente) => { b.disabled = !pret; b.classList.toggle('fort', pret); b.textContent = pret ? texte : `Dans ${duree(attente)}`; };
  poser(d, dailyPret(), 'Récupérer', prochainMinuit() - Date.now());
  poser(c, attenteCoffre() === 0, 'Ouvrir', attenteCoffre());
}

// ── Invocation ──────────────────────────────────────────────────────────────────────────
/** Boutons x1 et x10. */
function boutonsInvoquer(encore = '') {
  const j = db.joueur();
  const b = (n, prix, gratuit) => {
    const manque = gratuit ? 0 : prix - j.crystals;
    return `<button class="bt${n === 10 ? ' fort' : ''}" data-a="invoquer" data-n="${n}"${manque > 0 ? ' disabled' : ''}>${encore}x${n}<small>${gratuit ? 'Offerte' : manque > 0 ? `Il manque ${cristaux(manque)}` : cristaux(prix)}</small></button>`;
  };
  return b(1, ECO.prixInvocation) + b(10, ECO.prixX10, j.offerte);
}

function invocation() {
  const j = db.joueur(), reste = ECO.pity - j.pity_counter;
  const part = (r) => pct(RARETES[r].taux);
  return `<section class="autel"><div class="in"><h2>Portail d’invocation</h2>${PORTAIL}
<div class="pity"><label style="color:inherit;font-size:16px" for="pg">${reste > 1 ? `SSR garanti dans ${reste} invocations au plus` : 'SSR garanti à la prochaine invocation'}</label><progress id="pg" max="${ECO.pity}" value="${j.pity_counter}"></progress></div>
<div class="bts">${boutonsInvoquer('Invoquer ')}</div>
${j.crystals < ECO.prixInvocation && !j.offerte ? '<p class="aide">Plus assez de Cristaux ? <a href="#accueil">Le coffre et la récompense du jour</a> en donnent.</p>' : ''}</div></section>
<div class="in"><div class="regles"><section><h2>Chances</h2><table><tr><th>Rareté<th>Par invocation</tr><tr><td>SSR<td>${part('SSR')}</tr><tr><td>SR<td>${part('SR')}</tr><tr><td>R<td>${part('R')}</tr></table></section>
<section><h2>Règles</h2><ul>
<li>Ta chance d’avoir un SSR à la prochaine invocation : <b>${pct(chanceSSR(j.pity_counter))}</b>. Elle monte à partir de la ${ECO.pityDouce}e invocation sans SSR, jusqu’à 100 % à la ${ECO.pity}e.</li>
<li>Une invocation x10 donne toujours au moins un SR ou un SSR.</li>
<li>Dans chaque rareté, 1 personnage sur 4 est de Lumière ou d’Ombre.</li>
<li>Un personnage que tu as déjà gagne +1 éveil. À l’éveil +5, il rapporte des Cristaux : ${ORDRE_RARETES.map((r) => `${RARETES[r].doublon} pour un ${r}`).join(', ')}.</li></ul></section></div></div>`;
}

// Scène animée. Le tirage est déjà payé et enregistré quand elle commence : la fermer ne fait rien perdre.
const scene = $('scene');
let jeton = 0, saut = false, avancer = null;
/** Attend, sauf si le joueur touche l'écran, passe ou ferme. */
const attendre = (ms) => new Promise((fin) => {
  if (saut) return fin();
  const suite = () => { clearTimeout(t); if (avancer === suite) avancer = null; fin(); };
  const t = ms === Infinity ? 0 : setTimeout(suite, ms);
  avancer = suite;
});
function passer() { saut = true; avancer?.(); }

const gain = (r) => (r.nouveau ? '<span class="neuf">Nouveau !</span>' : r.cristaux ? `<span>+${cristaux(r.cristaux)}</span>` : `<span>Éveil +${eveil(r.etoiles)}</span>`);

async function jouerScene(res) {
  const moi = ++jeton, fini = () => moi !== jeton;
  const meilleure = ORDRE_RARETES.find((r) => res.some((x) => x.perso.rarete === r));
  const lueur = { SSR: '#f5a623', SR: '#b57be0', R: '#4fa3e0' }[meilleure];
  saut = calme.matches; avancer = null;
  scene.innerHTML = `<div class="haut-sc"><button class="bt" data-a="passer">Tout passer</button></div><div class="sc">${PORTAIL}</div><div class="bas-sc"></div>`;
  if (!scene.open) scene.showModal();
  const images = Promise.all(res.map((r) => { const i = new Image(); i.src = grande(r.perso.id); return i.decode().catch(() => {}); }));

  // 1. Le portail prend la couleur de la meilleure carte
  await attendre(350);
  if (fini()) return;
  const portail = scene.querySelector('.portail');
  portail.style.setProperty('--c', lueur);
  portail.classList.add('vif');
  await attendre(1450);
  if (!saut) await Promise.race([images, attendre(4000)]); // connexion lente : on n'attend pas plus
  if (fini()) return;

  // 2. Les cartes, une par une
  const cartes = `<ul class="cartes${res.length === 1 ? ' seul' : ''}">${res.map((r) => `<li class="k${r.perso.rarete}"><div class="ca"><i></i><img src="${grande(r.perso.id)}" alt=""></div><b>${r.perso.nom.split(',')[0]}</b><span>${r.perso.rarete}<span class="pt"> · </span></span>${gain(r)}</li>`).join('')}</ul>`;
  const zone = scene.querySelector('.sc');
  zone.innerHTML = cartes;
  const lis = [...zone.querySelectorAll('li')], liste = zone.firstElementChild;
  await attendre(450);
  for (let i = 0; i < res.length && !saut; i++) {
    if (fini()) return;
    const { perso, ...r } = res[i];
    if (perso.rarete === 'SSR') {
      liste.hidden = true;
      zone.insertAdjacentHTML('beforeend', `<div class="gloire"><img src="${grande(perso.id)}" alt=""><h2>${perso.nom}</h2><p>SSR · ${ELEMENTS[perso.element].nom} · ${ROLES[perso.role].nom}</p><p>${gain(r)}</p><button class="bt" data-a="suite">Continuer</button></div>`);
      zone.querySelector('.gloire .bt').focus();
      await attendre(Infinity);
      if (fini()) return;
      zone.querySelector('.gloire').remove();
      liste.hidden = false;
    }
    lis[i].classList.add('vu');
    lis[i].scrollIntoView({ block: 'nearest' });
    await attendre(perso.rarete === 'R' ? 330 : 750);
  }
  if (fini()) return;

  // 3. Résultat
  for (const li of lis) li.classList.add('vu');
  saut = true;
  scene.querySelector('.haut-sc').innerHTML = `<p class="reste">${cristaux(db.joueur().crystals)}</p>`;
  scene.querySelector('.bas-sc').innerHTML = `<div class="bts"><button class="bt" data-a="fermer">Terminer</button>${boutonsInvoquer('Encore ')}</div>`;
  scene.querySelector('[data-a=fermer]').focus();
}
scene.addEventListener('cancel', (e) => { if (!saut) { e.preventDefault(); passer(); } });
scene.addEventListener('close', () => { jeton++; passer(); scene.innerHTML = ''; afficher(); });
scene.addEventListener('click', (e) => { if (!e.target.closest('[data-a]')) avancer?.(); });

// ── Collection ──────────────────────────────────────────────────────────────────────────
const filtres = { q: '', possede: '', rarete: '', element: '', role: '', tri: '' };
const options = (nom, liste) => liste.map(([v, t]) => `<option value="${v}"${filtres[nom] === v ? ' selected' : ''}>${t}</option>`).join('');
const choix = (nom, titre, liste) => `<label>${titre}<select name="${nom}">${options(nom, liste)}</select></label>`;
const noms = (objet) => Object.entries(objet).map(([k, v]) => [k, v.nom]);

function collection() {
  return `<div class="in"><h2>Collection</h2><p class="mut" id="compte"></p><form>
<label>Rechercher<input type="search" name="q" placeholder="Nom du personnage"></label>
${choix('possede', 'Afficher', [['', 'Tous'], ['oui', 'Obtenus'], ['non', 'Manquants']])}
${choix('rarete', 'Rareté', [['', 'Toutes'], ...ORDRE_RARETES.map((r) => [r, r])])}
${choix('element', 'Élément', [['', 'Tous'], ...noms(ELEMENTS)])}
${choix('role', 'Classe', [['', 'Toutes'], ...noms(ROLES)])}
${choix('tri', 'Trier par', [['', 'Rareté'], ['puissance', 'Puissance'], ['niveau', 'Niveau'], ['recent', 'Plus récents'], ['nom', 'Nom']])}
</form><ul class="gr" id="gr"></ul><p id="rien" hidden>Aucun personnage ne correspond. Enlève un filtre.</p></div>`;
}

function grille() {
  const aMoi = new Map(db.persos(MOI).map((r) => [r.character_id, r]));
  const rang = (p) => ORDRE_RARETES.indexOf(p.rarete), f = filtres, mot = simplifier(f.q.trim());
  const val = { puissance: (r) => puissance(r), niveau: (r) => r.level, recent: (r) => r.obtained_at * 1000 + r.id }[f.tri];
  const liste = PERSONNAGES.filter((p) => (!f.possede || aMoi.has(p.id) === (f.possede === 'oui')) && (!f.rarete || p.rarete === f.rarete)
    && (!f.element || p.element === f.element) && (!f.role || p.role === f.role) && simplifier(p.nom).includes(mot));
  // Les personnages obtenus d'abord, puis le tri choisi, puis la rareté et le nom
  liste.sort((a, b) => {
    const x = aMoi.get(a.id), y = aMoi.get(b.id);
    if (f.tri === 'nom') return a.nom.localeCompare(b.nom, 'fr');
    return !x - !y || (val && x ? val(y) - val(x) : 0) || rang(a) - rang(b) || a.nom.localeCompare(b.nom, 'fr');
  });
  $('gr').innerHTML = liste.map((p) => {
    const r = aMoi.get(p.id);
    return `<li><a class="k${p.rarete}${r ? '' : ' non'}" href="#${p.id}"><img src="${petite(p.id)}" alt="" width="120" height="120" loading="lazy"><b>${p.nom}</b><span>${p.rarete} · ${r ? `niv. ${r.level}${r.stars > 1 ? ` · +${eveil(r.stars)}` : ''}` : 'à obtenir'}</span></a></li>`;
  }).join('');
  $('rien').hidden = liste.length > 0;
  $('compte').textContent = `${aMoi.size} personnages sur ${PERSONNAGES.length} : ${ORDRE_RARETES.map((r) => { const t = PERSONNAGES.filter((p) => p.rarete === r); return `${t.filter((p) => aMoi.has(p.id)).length}/${t.length} ${r}`; }).join(', ')}.`;
}

// ── Fiche ───────────────────────────────────────────────────────────────────────────────
function fiche(p) {
  const r = db.perso(MOI, p.id), j = db.joueur();
  const level = r?.level ?? 1, stars = r?.stars ?? 1, plafond = niveauMax(stars), auMax = level >= plafond;
  const s = statsDe({ def: p, level, stars }), n = r && !auMax ? statsDe({ def: p, level: level + 1, stars }) : s;
  const stat = (nom, v, suivant, suffixe = '') => `<div><dt>${nom}</dt><dd>${nb(v)}${suffixe}${suivant > v ? `<small>${nb(suivant)} au niv. ${level + 1}</small>` : ''}</dd></div>`;
  const bonus = (requis, texte) => `<p class="bonus${stars >= requis ? ' on' : ''}">Éveil +${eveil(requis)}${stars >= requis ? ' (actif)' : ''} : ${texte}</p>`;

  let actions;
  if (!r) actions = '<p class="niv">Tu n’as pas encore ce personnage. Ses statistiques sont celles du niveau 1.</p><a class="bt fort" href="#invocation">Aller au portail</a>';
  else {
    const monter = [[1, '+1 niveau'], [5, '+5 niveaux'], ['max', 'Niveau max']].map(([k, nom]) => {
      const c = calculer(r, j.gold, k), ok = c.niveau > level;
      return `<button class="bt haut${k === 'max' ? ' fort' : ''}" data-a="monter" data-n="${k}"${ok ? '' : ' disabled'}>${nom}${ok ? `<small>niv. ${c.niveau} · ${or(c.cout)}</small>` : ''}</button>`;
    }).join('');
    const aide = auMax
      ? (stars >= ECO.etoilesMax ? 'Niveau maximum atteint.' : `Niveau maximum pour l’éveil +${eveil(stars)}. Un doublon débloque les niveaux jusqu’à ${niveauMax(stars + 1)}.`)
      : j.gold < coutNiveau(p.rarete, level) ? `Il te manque ${nb(coutNiveau(p.rarete, level) - j.gold)} Or pour le prochain niveau. Le coffre et la récompense du jour en donnent.` : '';
    const fav = j.favori === p.id;
    actions = `<div class="ev"><span>Éveil +${eveil(stars)}</span>${Array.from({ length: ECO.etoilesMax - 1 }, (_, i) => `<i${i < eveil(stars) ? ' class="on"' : ''}></i>`).join('')}</div>
<p class="niv">Niveau <b>${level}</b> sur ${plafond} · Puissance ${nb(puissance(r))}</p>
<div class="bts">${auMax ? '' : monter}<button class="bt" data-a="favori" aria-pressed="${fav}">${fav ? 'Favori sur l’accueil' : 'Mettre en favori'}</button></div>${aide ? `<p class="aide">${aide}</p>` : ''}`;
  }
  return `<section class="hero k${p.rarete}" style="--el:${FOND[p.element]}"><div class="in"><a class="ret" href="#collection">Retour à la collection</a>
<div class="duo${r ? '' : ' non'}"><img src="${grande(p.id)}" alt="" width="720" height="720"><div><h2>${p.nom}</h2>
<ul class="bad"><li class="${p.rarete}">${p.rarete}</li><li><img class="ic" src="../icones/el_${p.element}.png" alt="">${ELEMENTS[p.element].nom}</li><li><img class="ic" src="../icones/ro_${p.role}.png" alt="">${ROLES[p.role].nom}</li></ul>${actions}</div></div></div></section>
<div class="in"><section class="bl"><h2>Statistiques</h2><dl class="st">${stat('PV', s.pv, n.pv)}${stat('ATK', s.atk, n.atk)}${stat('DEF', s.def, n.def)}${stat('Vitesse', s.vit)}${stat('Taux critique', s.crit, 0, ' %')}${stat('Dégâts critiques', s.critDmg, 0, ' %')}</dl></section>
<section class="bl"><h2>Attaque, capacité et passif</h2><p class="pan plein"><b>Attaque de base</b> : ${p.basique}.</p><div class="deux">
<div class="pan"><h3>${p.active.nom}</h3><p class="mut">Capacité</p><p>${p.active.texte}.</p>${bonus(5, p.active.texte5)}</div>
<div class="pan"><h3>${p.passive.nom}</h3><p class="mut">Passif</p><p>${p.passive.texte}.</p>${bonus(3, p.passive.texte3)}</div></div></section>
<section class="bl"><h2>Comment le jouer</h2><p class="pan">${INFOS[p.id].conseil}</p><p style="margin-top:14px"><a href="../#${p.id}">Voir ses meilleures équipes dans le guide</a></p></section></div>`;
}

// ── Affichage ───────────────────────────────────────────────────────────────────────────
let ecran = null, defilement = 0, jourAffiche = jourDe();
function afficher() {
  const h = location.hash.slice(1), p = personnage(h);
  const nouveau = p ? p.id : ['invocation', 'collection'].includes(h) ? h : 'accueil';
  const change = nouveau !== ecran;
  if (change && ecran === 'collection') defilement = scrollY;
  // Garde le bouton sélectionné au clavier quand on réaffiche le même écran
  const actif = !change && document.activeElement?.closest('#mn [data-a]'), repere = actif && `[data-a="${actif.dataset.a}"]${actif.dataset.n ? `[data-n="${actif.dataset.n}"]` : ''}`;
  const j = db.joueur();
  $('bourse').innerHTML = `<span>${cristaux(j.crystals)}</span><span>${or(j.gold)}</span>`;
  if (change || nouveau !== 'collection') $('mn').innerHTML = p ? fiche(p) : { accueil, invocation, collection }[nouveau]();
  if (nouveau === 'collection') { if (change) $('mn').querySelector('[name=q]').value = filtres.q; grille(); }
  minuteries();
  const onglet = p ? 'collection' : nouveau;
  for (const a of document.querySelectorAll('nav a')) if (a.hash === `#${onglet}`) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  $('alerte').hidden = db.stockage === 'ok';
  $('alerte').textContent = db.stockage === 'bloque'
    ? 'Ton navigateur refuse d’enregistrer la partie : elle sera perdue en fermant la page. Copie ton code de sauvegarde sur l’accueil.'
    : 'Ta sauvegarde était illisible : une nouvelle partie a commencé. Si tu as un code de sauvegarde, colle-le sur l’accueil.';
  document.title = `${p ? p.nom : { accueil: 'Jouer', invocation: 'Invocation', collection: 'Collection' }[nouveau]} : VirtualGacha`;
  if (change) {
    if (ecran !== null) $('mn').focus({ preventScroll: true });
    scrollTo(0, nouveau === 'collection' && ecran && personnage(ecran) ? defilement : 0);
  } else if (repere) ($('mn').querySelector(`${repere}:not(:disabled)`) ?? $('mn')).focus({ preventScroll: true });
  ecran = nouveau;
  jourAffiche = jourDe();
}

// ── Boîtes de dialogue ──────────────────────────────────────────────────────────────────
const boite = $('boite');
function ouvrirBoite(titre, contenu, boutons) {
  boite.innerHTML = `<h2 id="tb">${titre}</h2>${contenu}<div class="bts">${boutons}</div>`;
  boite.setAttribute('aria-labelledby', 'tb');
  if (!boite.open) boite.showModal();
}
const resume = (s) => `${s.persos.length} personnage${s.persos.length > 1 ? 's' : ''}, ${nb(s.joueur.crystals)} Cristaux et ${nb(s.joueur.gold)} Or`;
const enCours = () => resume({ persos: db.persos(MOI), joueur: db.joueur() });
const ANNULER = '<button class="bt" data-a="annuler">Annuler</button>';
let aCharger = null;

// ── Actions ─────────────────────────────────────────────────────────────────────────────
const ACTIONS = {
  daily() {
    const r = daily(MOI);
    toast(r.erreur ? 'Tu as déjà reçu la récompense du jour.' : `+${nb(r.cristaux)} Cristaux et +${nb(r.or)} Or. Série : ${r.serie} jour${r.serie > 1 ? 's' : ''}.`);
  },
  coffre() { if (ouvrirCoffre()) toast(`+${COFFRE.cristaux} Cristaux et +${COFFRE.or} Or.`); },
  invoquer(b) {
    const res = acheter(Number(b.dataset.n));
    if (!res) return toast('Tu n’as pas assez de Cristaux.');
    jouerScene(res);
  },
  passer, suite: () => avancer?.(), fermer: () => scene.close(),
  monter(b) {
    const r = ameliorer(MOI, db.perso(MOI, ecran)?.id, b.dataset.n === 'max' ? 'max' : Number(b.dataset.n));
    toast(r.ok ? `${personnage(ecran).nom} passe au niveau ${r.apres}.` : 'Impossible de monter ce personnage pour l’instant.');
  },
  favori() {
    const fav = db.joueur().favori === ecran ? null : ecran;
    db.transaction(() => db.majJoueur(MOI, { favori: fav }));
    toast(fav ? `${personnage(fav).nom} est maintenant sur ton accueil.` : 'Favori retiré.');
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
  else $('bourse').innerHTML = `<span>${cristaux(db.joueur().crystals)}</span><span>${or(db.joueur().gold)}</span>`;
});
document.addEventListener('submit', (e) => e.preventDefault());
document.addEventListener('input', (e) => { if (e.target.form && e.target.name in filtres) { filtres[e.target.name] = e.target.value; grille(); } });
addEventListener('hashchange', () => { if (scene.open) scene.close(); if (boite.open) boite.close(); afficher(); });
setInterval(() => { if (ecran === 'accueil' && jourAffiche !== jourDe()) afficher(); else minuteries(); }, 1000);
db.surveiller(() => { demarrer(); if (!scene.open) afficher(); });

demarrer();
afficher();
