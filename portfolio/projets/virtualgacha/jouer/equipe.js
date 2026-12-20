// Écran Équipe : les 4 places, le choix d'un personnage et les combats d'entraînement.
import * as db from './moteur/db.js';
import { NIVEAUX, PALIERS, GROUPES, palierOuvert, palierGagne, gainPret, commencer, abandonner, flammes, serieMax, enchainer, SERIE, nomCombat, tentativesZone } from './moteur/web.js';
import { personnage } from './moteur/jeu/personnages.js';
import { ROLES, ELEMENTS, ORDRE_RARETES } from './moteur/jeu/regles.js';
import { puissance, slotsDe, equipeAuto, placer } from './moteur/jeu/equipe.js';
import { vitrail } from './decor.js';
import { arme } from './moteur/jeu/armes.js';
import { puceArme, imageArme, apport } from './armes.js';
import { puceModules } from './modules.js';
import { son } from './sons.js';
import { MOI, nb, cristaux, or, grande, petite, court, toast, boite, ouvrirBoite, ANNULER } from './outils.js';

const TYPE = [['un DPS', ['dps']], ['un Debuffer', ['debuffer']], ['un Controller ou un Support', ['controller', 'support']], ['un Healer', ['healer']]];
/** Lignes de l'équipe, null pour une place vide. */
const lignes = () => slotsDe(MOI).map((id) => (id ? db.persoParId(id) : null));

