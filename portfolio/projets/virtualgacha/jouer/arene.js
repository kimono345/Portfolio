// Arène : combat joué à la main ou en automatique. Le moteur du bot calcule tout, ici on ne fait que montrer et choisir.
// Le moteur rend un « film » : une scène par action, avec les dégâts, les soins et l'état de tout le monde après l'action.
import { reprendre, jouer, commencer, abandonner, NIVEAUX } from './moteur/web.js';
import { multElement, mvp, prochains, REGLES } from './moteur/jeu/battle.js';
import { ROLES } from './moteur/jeu/regles.js';
import { INFOS } from './moteur/jeu/infos.js';
import { vitrail, eclater, VERRE } from './decor.js';
import { son } from './sons.js';
import { PITY_ARME, joueur } from './moteur/db.js';
import { imageArme, carteButin } from './armes.js';
import { arme } from './moteur/jeu/armes.js';
import * as fx from './effets.js';
import { $, nb, cristaux, or, grande, petite, court, toast, calme } from './outils.js';

/** Étiquettes des effets : [mot, bonus ou malus]. */
const EFFETS = {
  provoc: ['Provoque', 1], reduc: ['Garde', 1], atkPlus: ['ATK +', 1], defPlus: ['DEF +', 1], critPlus: ['Crit +', 1], regen: ['Régén.', 1], renvoi: ['Renvoi', 1], braise: ['Braise', 1], immortel: ['Immortel', 1], immunite: ['Immunité', 1], vitPlus: ['VIT +', 1], camouflage: ['Camouflage', 1],
  brulure: ['Brûlure', 0], atkMoins: ['ATK −', 0], defMoins: ['DEF −', 0], lent: ['VIT −', 0], antisoin: ['Anti-soin', 0], fragile: ['Fragile', 0], cauchemar: ['Cauchemar', 0], silence: ['Silence', 0],
};

let zone = null, maj = () => {};  // élément de la page, et mise à jour de la bourse
let p = null;       // combat en cours
let vu = 0;         // scènes déjà montrées
let mode = 'a';     // attaquer (a) ou capacité (c)
const CLE_VITESSE = 'virtualgacha-vitesse';
let vitesse = 1; // x1, x2 ou x3, gardée d'un combat à l'autre
try { vitesse = [1, 2, 3].find((v) => String(v) === localStorage.getItem(CLE_VITESSE)) ?? 1; } catch { /* stockage bloqué */ }
let auto = false, attend = false, gain = null;
let jeton = 0;      // change dès qu'une animation en cours ne doit plus continuer
let cartes = new Map();
let pvVus = new Map(); // PV affichés sur chaque carte

const pause = (ms) => new Promise((f) => setTimeout(f, ms / vitesse));
const film = () => p.etat.value.film;
const q = (s) => zone.querySelector(s);

/** Affiche le combat enregistré dans el. Renvoie false s'il n'y en a pas. */
export function monterArene(el, apres) {
  quitterArene();
  p = reprendre();
  if (!p) return false;
  zone = el; maj = apres; auto = false; gain = null; mode = 'a';
  // Combat repris : on repart de l'état actuel, sans remontrer le passé
  vu = p.choix.length ? film().length : 1;
  const depart = film()[0];
  zone.innerHTML = `<section class="arene"><div class="ar-t"><a class="bt" href="#equipe">Quitter</a><h2 class="cache">Entraînement ${NIVEAUX[p.niveau].nom}</h2><ol class="file" aria-label="Prochains à jouer"></ol><span id="ar-n"></span></div>
<div class="terrain"><ul class="rang fond">${depart.etat.filter((u) => u.camp === 'B').map(carte).join('')}</ul><p class="annonce" aria-live="polite"></p><ul class="rang">${depart.etat.filter((u) => u.camp === 'A').map(carte).join('')}</ul></div>
<div class="cmd"></div><div class="nombres" aria-hidden="true"></div></section>`;
  document.body.classList.add('combat');
  cartes = new Map([...zone.querySelectorAll('.u')].map((c) => [c.dataset.u, c]));
  pvVus = new Map(); ordre = '';
  fx.ouvrir(q('.arene')); fx.regler(vitesse);
  if (vu === 1) { peindre(depart.etat, depart.tour); entree(); } else boucle();
  return true;
}

export function quitterArene() {
  jeton++;
  if (p?.etat.done && gain) toast(`Victoire ! ${[gain.cristaux && `+${nb(gain.cristaux)} Cristaux`, `+${nb(gain.or)} Or`, gain.arme && arme(gain.arme.arme).nom].filter(Boolean).join(', ')}.`);
  fx.fermer();
  zone = p = gain = null; attend = false;
  document.body.classList.remove('combat');
}

