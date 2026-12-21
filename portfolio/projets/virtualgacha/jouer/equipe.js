// Écran Équipe : les 4 places, le choix d'un personnage et les combats d'entraînement.
import * as db from './moteur/db.js';
import { NIVEAUX, PALIERS, GROUPES, palierOuvert, palierGagne, gainPret, commencer, abandonner, energie, acheterEnergie, prixEnergie, COUT_ENERGIE, serieMax, enchainer, SERIE, nomCombat } from './moteur/web.js';
import { personnage } from './moteur/jeu/personnages.js';
import { ROLES, ELEMENTS, ORDRE_RARETES } from './moteur/jeu/regles.js';
import { puissance, slotsDe, equipeAuto, placer } from './moteur/jeu/equipe.js';
import { vitrail } from './decor.js';
import { arme } from './moteur/jeu/armes.js';
import { puceArme, imageArme, apport } from './armes.js';
import { puceModules } from './modules.js';
import { RETOUR } from './combats.js';
import { embleme } from './embleme.js';
import { imageScene } from './scenes.js';
import { son } from './sons.js';
import { MOI, nb, ic, cristaux, or, grande, petite, court, toast, boite, ouvrirBoite, ANNULER } from './outils.js';

const TYPE = [['un DPS', ['dps']], ['un Debuffer', ['debuffer']], ['un Controller ou un Support', ['controller', 'support']], ['un Healer', ['healer']]];
/** Lignes de l'équipe, null pour une place vide. */
const lignes = () => slotsDe(MOI).map((id) => (id ? db.persoParId(id) : null));

