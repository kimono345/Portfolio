// Sons du jeu : fichiers de sons/*.wav (auteurs et licences : sons/CREDITS.txt, à garder). Le choix du joueur est gardé.
const CLE = 'virtualgacha-son', V = 2; // V : à augmenter quand un fichier de sons/ change
let ctx = null, sortie = null, actif = true;
try { actif = localStorage.getItem(CLE) !== '0'; } catch { /* stockage bloqué */ }

export const sonActif = () => actif;
export function reglerSon(v) { actif = v; try { localStorage.setItem(CLE, v ? '1' : '0'); } catch { /* stockage bloqué */ } }

// nom → [fichiers (un au hasard, jamais deux fois le même de suite), variation de hauteur]. Rangés du plus au moins urgent à charger.
const vars = (n, k = 2) => Array.from({ length: k }, (_, i) => `${n}-${i + 1}`);
const SONS = {
  clic: [['clic'], 0.04], entrer: [['entrer']], gain: [vars('gain'), 0.05], niveau: [['niveau']],
  coup: [vars('coup', 4), 0.06], crit: [vars('crit'), 0.05], lame: [vars('lame', 3), 0.05], tir: [vars('tir'), 0.05], soin: [['soin'], 0.03],
  feu: [vars('feu'), 0.05], eau: [vars('eau'), 0.05], nature: [vars('nature'), 0.06], lumiere: [['lumiere'], 0.03], ombre: [vars('ombre'), 0.05],
  charge: [['charge']], ultime: [['ultime']], tranche: [['tranche'], 0.03], pierre: [['pierre'], 0.05], bris: [['bris'], 0.05], glas: [['glas']],
  portail: [['portail']], paquet: [['paquet'], 0.03], dechire: [['dechire'], 0.04], donne: [['donne']], palierR: [['palierr']], palierSR: [['paliersr']], palierSSR: [['palierssr']], R: [['r'], 0.02], SR: [['sr']], SSR: [['ssr']],
  etoile: [['etoile']], victoire: [['victoire']], defaite: [['defaite']],
};
const octets = new Map(), prets = new Map(), dernier = {}, quand = {};
const fichier = (f) => { if (!octets.has(f)) octets.set(f, fetch(new URL(`./sons/${f}.wav?v=${V}`, import.meta.url)).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(r.status))).catch((e) => { octets.delete(f); throw e; })); return octets.get(f); };
/** Son décodé, gardé en mémoire. La copie évite de vider les octets si le décodage est relancé. */
const decoder = (f) => { if (!prets.has(f)) prets.set(f, fichier(f).then((b) => ctx.decodeAudioData(b.slice(0))).catch((e) => { prets.delete(f); throw e; })); return prets.get(f); };

// Les deux premiers sons sont téléchargés dès l'arrivée ; le reste au premier geste, quand le navigateur autorise le son.
if (actif) for (const f of ['clic', 'entrer']) fichier(f).catch(() => {});

function pret() {
  if (!actif) return false;
  if (!ctx) {
    const AC = window.AudioContext ?? window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    // Limiteur : plusieurs coups en même temps ne saturent pas
    const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -10; lim.ratio.value = 8; lim.attack.value = 0.002; lim.release.value = 0.12;
    sortie = ctx.createGain(); sortie.gain.value = 0.7; sortie.connect(lim); lim.connect(ctx.destination);
    (async () => { for (const [l] of Object.values(SONS)) await Promise.all(l.map((f) => decoder(f).catch(() => {}))); })();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return true;
}
export function son(nom) {
  try {
    if (!pret() || !SONS[nom]) return;
    const t = performance.now(), [l, ecart = 0] = SONS[nom];
    if (t - (quand[nom] ?? -1e9) < 45) return; // le même son lancé deux fois en même temps ne s'entend qu'une fois
    quand[nom] = t;
    const choix = l.length > 1 ? l.filter((f) => f !== dernier[nom]) : l, f = dernier[nom] = choix[Math.floor(Math.random() * choix.length)];
    decoder(f).then((b) => {
      if (!actif || performance.now() - t > 400) return; // arrivé trop tard : il ne correspondrait plus à l'image
      const s = ctx.createBufferSource(); s.buffer = b; s.playbackRate.value = 1 + (Math.random() * 2 - 1) * ecart; s.connect(sortie); s.start();
    }).catch(() => { /* le jeu continue sans son */ });
  } catch { /* le jeu continue sans son */ }
}