const carte = (u) => `<li><button class="u k${u.def.rarete}" data-c="cible" data-u="${u.uid}" disabled><span class="po">${vitrail(u.def, `src="${grande(u.id)}"`, { format: 'b' })}<img class="el" src="../icones/el_${u.element}.png" alt="">${u.arme ? imageArme(u.arme.id) : ''}<span class="fis"></span><span class="et"></span><span class="fl"></span><strong hidden>K.O.</strong></span><b>${court(u.nom)}</b><span class="pv"><i class="tr"></i><i class="vi"></i><i class="bo"></i></span><span class="en"><i></i></span><span class="ju"><i></i></span><small></small></button></li>`;

/** Met les cartes dans l'état donné. actif : uid de celui qui joue. */
function peindre(etat, tour, actif = null) {
  q('#ar-n').textContent = `Tour ${Math.max(1, tour)}`;
  noms = new Map(etat.map((u) => [u.uid, u]));
  file(prochains(etat, 6));
  // Marée d'Ondine : l'eau monte sur toute la rangée
  for (const [i, camp] of ['B', 'A'].entries()) { const n = etat.find((u) => u.camp === camp && u.pv > 0 && u.c.maree)?.c.maree ?? 0, r = zone.querySelectorAll('.rang')[i]; r.style.setProperty('--maree', n); r.classList.toggle('maree', n > 0); }
  for (const u of etat) {
    const c = cartes.get(u.uid), ko = u.pv <= 0, neuve = !c.dataset.pret;
    // Un vitrail tombe en éclats au moment du K.O. (pas quand on reprend un combat)
    if (ko && c.dataset.pret && !c.classList.contains('ko')) { son('bris'); if (!calme.matches) { eclater(c.querySelector('.vit'), { duree: 950 / vitesse }); fx.debris(geo(u.uid), u.element); trembler(9); } }
    c.dataset.pret = 1;
    c.classList.toggle('ko', ko);
    c.classList.toggle('actif', u.uid === actif);
    c.querySelector('strong').hidden = !ko;
    const bo = c.querySelector('.bo'), en = c.querySelector('.en i');
    jauge(u.uid, u.pv, u.pvMax);
    tourDe(u.uid, ko ? 0 : u.jauge);
    const bouclier = ko ? 0 : u.boucliers.filter((b) => b.fin > u.n).reduce((a, b) => a + b.montant, 0);
    if (bouclier > Number(c.dataset.bo ?? 0) && !neuve && !calme.matches) fx.bouclier(geo(u.uid));
    c.dataset.bo = bouclier;
    bo.style.width = `${Math.min(1, bouclier / u.pvMax) * 100}%`;
    en.style.width = `${ko ? 0 : (u.energie / REGLES.energieMax) * 100}%`;
    en.className = u.energie >= REGLES.energieMax ? 'plein' : '';
    // Effets en cours ; ceux qui viennent d'arriver sont animés
    const zoneEt = c.querySelector('.et'), avant = new Set([...zoneEt.children].map((x) => x.textContent)), mots = [];
    if (!ko) {
      if (u.c.etourdi > 0) mots.push(['Étourdi', 0]);
      if (u.c.ombres) mots.push([`${u.c.ombres} ombre${u.c.ombres > 1 ? 's' : ''}`, 1]);
      if (u.c.queues) mots.push([`${u.c.queues} queue${u.c.queues > 1 ? 's' : ''}`, 1]);
      if (u.c.tourment >= 1) mots.push([`Tourment ${Math.floor(u.c.tourment)}`, 1]);
      if (u.c.sauvegarde) mots.push([`Sauvegarde ${u.c.sauvegarde}`, 1]);
      if (u.c.flux) mots.push([`Flux ${u.c.flux}`, 1]);
      if (u.c.double) mots.push(['Double', 1]);
      if (u.c.maree) mots.push([`Marée ${u.c.maree}`, 1]);
      if (u.c.songe) mots.push([`Songe ${u.c.songe}`, 1]);
      if (u.c.serment) mots.push(['Serment', 1]);
      if (u.c.faute) mots.push([`Faute ${u.c.faute}`, 0]);
      if (u.c.givre) mots.push([u.c.gel ? 'Gelé' : `Givre ${u.c.givre}`, 0]);
      if (u.c.venin) mots.push([`Venin ${u.c.venin}`, 0]);
      for (const e of u.effets) if (EFFETS[e.type] && e.fin > u.n && !mots.some((m) => m[0] === EFFETS[e.type][0])) mots.push(EFFETS[e.type]);
    }
    if (!neuve && !calme.matches) for (const bien of [1, 0]) if (mots.some((m) => m[1] === bien && !avant.has(m[0]) && !/ombre|Marée|Venin|Faute|Givre/.test(m[0]) && !(m[0] === 'Songe 1' && avant.has('Songe 2')))) fx.aura(geo(u.uid), bien);
    zoneEt.innerHTML = mots.map(([m, bien]) => `<span class="${bien ? 'bien' : 'mal'}${avant.has(m) ? '' : ' neuf'}">${m}</span>`).join('');
    c.setAttribute('aria-label', `${u.camp === 'A' ? 'Allié' : 'Ennemi'} ${u.nom}, ${ko ? 'K.O.' : `${nb(u.pv)} PV sur ${nb(u.pvMax)}, énergie ${Math.round(u.energie)}, jauge de tour ${Math.round(Math.max(0, u.jauge))} %`}${mots.length ? `, ${mots.map((m) => m[0]).join(', ')}` : ''}`);
  }
}

