<?php
// Image nette d'un héros (jouer/moderne/heros/<id>.webp) pour le guide et le jeu : grande image 720 px (JPEG) et vignette 120 px (PNG).
// php nette.php <source.webp> <grande.jpg> <vignette.png>
[, $src, $jpg, $png] = $argv;
$s = imagecreatefromwebp($src) or exit(1);
$w = imagesx($s); $h = imagesy($s);
$g = imagecreatetruecolor(720, 720); imagecopyresampled($g, $s, 0, 0, 0, 0, 720, 720, $w, $h); imagejpeg($g, $jpg, 86);
// Vignette : même cadrage que les vignettes en pixels (images/cartes), le haut du corps au centre
$v = imagecreatetruecolor(120, 120); imagecopyresampled($v, $s, 0, 0, (int)(0.11 * $w), (int)(0.14 * $h), 120, 120, (int)(0.78 * $w), (int)(0.78 * $h)); imagepng($v, $png);
