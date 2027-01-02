// Arène : combat joué à la main ou en automatique. Le moteur du bot calcule tout, ici on ne fait que montrer et choisir.
// Le moteur rend un « film » : une scène par action, avec les dégâts, les soins et l'état de tout le monde après l'action.
import { ECLATS, texteEclats, reprendre, jouer, commencerCombat, abandonner, NIVEAUX, PALIERS, palierOuvert, palierGagne, combatZone, combatArsenal, lieuDe, decorDe, nomCombat, ARSENAL, VAGUES, DIFFICULTES, ZONE, nbEtoiles } from './moteur/web.js';
import { multElement, mvp, prochains, capaciteDe, basiqueDe, REGLES, OBJETS, texteObjet, GRADES, PUISSANCE_GALON, GRADES_CHEVALIER, NIVEAUX_EFFETS } from './moteur/jeu/battle.js';
import { ROLES } from './moteur/jeu/regles.js';
import { INFOS } from './moteur/jeu/infos.js';
import { vitrail, eclater, VERRE } from './decor.js';
import { son } from './sons.js';
import { imageArme, carteButin } from './armes.js';
import { carteModuleGagne } from './modules.js';
import { arme } from './moteur/jeu/armes.js';
import * as fx from './effets.js';
import { aSignature, attaquesSSR, choc, signature, salve } from './signatures.js';
import { charger } from './lutins.js';
import { poserScene, oterScene } from './scenes.js';
import { heros, titre, cases, feter } from './victoire.js';
import { $, nb, cristaux, or, grande, petite, court, toast, calme, ouvrirBoite } from './outils.js';
import { preparer } from './composer.js';
import { ouvert as jeuOuvert } from './moteur/tuto.js';

/** Étiquette d'un effet ; un effet au niveau fort double son signe (ATK ++, DEF −−). */
const motEffet = (e) => { const m = EFFETS[e.type][0], n = NIVEAUX_EFFETS[e.type]; return n && n[1] > n[0] && e.valeur >= n[1] ? m + m.slice(-1) : m; };
/** Étiquettes des effets : [mot, bonus ou malus]. */
const EFFETS = {
  provoc: ['Provoque', 1], reduc: ['Garde', 1], atkPlus: ['ATK +', 1], defPlus: ['DEF +', 1], critPlus: ['Crit +', 1], regen: ['Régén.', 1], pvPlus: ['PV max +', 1], renvoi: ['Renvoi', 1], braise: ['Braise', 1], immortel: ['Immortel', 1], immunite: ['Immunité', 1], vitPlus: ['VIT +', 1], camouflage: ['Camouflage', 1],
  brulure: ['Brûlure', 0], saignement: ['Saignement', 0], atkMoins: ['ATK −', 0], defMoins: ['DEF −', 0], lent: ['VIT −', 0], antisoin: ['Anti-soin', 0], fragile: ['Fragile', 0], cauchemar: ['Cauchemar', 0], silence: ['Silence', 0], noyade: ['Noyade', 0],
};