// ── Jauge de tour
let noms = new Map(), ordre = ''; // unités de la dernière scène, et ordre affiché
function tourDe(uid, n) { const i = cartes.get(uid).querySelector('.ju i'), part = Math.max(0, Math.min(1, n / REGLES.jauge)); i.style.transform = `scaleX(${part})`; i.classList.toggle('plein', part >= 0.999); }
/** Bande des prochains à jouer : le premier est celui qui joue. */
function file(l) {
  const cle = l.join();
  if (cle === ordre && q('.file').children.length) return;
  const avance = ordre.split(',').slice(1, 4).join() === l.slice(0, 3).join();
  ordre = cle;
  q('.file').innerHTML = l.map((uid, i) => { const u = noms.get(uid); return `<li class="c${uid[0]}"><img src="${petite(u.id)}" alt="${i ? '' : 'Joue : '}${court(u.nom)}, ${uid[0] === 'A' ? 'allié' : 'ennemi'}" width="120" height="120" decoding="sync"></li>`; }).join('');
  if (avance && !calme.matches) for (const li of q('.file').children) bouge(li, [{ translate: '100% 0', opacity: 0.4 }, { translate: '0 0', opacity: 1 }], 220, { easing: 'ease-out' });
}
/** Le temps passe : toutes les jauges montent jusqu'à ce que celle de uid soit pleine. */
async function remplir(s) {
  const l = Object.entries(s.jauges), avance = l.some(([uid, n]) => noms.get(uid)?.pv > 0 && Math.abs(n - Math.max(0, noms.get(uid).jauge)) > 1);
  for (const [uid, n] of l) if (noms.get(uid)?.pv > 0) tourDe(uid, n);
  if (avance) await pause(calme.matches ? 60 : 240);
}

