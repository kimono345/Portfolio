// Met à jour le site public (tableau, tier list, fiches, équipes) dans projets/virtualgacha/. Ne recalcule que ce qui a changé.
//   npm run page            nouveaux personnages et personnages modifiés
//   npm run page tout       tout recalculer
//   npm run page textes     textes et fiches seulement, sans aucun calcul : la tier list et les équipes restent celles d'avant
// À écrire à la main pour un nouveau personnage : page/textes.json (« apporte » et « conseil »).
// page/ : modèle, textes et données. Le site est mis en ligne avec le portfolio (GitHub Pages) au prochain git push.
import { readFileSync, writeFileSync, existsSync, statSync, mkdirSync, copyFileSync, rmSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { PERSONNAGES, SOLITAIRES } from '../src/jeu/personnages.js';
import { boss } from '../src/jeu/boss.js';
import { simuler, avancement } from './simulation.mjs';

// La Zone Exclusive (ses 5 boss et leurs difficultés) n'existe que dans le jeu web, dont la sauvegarde veut un localStorage : un vide suffit ici.
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const { ZONE, DIFFICULTES } = await import('../../../virtualgacha/jouer/moteur/web.js');

const racine = path.join(import.meta.dirname, '..'), PAGE = path.join(racine, 'page'), SITE = path.join(racine, '../../virtualgacha'), IMG = path.join(SITE, 'img'), CARTES = path.join(SITE, 'cartes'), t0 = Date.now();
const lire = (f) => (existsSync(path.join(PAGE, f)) ? JSON.parse(readFileSync(path.join(PAGE, f), 'utf8')) : {});
const tout = process.argv.includes('tout'), seulTextes = process.argv.includes('textes'), textes = lire('textes.json'), avant = tout ? {} : lire('donnees.json');

// 1. Ce qui manque : on le dit avant de lancer les calculs
const manque = [];
for (const p of PERSONNAGES) {
  if (!textes[p.id]?.apporte || !textes[p.id]?.conseil) manque.push(`${p.id} : ajoute dans page/textes.json   "${p.id}": { "apporte": "Soin, Bouclier", "conseil": "Comment bien le jouer." }`);
  if (!existsSync(path.join(racine, 'illustrations', `${p.id}.png`)) || !existsSync(path.join(racine, 'images/cartes', `${p.id}.png`))) manque.push(`${p.id} : mets son image dans illustrations/${p.id}.png puis lance   npm run illustrations ${p.id}`);
}
if (manque.length) { console.log('Il manque :\n- ' + manque.join('\n- ')); process.exit(1); }

// Tier list des SSR : deux phases, chacune notée sur DUELS combats entre équipes type tirées au hasard.
//   [nom, niveau, éveil (stars), graine]
const PHASES = [['debut', 10, 1, 1e6], ['fin', 30, 5, 9e6]], DUELS = 60000, TOUS_SSR = PERSONNAGES.filter((p) => p.rarete === 'SSR'), SSR = TOUS_SSR.filter((p) => !SOLITAIRES.has(p.id)); // SSR : ceux qui se jouent en équipe (même liste que dans simulation.mjs)
/**
 * Une tier list par boss de la Zone Exclusive : équipes type de SSR en Pandémonium, avec armes SSR et modules attendus.
 * Le boss est renforcé (x DURCI) pour qu'une équipe moyenne gagne environ une fois sur deux : sinon presque tout le monde gagne, et rien ne départage les héros.
 */
const DURCI = 1.3, ESSAIS = 20000, PAND = DIFFICULTES.find((d) => d.nom === 'Pandémonium');
// Force de référence de chaque boss pour la tier list : indépendante de la difficulté du jeu, pour que les rangs ne bougent que si un héros change
const REFERENCE = { golgoth: 1.2, nyxara: 1.85, thalassa: 1.33, sylvaran: 1.28, aurea: 1.3 };
const BOSS = Object.entries(ZONE).map(([id, z]) => ({ id, z: { equipe: z.equipe, force: REFERENCE[id] * DURCI, level: PAND.level, stars: PAND.stars, mods: PAND.mods } }));
const place = (p) => (['controller', 'support'].includes(p.role) ? 'controller+support' : p.role); // même place dans l'équipe type
/**
 * Note de chaque SSR (modèle de Bradley-Terry) : une force par héros, telle que la somme des forces d'une équipe prédit
 * qui gagne, P(A gagne) = σ(forces de A − forces de B). La force de l'adversaire est donc prise en compte.
 * Chaque héros est comparé au héros médian de sa place (un héros hors norme ne déplace pas les autres) :
 * note = % de victoires de l'équipe s'il remplace ce héros médian, toutes choses égales par ailleurs.
 */
function noter(duels) {
  const k = SSR.length, r = new Float64Array(k), L2 = 0.01; // petite pénalité : la force de chaque place n'est connue qu'à une constante près
  for (let tour = 0; tour < 12; tour++) { // méthode de Newton
    const g = new Float64Array(k), H = Array.from({ length: k }, () => new Float64Array(k));
    for (let i = 0; i < k; i++) { g[i] = -L2 * r[i]; H[i][i] = L2; }
    for (const [a, b, y] of duels) {
      const x = new Map(); for (const i of a) x.set(i, (x.get(i) ?? 0) + 1); for (const i of b) x.set(i, (x.get(i) ?? 0) - 1);
      let z = 0; for (const [i, v] of x) z += v * r[i];
      const p = 1 / (1 + Math.exp(-z)), w = p * (1 - p);
      for (const [i, v] of x) { g[i] += v * (y - p); for (const [j, u] of x) H[i][j] += w * v * u; }
    }
    const A = H.map((l, i) => [...l, g[i]]); // H × pas = g, par élimination de Gauss
    for (let c = 0; c < k; c++) {
      let m = c; for (let i = c + 1; i < k; i++) if (Math.abs(A[i][c]) > Math.abs(A[m][c])) m = i;
      [A[c], A[m]] = [A[m], A[c]];
      for (let i = 0; i < k; i++) if (i !== c) { const q = A[i][c] / A[c][c]; for (let j = c; j <= k; j++) A[i][j] -= q * A[c][j]; }
    }
    for (let i = 0; i < k; i++) r[i] += A[i][k] / A[i][i];
  }
  const mediane = {};
  for (const pl of new Set(SSR.map(place))) { const l = SSR.flatMap((p, i) => (place(p) === pl ? [r[i]] : [])).sort((a, b) => a - b); mediane[pl] = (l[(l.length - 1) >> 1] + l[l.length >> 1]) / 2; }
  return SSR.map((p, i) => +(100 / (1 + Math.exp(-(r[i] - mediane[place(p)])))).toFixed(1));
}

// 2. Qui a changé ?
const ids = PERSONNAGES.map((p) => p.id), emp = seulTextes ? ids.map((id) => avant[id]?.empreinte) : await simuler(ids.map((id) => ['empreinte', { id }]));
if (seulTextes && ids.some((id) => !avant[id])) throw new Error('Mode textes : un nouveau personnage doit être calculé (npm run page)');
const D = {}, neufs = [], modifies = [];
ids.forEach((id, i) => { D[id] = { ...avant[id], empreinte: emp[i] }; if (!avant[id]) neufs.push(id); else if (avant[id].empreinte !== emp[i]) modifies.push(id); });
// Héros solitaires (Ombo) : aucune équipe tirée au hasard ne les contient, donc ils ne changent la note de personne. Leur note à eux est leur % de victoires, envoyés seuls :
// même échelle que les autres, dont la note est le % de victoires d'une équipe moyenne où ils prennent une place.
const seuls = [...neufs, ...modifies].filter((id) => SOLITAIRES.has(id));
for (const l of [neufs, modifies]) for (const id of seuls) if (l.includes(id)) l.splice(l.indexOf(id), 1);
const retires = Object.keys(avant).filter((id) => !ids.includes(id));
if (seuls.length) console.log(`Héros solitaires à noter : ${seuls.join(', ')}`);
const changes = [...neufs, ...modifies], nom = (l) => (l.length > 8 ? `${l.length} personnages` : l.join(', '));
console.log(changes.length + retires.length ? [neufs.length && `Nouveaux : ${nom(neufs)}`, modifies.length && `Modifiés : ${nom(modifies)}`, retires.length && `Retirés : ${nom(retires)}`].filter(Boolean).join('\n') : 'Aucun changement en combat : pas de calcul à refaire.');

const pourcent = async (nom, args, total) => +(100 * (await simuler(Array.from({ length: total / 1000 }, (_, i) => [nom, { ...args, n: 1000, graine: args.graine + i * 1000 }]))).reduce((a, b) => a + b, 0) / total).toFixed(1);
if (!seulTextes) for (const id of SOLITAIRES) {
  const zone = D[id].zone ?? {};
  if (seuls.includes(id)) for (const [phase, lv, st, graine] of PHASES) D[id][phase] = { w: await pourcent('seul', { id, lv, st, graine }, 20000), t: D[id][phase]?.t };
  for (const { id: b, z } of BOSS) {
    const e = createHash('sha1').update(JSON.stringify([z, D[id].empreinte])).digest('hex').slice(0, 12);
    if (zone[b]?.e !== e) zone[b] = { w: await pourcent('seulZone', { id, z, graine: 3e6 }, 10000), t: zone[b]?.t, e };
  }
  Object.assign(D[id], { zone, ssr: [], sans: [] });
}

// 3. Tier list des SSR, début et fin de jeu : tout est recalculé à chaque changement, car les équipes adverses ont changé
if (changes.length || retires.length || SSR.some((p) => PHASES.some(([phase]) => !D[p.id][phase]))) {
  for (const [phase, lv, st, graine] of PHASES) {
    const duels = (await simuler(Array.from({ length: DUELS / 1000 }, (_, i) => ['duels', { lv, st, n: 1000, graine: graine + i * 1000 }]), avancement(`Tier list (${phase})`))).flat();
    noter(duels).forEach((w, i) => { D[SSR[i].id][phase] = { w, t: D[SSR[i].id][phase]?.t }; });
  }
}
// Tier lists des boss : refaites aussi quand un boss change (réglages, ou résultat de quelques combats témoins)
const temoins = seulTextes ? [] : await simuler(BOSS.map(({ z }) => ['zone', { z, n: 60, graine: 5 }]));
for (const [i, { id, z }] of BOSS.entries()) {
  if (seulTextes) break;
  const e = createHash('sha1').update(JSON.stringify([z, temoins[i]])).digest('hex').slice(0, 12);
  if (!changes.length && !retires.length && SSR.every((p) => D[p.id].zone?.[id]?.e === e)) continue;
  const essais = (await simuler(Array.from({ length: ESSAIS / 1000 }, (_, k) => ['zone', { z, n: 1000, graine: 3e6 + k * 1000 }]), avancement(`Tier list (${id})`))).flat();
  noter(essais).forEach((w, k) => { const d = D[SSR[k].id]; d.zone = { ...d.zone, [id]: { w, t: d.zone?.[id]?.t, e } }; });
}
if (changes.length || retires.length) {
  // 4. Équipes : recherche complète si lui ou un de ses coéquipiers a changé, sinon seulement les équipes avec un nouveau
  const taches = [], ou = [];
  for (const id of ids) if (!SOLITAIRES.has(id)) for (const sans of [false, true]) {
    const cle = sans ? 'sans' : 'ssr', vieux = D[id][cle], groupe = changes.filter((c) => (PERSONNAGES.find((p) => p.id === c).rarete === 'SSR') === !sans);
    const complet = changes.includes(id) || !vieux || vieux.some((e) => e.t.some((q) => q !== id && (modifies.includes(q) || retires.includes(q))));
    if (!complet && !groupe.length) continue;
    taches.push(['equipes', { id, sans, ...(complet ? {} : { avant: vieux, nouveaux: groupe }) }]); ou.push([id, cle]);
  }
  // Premier tri commun : toutes les équipes de 4 SSR (ou de 4 non-SSR) une seule fois, au lieu d'un balayage par personnage.
  //   Un personnage du groupe reprend ses 400 meilleures équipes ; un autre n'essaie que les 600 trios les plus prometteurs (note moyenne du trio).
  const balayages = {};
  for (const sans of [false, true]) {
    if (!taches.some(([, a]) => a.sans === sans && !a.avant)) continue;
    const groupe = PERSONNAGES.filter((p) => (p.rarete === 'SSR') === !sans && !SOLITAIRES.has(p.id)), E = [];
    for (let i = 0; i < groupe.length; i++) for (let j = i + 1; j < groupe.length; j++) for (let k = j + 1; k < groupe.length; k++) for (let l = k + 1; l < groupe.length; l++) {
      const t = [groupe[i], groupe[j], groupe[k], groupe[l]]; if (t.some((p) => p.role === 'dps')) E.push(t.map((p) => p.id)); }
    const paquets = []; for (let i = 0; i < E.length; i += 1500) paquets.push(['balayage', { equipes: E.slice(i, i + 1500), sans, g: 1e5, n: 6 }]);
    const notes = (await simuler(paquets, avancement(`Premier tri (${sans ? 'sans SSR' : 'SSR'})`))).flat();
    const trios = new Map();
    E.forEach((t, n) => { for (let m = 0; m < 4; m++) { const c = t.filter((_, q) => q !== m).sort().join(), v = trios.get(c) ?? [0, 0]; v[0] += notes[n]; v[1]++; trios.set(c, v); } });
    balayages[sans] = { ids: new Set(groupe.map((p) => p.id)), E, notes, trios: [...trios].map(([c, [t, n]]) => [c.split(','), t / n]).sort((a, b) => b[1] - a[1]) };
  }
  const role = (id) => PERSONNAGES.find((p) => p.id === id).role;
  for (const [, a] of taches) {
    const b = balayages[a.sans]; if (!b || a.avant) continue;
    if (b.ids.has(a.id)) a.pre = b.E.map((t, n) => [t, b.notes[n]]).filter(([t]) => t.includes(a.id)).sort((x, y) => y[1] - x[1]).slice(0, 400).map(([t]) => t.filter((q) => q !== a.id));
    else a.candidats = b.trios.filter(([c]) => role(a.id) === 'dps' || c.some((q) => role(q) === 'dps')).slice(0, 600).map(([c]) => c);
  }
  (await simuler(taches, avancement('Équipes'))).forEach((r, i) => { const [id, cle] = ou[i]; D[id][cle] = r; });
}

// Rang des SSR dans chaque tier list (0 = T0, 1 = T0.5, 2 = T1, 3 = T2, 4 = T3), seuils fixes sur la note : [T0 dès, T0.5 dès, T1 dès, T2 dès], T3 en dessous.
// Fin de jeu : seuils plus serrés, car les notes y sont plus proches les unes des autres. Ils sont écrits aussi dans page/modele.html.
// Marge : un personnage ne change de rang que s'il passe la limite d'au moins MARGE point (la note est mesurée à ±1 point près).
// Boss : seuils larges, car un bon ou un mauvais héros y change beaucoup plus le résultat.
const SEUILS = { debut: [58, 53, 47, 42], fin: [57, 53, 48, 44], zone: [88, 75, 45, 20] }, MARGE = { debut: 1, fin: 0.5, zone: 2 };
for (const p of TOUS_SSR) for (const [phase, d] of [...PHASES.map(([x]) => [x, D[p.id][x]]), ...BOSS.map(({ id }) => ['zone', D[p.id].zone[id]])]) {
  const rg = (m) => { const i = SEUILS[phase].findIndex((x) => d.w >= x + m); return i === -1 ? SEUILS[phase].length : i; };
  d.t = d.t === undefined ? rg(0) : Math.min(Math.max(d.t, rg(-MARGE[phase])), rg(MARGE[phase]));
}
for (const id of ids) { delete D[id].rang; delete D[id].tier; } // ancien calcul (une seule tier list)
writeFileSync(path.join(PAGE, 'donnees.json'), '{\n' + ids.map((id) => `${JSON.stringify(id)}: ${JSON.stringify(D[id])}`).join(',\n') + '\n}\n');

// 5. Grandes images des fiches (720 px, JPEG) : seulement les nouvelles ou modifiées
const ICONES = path.join(SITE, 'icones'); // éléments et rôles
for (const d of [IMG, CARTES, ICONES]) mkdirSync(d, { recursive: true });
for (const f of readdirSync(path.join(racine, 'icones'))) copyFileSync(path.join(racine, 'icones', f), path.join(ICONES, f));
// Images en trop supprimées, sauf celles des unités invoquées en combat (Sire Bastien, le chevalier d'Aéline) ou transformées (Orsane en ourse, Drakaïa en dragon, postures de Kaelen, Jin en garde), qui ne sont pas dans la collection
const INVOQUES = ['bastien', 'bastien-ecuyer', 'bastien-paladin', 'orsane-ourse', 'drakaia-dragon', 'kaelen-offense', 'kaelen-defense', 'kaelen-soutien', 'jin-garde'];
for (const [d, ext] of [[IMG, '.jpg'], [CARTES, '.png']]) for (const f of readdirSync(d)) if (!ids.includes(path.basename(f, ext)) && !INVOQUES.includes(path.basename(f, ext))) rmSync(path.join(d, f));
// Héros à illustration nette : page/nettes.json retient l'empreinte de celle déjà reprise dans le guide. Seules les nouvelles et les remplacées sont refaites,
// quel que soit le PC : PHP et Windows ne donnent pas exactement les mêmes fichiers, tout refaire changerait à chaque fois des images identiques à l'œil.
const NETTES = path.join(SITE, 'jouer/moderne/heros'), WAMP = 'C:/wamp64/bin/php';
const PHP = (existsSync(WAMP) ? readdirSync(WAMP) : []).filter((d) => d.startsWith('php8')).sort().map((d) => path.join(WAMP, d, 'php.exe')).filter((f) => existsSync(f)).at(-1);
const vues = lire('nettes.json'), nettes = {};
for (const id of ids) { const f = path.join(NETTES, `${id}.webp`); if (existsSync(f)) nettes[id] = createHash('sha1').update(readFileSync(f)).digest('hex').slice(0, 10); }
const garder = (id, f) => nettes[id] && existsSync(f), retiree = (id) => vues[id] && !nettes[id]; // retirée : le héros reprend son image en pixels
const nouvelles = Object.keys(nettes).filter((id) => vues[id] !== nettes[id] || !existsSync(path.join(IMG, `${id}.jpg`)) || !existsSync(path.join(CARTES, `${id}.png`)));
for (const id of ids) { const v = path.join(CARTES, `${id}.png`); if (!garder(id, v)) copyFileSync(path.join(racine, 'images/cartes', `${id}.png`), v); }
const aFaire = ids.map((id) => [path.join(racine, 'illustrations', `${id}.png`), path.join(IMG, `${id}.jpg`), id]).filter(([a, b, id]) => !garder(id, b) && (!existsSync(b) || retiree(id) || statSync(a).mtimeMs > statSync(b).mtimeMs));
if (aFaire.length) execFileSync('powershell', ['-NoProfile', '-Command', `$ErrorActionPreference='Stop'; Add-Type -AssemblyName System.Drawing
$c=[Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object MimeType -eq 'image/jpeg'; $p=New-Object Drawing.Imaging.EncoderParameters 1; $p.Param[0]=New-Object Drawing.Imaging.EncoderParameter ([Drawing.Imaging.Encoder]::Quality),([long]86)
foreach($x in ($env:IMAGES | ConvertFrom-Json)){ $i=[Drawing.Image]::FromFile($x[0]); $b=New-Object Drawing.Bitmap 720,720; $g=[Drawing.Graphics]::FromImage($b); $g.InterpolationMode='HighQualityBicubic'; $g.DrawImage($i,0,0,720,720); $b.Save($x[1],$c,$p); $g.Dispose(); $b.Dispose(); $i.Dispose() }`], { env: { ...process.env, IMAGES: JSON.stringify(aFaire) }, stdio: ['ignore', 'ignore', 'inherit'] });

// Héros avec une illustration nette (jouer/moderne/heros/<id>.webp) : le guide et le jeu web la montrent aussi, en grand et en vignette.
// Le bot garde ses images en pixels (illustrations/ et images/cartes/ ne changent pas). Le WebP est lu par le PHP de WAMP, ou par Windows sur un PC sans WAMP.
const chemins = nouvelles.map((id) => [path.join(NETTES, `${id}.webp`), path.join(IMG, `${id}.jpg`), path.join(CARTES, `${id}.png`)]);
if (PHP) for (const c of chemins) execFileSync(PHP, [path.join(import.meta.dirname, 'nette.php'), ...c], { stdio: 'pipe' });
else if (chemins.length) execFileSync('powershell', ['-NoProfile', '-Command', `$ErrorActionPreference='Stop'; Add-Type -AssemblyName PresentationCore,WindowsBase
function Dessiner($image,$cote,$zone,$sortie,$codeur){ $v=New-Object Windows.Media.DrawingVisual; [Windows.Media.RenderOptions]::SetBitmapScalingMode($v,'HighQuality'); $c=$v.RenderOpen(); $c.DrawImage($image,$zone); $c.Close()
 $r=New-Object Windows.Media.Imaging.RenderTargetBitmap $cote,$cote,96,96,([Windows.Media.PixelFormats]::Pbgra32); $r.Render($v); $codeur.Frames.Add([Windows.Media.Imaging.BitmapFrame]::Create((New-Object Windows.Media.Imaging.FormatConvertedBitmap $r,([Windows.Media.PixelFormats]::Bgr24),$null,0))); $f=[IO.File]::Create($sortie); $codeur.Save($f); $f.Close() }
foreach($x in ($env:IMAGES | ConvertFrom-Json)){ $flux=[IO.File]::OpenRead($x[0]); $i=[Windows.Media.Imaging.BitmapDecoder]::Create($flux,'None','OnLoad').Frames[0]; $flux.Close()
 $jpg=New-Object Windows.Media.Imaging.JpegBitmapEncoder; $jpg.QualityLevel=86; Dessiner $i 720 (New-Object Windows.Rect 0,0,720,720) $x[1] $jpg
 $t=120/0.78; Dessiner $i 120 (New-Object Windows.Rect (-0.11*$t),(-0.14*$t),$t,$t) $x[2] (New-Object Windows.Media.Imaging.PngBitmapEncoder) }`], { env: { ...process.env, IMAGES: JSON.stringify(chemins) }, stdio: ['ignore', 'ignore', 'inherit'] });
if (nouvelles.length) console.log(`Images nettes ajoutées au guide : ${nouvelles.join(', ')}`);
writeFileSync(path.join(PAGE, 'nettes.json'), JSON.stringify(nettes, null, 1) + '\n');

// 6. La page
const PLUS = { // précisions du moteur (battle.js) absentes des textes du jeu : [capacité, passif]
  pyros: [null, 'Retire aussi ses malus en revenant'],
  aurel: [null, 'Déjà compté dans ses 170 % de dégâts critiques'],
};
// m : tier lists des SSR par mode (f : Entraînement, mesuré en fin de jeu, puis un boss par nom ; la note de début reste dans donnees.json, pour l'équilibrage), { w : note, t : rang } (voir noter et modele.html)
const court = ({ w, t }) => ({ w, t });
const L = PERSONNAGES.map((p) => ({ g: textes[p.id].apporte, ...(p.rarete === 'SSR' && { m: { f: court(D[p.id].fin), ...Object.fromEntries(BOSS.map(({ id }) => [id, court(D[p.id].zone[id])])) } }), j: textes[p.id].conseil, q: SOLITAIRES.has(p.id) ? [[[p.id], Math.round(D[p.id].fin.w)]] : [...D[p.id].ssr].sort((a, b) => b.w - a.w).concat(D[p.id].sans).map((e) => [e.t, Math.round(e.w)]), id: p.id, n: p.nom, r: p.rarete, e: p.element, o: p.role, k: p.touches, s: p.stats, b: p.basique, a: [p.active.nom, p.active.texte, PLUS[p.id]?.[0], p.active.texte5], p: [p.passive.nom, p.passive.texte, PLUS[p.id]?.[1], p.passive.texte3] }));
for (const d of L) if (!d.a[3] || !d.p[3] || (d.r === 'SSR' && !Object.values(d.m).every((x) => Number.isFinite(x?.w) && Number.isInteger(x?.t))) || d.q.length !== (SOLITAIRES.has(d.id) ? 1 : 3)) throw new Error(`Données incomplètes : ${d.id}`);
// Numéro de version des images : une image modifiée n'est pas reprise du cache du navigateur
for (const d of L) d.v = createHash('sha1').update(readFileSync(path.join(CARTES, `${d.id}.png`))).update(readFileSync(path.join(IMG, `${d.id}.jpg`))).digest('hex').slice(0, 6);
const n = (r) => L.filter((d) => d.r === r).length;
writeFileSync(path.join(SITE, 'index.html'), readFileSync(path.join(PAGE, 'modele.html'), 'utf8').replace('/*D*/', () => `const D=${JSON.stringify(L)},BO=${JSON.stringify(BOSS.map(({ id }) => ({ id, n: boss(id).nom.split(',')[0], e: boss(id).element })))};`).replaceAll('{T}', L.length).replaceAll('{SSR}', n('SSR')).replaceAll('{SR}', n('SR')).replaceAll('{R}', n('R')));
console.log(`Site prêt : ${L.length} personnages, ${aFaire.length} image(s) refaite(s), ${Math.round((Date.now() - t0) / 1000)} s.\nPour le voir : http://localhost/portfolio_espace/portfolio/projets/virtualgacha/\nPour le mettre en ligne : git add, commit et push du dossier portfolio/projets/virtualgacha`);
await import('./web.mjs'); // le jeu web suit les mêmes personnages
