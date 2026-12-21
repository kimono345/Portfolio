// Sons du jeu, fabriqués par le navigateur (aucun fichier) : bips de console 16 bits (ondes carrées) et souffles. Le choix du joueur est gardé.
const CLE = 'virtualgacha-son';
let ctx = null, sortie = null, actif = true;
try { actif = localStorage.getItem(CLE) !== '0'; } catch { /* stockage bloqué */ }

export const sonActif = () => actif;
export function reglerSon(v) { actif = v; try { localStorage.setItem(CLE, v ? '1' : '0'); } catch { /* stockage bloqué */ } }

function pret() {
  if (!actif) return false;
  if (!ctx) {
    const AC = window.AudioContext ?? window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    sortie = ctx.createGain(); sortie.gain.value = 0.28;
    // Léger écho
    const echo = ctx.createDelay(1), retour = ctx.createGain(), filtre = ctx.createBiquadFilter();
    echo.delayTime.value = 0.15; retour.gain.value = 0.22; filtre.frequency.value = 2400;
    sortie.connect(ctx.destination); sortie.connect(echo); echo.connect(filtre); filtre.connect(retour); retour.connect(echo); retour.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume();
  return true;
}
function note(f, { t = 0, d = 0.5, g = 0.3, type = 'sine', vers = f, attaque = 0.005 } = {}) {
  const o = ctx.createOscillator(), v = ctx.createGain(), a = ctx.currentTime + t;
  o.type = type; o.frequency.setValueAtTime(f, a); if (vers !== f) o.frequency.exponentialRampToValueAtTime(vers, a + d);
  v.gain.setValueAtTime(0.0001, a); v.gain.exponentialRampToValueAtTime(g, a + attaque); v.gain.exponentialRampToValueAtTime(0.0001, a + d);
  o.connect(v); v.connect(sortie); o.start(a); o.stop(a + d + 0.05);
}
/** Bip de console : onde carrée courte, doublée d'une note une octave plus haut. */
const cloche = (f, t = 0, g = 0.25, d = 1.1) => { note(f, { t, d: d * 0.55, g: g * 0.45, type: 'square' }); note(f * 2, { t: t + 0.03, d: d * 0.3, g: g * 0.25, type: 'triangle' }); };
function souffle({ t = 0, d = 0.2, g = 0.3, f = 3000, type = 'highpass' } = {}) {
  const n = ctx.createBufferSource(), b = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * d), ctx.sampleRate), x = b.getChannelData(0), fi = ctx.createBiquadFilter(), v = ctx.createGain();
  for (let i = 0; i < x.length; i++) x[i] = (Math.random() * 2 - 1) * (1 - i / x.length) ** 2;
  n.buffer = b; fi.type = type; fi.frequency.value = f; v.gain.value = g;
  n.connect(fi); fi.connect(v); v.connect(sortie); n.start(ctx.currentTime + t);
}
/** Accord joué en arpège rapide, comme sur une console qui n'a que quelques voix. */
const orgue = (l, t, d, g = 0.07) => l.forEach((f, i) => { note(f, { t: t + i * 0.05, d, g, type: 'triangle', attaque: 0.02 }); note(f * 2, { t: t + i * 0.05, d: d * 0.6, g: g * 0.35, type: 'square', attaque: 0.02 }); });