// ── Animations
// Seuls translate, rotate et scale bougent, chacun de son côté : un recul et un tremblement peuvent se superposer.
const bouge = (el, cles, ms, o = {}) => el.animate(cles, { duration: ms / vitesse, ...o, delay: (o.delay ?? 0) / vitesse });
/** Place d'une carte à l'écran : centre, demi-largeur et bas du vitrail. */
const geo = (uid) => { const r = cartes.get(uid).querySelector('.po').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, r: r.width / 2, h: r.height, bas: r.bottom }; };
/** Barre de vie. La trace claire derrière montre ce qui vient d'être perdu ; le vitrail se fissure sous 50 % puis 25 %. */
function jauge(uid, pv, max) {
  const c = cartes.get(uid), part = Math.max(0, pv) / max, vi = c.querySelector('.vi');
  pvVus.set(uid, pv);
  vi.style.width = c.querySelector('.tr').style.width = `${part * 100}%`;
  vi.className = `vi${part > 0.5 ? '' : part > 0.25 ? ' moyen' : ' bas'}`;
  c.dataset.fele = part > 0.5 ? 0 : part > 0.25 ? 1 : 2;
  c.querySelector('small').textContent = pv > 0 ? `${nb(Math.round(pv))} PV` : '';
}
function flotter(uid, texte, classe, etage = 0) {
  const s = document.createElement('span'), dx = calme.matches || etage < 0 ? 0 : (etage % 2 ? 1 : -1) * Math.min(etage, 3) * 13, crit = classe === 'crit';
  s.className = `flot ${classe}`; s.textContent = texte; const g = geo(uid);
  s.style.left = `${Math.max(46 - dx, Math.min(innerWidth - 46 - dx, g.x))}px`; s.style.top = `${g.y - g.h * 0.12 - (etage % 3) * 26}px`;
  q('.nombres').append(s); // au-dessus du calque des effets
  const pos = (y) => `calc(-50% + ${dx}px) ${y}px`;
  bouge(s, calme.matches ? [{ opacity: 1, translate: pos(0) }, { opacity: 1, translate: pos(0) }] : [
    { opacity: 0, translate: pos(14), scale: crit ? 3 : 0.3 }, { opacity: 1, translate: pos(-4), scale: crit ? 0.9 : 1.35, offset: 0.12 }, { translate: pos(-6), scale: crit ? 1.12 : 1, offset: 0.2 },
    { opacity: 1, translate: pos(-12), scale: 1, offset: 0.7 }, { opacity: 0, translate: pos(-34), scale: 0.9 }], crit ? 1150 : 950, { fill: 'both', easing: 'ease-out' }).onfinish = () => s.remove();
}
function trembler(force) {
  if (calme.matches) return;
  const l = Array.from({ length: 7 }, (_, i) => { const k = force * (1 - i / 7); return { translate: `${(i % 2 ? -1 : 1) * k}px ${(Math.random() - 0.5) * k * 1.4}px` }; });
  bouge(q('.terrain'), [{ translate: '0 0' }, ...l, { translate: '0 0' }], 300);
}
/** La scène se rapproche un instant des cartes données. */
function camera(uids, zoom) {
  const t = q('.terrain'), o = t.getBoundingClientRect(), l = uids.map(geo);
  if (!l.length) return;
  t.style.transformOrigin = `${l.reduce((s, g) => s + g.x, 0) / l.length - o.x}px ${l.reduce((s, g) => s + g.y, 0) / l.length - o.y}px`;
  bouge(t, [{ scale: 1 }, { scale: zoom, offset: 0.3, easing: 'ease-in-out' }, { scale: zoom, offset: 0.55 }, { scale: 1 }], 900, { easing: 'cubic-bezier(.2,.8,.3,1)' });
}
/** Carte touchée : éclair blanc, recul à l'opposé du coup, puis retour. */
function encaisser(uid, force) {
  const c = cartes.get(uid), s = uid[0] === 'B' ? -1 : 1, d = 13 * force, a = (Math.random() < 0.5 ? -1 : 1) * 4 * force;
  bouge(c, [{ translate: '0 0', rotate: '0deg', scale: 1 }, { translate: `0 ${s * d}px`, rotate: `${a}deg`, scale: 0.93, offset: 0.16, easing: 'ease-out' }, { translate: `0 ${s * d * 0.75}px`, rotate: `${a * 0.8}deg`, scale: 0.95, offset: 0.4, easing: 'ease-in-out' }, { translate: `0 ${-s * 3}px`, rotate: `${-a * 0.2}deg`, scale: 1.02, offset: 0.78 }, { translate: '0 0', rotate: '0deg', scale: 1 }], 430 + 60 * force);
  bouge(c.querySelector('.vit'), [{ filter: 'brightness(3.2) saturate(.2)' }, { filter: 'brightness(2) saturate(.6)', offset: 0.3 }, { filter: 'brightness(1)' }], 260);
}

/** Corps à corps : élan en arrière, puis fonce devant sa cible. Renvoie de quoi frapper puis revenir. */
async function foncer(u, cibles) {
  const li = cartes.get(u.uid).parentElement, g = geo(u.uid), l = cibles.map(geo), s = u.camp === 'A' ? 1 : -1;
  const cx = l.reduce((a, b) => a + b.x, 0) / l.length, cy = l.reduce((a, b) => a + b.y, 0) / l.length;
  const dx = cx - g.x, dy = cy + s * g.h * 0.72 - g.y, la = `${dx}px ${dy}px`, penche = Math.max(-16, Math.min(16, dx * 0.05)) + (Math.abs(dx) < 20 ? 5 : 0);
  li.style.zIndex = 5;
  q('.annonce').style.opacity = 0; // la carte passe devant le texte
  const aller = bouge(li, [{ translate: '0 0', rotate: '0deg', scale: 1 }, { translate: `${-dx * 0.05}px ${s * 16}px`, rotate: `${-penche * 0.6}deg`, scale: 0.94, offset: 0.5, easing: 'cubic-bezier(.7,0,.9,.5)' }, { translate: la, rotate: `${penche}deg`, scale: 1.1 }], 340, { fill: 'forwards', easing: 'ease-out' });
  son('lame');
  await pause(330);
  return {
    coup(k) { bouge(li, [{ translate: la, rotate: `${penche}deg`, scale: 1.1 }, { translate: `${dx}px ${dy - s * 14}px`, rotate: `${(k % 2 ? -1 : 1) * 11}deg`, scale: 1.16, offset: 0.3 }, { translate: la, rotate: `${penche}deg`, scale: 1.1 }], 190); },
    retour() { q('.annonce').style.opacity = ''; aller.cancel(); bouge(li, [{ translate: la, rotate: `${penche}deg`, scale: 1.1 }, { translate: `${dx * 0.45}px ${dy * 0.5 + s * 18}px`, rotate: '-3deg', scale: 1.04, offset: 0.5 }, { translate: '0 0', rotate: '0deg', scale: 1 }], 340, { easing: 'ease-in-out' }).onfinish = () => { li.style.zIndex = ''; }; },
  };
}
/** À distance : la carte se penche et tire, une salve par coup. */
async function tirer(u, vagues, cap) {
  const li = cartes.get(u.uid).parentElement, s = u.camp === 'A' ? 1 : -1, de = geo(u.uid);
  bouge(li, [{ translate: '0 0', scale: 1 }, { translate: `0 ${s * 12}px`, scale: 0.95, offset: 0.35 }, { translate: `0 ${-s * 12}px`, scale: 1.07, offset: 0.55 }, { translate: '0 0', scale: 1 }], 480, { easing: 'ease-out' });
  await pause(150);
  son('tir');
  vagues.forEach((v, k) => { for (const uid of new Set(v.filter((e) => !e.soin && !e.partage && e.uid[0] !== u.uid[0]).map((e) => e.uid))) if (!cap || !k) fx.projectile(de, geo(uid), u.element, 0.3, k * 0.19); });
  await pause(300);
}