/** Flammes : une par victoire récompensée, après la première du jour. Le temps restant est tenu à jour par app.js (minuteries). */
const barreFlammes = ({ n }) => `<div class="flammes"><p aria-label="${n} Flammes sur ${db.FLAMMES_MAX}">${Array.from({ length: db.FLAMMES_MAX }, (_, i) => `<svg viewBox="20 1 20 25" aria-hidden="true"${i < n ? ' class="on"' : ''}><path d="M30 3Q39 13 35 19 33 23 30 23 27 23 25 19 22 13 30 3z"/></svg>`).join('')}</p><p><b>${n} Flamme${n > 1 ? 's' : ''} sur ${db.FLAMMES_MAX}</b><span id="fl-t"></span><span class="mut">La première victoire du jour est gratuite. Chaque victoire suivante brûle une Flamme et rapporte de l’Or, et parfois une arme. Une défaite ne coûte rien.</span></p></div>`;
function boutonSerie(k, plein) {
  const n = serieMax(k), jamais = !palierGagne(k);
  return `<button class="bt serie" data-a="serie" data-n="${k}"${n && plein ? '' : ' disabled'}>${jamais ? 'Gagne une fois pour enchaîner' : n ? `Enchaîner x${n}` : 'Plus de Flamme'}</button>`;
}
/** Palier montré pour chaque groupe : celui que le joueur a touché, sinon le plus haut ouvert. */
const choisis = {};
const paliersDe = (g) => PALIERS.filter((k) => NIVEAUX[k].groupe === g);
function palierDe(g) {
  const l = paliersDe(g);
  return palierOuvert(choisis[g]) && NIVEAUX[choisis[g]].groupe === g ? choisis[g] : [...l].reverse().find(palierOuvert) ?? l[0];
}
/** Une porte par groupe : ses paliers (gagné, ouvert ou verrouillé), le palier choisi, ses ennemis et ses récompenses. */
function porte(g, i, plein, feu) {
  const l = paliersDe(g), k = palierDe(g), n = NIVEAUX[k], ouvert = palierOuvert(k);
  const cases = l.length > 1 ? `<span class="pals" role="group" aria-label="Paliers ${GROUPES[g]}">${l.map((x) => `<button class="pal${x === k ? ' on' : ''}${palierGagne(x) ? ' ok' : ''}" data-a="palier" data-n="${x}"${palierOuvert(x) ? '' : ' disabled'} aria-pressed="${x === k}" aria-label="${NIVEAUX[x].nom}, ${palierGagne(x) ? 'gagné' : palierOuvert(x) ? 'ouvert' : 'verrouillé'}">${x.slice(1)}</button>`).join('')}</span>` : '';
  const avant = PALIERS[PALIERS.indexOf(l[0]) - 1];
  const prix = !ouvert ? `<span class="mut">🔒 Gagne ${NIVEAUX[avant].nom} pour ouvrir</span>`
    : `${palierGagne(k) ? '' : `<em class="prime">Première victoire : +${cristaux(n.premiere)}</em>`}${gainPret(k) ? `<em>${cristaux(n.cristaux)} ${or(n.or)} <span>+ 1 arme</span></em>` : feu.n ? `<em>${or(n.victoire.or)} <span>${Math.round(n.victoire.arme * 100)} % d’avoir une arme</span></em>` : '<span class="mut">Plus de Flamme : combat sans récompense</span>'}`;
  return `<div class="pas"><div class="porte p${i}${ouvert ? '' : ' ferme'}"><i aria-hidden="true">${['I', 'II', 'III', 'IV', 'V'][i]}</i><span><b>${GROUPES[g]}</b>${cases}<span>${n.nom} : ${n.ennemis}</span>${prix}</span></div>
<div class="bts"><button class="bt fort" data-a="combattre" data-n="${k}"${plein && ouvert ? '' : ' disabled'}>Combattre</button>${boutonSerie(k, plein)}</div></div>`;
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
  const enCours = db.partie(), feu = flammes();
  const combats = enCours
    ? `<div class="lig"><div><h3>Combat en cours</h3><p>${nomCombat(enCours.niveau)}. Il reprend là où tu l’as laissé.</p></div><div class="bts"><button class="bt" data-a="abandonner">Abandonner</button><a class="bt fort" href="#combat">Reprendre</a></div></div>`
    : `<div class="portes">${Object.keys(GROUPES).map((g, i) => porte(g, i, pleins.length > 0, feu)).join('')}</div>`;
  return `<div class="in"><div class="tit"><div><h2>Équipe</h2><p class="mut">Puissance ${nb(pleins.reduce((a, r) => a + puissance(r), 0))}. Touche une place pour changer de personnage.</p></div><button class="bt" data-a="auto">Équipe auto</button></div>
<ul class="eq">${places}</ul>
<p class="mut">${manque.length ? `Il manque ${manque.join(', ').replace(/, ([^,]*)$/, ' et $1')}. Une équipe avec tous les rôles est plus solide.` : 'Tous les rôles sont là.'}</p>
<a class="lig zone-lien" href="#zone"><div><h3>Zone Exclusive</h3><p>Des boss avec leurs propres règles, 3 étoiles par difficulté. ${tentativesZone()} victoire${tentativesZone() > 1 ? 's' : ''} récompensée${tentativesZone() > 1 ? 's' : ''} aujourd’hui.</p></div><span class="bt fort">Y aller</span></a>
<section class="entr"><h2>Entraînement</h2><p class="regle-j">Un héros joue quand sa <b>jauge de tour</b> est pleine. Plus sa vitesse est haute, plus elle se remplit vite, et plus il joue souvent.</p>${barreFlammes(feu)}${combats}</section></div>`;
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
  palier(b) { choisis[NIVEAUX[b.dataset.n].groupe] = b.dataset.n; },
  serie(b) {
    const k = b.dataset.n, l = enchainer(k);
    if (!l) return toast('Impossible d’enchaîner pour l’instant.');
    const g = l.map((x) => x.gain).filter(Boolean), total = (c) => g.reduce((t, x) => t + x[c], 0), v = l.filter((x) => x.gagne).length, armes = g.map((x) => x.arme).filter(Boolean), encore = serieMax(k);
    son(armes.length ? 'SSR' : v ? 'gain' : 'defaite');
    ouvrirBoite(`${v} victoire${v > 1 ? 's' : ''} sur ${l.length}`, `<p class="gros">${total('cristaux') ? `+${cristaux(total('cristaux'))} ` : ''}+${or(total('or'))}</p><ol class="serie-l">${l.map((x, i) => `<li class="${x.gagne ? 'ok' : ''}"><b>Combat ${i + 1}</b><span>${x.gagne ? 'Victoire' : 'Défaite'}, ${x.tours} tour${x.tours > 1 ? 's' : ''}</span><span>${x.gain ? `+${or(x.gain.or)}` : ''}</span></li>`).join('')}</ol>
${armes.length ? `<h3>Butin</h3><ul class="arms">${armes.map((r) => `<li><div class="arm k${arme(r.arme).rarete}">${imageArme(r.arme)}<span><b>${arme(r.arme).nom}</b><span>Arme ${arme(r.arme).rarete}</span><em>${apport(r)}</em></span></div></li>`).join('')}</ul>` : `<p class="mut">Pas d’arme cette fois. Elle est garantie dans ${db.PITY_ARME - db.joueur().sans_arme} victoire${db.PITY_ARME - db.joueur().sans_arme > 1 ? 's' : ''} au plus.</p>`}
${v < l.length ? '<p class="mut">Les défaites n’ont pas coûté de Flamme. En série, tes héros jouent seuls : à la main, tu peux faire mieux.</p>' : ''}`,
    `${encore ? `<button class="bt fort" data-a="serie" data-n="${k}">Encore x${encore}</button>` : ''}<button class="bt" data-a="annuler">Fermer</button>`);
    boite.scrollTop = 0; (boite.querySelector('[data-a=serie]') ?? boite.querySelector('[data-a=annuler]')).focus({ preventScroll: true });
  },
  abandonner() { abandonner(); toast('Combat abandonné.'); },
};