/** Énergie : une jauge en 50 crans, un par victoire. Le temps restant est tenu à jour par app.js (minuteries). */
const jaugeEnergie = (n) => `<span class="en-j" role="img" aria-label="${n} d’énergie sur ${db.ENERGIE_MAX}"><i style="width:${(n / db.ENERGIE_MAX) * 100}%"></i></span>`;
export const cout = (n) => `<small class="en-c">${ic('i-energie')}${n}</small>`;
/** Boîte de recharge : 100 points, ou de quoi remplir la jauge. */
function recharge() {
  const { n } = energie(), manque = db.ENERGIE_MAX - n, riche = db.joueur().crystals;
  const offre = (points, titre) => `<button class="en-o" data-a="energie-achat" data-n="${points}"${riche >= prixEnergie(points) ? '' : ' disabled'}>${ic('i-energie')}<b>+${points}</b><span>${titre}</span><em>${cristaux(prixEnergie(points))}</em></button>`;
  ouvrirBoite('Recharger l’énergie', `<p class="en-n">${ic('i-energie')}<b>${n}</b> / ${db.ENERGIE_MAX}</p>${jaugeEnergie(n)}${manque ? `<div class="en-os">${manque > 100 ? offre(100, '10 victoires') : ''}${offre(manque, 'Remplir la jauge')}</div>${riche < prixEnergie(Math.min(100, manque)) ? '<p class="mut">Tu n’as pas assez de Cristaux.</p>' : ''}` : '<p>Ta jauge est pleine.</p>'}<p class="mut">L’énergie revient aussi toute seule : 1 point toutes les 3 minutes.</p>`, '<button class="bt" data-a="annuler">Fermer</button>');
}
function boutonSerie(k, plein) {
  const n = serieMax(k), jamais = !palierGagne(k);
  return `<button class="bt serie" data-a="serie" data-n="${k}"${n && plein ? '' : ' disabled'}>${jamais ? 'Enchaîner<small>après une victoire</small>' : n ? `Enchaîner x${n}${cout(n * COUT_ENERGIE)}` : 'Enchaîner<small>pas assez d’énergie</small>'}</button>`;
}
/** Palier montré pour chaque groupe : celui que le joueur a touché, sinon le plus haut ouvert. */
const choisis = {};
const paliersDe = (g) => PALIERS.filter((k) => NIVEAUX[k].groupe === g);
function palierDe(g) {
  const l = paliersDe(g);
  return palierOuvert(choisis[g]) && NIVEAUX[choisis[g]].groupe === g ? choisis[g] : [...l].reverse().find(palierOuvert) ?? l[0];
}
/** Une carte par groupe, devant l'arène éclairée à sa couleur : ses paliers, les ennemis du palier choisi et ses récompenses. */
function porte(g, i, plein, en) {
  const l = paliersDe(g), k = palierDe(g), n = NIVEAUX[k], ouvert = palierOuvert(k), fini = l.filter(palierGagne).length;
  const tete = `<div class="tr-t"><img src="${imageScene('arene', false)}" alt=""><h3>${GROUPES[g]}</h3><span>${ouvert ? `${fini} / ${l.length}` : '🔒'}</span></div>`;
  if (!ouvert) return `<article class="tr p${i} ferme">${tete}<p class="tr-f">Gagne ${NIVEAUX[PALIERS[PALIERS.indexOf(l[0]) - 1]].nom} pour ouvrir</p></article>`;
  const cases = l.length > 1 ? `<div class="pals" role="group" aria-label="Paliers ${GROUPES[g]}">${l.map((x) => `<button class="pal${x === k ? ' on' : ''}${palierGagne(x) ? ' ok' : ''}" data-a="palier" data-n="${x}"${palierOuvert(x) ? '' : ' disabled'} aria-pressed="${x === k}" aria-label="${NIVEAUX[x].nom}, ${palierGagne(x) ? 'gagné' : palierOuvert(x) ? 'ouvert' : 'verrouillé'}">${x.slice(1)}</button>`).join('')}</div>` : '';
  const ennemis = (n.raretes === 'ultime' ? ['SSR', 'SSR', 'SSR', 'SSR'] : n.raretes).map((r) => `<li class="k${r}">${r}</li>`).join('');
  const jour = gainPret(k), gains = en < COUT_ENERGIE ? '<p class="mut">Pas assez d’énergie : combat sans récompense.</p>'
    : `<ul class="gains">${jour ? `<li>${ic('cristal')}<b>${nb(n.cristaux)}</b></li>` : ''}<li>${ic('or')}<b>${nb(jour ? n.or : n.victoire.or)}</b></li><li>${ic('i-equipe')}<span><b>${jour ? '1' : `${Math.round(n.victoire.arme * 100)} %`}</b> arme</span></li></ul>`;
  return `<article class="tr p${i}">${tete}${cases}<div class="tr-c"><div class="tr-e"><h4>${n.nom}</h4><ul class="adv" aria-hidden="true">${ennemis}</ul></div><p>${n.ennemis}</p>
<h4>${jour ? 'Récompense du jour' : 'Chaque victoire'}</h4>${gains}${palierGagne(k) ? '' : `<p class="prime">Première victoire : +${cristaux(n.premiere)}</p>`}
<div class="bts"><button class="bt fort" data-a="combattre" data-n="${k}"${plein ? '' : ' disabled'}>Combattre${cout(COUT_ENERGIE)}</button>${boutonSerie(k, plein)}</div></div></article>`;
}

export function ecranEquipe() {
  if (!db.persos(MOI).length) return '<div class="in"><h2>Équipe</h2><p class="mut" style="margin:6px 0 18px">Il te faut des personnages pour former une équipe. Ton invocation de départ est offerte.</p><a class="bt fort" href="#invocation">Aller invoquer</a></div>';
  const eq = lignes(), pleins = eq.filter(Boolean), roles = pleins.map((r) => personnage(r.character_id).role);
  const manque = TYPE.filter(([, l]) => !l.some((x) => roles.includes(x))).map(([n]) => n);
  const places = eq.map((r, i) => {
    if (!r) return `<li><button class="place" data-a="place" data-n="${i}"><span class="trou"></span><b>Place ${i + 1}</b><span>Choisir</span></button></li>`;
    const p = personnage(r.character_id);
    return `<li><button class="place k${p.rarete}" data-a="place" data-n="${i}">${vitrail(p, `src="${grande(p.id)}"`)}<b>${court(p.nom)}</b><span><img class="ic" src="../icones/ro_${p.role}.png" alt="">${ROLES[p.role].nom}</span><span>niv. ${r.level}</span></button>${puceArme(r)}${puceModules(r)}</li>`;
  }).join('');
  return `<div class="in"><div class="tit"><div><h2>Équipe</h2><p class="mut">Puissance ${nb(pleins.reduce((a, r) => a + puissance(r), 0))}. Touche une place pour changer de personnage.</p></div><button class="bt" data-a="auto">Équipe auto</button></div>
<ul class="eq">${places}</ul>
<p class="mut">${manque.length ? `Il manque ${manque.join(', ').replace(/, ([^,]*)$/, ' et $1')}. Une équipe avec tous les rôles est plus solide.` : 'Tous les rôles sont là.'}</p>
<div class="bts eq-go"><a class="bt fort" href="#combats">Aller combattre</a></div></div>`;
}