/** Capacité d'un SSR : des lames de verre tombent, le héros apparaît, puis l'image est tranchée en deux. */
async function ultime(u, nom) {
  son('ultime');
  const d = document.createElement('div'), [a, b, c] = VERRE[u.element];
  d.className = 'ulti'; d.style.cssText = `--t:${b};--a:${a};--b:${b};--c:${c};--v:${1 / vitesse}`;
  const lames = `<div class="lames"><i></i><i></i><i></i><span><img src="${grande(u.id)}" alt=""></span><i></i><i></i><i></i></div>`;
  d.innerHTML = `<div class="moitie">${lames}</div><div class="moitie bas">${lames}</div><i class="fil"></i><p><b>${nom}</b><span>${u.nom}</span></p>`;
  q('.arene').append(d);
  await pause(1180);
  son('tranche');
  await pause(330);
  d.remove();
}

/** Arrivée des deux équipes. */
async function entree() {
  const moi = ++jeton;
  commandes();
  q('.annonce').textContent = 'Le combat commence';
  if (!calme.matches) {
    for (const [i, c] of [...cartes.values()].entries()) { const s = c.dataset.u[0] === 'A' ? 1 : -1; bouge(c.parentElement, [{ opacity: 0, translate: `0 ${s * 90}px`, scale: 1.25 }, { opacity: 1, translate: `0 ${-s * 6}px`, scale: 0.98, offset: 0.7 }, { opacity: 1, translate: '0 0', scale: 1 }], 480, { delay: (i % 4) * 70 + (s > 0 ? 0 : 160), fill: 'backwards', easing: 'cubic-bezier(.3,0,.3,1)' }); }
    son('entrer');
    await pause(560);
    if (moi !== jeton) return;
    trembler(6);
    await pause(380);
  }
  if (moi === jeton) boucle();
}
/** Dernier instant du combat, avant le résultat. */
async function finale() {
  if (calme.matches) return;
  const gagnant = p.etat.value.gagnant;
  await pause(420);
  if (!zone || !gagnant) return;
  let i = 0;
  for (const [uid, c] of cartes) if (uid[0] === gagnant && !c.classList.contains('ko')) { fx.triomphe(geo(uid), p.etat.value.unites.find((u) => u.uid === uid).element, i++ * 0.09); bouge(c, [{ translate: '0 0' }, { translate: '0 -16px', offset: 0.4 }, { translate: '0 0' }], 520, { delay: i * 90, easing: 'ease-in-out' }); }
  await pause(900);
}