const POSTURES = [null, 'Offense', 'Défense', 'Soutien'];
/** Compteurs propres à certains personnages : [clé, bonus ou malus, étiquette (ou rien)]. L'ordre est celui de l'affichage. */
const COMPTEURS = [
  ['etourdi', 0, (u) => u.c.etourdi > 0 && 'Étourdi'],
  ['fracture', 0, (u) => u.c.fracture > 0 && `Fracture ${u.c.fracture}`],
  ['defracture', 1, (u) => !u.c.fracture && u.c.defracture > u.n && 'Stabilisé'],
  ['analyse', 1, (u) => u.c.analyse && `Analyse ${u.c.analyse}`],
  ['objet', 1, (u) => u.c.objet && OBJETS[u.c.objet][0].split(' ')[0]],
  ['conc', 1, (u) => u.id === 'jin' && u.pv > 0 && `${u.c.conc >= 2 ? 'En garde' : 'Concentration'} ${u.c.conc}`],
  ['style', 1, (u) => u.id === 'dorian' && u.pv > 0 && 'DCBAS'[u.c.style]],
  ['morts', 1, (u) => u.id === 'cendrelune' && u.pv > 0 && u.c.morts > 0 && `Retour ${u.c.morts}/2`],
  ['ourse', 1, (u) => u.c.ourse > 0 && u.pv > 0 && 'Ourse'],
  ['dragon', 1, (u) => u.c.dragon > 0 && u.pv > 0 && 'Dragon'],
  ['sang', 1, (u) => u.c.sang >= 0.01 && u.pv > 0 && `Sang ${Math.floor(u.c.sang * 100)} %`],
  ['rage', 1, (u) => u.c.rage > 0 && u.pv > 0 && `Rage ${u.c.rage}`],
  ['grade', 1, (u) => u.c.grade && GRADES[u.c.grade]],
  ['galon', 1, (u) => u.c.invoque && u.pv > 0 && GRADES_CHEVALIER[u.c.galon]],
  ['lige', 1, (u) => u.c.invoque && u.pv > 0 && u.c.lige > 0 && `Serment ${u.c.lige}`],
  ['garde', 1, (u) => u.id === 'aeline' && u.pv > 0 && [...noms.values()].some((x) => x.camp === u.camp && x.c.invoque && x.pv > 0) && 'Protégée'],
  ['abri', 1, (u) => u.id === 'aldric' && u.pv > 0 && [...noms.values()].every((x) => x.camp !== u.camp || x.pv > 0 || x.c.invoque) && 'À couvert'],
  ['disciple', 1, (u) => u.c.disciple && `Disciple ${u.c.disciple}`],
  ['posture', 1, (u) => u.c.posture && (u.c.harmonie ? 'Harmonie' : POSTURES[u.c.posture])],
  ['solo', 1, (u) => u.c.solo && u.pv > 0 && 'Seul'],
  ['elan', 1, (u) => u.c.elan > 0 && u.pv > 0 && `VIT +${u.c.elan}`],
  ['cartes', 1, (u) => u.c.cartes > 0 && u.pv > 0 && `${u.c.cartes} carte${u.c.cartes > 1 ? 's' : ''}`],
  ['ombres', 1, (u) => u.c.ombres && `${u.c.ombres} ombre${u.c.ombres > 1 ? 's' : ''}`],
  ['queues', 1, (u) => u.c.queues && `${u.c.queues} queue${u.c.queues > 1 ? 's' : ''}`],
  ['tourment', 1, (u) => u.c.tourment >= 1 && `Tourment ${Math.floor(u.c.tourment)}`],
  ['sauvegarde', 1, (u) => u.c.sauvegarde && `Sauvegarde ${u.c.sauvegarde}`],
  ['flux', 1, (u) => u.c.flux && `Flux ${u.c.flux}`],
  ['double', 1, (u) => u.c.double && 'Double'],
  ['maree', 1, (u) => u.c.maree && `Marée ${u.c.maree}`],
  ['songe', 1, (u) => u.c.songe && `Songe ${u.c.songe}`],
  ['dette', 1, (u) => u.c.dette >= 0.01 && u.pv > 0 && `Dette ${Math.min(100, Math.floor(u.c.dette / 0.015))} %`],
  ['serment', 1, (u) => u.c.serment && 'Serment'],
  ['butin', 1, (u) => u.c.butin && u.pv > 0 && 'Butin'],
  ['recherche', 0, (u) => u.c.recherche && u.pv > 0 && 'Prime'],
  ['faute', 0, (u) => u.c.faute && `Faute ${u.c.faute}`],
  ['givre', 0, (u) => u.c.givre && (u.c.gel ? 'Gelé' : `Givre ${u.c.givre}`)],
  ['venin', 0, (u) => u.c.venin && `Venin ${u.c.venin}`],
];
const pc = (v) => `${String(Math.round(v * 1000) / 10).replace('.', ',')} %`;
/** Ce que fait chaque effet. v : somme des valeurs (fraction, points de crit ou PV), n : compteur. */
const DETAILS = {
  abri: () => 'Tant que toute son équipe est debout, Aldric ne peut pas être visé par les attaques à une seule cible : elles frappent ses alliés. Les attaques de zone le touchent quand même. Ce bonus ne peut pas être volé ni retiré ; il disparaît dès qu\'un de ses alliés tombe.',
  provoc: () => 'Les ennemis sont obligés de le viser avec leurs attaques à une seule cible (Kael ignore la provocation).',
  reduc: (v) => `Il subit ${pc(v)} de dégâts en moins.`,
  atkPlus: (v) => `Son ATK augmente de ${pc(v)}.`,
  defPlus: (v) => `Sa DEF augmente de ${pc(v)}.`,
  critPlus: (v) => `Son taux critique augmente de ${Math.round(v)} points.`,
  vitPlus: (v) => `Sa VIT augmente de ${pc(v)} : sa jauge de tour se remplit plus vite.`,
  regen: (v) => `Au début de chacun de ses tours, il récupère environ ${nb(Math.round(v))} PV.`,
  pvPlus: (v) => `Ses PV max augmentent de ${pc(v)}. Il garde son pourcentage de PV quand le bonus arrive et quand il finit.`,
  renvoi: (v) => `Il renvoie ${pc(v)} des dégâts qu'il subit à celui qui l'a frappé.`,
  braise: () => 'Celui qui le frappe prend une Brûlure pendant 2 tours et sa jauge de tour recule de 10 %.',
  immortel: () => 'Ses PV ne peuvent pas descendre sous 1 (jusqu\'au tour 35).',
  immunite: () => 'Il ne peut recevoir aucun malus.',
  camouflage: () => 'Les attaques à une seule cible ne peuvent pas le viser, sauf s\'il est le dernier debout.',
  brulure: (v) => `Au début de chacun de ses tours, il perd environ ${nb(Math.round(v))} PV.`,
  saignement: (v) => `Saignement : au début de chacun de ses tours, il perd environ ${nb(Math.round(v))} PV par Saignement. Les Saignements s'additionnent.`,
  atkMoins: (v) => `Son ATK baisse de ${pc(v)}. Un seul ATK − à la fois : un effet plus fort remplace le plus faible.`,
  defMoins: (v) => `Sa DEF baisse de ${pc(v)}. Un seul DEF − à la fois : un effet plus fort remplace le plus faible.`,
  lent: (v) => `Sa VIT baisse de ${pc(v)} : sa jauge de tour se remplit moins vite.`,
  antisoin: (v) => `Les soins qu'il reçoit sont réduits de ${pc(v)}.`,
  fragile: (v) => `Il subit ${pc(v)} de dégâts en plus (au plus +40 % avec ses autres malus).`,
  cauchemar: (v) => `Il subit ${pc(v)} de dégâts en plus, et celui qui le frappe récupère 10 % des dégâts en PV.`,
  silence: () => 'Il ne peut pas lancer sa capacité.',
  noyade: () => 'Il ne peut recevoir ni bonus, ni bouclier, ni soin. Chaque bonus ou bouclier bloqué recule sa jauge de tour de 10 % (30 % au plus par action), tant que Maëra est debout.',
  etourdi: () => 'Il passe sa prochaine action.',
  fracture: (n) => `Fracturé par Varr : il passe ${n > 1 ? `ses ${n} prochains tours` : 'son prochain tour'}. Il ne reçoit ni soin, ni bonus, ni bouclier, ni énergie, mais on peut le frapper.`,
  defracture: () => 'Il sort d\'une Fracture : Varr ne peut pas le Fracturer à nouveau pour le moment.',
  objet: (t) => `${OBJETS[t][0]} de Bramgar, jusqu'à la fin du combat : ${texteObjet(t)}. Quand il joue, Bramgar enflamme sa cible. Ce n'est pas un bonus : on ne peut ni le voler ni le retirer.`,
  morts: (n) => `Sans repos : Cendrelune est revenue ${n} fois sur 2. Chaque retour lui coûte 25 % de sa VIT de base et lui donne +15 % de PV max (+25 % à l'éveil +2) : elle est à ${100 - 25 * n} % de sa VIT. À sa prochaine mort, ${n >= 2 ? 'elle restera à terre' : 'elle reviendra si un allié est encore debout'}.`,
  ourse: (n) => `Orsane est une ourse (encore ${n} tour${n > 1 ? 's' : ''}) : son attaque frappe deux ennemis à 110 % ATK et elle subit 20 % de dégâts en moins.`,
  dragon: (n) => `Drakaïa est un dragon (encore ${n} tour${n > 1 ? 's' : ''}) : son attaque inflige 18 % de ses PV max à tous les ennemis et lui rend 30 % des dégâts en PV.`,
  sang: (n) => `Sang de dragon : ${Math.floor(n * 100)} %. Il monte avec chaque PV que Drakaïa perd ou récupère. À 100 %, elle devient un dragon pendant 3 tours et rejoue aussitôt.`,
  solo: () => 'Ombo a commencé le combat seul : +250 % PV max, +50 % ATK (+100 % à l\'éveil +2), +50 % DEF, +25 % VIT et 25 % de vol de vie. Il contre-attaque toujours, une fois entre deux de ses tours.',
  elan: (n) => `Ombo : +${n} VIT. Chaque attaque de base lui en donne 5, contre-attaques comprises, 50 au maximum.`,
  rage: (n) => `Rage d'Orsane (${n} sur 5) : +5 % ATK par coup reçu (+8 % à l'éveil +2), jusqu'à la fin du combat.`,
  style: (n) => `Rang de Style de Dorian : ${'DCBAS'[n]}. +${5 * n} % ATK et +${5 * n} % VIT. Il monte d'un rang après chacune de ses actions et redescend d'un rang à chaque coup direct reçu.${n >= 1 ? ` Son attaque de base avance sa jauge de tour de ${n >= 4 ? 50 : 25} %` : ''}${n >= 2 ? `, frappe un 2e ennemi à ${n >= 4 ? 100 : 50} % ATK` : ''}${n >= 3 ? ` et lui rend ${n >= 4 ? 40 : 20} % des dégâts faits` : ''}${n >= 1 ? '.' : ''}${n >= 4 ? ' Au rang S, tous ces bonus sont doublés.' : ''} Grand Final : ${120 + 40 * n} % ATK.`,
  galon: (n) => `Grade de Sire Bastien, le chevalier d'Aéline : ${GRADES_CHEVALIER[n]}. ${['Il a 55 % des stats d\'Aéline.', 'Il a 75 % des stats d\'Aéline, et il provoque les ennemis à chaque Appel aux armes.', 'Il a 100 % des stats d\'Aéline, il provoque à chaque Appel aux armes et son attaque de base touche 2 ennemis.'][n]} Il prend à la place d'Aéline les coups sur une seule cible qui la visent. S'il tombe, il garde son grade.`,
  lige: (n) => `Serments de Sire Bastien : ${n} sur 3. +${10 * n} % ATK et DEF. Chaque attaque de base lui donne 1 Serment, et il en fait une chaque fois qu'Aéline joue. Il les perd s'il tombe. Seul l'Appel aux armes d'Aéline le fait monter de grade.`,
  recherche: () => 'Tête mise à prix par Maréon : son pistolet le fait saigner. Quand il tombe (un boss : sous 50 % de ses PV), l\'équipe de Maréon partage le butin. Une seule Prime par combat, elle ne passe à personne d\'autre.',
  butin: () => 'Butin de la Prime de Maréon, jusqu\'à la fin du combat : +25 de taux de crit, 25 % de vol de vie et +25 % VIT. Il ne peut pas être retiré.',
  garde: () => 'Sire Bastien protège Aéline : les coups sur une seule cible qui la visent frappent le chevalier à sa place. Les attaques de zone la touchent quand même.',
  conc: (n, u) => `Concentration de Jin (${n} sur 3) : +${10 * n} de taux de crit. Il en gagne une au début de chacun de ses tours et à chaque attaque de base. Iaï, Lame unique les consomme toutes : +50 % de dégâts par Concentration.${n >= 2 ? ` Il est en garde : une fois par tour, il tranche l'ennemi qui le frappe ou qui frappe un allié (${u?.stars >= 5 ? 120 : 60} % ATK), sans rien dépenser.` : ' À 2, il se met en garde.'}`,
  grade: (n) => `${GRADES[n]} d'Aldric, jusqu'à la fin du combat. À chaque attaque de base d'Aldric, il joue aussitôt la sienne, à ${PUISSANCE_GALON[n] * 100} % de puissance, dégâts et soins compris.${n === 3 ? '' : ' Chaque Assaut général fait monter en galon l\'allié qui a fait le plus de dégâts.'}`,
  disciple: (n) => `Disciple de Tilleul (niveau ${n} sur 3), jusqu'à la fin du combat : +${10 + 15 * n} % ATK, +${10 + 5 * n} % VIT et 6 % de ses PV max récupérés au début de chacun de ses tours. Ce n'est pas un bonus : on ne peut ni le voler ni le retirer.`,
  analyse: (n) => `Analyses de Varr (${n} sur 5) : toute son équipe inflige +${3 * n} % de dégâts (+3 % par Analyse). Il en gagne une à chaque attaque et à chaque capacité ennemie. À 5, sa prochaine Fracture les consomme et recule la jauge de tour des autres ennemis de 20 %.`,
  posture: (n, u) => (u.c.harmonie ? 'Harmonie de Kaelen : il a les bonus des trois postures (+40 % ATK, -25 % de dégâts reçus des coups, +15 % VIT) et sa prochaine capacité est 80 % plus forte.' : ['', 'Posture Offense de Kaelen : +40 % ATK. Prochaine capacité : Voie du Rempart, il passera en Défense.', 'Posture Défense de Kaelen : il subit 25 % de dégâts en moins des coups. Prochaine capacité : Voie du Guide, il passera en Soutien.', 'Posture Soutien de Kaelen : +15 % VIT, et ses attaques soignent l\'allié le plus blessé. Prochaine capacité : Voie du Sabre, il passera en Offense.'][n]),
  cartes: (n) => `Cartes de Kobalt (${n} sur 4) : chacune est une barre de vie complète. ${n > 1 ? 'Quand sa barre se vide, il perd une carte et repart avec tous ses PV, sans malus.' : 'C\'est la dernière : si sa barre se vide, il tombe.'} Il frappe une fois par carte.`,
  ombres: (n) => `Ombres de Malrik (${n}, 4 au plus) : à chaque attaque, chaque ombre frappe aussi la cible (40 % ATK). Sa capacité les fait toutes frapper plus fort.`,
  queues: (n) => `Queues de Rielle (${n}, 9 au plus) : +5 % ATK par queue, donc +${5 * n} %. Sa capacité frappe aussi 10 % plus fort par queue. Elle en gagne une à chaque vol.`,
  tourment: (n) => `Tourment de Séverine (${Math.floor(n)} sur 100) : il monte quand quelqu'un perd des PV (+1 par 3 % de PV max), à chaque K.O. (+30) et à chacune de ses attaques (+10). À 100, elle lance sa capacité gratuitement.`,
  sauvegarde: (n) => `Sauvegardes de Sybil (${n}, 6 au plus) : avant qu'un allié affaibli joue, elle en dépense une pour lui retirer 2 malus (3 à l'éveil +4) et lui donner 1 Flux.`,
  flux: (n) => `Flux (${n}, 8 au plus) : +2 % de dégâts et +1,5 % VIT par Flux, donc +${2 * n} % de dégâts et +${String(1.5 * n).replace('.', ',')} % VIT.`,
  double: () => 'Double de Mirabelle : quand elle attaque, il frappe aussi (80 % de son ATK, 110 % à l\'éveil +2) et gagne de l\'énergie.',
  maree: (n) => `Marée d'Ondine (niveau ${n}) : toute son équipe gagne +${5 * n} % VIT (+5 % par niveau). Elle monte à chacun de ses tours.`,
  songe: (n) => `Songe d'Ysolde : annule ${n > 1 ? `les ${n} prochains malus` : 'le prochain malus'} ou étourdissement reçus (2 au plus).`,
  dette: () => 'Dette de sang : les PV perdus par toute son équipe la remplissent. À 100 %, Isaure rend à chaque allié une part de ses PV perdus et rejoue aussitôt, une fois entre deux de ses tours.',
  serment: () => 'Serment à Thémis : quand il attaque, il paie un peu de PV, puis Thémis avance sa jauge et frappe la même cible. S\'il tombe, Thémis lance son Grand Procès gratuitement.',
  faute: (n) => `Fautes (${n}, 8 au plus) : Thémis lui fait +${12 * n} % de dégâts (+12 % par Faute). À 3, ses soins et boucliers reçus sont divisés par 2. À 5, sa jauge de tour ne peut plus avancer par un effet. À 7, il ne peut plus recevoir de bonus. Il en perd une à la fin de chacun de ses tours.`,
  givre: (n, u) => (u.c.gel ? 'Gelé par Skadi : il perd sa prochaine action. La glace retient les dégâts qu\'il reçoit et en rend une partie quand elle fond ou quand Skadi la brise.' : `Givre de Skadi (${n}) : -5 % VIT par Givre, donc -${5 * n} %. Au 3e Givre, il est gelé et perd sa prochaine action.`),
  venin: (n) => `Venin de Zahra (${n}, 5 au plus) : +3 % de dégâts reçus et -2 % VIT par dose, donc +${3 * n} % de dégâts reçus et -${2 * n} % VIT. Il en perd une à la fin de chacun de ses tours.`,
};
const derniers = new Map(); // dernier état affiché de chaque personnage, pour le détail des effets
/** Fenêtre de détail d'un bonus ou d'un malus. */
function detailEffet(uid, cle) {
  const u = derniers.get(uid); if (!u || !DETAILS[cle]) return;
  const l = u.effets.filter((e) => e.type === cle && e.fin > u.n), compteur = COMPTEURS.find((c) => c[0] === cle);
  const mot = compteur ? compteur[2](u) : EFFETS[cle][0], bien = compteur ? compteur[1] : EFFETS[cle][1];
  const texte = compteur ? DETAILS[cle](cle === 'etourdi' ? 0 : u.c[cle] === true ? 1 : u.c[cle], u) : DETAILS[cle](l.reduce((a, e) => a + e.valeur, 0));
  const reste = l.length ? Math.max(1, ...l.map((e) => e.fin - u.n)) : 0, sources = [...new Set(l.map((e) => e.src?.nom).filter(Boolean))];
  ouvrirBoite(`${mot} · ${court(u.nom)}`, `<p class="dt-ef ${bien ? 'bien' : 'mal'}">${bien ? 'Bonus' : 'Malus'}</p><p>${texte}</p>${reste ? `<p class="mut">Encore ${reste} tour${reste > 1 ? 's' : ''} de ${court(u.nom)}.${sources.length ? ` Posé par ${sources.map(court).join(', ')}.` : ''}</p>` : ''}`, '<button class="bt" data-a="annuler">Fermer</button>');
}

