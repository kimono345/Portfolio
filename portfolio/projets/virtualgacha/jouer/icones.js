// Logos de la barre du bas : formes simples sur une grille de 16 × 16, une seule couleur en trois nuances et un contour noir.
export const COTE = 16;
const NOIR = '#05070f', CLAIR = '#b8f6ff', VIF = '#46e6ff', SOMBRE = '#1f7fb4';
/** Chaque lettre est une couleur. Les lignes de 8 colonnes sont recopiées en miroir à droite. */
const DESSINS = {
  accueil: [{ a: VIF, b: SOMBRE, c: CLAIR }, ['', '.......a', '......aa', '.....aaa', '....aaaa', '...aaaaa', '..aaaaaa', '.aaaaaaa', '...bbbbb', '...bbbbb', '...bbbcc', '...bbbcc', '...bbbcc', '...bbbcc']],
  invocation: [{ a: CLAIR, b: VIF, c: SOMBRE }, ['', '', '.......a', '......aa', '.....aab', '....aabb', '...aabbb', '...abbbb', '...bbbbc', '...bbbcc', '....bbcc', '.....bcc', '......cc', '.......c']],
  collection: [{ a: VIF, b: SOMBRE, c: CLAIR }, ['', '...aaaaa', '...abbbb', '...abbbb', '...abbbb', '...abbbc', '...abbcc', '...abccc', '...abccc', '...abbcc', '...abbbc', '...abbbb', '...abbbb', '...abbbb', '...aaaaa']],
  equipe: [{ a: VIF, b: VIF, c: SOMBRE }, ['', '', '', '......aa', '.....aaa', '.....aaa', '.....aaa', '......aa', '', '.....bbb', '....bbbb', '....bbbb', '....bbbb', '....bbbb'], ['', '', '', '', '..cc', '..ccc', '..ccc', '..cc', '', '..ccc', '.cccc', '.cccc', '.cccc']],
  combats: [{ a: VIF, b: VIF, c: SOMBRE }, null],
};
/** Tableau de COTE × COTE couleurs, null pour un pixel vide. */
export function pixels(nom) {
  const g = Array(COTE * COTE).fill(null), [teintes, lignes, derriere] = DESSINS[nom];
  const poser = (f) => {
    const n = Array.from({ length: COTE * COTE }, (_, i) => f(i % COTE, Math.floor(i / COTE)));
    n.forEach((c, i) => { const x = i % COTE; if (c) g[i] = c; else if (n[i - COTE] || n[i + COTE] || (x && n[i - 1]) || (x < COTE - 1 && n[i + 1])) g[i] = NOIR; });
  };
  for (const l of [derriere, lignes]) if (l) poser((x, y) => teintes[l[y]?.[Math.min(x, COTE - 1 - x)]] ?? null);
  // Deux épées croisées : la lame, la garde et le manche
  if (!lignes) for (const [sens, lame] of [[1, teintes.a], [-1, teintes.b]]) poser((x, y) => {
    const u = sens > 0 ? x : COTE - 1 - x, long = u + COTE - 1 - y, l = Math.abs(u - (COTE - 1 - y));
    if (u < 1 || u > 14 || y < 1 || y > 14) return null;
    if (long >= 10 && l <= 1) return lame;
    return (long >= 8 && long <= 9 && l <= 4) || (long < 8 && l <= 1) ? teintes.c : null;
  });
  return g;
}
/** Met les logos dans la barre du bas. */
export function logos(barre) {
  for (const a of barre.querySelectorAll('a')) {
    const t = document.createElement('canvas'); t.width = t.height = COTE; t.setAttribute('aria-hidden', 'true');
    const d = t.getContext('2d');
    pixels(a.hash.slice(1)).forEach((c, i) => { if (c) { d.fillStyle = c; d.fillRect(i % COTE, Math.floor(i / COTE), 1, 1); } });
    a.querySelector('svg')?.replaceWith(t);
  }
}