async function montrerScene(s) {
  const moi = jeton, u = s.uid && s.etat.find((x) => x.uid === s.uid), annonce = q('.annonce'), anime = !calme.matches, cap = s.type === 'capacite';
  if (s.type === 'debut') return peindre(s.etat, s.tour);
  await remplir(s);
  if (moi !== jeton) return;
  if (u) file([s.uid, ...prochains([...noms.values()].map((x) => (x.uid === s.uid ? { ...x, jauge: 0 } : { ...x, jauge: s.jauges[x.uid] })), 5)]);
  if (u) for (const [uid, c] of cartes) c.classList.toggle('actif', uid === s.uid);
  annonce.textContent = u ? (s.type === 'etourdi' ? `${court(u.nom)} est ${s.gele ? 'gelé' : 'étourdi'} et passe son tour` : cap ? `${court(u.nom)} : ${s.nom}` : `${court(u.nom)} attaque`) : 'Brûlures et soins de début de tour';
  // Les coups sur une même carte tombent l'un après l'autre : une vague par coup
  const vagues = [], total = new Map(), depart = new Map(pvVus), final = new Map(s.etat.map((x) => [x.uid, x]));
  for (const e of s.evts) { const k = total.get(e.uid) ?? 0; total.set(e.uid, k + 1); (vagues[k] ??= []).push(e); }
  const cibles = u ? [...new Set(s.evts.filter((e) => !e.soin && !e.partage && e.uid[0] !== s.uid[0]).map((e) => e.uid))] : [], terrain = q('.terrain');
  let assaut = null;
  if (cap) {
    terrain.classList.add('drame');
    for (const [uid, c] of cartes) c.classList.toggle('joue', uid === s.uid || total.has(uid) || !cibles.length && uid[0] === s.uid[0]);
    if (u.def.rarete === 'SSR') await ultime(u, s.nom);
    else if (anime) { son('charge'); fx.incantation(geo(s.uid), u.element, 0.5); bouge(cartes.get(s.uid).parentElement, [{ translate: '0 0', scale: 1 }, { translate: '0 -10px', scale: 1.12, offset: 0.4 }, { translate: '0 -10px', scale: 1.12, offset: 0.8 }, { translate: '0 0', scale: 1 }], 620, { easing: 'ease-in-out' }); await pause(560); } else await pause(450);
    if (moi !== jeton) return;
  }
  if (!anime) await pause(200);
  else if (cibles.length && (cap || s.type === 'attaque')) {
    if (cap) { camera(cibles, 1.07); cibles.forEach((uid, i) => fx.zone(geo(uid), u.element, i * 0.06)); son(u.element); }
    if (INFOS[u.id].cac) assaut = await foncer(u, cibles);
    else if (cap) { bouge(cartes.get(s.uid).parentElement, [{ scale: 1 }, { scale: 1.1, offset: 0.4 }, { scale: 1 }], 500); await pause(370); } else await tirer(u, vagues, cap);
  } else if (u && s.type !== 'etourdi' && !cibles.length) { fx.onde(geo(s.uid), u.element); for (const e of vagues[0] ?? []) if (e.uid !== s.uid) fx.projectile(geo(s.uid), geo(e.uid), u.element, 0.3, 0, true); await pause(310); }
  if (moi !== jeton) return;
  if (s.type === 'etourdi') { flotter(s.uid, s.gele ? 'Gelé' : 'Étourdi', 'mal'); if (anime) bouge(cartes.get(s.uid), [{ rotate: '0deg' }, { rotate: '-5deg' }, { rotate: '5deg' }, { rotate: '-3deg' }, { rotate: '0deg' }], 600); }

  for (const [k, vague] of vagues.entries()) {
    const coups = vague.filter((e) => !e.soin), crit = coups.some((e) => e.crit);
    if (coups.length) { son(crit ? 'crit' : 'coup'); if (u && !cap) son(u.element); } else son('soin');
    assaut?.coup(k);
    for (const [i, e] of vague.entries()) {
      const fin = final.get(e.uid), avant = depart.get(e.uid) ?? fin.pv;
      jauge(e.uid, Math.max(1, avant + (fin.pv - avant) * ((k + 1) / total.get(e.uid))), fin.pvMax);
      flotter(e.uid, `${e.soin ? '+' : '−'}${nb(e.n)}${e.crit ? ' !' : ''}`, e.soin ? 'soin' : e.crit ? 'crit' : e.partage ? 'coup part' : 'coup', k);
      if (!anime) continue;
      const g = geo(e.uid);
      if (e.soin) { fx.soin(g); continue; }
      if (e.partage) { fx.effleure(g, u ? u.element : 'feu'); continue; }
      const direct = u && e.uid[0] !== s.uid[0], force = (e.crit ? 1.9 : cap && direct ? 1.4 : 1) * (direct ? 1 : 0.65);
      if (direct && assaut) fx.taillade(g, u.element, (k % 2 ? 2.5 : 0.65) + (Math.random() - 0.5) * 0.5, e.crit ? 1.35 : 1);
      fx.impact(g, u ? u.element : 'feu', force);
      encaisser(e.uid, Math.min(1.7, force));
      if (cap && !k && i < vague.length - 1) { await pause(55); if (moi !== jeton) return; } // l'effet traverse les cibles
    }
    if (anime && coups.length) {
      trembler(crit ? 12 : cap ? 8 : 4);
      if (crit || cap && !k) { fx.geler(90); await pause(90); } // arrêt sur image
      if (crit && !cap) camera(coups.filter((e) => e.crit).map((e) => e.uid), 1.05);
    }
    if (k < vagues.length - 1) await pause(anime ? (cap ? 140 : 190) : 150);
    if (moi !== jeton) return;
  }
  await pause(anime ? 110 : 0);
  if (moi !== jeton) return;
  peindre(s.etat, s.tour, s.uid);
  // Jauges avancées ou reculées par l'action (celui qui vient de jouer repart de 0)
  if (u) for (const x of s.etat) { const d = Math.round(x.jauge - (x.uid === s.uid ? 0 : s.jauges[x.uid])); if (x.pv > 0 && Math.abs(d) >= 1) flotter(x.uid, `Jauge ${d > 0 ? '+' : '−'}${Math.abs(d)} %`, d > 0 ? 'avance' : 'recule', -2); }
  assaut?.retour();
  const tombe = s.etat.some((x) => x.pv <= 0 && (depart.get(x.uid) ?? 0) > 0);
  await pause(tombe ? 820 : anime ? 470 : 680);
  terrain.classList.remove('drame');
}