let zone = null, maj = () => {};  // élément de la page, et mise à jour de la bourse
let p = null;       // combat en cours
let vu = 0;         // scènes déjà montrées
let mode = 'a';     // attaquer (a) ou capacité (c)
let colis = null;   // Bramgar : allié choisi, il reste à choisir l'objet
const CLE_VITESSE = 'virtualgacha-vitesse';
let vitesse = 1; // x1, x2, x3 ou x5, gardée d'un combat à l'autre
try { vitesse = [1, 2, 3, 5].find((v) => String(v) === localStorage.getItem(CLE_VITESSE)) ?? 1; } catch { /* stockage bloqué */ }
let auto = false, attend = false, gain = null, suite = false; // suite : vague gagnée, la suivante attend (Arsenal)
let jeton = 0;      // change dès qu'une animation en cours ne doit plus continuer
let cartes = new Map();
let pvVus = new Map(); // PV affichés sur chaque carte
let chef = null; // uid du boss de la Zone Exclusive, dont les PV sont en grand en haut

const pause = (ms) => new Promise((f) => setTimeout(f, ms / vitesse));
const film = () => p.etat.value.film;
const q = (s) => zone.querySelector(s);

/** Affiche le combat enregistré dans el. Renvoie false s'il n'y en a pas. */
export function monterArene(el, apres) {
  quitterArene();
  p = reprendre();
  if (!p) return false;
  zone = el; maj = apres; auto = false; gain = p.gain ?? null; mode = 'a'; colis = null;
  if (!jeuOuvert()) vitesse = Math.min(vitesse, 3); // x5, Auto et « Passer à la fin » : après le tuto
  // Combat repris : on repart de l'état actuel, sans remontrer le passé
  vu = p.choix.length ? film().length : 1;
  const depart = film()[0], b = depart.etat.find((u) => u.camp === 'B' && u.def.boss && !u.def.sbire);
  chef = b?.uid ?? null;
  zone.innerHTML = `<section class="arene${b ? ' combat-boss' : ''}"><div class="ar-t"><a class="bt" href="#${retour()}">Quitter</a><h2 class="cache">${nomCombat(p.niveau)}</h2><ol class="file" aria-label="Prochains à jouer"></ol><span id="ar-n"></span></div>
${b ? barreBoss(b) : ''}<div class="terrain"><ul class="rang fond${depart.etat.filter((u) => u.camp === 'B').length > 4 ? ' cinq' : ''}">${depart.etat.filter((u) => u.camp === 'B').map(carte).join('')}</ul><p class="annonce" aria-live="polite"></p><ul class="rang${depart.etat.filter((u) => u.camp === 'A').length > 4 ? ' cinq' : ''}">${depart.etat.filter((u) => u.camp === 'A').map(carte).join('')}</ul></div>
<div class="cmd"></div><div class="nombres" aria-hidden="true"></div></section>`;
  document.body.classList.add('combat');
  poserScene(decorDe(p.niveau));
  cartes = new Map([...zone.querySelectorAll('.u')].map((c) => [c.dataset.u, c]));
  pvVus = new Map(); ordre = '';
  fx.ouvrir(q('.arene')); fx.regler(vitesse); charger(depart.etat.map((u) => u.id));
  if (p.etat.done) maj(); // fini avant le premier choix : la bourse est déjà à jour
  if (vu === 1) { peindre(depart.etat, depart.tour); entree(); } else boucle();
  return true;
}