/** Écran Entraînement : l'énergie, puis une carte par groupe de paliers. */
export function ecranEntrainement() {
  if (!db.persos(MOI).length) return `<div class="in">${RETOUR}<h2>Entraînement</h2><p class="mut" style="margin:6px 0 18px">Il te faut une équipe pour t’entraîner. Ton invocation de départ est offerte.</p><a class="bt fort" href="#invocation">Aller invoquer</a></div>`;
  const pleins = lignes().filter(Boolean), enCours = db.partie(), { n } = energie(), cartes = Object.keys(GROUPES).map((g, i) => porte(g, i, pleins.length > 0, n));
  const combats = enCours
    ? `<div class="lig"><div><h3>Combat en cours</h3><p>${nomCombat(enCours.niveau)}. Il reprend là où tu l’as laissé.</p></div><div class="bts"><button class="bt" data-a="abandonner">Abandonner</button><a class="bt fort" href="#combat">Reprendre</a></div></div>`
    : `<div class="trs">${cartes.filter((x) => !x.includes(' ferme"')).join('')}${cartes.some((x) => x.includes(' ferme"')) ? `<div class="tr-v">${cartes.filter((x) => x.includes(' ferme"')).join('')}</div>` : ''}</div>`;
  return `<div class="in entr">${RETOUR}<header class="eng" style="background-image:linear-gradient(90deg,#070b18e8,#070b1899 55%,#070b1855),url(${imageScene('arene', true)})"><img class="en-e" src="${embleme()}" alt=""><div><h2>Entraînement</h2>
<p class="en-n">${ic('i-energie')}<b>${n}</b> / ${db.ENERGIE_MAX}<span id="en-t"></span></p>${jaugeEnergie(n)}<p class="en-d">Une victoire consomme ${COUT_ENERGIE} d’énergie, ici comme dans la Zone Exclusive. Une défaite ne coûte rien.</p></div>
<div class="bts"><button class="bt fort" data-a="energie">Recharger</button><a class="bt" href="#equipe">Mon équipe</a></div></header>
${combats}<p class="regle-j">Un héros joue quand sa <b>jauge de tour</b> est pleine. Plus sa vitesse est haute, plus il joue souvent.</p></div>`;
}

// ── Choix du personnage d'une place
let place = 0;
const filtres = { rarete: '', role: '', element: '' };
function liste() {
  const slots = slotsDe(MOI);
  const l = db.persos(MOI).map((r) => ({ r, p: personnage(r.character_id), n: puissance(r) }))
    .filter(({ p }) => Object.entries(filtres).every(([k, v]) => !v || p[k] === v)).sort((a, b) => b.n - a.n);
  boite.querySelector('.gr').innerHTML = l.map(({ r, p, n }) => {
    const s = slots.indexOf(r.id);
    return `<li><button class="k${p.rarete}" data-a="mettre" data-n="${r.id}"${s === place ? ' aria-pressed="true"' : ''}>${vitrail(p, `src="${petite(p.id)}"`, { format: 'b' })}<b>${court(p.nom)}</b><span>${ROLES[p.role].nom}</span><span>niv. ${r.level} · ${nb(n)}</span>${s >= 0 ? `<em>Place ${s + 1}</em>` : ''}</button></li>`;
  }).join('') || '<li class="rien">Aucun personnage. Enlève un filtre.</li>';
}
const choix = (nom, titre, l, tous = 'Toutes') => `<label>${titre}<select name="${nom}"><option value="">${tous}</option>${l.map(([v, t]) => `<option value="${v}"${filtres[nom] === v ? ' selected' : ''}>${t}</option>`).join('')}</select></label>`;
const noms = (o) => Object.entries(o).map(([k, v]) => [k, v.nom]);
boite.addEventListener('input', (e) => { if (e.target.name in filtres) { filtres[e.target.name] = e.target.value; liste(); } });