// ── Déroulement
/** Montre ce qui n'a pas été vu, puis donne la main au joueur, continue en automatique ou affiche le résultat. */
async function boucle() {
  const moi = ++jeton;
  attend = false;
  commandes();
  for (;;) {
    while (vu < film().length) {
      await montrerScene(film()[vu++]);
      if (moi !== jeton) return;
    }
    if (p.etat.done) { await finale(); if (moi === jeton) resultat(); return; }
    if (!auto) break;
    if (!faire('ia')) return;
  }
  attend = true;
  const { prete, vise } = p.etat.value;
  mode = prete && vise !== 'zone' ? 'c' : 'a'; // une capacité de zone a son propre bouton « Lancer »
  commandes();
}

/** Joue un choix. Renvoie false si le combat a changé dans un autre onglet. */
function faire(choix) {
  const r = jouer(p, choix);
  if (!r) {
    const el = zone, apres = maj;
    toast('Ce combat a continué dans un autre onglet.');
    if (!monterArene(el, apres)) location.hash = 'equipe';
    return false;
  }
  if (r.gain) gain = r.gain;
  if (p.etat.done) maj();
  return true;
}

/** Boutons sous l'arène, et cartes que l'on peut viser. */
function commandes() {
  const e = p.etat.value, u = attend ? e.u : null, cmd = q('.cmd');
  const garde = cmd.contains(document.activeElement) || document.activeElement?.closest('.u'), cle = document.activeElement?.dataset?.c;
  let haut = auto ? '' : '<div class="deuxc"></div>'; // place gardée : les boutons du bas ne bougent pas
  if (u) {
    peindre(e.unites, e.tour, u.uid);
    const a = u.def.active, provoque = e.unites.some((x) => e.cibles.includes(x.uid) && e.actif(x, 'provoc')) && e.cibles.length < e.unites.filter((x) => x.camp === 'B' && x.pv > 0).length;
    const zoneC = e.prete && e.vise === 'zone';
    q('.annonce').textContent = `${court(u.nom)} : ${mode === 'c' && e.vise === 'allie' ? 'touche l’allié à aider' : provoque ? 'un ennemi provoque, tu ne peux viser que lui' : 'touche l’ennemi à viser'}${zoneC ? ', ou lance sa capacité' : ''}`;
    haut = `<div class="deuxc"><button class="bt" data-c="mode" data-m="a" aria-pressed="${mode === 'a'}"><b>Attaquer</b><small>${u.def.basique}</small></button>
<button class="bt${zoneC ? ' fort' : ''}" ${zoneC ? 'data-c="lancer"' : `data-c="mode" data-m="c" aria-pressed="${mode === 'c'}"`}${e.prete ? '' : ' disabled'}><b>${zoneC ? 'Lancer ' : ''}${a.nom}</b><small>${e.prete ? a.texte : `Capacité à ${REGLES.energieMax} d’énergie (${Math.round(u.energie)})`}</small></button></div>`;
  }
  for (const [uid, c] of cartes) {
    const vise = !!u && (mode === 'a' || e.vise === 'ennemi' ? e.cibles.includes(uid) : e.vise === 'allie' && e.allies.includes(uid));
    c.disabled = !vise;
    c.classList.toggle('visee', vise);
    const m = vise && uid[0] === 'B' ? multElement(u.element, e.unites.find((x) => x.uid === uid).element) : 1;
    const f = c.querySelector('.fl');
    f.textContent = m > 1 ? '▲ +25 %' : m < 1 ? '▼ −25 %' : '';
    f.className = `fl${m < 1 ? ' moins' : ''}`;
  }
  cmd.innerHTML = `${haut}<div class="bts"><button class="bt" data-c="auto">${auto ? 'Reprendre la main' : 'Auto'}</button><button class="bt" data-c="vitesse" aria-label="Vitesse x${vitesse}, changer">Vitesse x${vitesse}</button><button class="bt" data-c="fin">Passer à la fin</button><button class="bt" data-c="abandon">Abandonner</button></div>`;
  if (garde) (cmd.querySelector(u ? `[data-m="${mode}"]` : `[data-c="${cle}"]`) ?? cmd.querySelector('[data-c=auto]')).focus({ preventScroll: true });
}