export function quitterArene() {
  jeton++;
  if (p?.etat.done && gain) toast(`Victoire ! ${[gain.cristaux && `+${nb(gain.cristaux)} Cristaux`, `+${nb(gain.or)} Or`, ...(gain.eclats ?? []).map((e) => `+${texteEclats(e)}`), gain.arme && arme(gain.arme.arme).nom].filter(Boolean).join(', ')}.`);
  fx.fermer();
  zone = p = gain = null; attend = suite = false;
  oterScene();
  document.body.classList.remove('combat');
}

/** Grande barre de PV du boss, en haut de l'arène. */
const barreBoss = (u) => `<div class="bossbar"><div class="bb-t"><img src="../icones/el_${u.element}.png" alt=""><b>${u.nom}</b><small class="bb-n"></small></div><div class="bb-pv" role="meter" aria-label="PV de ${court(u.nom)}" aria-valuemin="0" aria-valuemax="${u.pvMax}"><i class="tr"></i><i class="vi"></i><i class="bo"></i></div></div>`;
/** Illustration d'une unité : Sire Bastien en a une par grade (Écuyer, Chevalier, Paladin), Orsane une autre en ourse, Drakaïa en dragon, Kaelen une par posture (en Harmonie, K.O. ou si elle manque : la sienne). */
const FORMES_KAELEN = ['', 'kaelen-offense', 'kaelen-defense', 'kaelen-soutien'];
const formeKaelen = (u) => { const f = u.pv > 0 && !u.c?.harmonie && FORMES_KAELEN[u.c?.posture]; return f && INFOS[f] ? f : 'kaelen'; };
const imageDe = (u) => (u.c?.invoque ? ['bastien-ecuyer', 'bastien', 'bastien-paladin'][u.c.galon] ?? 'bastien' : u.c?.ourse && u.pv > 0 ? 'orsane-ourse' : u.c?.dragon && u.pv > 0 ? 'drakaia-dragon' : u.id === 'kaelen' ? formeKaelen(u) : u.id === 'jin' && u.pv > 0 && u.c?.conc >= 2 && INFOS['jin-garde'] ? 'jin-garde' : u.id);
const carte = (u) => `<li${u.uid === chef ? ' class="chef"' : ''}><button class="u k${u.def.rarete}" data-c="cible" data-u="${u.uid}" disabled><span class="po">${vitrail(u.def, `src="${grande(imageDe(u))}" data-g="${imageDe(u)}"`, { format: 'b' })}<img class="el" src="../icones/el_${u.element}.png" alt="">${u.arme ? imageArme(u.arme.id) : ''}<span class="fis"></span><span class="fl"></span><strong hidden>K.O.</strong></span><b>${court(u.nom)}</b><span class="pv"><i class="tr"></i><i class="vi"></i><i class="bo"></i></span><span class="en"><i></i></span><span class="ju"><i></i></span><small></small></button><span class="et"></span></li>`;