export const ACTIONS_EQUIPE = {
  place(b) {
    place = Number(b.dataset.n);
    ouvrirBoite(`Place ${place + 1}`, `<div class="fi">${choix('rarete', 'Rareté', ORDRE_RARETES.map((r) => [r, r]))}${choix('role', 'Classe', noms(ROLES))}${choix('element', 'Élément', noms(ELEMENTS), 'Tous')}</div><ul class="gr"></ul>`,
      `${lignes()[place] ? '<button class="bt" data-a="retirer">Laisser vide</button>' : ''}${ANNULER}`);
    liste();
  },
  mettre(b) { db.transaction(() => placer(MOI, place, Number(b.dataset.n))); boite.close(); },
  retirer() { db.transaction(() => db.majEquipe(MOI, slotsDe(MOI).map((id, i) => (i === place ? null : id)))); boite.close(); },
  auto() { db.transaction(() => db.majEquipe(MOI, equipeAuto(MOI))); toast('Meilleure équipe formée.'); },
  combattre(b) { if (commencer(b.dataset.n)) location.hash = 'combat'; },
  energie() { recharge(); },
  'energie-achat'(b) {
    const points = Number(b.dataset.n);
    if (!acheterEnergie(points)) { toast('Recharge impossible pour l’instant.'); return recharge(); }
    son('gain'); toast(`+${points} d’énergie.`); recharge();
  },
  palier(b) { choisis[NIVEAUX[b.dataset.n].groupe] = b.dataset.n; },
  serie(b) {
    const k = b.dataset.n, l = enchainer(k);
    if (!l) return toast('Impossible d’enchaîner pour l’instant.');
    const g = l.map((x) => x.gain).filter(Boolean), total = (c) => g.reduce((t, x) => t + x[c], 0), v = l.filter((x) => x.gagne).length, armes = g.map((x) => x.arme).filter(Boolean), encore = serieMax(k);
    son(armes.length ? 'SSR' : v ? 'gain' : 'defaite');
    ouvrirBoite(`${v} victoire${v > 1 ? 's' : ''} sur ${l.length}`, `<p class="gros">${total('cristaux') ? `+${cristaux(total('cristaux'))} ` : ''}+${or(total('or'))}</p><ol class="serie-l">${l.map((x, i) => `<li class="${x.gagne ? 'ok' : ''}"><b>Combat ${i + 1}</b><span>${x.gagne ? 'Victoire' : 'Défaite'}, ${x.tours} tour${x.tours > 1 ? 's' : ''}</span><span>${x.gain ? `+${or(x.gain.or)}` : ''}</span></li>`).join('')}</ol>
${armes.length ? `<h3>Butin</h3><ul class="arms">${armes.map((r) => `<li><div class="arm k${arme(r.arme).rarete}">${imageArme(r.arme)}<span><b>${arme(r.arme).nom}</b><span>Arme ${arme(r.arme).rarete}</span><em>${apport(r)}</em></span></div></li>`).join('')}</ul>` : `<p class="mut">Pas d’arme cette fois. Elle est garantie dans ${db.PITY_ARME - db.joueur().sans_arme} victoire${db.PITY_ARME - db.joueur().sans_arme > 1 ? 's' : ''} au plus.</p>`}
${v < l.length ? '<p class="mut">Les défaites n’ont pas coûté d’énergie. En série, tes héros jouent seuls : à la main, tu peux faire mieux.</p>' : ''}`,
    `${encore ? `<button class="bt fort" data-a="serie" data-n="${k}">Encore x${encore}</button>` : ''}<button class="bt" data-a="annuler">Fermer</button>`);
    boite.scrollTop = 0; (boite.querySelector('[data-a=serie]') ?? boite.querySelector('[data-a=annuler]')).focus({ preventScroll: true });
  },
  abandonner() { abandonner(); toast('Combat abandonné.'); },
};