function tableau(res, camp, titre) {
  return `<table class="bilan"><tr><th>${titre}<th>Dégâts<th>Soins<th>PV</tr>${res.unites.filter((u) => u.camp === camp).map((u) => `<tr class="k${u.def.rarete}"><td><img src="${petite(u.id)}" alt="" width="120" height="120">${court(u.nom)}<td>${nb(u.stats.degats)}<td>${u.stats.soins ? nb(u.stats.soins) : '0'}<td>${u.pv > 0 ? `${Math.max(1, Math.round((u.pv / u.pvMax) * 100))} %` : 'K.O.'}</tr>`).join('')}</table>`;
}

function resultat() {
  const res = p.etat.value, m = mvp(res), gagne = res.gagnant === 'A', n = NIVEAUX[p.niveau];
  let journal = '', tour = -1;
  for (const l of res.journal) { if (l.tour !== tour) { tour = l.tour; journal += `<h3>${tour ? `Tour ${tour}` : 'Début du combat'}</h3>`; } journal += `<p>${l.t}</p>`; }
  fx.fermer();
  document.body.classList.remove('combat');
  son(gagne ? 'victoire' : 'defaite');
  zone.innerHTML = `<section class="autel fin${gagne ? ' gagne' : ''}"><div class="in"><h2 tabindex="-1">${gagne ? 'Victoire !' : res.gagnant ? 'Défaite' : 'Match nul'}</h2>
<p>Entraînement ${n.nom}, en ${res.tours} tour${res.tours > 1 ? 's' : ''}.</p>
<p class="prix">${gain?.premiere ? `Première victoire du jour : +${cristaux(gain.cristaux)}, +${or(gain.or)} et une arme` : gain ? `+${or(gain.or)}${gain.arme ? ' et une arme' : `. Pas d’arme cette fois, elle est garantie dans ${PITY_ARME - joueur().sans_arme} victoire${PITY_ARME - joueur().sans_arme > 1 ? 's' : ''} au plus.`}` : gagne ? 'Plus de Flamme : cette victoire ne rapporte rien. Une Flamme revient toutes les 30 minutes.' : 'Rien n’est perdu. Monte le niveau de ton équipe, équipe des armes ou change sa composition, puis réessaie.'}</p>
${gain?.arme ? carteButin(gain.arme) : ''}

<div class="bts"><button class="bt fort" data-c="rejouer">Rejouer en ${n.nom}</button><a class="bt" href="#equipe">Retour à l’équipe</a></div></div></section>
<div class="in"><div class="lig mvp k${m.def.rarete}">${vitrail(m.def, `src="${grande(m.id)}"`, { format: 'b' })}<div><h3>Meilleur personnage : ${m.nom}</h3><p>${m.camp === 'A' ? 'Ton équipe' : 'Équipe adverse'}, ${ROLES[m.role].nom}. ${nb(m.stats.degats)} dégâts${m.stats.soins ? ` et ${nb(m.stats.soins)} PV soignés` : ''}.</p></div></div>
<div class="deux">${tableau(res, 'A', 'Ton équipe')}${tableau(res, 'B', 'Ennemis')}</div>
<details class="journal"><summary>Voir le détail du combat</summary><p class="mut">🔵 ton équipe · 🔴 ennemis · 💥 critique · ⬆️ avantage d’élément · ⬇️ désavantage</p>${journal}</details></div>`;
  gain = null;
  $('mn').scrollTop = 0;
  zone.querySelector('h2').focus({ preventScroll: true });
}

const ACTIONS = {
  mode(b) { if (attend) { mode = b.dataset.m; commandes(); } },
  cible(b) { if (attend && faire(`${mode}:${b.dataset.u}`)) boucle(); },
  lancer() { if (attend && faire('c')) boucle(); },
  auto() { auto = !auto; if (attend) boucle(); else commandes(); },
  vitesse() { vitesse = (vitesse % 3) + 1; try { localStorage.setItem(CLE_VITESSE, vitesse); } catch { /* stockage bloqué */ } fx.regler(vitesse); commandes(); },
  fin() { jeton++; if (p.etat.done || faire('auto')) resultat(); },
  // Combat déjà gagné pendant la dernière animation : on montre le résultat
  abandon() { if (p.etat.done) return ACTIONS.fin(); abandonner(); toast('Combat abandonné.'); location.hash = 'equipe'; },
  rejouer() {
    const el = zone, apres = maj;
    if (commencer(p.niveau) && monterArene(el, apres)) $('mn').scrollTop = 0; else location.hash = 'equipe';
  },
};
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-c]');
  if (b && !b.disabled && zone?.contains(b)) ACTIONS[b.dataset.c](b);
});