/** Met les cartes dans l'état donné. actif : uid de celui qui joue. */
function peindre(etat, tour, actif = null) {
  q('#ar-n').textContent = `${combatArsenal(p.niveau) ? `Vague ${p.vague + 1}/${VAGUES} · ` : ''}Tour ${Math.max(1, tour)}`;
  noms = new Map(etat.map((u) => [u.uid, u]));
  file(prochains(etat, 6));
  for (const u of etat) {
    const c = cartes.get(u.uid), ko = u.pv <= 0, neuve = !c.dataset.pret;
    // Un vitrail tombe en éclats au moment du K.O. (pas quand on reprend un combat)
    if (ko && c.dataset.pret && !c.classList.contains('ko')) { son('bris'); if (!calme.matches) { eclater(c.querySelector('.vit'), { duree: 950 / vitesse }); fx.debris(geo(u.uid), u.element); trembler(9); } }
    c.dataset.pret = 1;
    if (u.c.invoque) { // chevalier d'Aéline : sans place tant qu'il n'est pas appelé (ou parti avec elle), la rangée passe à 5 quand il entre
      c.parentElement.classList.toggle('absent', !!u.c.absent);
      c.closest('.rang').classList.toggle('cinq', !u.c.absent);
    }
    // Nouveau grade de Bastien, Orsane qui devient ourse ou redevient humaine, posture de Kaelen : nouvelle illustration, avec un éclat doré
    const im = c.querySelector('.vit img'), g = imageDe(u);
    if (im && im.dataset.g !== g) {
      im.src = grande(g); im.dataset.g = g;
      if (!ko && !u.c.absent && !calme.matches) { c.classList.remove('adoube'); void c.offsetWidth; c.classList.add('adoube'); }
    }
    c.classList.toggle('ko', ko);
    c.classList.toggle('actif', u.uid === actif);
    c.classList.toggle('fracture', !ko && u.c.fracture > 0);
    c.dataset.posture = ko || !u.c.posture ? '' : u.c.harmonie ? 4 : u.c.posture; // aura de Kaelen
    c.querySelector('strong').hidden = !ko;
    const bo = c.querySelector('.bo'), en = c.querySelector('.en i');
    jauge(u.uid, u.pv, u.pvMax);
    tourDe(u.uid, ko ? 0 : u.jauge);
    const bouclier = ko ? 0 : u.boucliers.filter((b) => b.fin > u.n).reduce((a, b) => a + b.montant, 0);
    if (bouclier > Number(c.dataset.bo ?? 0) && !neuve && !calme.matches) fx.bouclier(geo(u.uid));
    c.dataset.bo = bouclier;
    bo.style.width = `${Math.min(1, bouclier / u.pvMax) * 100}%`;
    if (u.uid === chef) q('.bb-pv .bo').style.width = bo.style.width;
    en.style.width = `${ko ? 0 : (u.energie / REGLES.energieMax) * 100}%`;
    en.className = u.energie >= REGLES.energieMax ? 'plein' : '';
    // Effets en cours ; ceux qui viennent d'arriver sont animés
    derniers.set(u.uid, u);
    const zoneEt = c.parentElement.querySelector('.et'), avant = new Set([...zoneEt.children].map((x) => x.textContent)), mots = [];
    if (!ko) {
      for (const [cle, bien, mot] of COMPTEURS) { const m = mot(u); if (m) mots.push([m, bien, cle]); }
      for (const e of u.effets) if (EFFETS[e.type] && e.fin > u.n && !mots.some((m) => m[2] === e.type || m[0] === EFFETS[e.type][0])) { const n = e.type === 'saignement' ? u.effets.filter((x) => x.type === 'saignement' && x.fin > u.n).length : 1; mots.push([n > 1 ? `${EFFETS[e.type][0]} ×${n}` : motEffet(e), EFFETS[e.type][1], e.type]); }
    }
    if (!neuve && !calme.matches) for (const bien of [1, 0]) if (mots.some((m) => m[1] === bien && !avant.has(m[0]) && !/ombre|Marée|Venin|Faute|Givre|Analyse|Stabilisé/.test(m[0]) && !(m[0] === 'Songe 1' && avant.has('Songe 2')))) fx.aura(geo(u.uid), bien);
    zoneEt.innerHTML = mots.map(([m, bien, cle]) => `<button class="${bien ? 'bien' : 'mal'}${avant.has(m) ? '' : ' neuf'}" data-c="effet" data-u="${u.uid}" data-k="${cle}"${cle === 'style' ? ` data-r="${u.c.style}"` : ''} aria-label="${m} : voir le détail">${m}</button>`).join('');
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
  if (uid === chef) {
    const bb = q('.bb-pv');
    bb.querySelector('.vi').style.width = bb.querySelector('.tr').style.width = `${part * 100}%`;
    bb.setAttribute('aria-valuenow', Math.max(0, Math.round(pv)));
    q('.bb-n').textContent = `${nb(Math.max(0, Math.round(pv)))} / ${nb(max)} PV`;
  }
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
  q('.annonce').textContent = p.vague ? `Vague ${p.vague + 1} sur ${VAGUES}` : 'Le combat commence';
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
  annonce.textContent = u ? (s.type === 'etourdi' ? `${court(u.nom)} est ${s.gele === 'fracture' ? 'Fracturé' : s.gele ? 'gelé' : 'étourdi'} et passe son tour` : cap ? `${court(u.nom)} : ${s.nom}` : s.nom === 'Garde' ? `${court(u.nom)} : Garde` : s.nom ? `${court(u.nom)} contre-attaque` : u.id === 'bramgar' ? `${court(u.nom)} soutient l’équipe` : `${court(u.nom)} attaque${s.suite ? ` avec ${new Intl.ListFormat('fr').format(s.suite.map((x) => court(noms.get(x.uid).nom)))}` : ''}`) : 'Brûlures et soins de début de tour';
  // Les coups sur une même carte tombent l'un après l'autre : une vague par coup
  const vagues = [], total = new Map(), depart = new Map(pvVus), final = new Map(s.etat.map((x) => [x.uid, x]));
  for (const e of s.evts) { const k = total.get(e.uid) ?? 0; total.set(e.uid, k + 1); (vagues[k] ??= []).push(e); }
  const cibles = u ? [...new Set(s.evts.filter((e) => !e.soin && !e.partage && e.uid[0] !== s.uid[0]).map((e) => e.uid))] : [], terrain = q('.terrain');
  const souffle = !cap && s.type === 'attaque' && cartes.get(s.uid)?.querySelector('.vit img')?.dataset.g === 'drakaia-dragon'; // l'image affichée : à son dernier tour, l'état d'arrivée est déjà humain
  const sig = anime && attaquesSSR() && u?.def.rarete === 'SSR' ? (souffle ? 'drakaia-dragon' : cap && aSignature(u.id) ? u.id : null) : null; // attaque propre à ce SSR
  let assaut = null;
  if (cap) {
    terrain.classList.add('drame');
    for (const [uid, c] of cartes) c.classList.toggle('joue', uid === s.uid || total.has(uid) || !cibles.length && uid[0] === s.uid[0]);
    if (u.def.rarete === 'SSR') await ultime(u, s.nom);
    else if (anime) { son('charge'); fx.incantation(geo(s.uid), u.element, 0.5); bouge(cartes.get(s.uid).parentElement, [{ translate: '0 0', scale: 1 }, { translate: '0 -10px', scale: 1.12, offset: 0.4 }, { translate: '0 -10px', scale: 1.12, offset: 0.8 }, { translate: '0 0', scale: 1 }], 620, { easing: 'ease-in-out' }); await pause(560); } else await pause(450);
    if (moi !== jeton) return;
  }
  if (!anime) await pause(200);
  else if (sig) {
    const debout = (siens) => s.etat.filter((e) => (e.uid[0] === s.uid[0]) === siens && e.pv > 0 && cartes.has(e.uid)).map((e) => geo(e.uid));
    if (cibles.length) camera(cibles, 1.07);
    const { ms, son: bruit } = signature(sig, geo(s.uid), cibles.map(geo), debout(true), debout(false), s.nom, s.pour && cartes.has(s.pour) ? geo(s.pour) : null);
    son(u.element);
    if (cibles.length && INFOS[u.id].cac) { await pause(Math.max(0, ms - 330)); if (moi !== jeton) return; assaut = await foncer(u, cibles); }
    else { bouge(cartes.get(s.uid).parentElement, [{ scale: 1 }, { scale: 1.1, offset: 0.4 }, { scale: 1 }], 500); await pause(ms); }
    if (moi !== jeton) return;
    if (bruit) son(bruit);
  }
  else if (cibles.length && (cap || s.type === 'attaque')) {
    if (cap) { camera(cibles, 1.07); cibles.forEach((uid, i) => fx.zone(geo(uid), u.element, i * 0.06)); son(u.element); }
    // Démonstration de Tilleul : c'est son Disciple qui frappe
    const v = !cap && s.pour && cartes.has(s.pour) ? s.etat.find((x) => x.uid === s.pour) ?? u : u;
    if (v !== u && anime) { fx.onde(geo(s.uid), u.element); fx.projectile(geo(s.uid), geo(v.uid), u.element, 0.25, 0, true); await pause(260); if (moi !== jeton) return; }
    // Galons d'Aldric : ceux qui le suivent attaquent en même temps que lui
    if (anime && !cap) for (const [i, x] of (s.suite ?? []).entries()) { const e = noms.get(x.uid); if (!cartes.has(x.uid)) continue; fx.onde(geo(x.uid), e.element); bouge(cartes.get(x.uid).parentElement, [{ translate: '0 0' }, { translate: `0 ${x.uid[0] === 'A' ? -14 : 14}px`, offset: 0.45 }, { translate: '0 0' }], 460, { delay: i * 70, easing: 'ease-in-out' }); if (x.cible && cartes.has(x.cible)) fx.projectile(geo(x.uid), geo(x.cible), e.element, 0.3, 0.08 + i * 0.07); }
    if (INFOS[v.id].cac) assaut = await foncer(v, cibles);
    else if (cap) { bouge(cartes.get(s.uid).parentElement, [{ scale: 1 }, { scale: 1.1, offset: 0.4 }, { scale: 1 }], 500); await pause(370); } else await tirer(v, vagues, cap);
  } else if (u && s.type !== 'etourdi' && !cibles.length) { fx.onde(geo(s.uid), u.element); for (const e of vagues[0] ?? []) if (e.uid !== s.uid) fx.projectile(geo(s.uid), geo(e.uid), u.element, 0.3, 0, true); await pause(310); }
  if (moi !== jeton) return;
  if (s.type === 'etourdi') { flotter(s.uid, s.gele === 'fracture' ? 'Fracturé' : s.gele ? 'Gelé' : 'Étourdi', 'mal'); if (anime) bouge(cartes.get(s.uid), [{ rotate: '0deg' }, { rotate: '-5deg' }, { rotate: '5deg' }, { rotate: '-3deg' }, { rotate: '0deg' }], 600); }

  for (const [k, vague] of vagues.entries()) {
    const coups = vague.filter((e) => !e.soin), crit = coups.some((e) => e.crit);
    if (sig) { const t = salve(sig, vague.filter((e) => !e.soin && !e.partage && e.uid[0] !== s.uid[0]).map((e) => geo(e.uid)), k); if (t) { await pause(t); if (moi !== jeton) return; } }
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
      if (sig && direct) choc(g, u.element, e.crit);
      else if (direct && assaut) fx.taillade(g, u.element, (k % 2 ? 2.5 : 0.65) + (Math.random() - 0.5) * 0.5, e.crit ? 1.35 : 1);
      if (!(sig && direct)) fx.impact(g, u ? u.element : 'feu', force);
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
  // Service après-vente : Bramgar enflamme la cible de celui qui vient de jouer
  for (const { uid, cible } of s.renfort ?? []) {
    if (!cartes.has(uid) || !cartes.has(cible)) continue;
    annonce.textContent = `${court(noms.get(uid).nom)} prête main-forte`;
    if (!anime) { await pause(150); if (moi !== jeton) return; continue; }
    fx.onde(geo(uid), 'feu'); fx.projectile(geo(uid), geo(cible), 'feu', 0.26); son('feu');
    await pause(260); if (moi !== jeton) return;
    fx.impact(geo(cible), 'feu', 0.7); await pause(90); if (moi !== jeton) return;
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
    if (p.etat.done) { await finale(); if (moi === jeton) { if (suite) vagueSuivante(); else resultat(); } return; }
    if (!auto) break;
    if (!faire('ia')) return;
  }
  attend = true;
  mode = p.etat.value.force ? 'c' : 'a'; colis = null; // on choisit d'abord la capacité, puis la cible
  commandes();
}

/** Vague gagnée : l'arène montre la suivante, sans quitter le mode automatique. */
function vagueSuivante() {
  const el = zone, apres = maj, a = auto;
  if (!monterArene(el, apres)) location.hash = 'combats'; else if (a) { auto = true; commandes(); }
}
/** Joue un choix. Renvoie false si le combat a changé dans un autre onglet. */
function faire(choix) {
  const r = jouer(p, choix);
  if (!r) {
    const el = zone, apres = maj;
    toast('Ce combat a continué dans un autre onglet.');
    if (!monterArene(el, apres)) location.hash = 'combats';
    return false;
  }
  if (r.gain) gain = r.gain;
  suite = !!r.vague;
  if (p.etat.done) maj();
  return true;
}

/** Boutons sous l'arène, et cartes que l'on peut viser. */
/**
 * Textes courts des boutons de combat : 55 caractères au plus (vérifié par le test du jeu web). Le texte complet s'ouvre avec le bouton « ? ».
 * Sans valeurs qui changent avec l'éveil. Fonction : selon l'état du combat (u, unites).
 */
export const COURT_CAPACITE = {
  aeline: (u, l) => { const b = l.find((x) => x.c.invoque && x.camp === u.camp); return `${!b || b.c.absent || b.pv <= 0 ? `${b?.c.venu ? 'Rappelle' : 'Appelle'} Bastien` : b.c.galon < 2 ? 'Bastien monte de grade' : 'Bastien se soigne'}, puis Régén. et DEF + à l’équipe`; },
  bramgar: (u) => (u.c.livre ? capaciteDe(u).texte : 'Donne l’objet de ton choix à un allié'),
  jin: (u) => `Consomme sa Concentration (${u.c.conc} sur 3) : gros coup`,
  gorm: () => 'Provoque 2 tours, encaisse moins, vole de l’énergie',
  fenna: () => '80 % à tous les ennemis, DEF − et VIT −',
  alba: () => 'ATK ++ à l’équipe et avance leur jauge de tour',
  ondine: () => 'Frappe tous les ennemis, avance la jauge des alliés',
  vaelor: () => 'Provoque, renvoie des dégâts, peut étourdir',
  torrek: () => 'Provoque 2 tours, brûle ceux qui le frappent',
  neree: () => 'Frappe tous les ennemis, VIT − et -15 énergie',
  aube: () => 'Gros soin à l’allié le plus blessé, retire ses malus',
  maelis: () => 'Soigne l’équipe et lui donne de l’énergie',
  ronce: () => 'Provoque, se régénère, peut étourdir',
  seraphin: () => 'Bouclier à l’équipe et retire ses malus',
  vespera: () => 'Frappe tous les ennemis, Anti-soin',
  pyros: () => 'Ressuscite un allié (sinon soigne l’équipe)',
  mareon: () => '80 % à tous + DEF −, puis le coup de grâce',
  sylvaris: () => 'ATK +, DEF + et VIT + à toute l’équipe',
  grondhal: () => 'Frappe tous, recule leur jauge, peut étourdir',
  kaira: () => '270 % ATK sur une cible, ignore une partie de sa DEF',
  morvaine: () => 'ATK −− à tous les ennemis et vole leur énergie',
  ashkar: () => 'Frappe tous les ennemis et les brûle',
  malrik: () => '250 % ATK, puis chaque ombre frappe',
  orphea: () => 'Joue ses trois mélodies en même temps',
  naia: () => 'Égalise les PV, retire les malus, personne ne tombe',
  hestia: () => 'Provoque, l’équipe est immunisée aux malus',
  belladone: () => 'Frappe tous les ennemis, DEF − et Anti-soin',
  ysolde: () => 'ATK + et Songe à l’équipe, puis 3 coups à tous',
  zahra: () => '3 vagues sur tous : retire des bonus, DEF −−, ATK −',
  skadi: () => 'Frappe tous les ennemis, 2 Givres, puis provoque',
  rielle: () => 'Vole 1 bonus à chaque ennemi, puis gros coup',
  liora: () => 'Bouclier et ATK + à l’équipe, ton DPS rejoue',
  sybil: () => 'Énergie et jauge de tour aux alliés en retard',
  severine: () => 'Frappe tous les ennemis et les rend Fragiles',
  celestia: () => 'Frappe tous, recule leur jauge, Silence',
  evanne: () => 'Vole des PV max aux ennemis pour ton équipe',
  roderic: () => 'Frappe tous, retire 1 bonus, ATK −, provoque',
  maera: () => 'Noie l’ennemi le plus protégé, puis frappe tous',
  varr: () => 'Frappe un ennemi et le sort du combat 2 tours',
  kaelen: () => 'Change de posture et lance sa Voie',
  tilleul: () => 'Un allié devient ton Disciple (ou progresse)',
  aldric: () => 'Toute l’équipe attaque, le meilleur monte en galon',
  dorian: () => 'Gros coup, plus fort selon son rang de Style',
  themis: () => 'Plusieurs coups à tous, 1 Faute par coup',
  cendrelune: () => '12 % de ses PV max, puis soigne l’équipe',
  nerissa: (u) => `Équipe : DEF + et +${u.stars >= 5 ? 30 : 20} % PV max, et provoque`,
  ombo: (u) => `${u.stars >= 5 ? 160 : 130} % ATK à tous les ennemis, rejoue sur un K.O.`,
  kobalt: (u) => (u.c.cartes <= 2 ? 'Repioche 1 carte, puis attaque' : `${(u.stars >= 5 ? 60 : 40) * u.c.cartes} % ATK à tous les ennemis`),
  lorelei: () => 'Frappe tous, change leurs bonus en Saignements',
  drakaia: () => 'Perd 25 % de ses PV : bouclier et soins à l’équipe',
  orsane: () => '150 % ATK à 2 ennemis, se soigne, devient ourse',
  isaure: () => 'Frappe tous les ennemis et soigne l’équipe',
  mirabelle: () => 'Frappe tous, VIT + à l’équipe, Double chargé',
  elwyn: () => 'Soigne beaucoup l’équipe et retire 1 malus',
  varn: () => 'Bouclier à toute l’équipe pendant 3 tours',
  sylve: () => 'Soigne l’équipe, puis à ses 2 tours suivants',
  kael: () => 'Frappe le plus faible ; +50 énergie s’il tombe',
  lucan: () => 'Frappe, puis soigne l’allié le plus blessé',
  solenne: () => 'Frappe tous, plus fort au-dessus de 70 % PV',
  dragan: () => '250 % ATK sur une cible, récupère des PV',
  pyra: () => 'Crit + et ATK + à toute l’équipe',
  morgue: () => '50 % à tous les ennemis, DEF −−',
};
export const COURT_ATTAQUE = {
  lysa: 'Frappe un ennemi, soigne un peu le plus blessé',
  varn: 'Frappe un ennemi, soigne un peu le plus blessé',
  sylve: 'Frappe un ennemi, soigne un peu le plus blessé',
  aube: 'Frappe un ennemi, soigne un peu le plus blessé',
  maelis: 'Frappe un ennemi, soigne un peu le plus blessé',
  pyros: 'Frappe un ennemi, soigne l’allié le plus blessé',
  isaure: 'Frappe un ennemi, soigne l’allié le plus blessé',
  mareon: '80 % ATK, puis un tir qui fait saigner la Prime',
  sylvaris: '80 % ATK, puis ATK + à ton allié le plus fort',
  hestia: '80 % ATK, petit bouclier au plus blessé',
  belladone: '90 % ATK, la cible devient Fragile',
  maera: '100 % ATK, peut poser DEF −',
  kaelen: 'Selon sa posture : frappe, bouclier ou soin',
  dorian: '100 % ATK, puis il monte d’un rang de Style',
  cendrelune: '8 % de ses PV max, puis elle se soigne',
  nerissa: '90 % ATK, VIT −, peut étourdir',
  ombo: '150 % ATK. Seul : +5 VIT et 5 % de ses PV',
  kobalt: '50 % ATK par carte qu’il lui reste',
  lorelei: 'Frappe, 1 Saignement, puis tous agissent',
  drakaia: 'Frappe, soigne le plus blessé. Dragon : frappe tous',
  orsane: '90 % ATK. En ourse : 110 % ATK à 2 ennemis',
  rielle: '100 % ATK, peut voler un bonus',
  mirabelle: 'Frappe un ennemi, ton Double aussi',
  ysolde: '2 coups : 1 Songe à un allié, peut poser Cauchemar',
  zahra: 'Frappe tous les ennemis, 1 Venin à chacun',
  skadi: 'Frappe un ennemi, 1 Givre. Au 3e, il est gelé',
  liora: 'Frappe un ennemi, bouclier au plus faible',
  severine: '110 % ATK, +10 Tourment, exécute sous 20 % PV',
  celestia: '100 % ATK et recule sa jauge de tour',
  evanne: 'Frappe un ennemi, vole des PV max pour un allié',
  roderic: '2 coups selon sa DEF, peut poser DEF −',
  varr: '95 % ATK, retire 10 énergie, +1 Analyse',
  tilleul: 'Ton Disciple frappe et Tilleul le soigne',
  aldric: 'Frappe un ennemi, puis tes alliés gradés attaquent',
  aeline: 'Soigne toute l’équipe et retire 1 malus',
  themis: '9 % de ses PV max, +1 Faute',
  sybil: '100 % ATK, +1 Sauvegarde',
  jin: '110 % ATK, +1 Concentration',
  solenne: '85 % ATK à un ennemi, 30 % à un autre',
  bramgar: 'Retire les malus d’un allié et régénère l’équipe',
};

/** Capacité de zone : 'B' si elle frappe ou affaiblit les ennemis, 'A' si elle aide l'équipe. */
const coteZone = (a) => (/ennemi/i.test(a.texte) ? 'B' : 'A');

/** Bramgar : les objets à donner à l'allié choisi. */
function choixObjet(e) {
  const boss = e.unites.some((x) => x.camp === 'B' && x.def.boss && x.pv > 0);
  return `<div class="deuxc objets">${e.objets.map((t) => {
    const quoi = { arme: '+25 taux et dégâts crit.', trousse: '10 % PV par tour', jetpack: boss ? '+30 % de jauge par tour du boss' : '+10 % de jauge par tour ennemi' }[t];
    return `<button class="bt" data-c="objet" data-o="${t}" title="${texteObjet(t)}"><img src="./attaques/bramgar-${t}.png" alt="" width="40" height="40"><b>${OBJETS[t][0].split(' ')[0]}</b><small>${quoi}</small></button>`;
  }).join('')}<button class="bt retour" data-c="mode" data-m="c">Retour</button></div>`;
}

function commandes() {
  const e = p.etat.value, u = attend ? e.u : null, cmd = q('.cmd');
  const garde = cmd.contains(document.activeElement) || document.activeElement?.closest('.u'), cle = document.activeElement?.dataset?.c;
  let haut = auto ? '' : '<div class="deuxc"></div>'; // place gardée : les boutons du bas ne bougent pas
  if (u) {
    peindre(e.unites, e.tour, u.uid);
    const a = capaciteDe(u), provoque = !e.attaqueAllie && e.unites.some((x) => e.cibles.includes(x.uid) && e.actif(x, 'provoc')) && e.cibles.length < e.unites.filter((x) => x.camp === 'B' && x.pv > 0).length;
    const zoneC = mode === 'c' && e.vise === 'zone', cote = zoneC && coteZone(a);
    q('.annonce').textContent = `${court(u.nom)} : ${zoneC ? `touche ${cote === 'A' ? 'un allié' : 'un ennemi'} pour lancer ${a.nom}` : colis ? `quel objet pour ${court(e.unites.find((x) => x.uid === colis).nom)} ?` : mode === 'c' && e.objets ? 'touche l’allié à équiper' : mode === 'c' && e.vise === 'allie' ? 'touche l’allié à aider' : mode === 'a' && e.attaqueAllie ? 'touche l’allié à libérer de ses malus' : provoque ? 'un ennemi provoque, tu ne peux viser que lui' : mode === 'c' ? 'touche l’ennemi à viser avec sa capacité' : 'touche l’ennemi à viser'}`;
    haut = `<div class="deuxc"><div class="bt-c"><button class="bt" data-c="mode" data-m="a" aria-pressed="${mode === 'a'}"${e.force ? ' disabled' : ''} title="${basiqueDe(u)}"><b>${e.attaqueAllie ? 'Soutenir' : 'Attaquer'}</b><small>${e.force ? `Il commence par ${a.nom}` : COURT_ATTAQUE[u.id] ?? basiqueDe(u)}</small></button><button class="aide" data-c="aide" data-t="a" aria-label="Attaque de ${court(u.nom)} : texte complet">?</button></div>
<div class="bt-c"><button class="bt" data-c="mode" data-m="c" aria-pressed="${mode === 'c'}"${e.prete ? '' : ' disabled'} title="${a.texte}"><b>${a.nom}</b><small>${e.prete ? COURT_CAPACITE[u.id]?.(u, e.unites) ?? a.texte : `Capacité à ${REGLES.energieMax} d’énergie (${Math.round(u.energie)})`}</small></button><button class="aide" data-c="aide" data-t="c" aria-label="${a.nom} : texte complet">?</button></div></div>`;
  }
  if (u && colis) haut = choixObjet(e);
  const zone2 = !!u && mode === 'c' && e.vise === 'zone' && coteZone(capaciteDe(u));
  for (const [uid, c] of cartes) {
    const vise = !!u && (zone2 ? uid[0] === zone2 && e.unites.find((x) => x.uid === uid)?.pv > 0 : mode === 'a' || e.vise === 'ennemi' ? e.cibles.includes(uid) : e.vise === 'allie' && e.allies.includes(uid));
    c.disabled = !vise;
    c.classList.toggle('visee', vise);
    c.classList.toggle('colis', !!u && uid === colis);
    // Ennemi debout qu'on ne peut pas viser (à couvert, camouflé, ou un autre provoque) : grisé pendant le choix
    const ennemi = uid[0] === 'B' && e.unites.find((x) => x.uid === uid)?.pv > 0;
    c.classList.toggle('horsvise', !!u && ennemi && !vise && !zone2 && (mode === 'a' && !e.attaqueAllie || e.vise === 'ennemi'));
    const m = vise && uid[0] === 'B' ? multElement(u.element, e.unites.find((x) => x.uid === uid).element) : 1;
    const f = c.querySelector('.fl');
    f.textContent = m > 1 ? '▲ +25 %' : m < 1 ? '▼ −25 %' : '';
    f.className = `fl${m < 1 ? ' moins' : ''}`;
  }
  const ferme = jeuOuvert() ? '' : ' aria-disabled="true"', cle2 = ferme && '<span aria-hidden="true"> 🔒</span><span class="vh">, à la fin du tuto</span>';
  cmd.innerHTML = `${haut}<div class="bts"><button class="bt" data-c="auto"${ferme}>${auto ? 'Reprendre la main' : 'Auto'}${cle2}</button><button class="bt" data-c="vitesse" aria-label="Vitesse x${vitesse}, changer">Vitesse x${vitesse}</button><button class="bt" data-c="fin"${ferme}>Passer à la fin${cle2}</button><button class="bt" data-c="abandon">Abandonner</button></div>`;
  if (garde) (cmd.querySelector(u ? colis ? '[data-c=objet]' : `[data-m="${mode}"]` : `[data-c="${cle}"]`) ?? cmd.querySelector('[data-c=auto]')).focus({ preventScroll: true });
}

function tableau(res, camp, titre) {
  return `<table class="bilan"><tr><th>${titre}<th>Dégâts<th>Soins<th><abbr title="Dégâts subis">Subis</abbr><th>PV</tr>${res.unites.filter((u) => u.camp === camp).map((u) => `<tr class="k${u.def.rarete}"><td><img src="${petite(imageDe(u))}" alt="" width="120" height="120">${court(u.nom)}<td>${nb(u.stats.degats)}<td>${u.stats.soins ? nb(u.stats.soins) : '0'}<td>${nb(u.stats.recus ?? 0)}<td>${u.pv > 0 ? `${Math.max(1, Math.round((u.pv / u.pvMax) * 100))} %` : 'K.O.'}</tr>`).join('')}</table>`;
}

/** Écran où revenir après le combat : l'Arsenal, la Zone Exclusive ou l'entraînement. */
const retour = () => { const z = combatZone(p?.niveau), a = combatArsenal(p?.niveau); return a ? `arsenal:${a.salle}` : z ? `zone:${z.id}` : 'entrainement'; };
/** Palier suivant, s'il vient d'être ouvert par cette victoire (ou n'est pas encore gagné). */
const suivant = (gagne) => { const k = PALIERS[PALIERS.indexOf(p.niveau) + 1]; return gagne && k && palierOuvert(k) && !palierGagne(k) ? k : null; };
/** Zone Exclusive perdue : les objectifs et un conseil. */
const prixZone = ({ id, k }) => `<ul class="objs">${['Gagner le combat', `Gagner en ${ZONE[id].tours[k]} tours au plus`, ZONE[id].defi].map((t) => `<li><span class="etz" aria-hidden="true">★</span><span>${t}</span></li>`).join('')}</ul><p class="prix">Rien n’est perdu, et ton énergie n’est pas consommée. Relis les capacités du boss, change ton équipe, puis réessaie.</p>`;
/** Écran de victoire : le héros du combat, les étoiles, puis les gains un par un. */
function victoire(res, z, a, boutons) {
  const m = mvp({ unites: res.unites.filter((u) => u.camp === 'A') }), total = (gain?.cristaux ?? 0) + (gain?.palier ?? 0), plein = gain && !gain.vide;
  const infos = [], ouvert = a ? ARSENAL[a.k + 1]?.nom : z ? DIFFICULTES[z.k + 1]?.nom : NIVEAUX[PALIERS[PALIERS.indexOf(p.niveau) + 1]]?.nom, entrainement = !z && !a;
  if (gain?.palier || (!entrainement && gain?.premiere)) infos.push(['or', `${a ? ARSENAL[a.k].nom : z ? DIFFICULTES[z.k].nom : NIVEAUX[p.niveau].nom} battu pour la première fois !`], ...(gain.garanti ? [['', a ? `Arme ${ARSENAL[a.k].garanti} offerte` : `Module ${DIFFICULTES[z.k].garanti} offert`]] : []), ...(ouvert ? [['cyan', `${ouvert} est ouvert !`]] : !entrainement ? [] : [['cyan', 'Tu as tout battu !']]));
  if (entrainement && gain?.premiere) infos.push(['', 'Première victoire du jour']);
  if (a && gain?.balayage) infos.push(['cyan', 'Aucun héros K.O. : le balayage est ouvert !']);
  if (a && gain?.vide) infos.push(['', 'Pas assez d’énergie : pas d’Or ni d’arme cette fois']);
  if (z && gain?.vide) infos.push(['', 'Pas assez d’énergie : pas d’Or ni de module cette fois']);
  if (entrainement && !plein) infos.push(['', 'Pas assez d’énergie : pas d’Or, d’Éclats ni d’arme cette fois']);
  let t = 750;
  const etoiles = z ? `<ul class="fe-e">${[[1, 'Gagner le combat'], [2, `Gagner en ${ZONE[z.id].tours[z.k]} tours au plus`], [4, ZONE[z.id].defi]].map(([b, x]) => { const ok = gain?.etoiles & b; if (ok) t += 260; return `<li class="${ok ? 'ok' : ''}${gain?.nouvelles & b ? ' neuve' : ''}"><span aria-hidden="true"${ok ? ` data-t="${t}" data-son="etoile"` : ''}>★</span><small>${x}${gain?.nouvelles & b ? ' <em>nouvelle étoile</em>' : ''}</small></li>`; }).join('')}</ul>` : '';
  const l = [total && ['cristal', total, 'Cristaux'], gain?.or && ['or', gain.or, 'Or'], ...(gain?.eclats ?? []).map(({ type, n }) => [ECLATS[type].icone, n, n > 1 ? ECLATS[type].nom : ECLATS[type].un])].filter(Boolean); t += 300;
  const butin = cases(l, t); t += l.length * 260;
  const cartes = [gain?.garanti && (a ? carteButin : carteModuleGagne)(gain.garanti), gain?.arme && carteButin(gain.arme), gain?.module && carteModuleGagne(gain.module)].filter(Boolean).map((c) => `<div class="fe-l" data-t="${(t += 320) - 320}" data-son="SR">${c}</div>`).join('');
  return `<section class="fin gagne fete">${titre('Victoire !')}<p class="fe-n">${nomCombat(p.niveau)}, en ${res.tours} tour${res.tours > 1 ? 's' : ''}</p>${heros(m)}<div class="fe-g">${etoiles}${butin}${cartes}
${infos.length ? `<p class="prix" data-t="${t}">${infos.map(([c, x]) => `<span class="${c}">${x}</span>`).join(' ')}</p>` : ''}${boutons}</div></section>`;
}
function resultat() {
  const res = p.etat.value, m = mvp(res), gagne = res.gagnant === 'A', z = combatZone(p.niveau), a = combatArsenal(p.niveau), n = NIVEAUX[p.niveau], D = a ? ARSENAL : DIFFICULTES, k1 = gain?.premiere && D[(a ?? z)?.k + 1];
  let journal = '', tour = -1;
  for (const l of res.journal) { if (l.tour !== tour) { tour = l.tour; journal += `<h3>${tour ? `Tour ${tour}` : 'Début du combat'}</h3>`; } journal += `<p>${l.t}</p>`; }
  fx.fermer();
  document.body.classList.remove('combat');
  son(gagne ? 'victoire' : 'defaite');
  const boutons = `<div class="bts">${z || a ? `${k1 ? `<button class="bt fort" data-c="suivant">Passer en ${k1.nom}</button>` : ''}<button class="bt${k1 ? '' : ' fort'}" data-c="rejouer">Rejouer</button><button class="bt" data-c="equipe">Changer d’équipe</button><a class="bt" href="#${a ? retour() : 'zone'}">Retour à ${a ? 'l’Arsenal' : 'la Zone'}</a>` : `${suivant(gagne) ? `<button class="bt fort" data-c="suivant">Passer à ${NIVEAUX[suivant(gagne)].nom}</button>` : ''}<button class="bt${suivant(gagne) ? '' : ' fort'}" data-c="rejouer">Rejouer en ${n.nom}</button><button class="bt" data-c="equipe">Changer d’équipe</button><a class="bt" href="#entrainement">Retour à l’entraînement</a>`}</div>`;
  zone.innerHTML = `${gagne ? victoire(res, z, a, boutons) : `<section class="autel fin"><div class="in"><h2 tabindex="-1">${res.gagnant ? 'Défaite' : 'Match nul'}</h2>
<p>${nomCombat(p.niveau)}${a ? `, vague ${p.vague + 1} sur ${VAGUES}` : ''}, en ${res.tours} tour${res.tours > 1 ? 's' : ''}.</p>
${a ? '<p class="prix">Rien n’est perdu, et ton énergie n’est pas consommée. Il faut tenir 3 vagues : emmène un Healer et garde des capacités pour la dernière.</p>' : z ? prixZone(z) : '<p class="prix">Rien n’est perdu. Monte le niveau de ton équipe, équipe des armes et des modules ou change sa composition, puis réessaie.</p>'}

${boutons}</div></section>`}
<div class="in">${gagne ? '' : `<div class="lig mvp k${m.def.rarete}">${vitrail(m.def, `src="${grande(m.id)}"`, { format: 'b' })}<div><h3>Meilleur personnage : ${m.nom}</h3><p>${m.camp === 'A' ? 'Ton équipe' : 'Équipe adverse'}, ${ROLES[m.role].nom}. ${nb(m.stats.degats)} dégâts${m.stats.soins ? ` et ${nb(m.stats.soins)} PV soignés` : ''}.</p></div></div>`}
<div class="deux">${tableau(res, 'A', 'Ton équipe')}${tableau(res, 'B', a ? `Vague ${p.vague + 1}` : 'Ennemis')}</div>
<details class="journal"><summary>Voir le détail du combat</summary><p class="mut">🔵 ton équipe · 🔴 ennemis · 💥 critique · ⬆️ avantage d’élément · ⬇️ désavantage</p>${journal}</details></div>`;
  const f = q('.fete'), v = f && VERRE[p.etat.value.unites.find((u) => u.camp === 'A').element];
  if (f) feter(f, ['#ffd34d', '#46e6ff', '#ff4fa3', '#ffffff', v[1]]);
  gain = null;
  $('mn').scrollTop = 0;
  zone.querySelector('h2').focus({ preventScroll: true });
}

const ACTIONS = {
  mode(b) { if (attend) { mode = b.dataset.m; colis = null; commandes(); } },
  objet(b) { if (attend && colis && faire(`c:${colis}:${b.dataset.o}`)) boucle(); },
  effet(b) { detailEffet(b.dataset.u, b.dataset.k); },
  aide(b) { const u = p?.etat.value?.u; if (!u) return; const a = capaciteDe(u); ouvrirBoite(b.dataset.t === 'a' ? `Attaquer · ${court(u.nom)}` : `${a.nom} · ${court(u.nom)}`, `<p>${b.dataset.t === 'a' ? basiqueDe(u) : a.texte}</p>`, '<button class="bt" data-a="annuler">Fermer</button>'); },
  cible(b) {
    if (attend && mode === 'c' && p.etat.value.objets) { colis = b.dataset.u; return commandes(); }
    if (attend && faire(mode === 'c' && p.etat.value.vise === 'zone' ? 'c' : `${mode}:${b.dataset.u}`)) boucle();
  },
  lancer() { if (attend && faire('c')) boucle(); },
  auto() { if (!auto && !jeuOuvert()) return toast('Le combat auto se débloque à la fin du tuto.'); auto = !auto; if (attend) boucle(); else commandes(); },
  vitesse() { if (vitesse === 3 && !jeuOuvert()) { vitesse = 1; toast('La vitesse x5 se débloque à la fin du tuto.'); } else vitesse = { 1: 2, 2: 3, 3: 5 }[vitesse] ?? 1; try { localStorage.setItem(CLE_VITESSE, vitesse); } catch { /* stockage bloqué */ } fx.regler(vitesse); commandes(); },
  fin() {
    if (!p.etat.done && !jeuOuvert()) return toast('« Passer à la fin » se débloque à la fin du tuto.');
    jeton++;
    for (;;) {
      if (!p.etat.done && !faire('auto')) return;
      if (!suite) return resultat();
      suite = false; p = reprendre(); // Arsenal : les vagues suivantes se jouent aussi
      if (!p) { location.hash = 'combats'; return; }
      gain = p.gain ?? null;
    }
  },
  // Combat déjà gagné pendant la dernière animation : on montre le résultat
  abandon() { if (p.etat.done && !suite) return ACTIONS.fin(); const ou = retour(); abandonner(); toast('Combat abandonné.'); location.hash = ou; },
  /** Combat suivant : on passe par la préparation, les ennemis changent. */
  suivant() { const z = combatZone(p.niveau), a = combatArsenal(p.niveau); preparer(a ? `a:${a.salle}:${a.k + 1}` : z ? `z:${z.id}:${z.k + 1}` : PALIERS[PALIERS.indexOf(p.niveau) + 1]); },
  equipe() { preparer(p.niveau); },
  rejouer() {
    const el = zone, apres = maj, ou = retour();
    if (commencerCombat(p.niveau) && monterArene(el, apres)) $('mn').scrollTop = 0; else location.hash = ou;
  },
};
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-c]');
  if (b && !b.disabled && zone?.contains(b)) ACTIONS[b.dataset.c](b);
});
