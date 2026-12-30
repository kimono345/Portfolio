<?php
// Détoure une image d'attaque faite par Gemini (fond uni magenta ou vert) : fond et liseré retirés, cadre au plus près,
// grille de 4 px ramenée à 1 px. Lancer : php scripts/detourer.php original.png ../../virtualgacha/jouer/attaques/<nom>.png [fort] [net], puis npm run web.
// net : image en style net (pas de pixels) : grille ramenée à 1/2 au lieu de 1/4, pour garder ses détails.
// PHP de WAMP : /c/wamp64/bin/php/php8.3.14/php (GD requis).
[$_, $src, $dst] = $argv; $fort = in_array('fort', $argv, true); $q = in_array('net', $argv, true) ? 2 : 4; // fort : retire aussi la lueur teintée par le fond (ex. glaive doré sur magenta)
$s = imagecreatefromstring(file_get_contents($src)); $W = imagesx($s); $H = imagesy($s);
$px = function ($x, $y) use ($s) { $c = imagecolorat($s, $x, $y); return [($c >> 16) & 255, ($c >> 8) & 255, $c & 255]; };
// Couleur du fond : moyenne des 4 coins
$k = [0, 0, 0]; foreach ([[4, 4], [$W - 5, 4], [4, $H - 5], [$W - 5, $H - 5]] as [$x, $y]) { $c = $px($x, $y); for ($i = 0; $i < 3; $i++) $k[$i] += $c[$i] / 4; }
$vert = $k[1] > $k[0] && $k[1] > $k[2];
// Teinte du fond : magenta = R et B bien au-dessus de G ; vert = G bien au-dessus de R et B
$teinte = fn($c) => $vert ? $c[1] - max($c[0], $c[2]) : min($c[0], $c[2]) - $c[1];
$fond = fn($c) => sqrt(($c[0] - $k[0]) ** 2 + ($c[1] - $k[1]) ** 2 + ($c[2] - $k[2]) ** 2) < 110 || $teinte($c) > ($fort ? 40 : 95);
// Grille ramenée à 1/4 (1/2 en net) : la case prend la couleur de son centre
$G = intdiv($W, $q); $g = []; $a = [];
for ($y = 0; $y < $G; $y++) for ($x = 0; $x < $G; $x++) { $c = $px($x * $q + intdiv($q, 2), $y * $q + intdiv($q, 2)); $g[$y][$x] = $c; $a[$y][$x] = !$fond($c); }
// Liseré : les cases du bord encore teintées par le fond partent (3 passes)
for ($p = 0; $p < 3; $p++) { $o = $a; for ($y = 0; $y < $G; $y++) for ($x = 0; $x < $G; $x++) if ($a[$y][$x]) {
  $bord = false; foreach ([[1, 0], [-1, 0], [0, 1], [0, -1]] as [$i, $j]) if (!($a[$y + $j][$x + $i] ?? false)) $bord = true;
  if ($bord && $teinte($g[$y][$x]) > 30) $o[$y][$x] = false; } $a = $o; }
// Cases isolées (poussière) retirées
for ($y = 0; $y < $G; $y++) for ($x = 0; $x < $G; $x++) if ($a[$y][$x]) { $n = 0; for ($j = -1; $j <= 1; $j++) for ($i = -1; $i <= 1; $i++) if (($i || $j) && ($a[$y + $j][$x + $i] ?? false)) $n++; if ($n < 2) $a[$y][$x] = false; }
// Cadre au plus près
$x0 = $G; $y0 = $G; $x1 = 0; $y1 = 0;
for ($y = 0; $y < $G; $y++) for ($x = 0; $x < $G; $x++) if ($a[$y][$x]) { $x0 = min($x0, $x); $y0 = min($y0, $y); $x1 = max($x1, $x); $y1 = max($y1, $y); }
$l = $x1 - $x0 + 1; $h = $y1 - $y0 + 1;
$o = imagecreatetruecolor($l, $h); imagealphablending($o, false); imagesavealpha($o, true);
$vide = imagecolorallocatealpha($o, 0, 0, 0, 127); imagefill($o, 0, 0, $vide);
for ($y = 0; $y < $h; $y++) for ($x = 0; $x < $l; $x++) if ($a[$y + $y0][$x + $x0]) { $c = $g[$y + $y0][$x + $x0];
  imagesetpixel($o, $x, $y, imagecolorallocate($o, ...$c)); }
imagepng($o, $dst, 9);
printf("%s : fond %s, %d x %d\n", basename($dst), $vert ? 'vert' : 'magenta', $l, $h);