const SONS = {
  clic: () => cloche(1320, 0, 0.07, 0.18),
  entrer: () => { orgue([146.8, 220, 293.7], 0, 2.2); cloche(587.3, 0.1); cloche(880, 0.28); },
  portail: () => { note(70, { d: 1.6, g: 0.4, vers: 210 }); for (let i = 0; i < 9; i++) cloche(440 * 1.122 ** i, 0.15 * i, 0.08, 0.5); },
  R: () => cloche(660, 0, 0.14, 0.5),
  SR: () => { cloche(784, 0, 0.2); cloche(1174.7, 0.09, 0.16); },
  SSR: () => { souffle({ d: 0.5, g: 0.16, f: 5000 }); orgue([146.8, 220, 293.7, 370], 0, 3, 0.09); [587.3, 740, 880, 1174.7].forEach((f, i) => cloche(f, 0.16 + i * 0.12, 0.24, 1.8)); },
  palierR: () => cloche(392, 0, 0.1, 0.35),
  palierSR: () => { note(130, { d: 0.5, g: 0.2, vers: 330, type: 'triangle', attaque: 0.1 }); cloche(587.3, 0, 0.16, 0.5); cloche(784, 0.1, 0.12, 0.5); },
  palierSSR: () => { note(90, { d: 0.9, g: 0.34, vers: 520, type: 'triangle', attaque: 0.15 }); [784, 988, 1174.7, 1568].forEach((f, i) => cloche(f, i * 0.13, 0.17, 0.6)); },
  coup: () => { note(170, { d: 0.16, g: 0.5, vers: 55 }); souffle({ d: 0.08, g: 0.2, f: 1400, type: 'bandpass' }); },
  crit: () => { note(240, { d: 0.26, g: 0.6, vers: 45 }); souffle({ d: 0.16, g: 0.35, f: 2600 }); cloche(1568, 0.02, 0.12, 0.4); },
  soin: () => { cloche(880, 0, 0.1, 0.6); cloche(1318.5, 0.08, 0.1, 0.6); },
  ultime: () => { orgue([130.8, 196, 261.6], 0, 1.4, 0.1); note(60, { d: 1.1, g: 0.4, vers: 240 }); },
  lame: () => souffle({ d: 0.32, g: 0.2, f: 900, type: 'bandpass' }),
  tir: () => { note(420, { d: 0.22, g: 0.12, vers: 1100 }); souffle({ d: 0.2, g: 0.12, f: 2200, type: 'bandpass' }); },
  charge: () => { note(140, { d: 0.6, g: 0.18, vers: 560, type: 'triangle', attaque: 0.2 }); [587.3, 740, 880].forEach((f, i) => cloche(f, 0.1 + i * 0.11, 0.07, 0.5)); },
  tranche: () => { souffle({ d: 0.3, g: 0.4, f: 5200 }); cloche(2093, 0, 0.16, 0.7); note(300, { d: 0.25, g: 0.3, vers: 50 }); },
  feu: () => { souffle({ d: 0.5, g: 0.34, f: 520, type: 'lowpass' }); note(95, { d: 0.35, g: 0.2, vers: 50 }); },
  eau: () => { souffle({ d: 0.3, g: 0.12, f: 5000 }); [1975, 2637, 3136].forEach((f, i) => cloche(f, i * 0.04, 0.05, 0.25)); },
  nature: () => { for (let i = 0; i < 3; i++) souffle({ t: i * 0.06, d: 0.14, g: 0.16, f: 1800 + i * 600, type: 'bandpass' }); },
  lumiere: () => { [1174.7, 1480, 1760].forEach((f, i) => cloche(f, i * 0.03, 0.08, 0.6)); },
  ombre: () => { note(120, { d: 0.5, g: 0.28, vers: 38, type: 'triangle' }); souffle({ d: 0.35, g: 0.18, f: 350, type: 'lowpass' }); },
  glas: () => { note(98, { d: 2, g: 0.5, type: 'triangle' }); cloche(196, 0, 0.3, 2.2); cloche(466, 0.01, 0.12, 1.6); },
  pierre: () => { note(80, { d: 0.5, g: 0.6, vers: 30 }); souffle({ d: 0.45, g: 0.4, f: 420, type: 'lowpass' }); },
  bris: () => { souffle({ d: 0.45, g: 0.4, f: 4200 }); for (let i = 0; i < 7; i++) cloche(1800 + Math.random() * 2600, 0.03 + Math.random() * 0.35, 0.07, 0.25); },
  niveau: () => [523.3, 659.3, 784].forEach((f, i) => cloche(f, i * 0.07, 0.18, 0.7)),
  gain: () => [1046.5, 1318.5, 1568, 2093].forEach((f, i) => cloche(f, i * 0.06, 0.13, 0.5)),
  etoile: () => { note(1174.7, { d: 0.5, g: 0.2, type: 'square' }); cloche(1760, 0.05, 0.2, 0.7); souffle({ d: 0.12, g: 0.14, f: 5000 }); },
  victoire: () => { orgue([146.8, 220, 293.7, 370], 0, 2.6, 0.09); [587.3, 740, 880, 1174.7].forEach((f, i) => cloche(f, i * 0.15, 0.22, 1.4)); },
  defaite: () => { orgue([110, 164.8, 220, 261.6], 0, 2.4, 0.09); cloche(220, 0, 0.3, 2); },
};
export function son(nom) { try { if (pret()) SONS[nom]?.(); } catch { /* le jeu continue sans son */ } }
