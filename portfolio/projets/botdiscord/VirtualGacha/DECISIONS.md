# VirtualGacha – décisions prises après relecture du cahier des charges

Complète le PDF « Cahier des charges – Bot Discord Gacha ». En cas de conflit, ce fichier l'emporte.

## Invocation
| Rareté | Total | Personnage classique (Feu, Eau, Nature) | Lumière ou Ombre |
|---|---|---|---|
| R | 90 % | 67,5 % | 22,5 % |
| SR | 9 % | 6,75 % | 2,25 % |
| SSR | 1 % | 0,75 % | 0,25 % |

- Dans chaque rareté, 75 % des chances vont aux personnages classiques et 25 % à Lumière / Ombre.
- Pity : SSR garanti au bout de 80 invocations sans SSR (inchangé). Invocation x10 : au moins un SR.
- Doublon d'un personnage déjà à 5 étoiles : des Cristaux selon la rareté (R 10, SR 40, SSR 200).

## Économie (environ 500 Cristaux par jour pour un joueur régulier)
| Source | Cristaux par jour |
|---|---|
| /daily (+10 par jour de série, jusqu'à +50) | 150 à 200 |
| 3 quêtes journalières (50 chacune) | 150 |
| Tour (paliers tous les 5 étages, 1re fois) | ~100 en moyenne |
| Duels (3 récompensés par jour : 30 gagnés, 10 perdus) | 30 à 90 |
- Début : /start offre une invocation x10. Les 7 premiers jours, un bonus de connexion double le /daily.

## Combat
- Énergie : jauge de 100, +25 par action, +10 par coup reçu. Capacité active quand la jauge est pleine.
- Taux de crit propre à chaque personnage, augmentable par passifs et capacités.
- Pas de limite de tours. Pour éviter les combats sans fin (deux équipes qui se soignent),
  les dégâts augmentent à partir du tour 15. Sécurité technique : arrêt au tour 100.

## Duels
- Asynchrones : /defi @joueur attaque l'équipe enregistrée de l'autre joueur, sans qu'il ait à accepter.
  Il reçoit le résultat. Récompenses limitées à 3 duels par jour.

## Tour
- Difficulté croissante. Or à chaque étage, Cristaux aux paliers (tous les 5 étages) la première fois.
- Bloqué : on peut refaire l'étage actuel en boucle pour gagner son Or (5 tentatives par jour).

## Technique
- node:sqlite (Node 24) au lieu de better-sqlite3 / Prisma.
- Pas de node-cron : les remises à zéro (daily, tentatives, quêtes) se calculent à la demande par date.
- Tables en plus : quêtes journalières, dates de remise à zéro, niveau de compte.

## Progression (v0.3)
- Niveaux achetés avec de l'Or : +3 % de PV / ATK / DEF par niveau (au lieu de +5 %, pour que la rareté compte encore).
- Niveau maximum selon les étoiles : 1★ 10, 2★ 15, 3★ 20, 4★ 25, 5★ 30.
- Coût du niveau n vers n+1 : 50 × n Or, ×1 (R), ×1,5 (SR), ×2 (SSR). R niveau 30 : 21 750 Or ; SSR : 43 500.
- 3★ : passif renforcé. 5★ : capacité active renforcée (textes dans personnages.js, valeurs dans battle.js).
- Commandes : /perso (fiche + boutons +1, +5, Max), /ameliorer (raccourci), menu « Voir la fiche » dans /collection.

## Tour (v0.4)
- /tour : étage actuel (record + 1), aperçu de l'équipe ennemie, boutons Combattre, Refaire l'étage record (farm), Classement.
- 10 victoires récompensées par jour ; les défaites ne comptent pas et sont illimitées.
- Or à chaque victoire : 200 + 20 × étage. Cristaux la première fois : 50 tous les 5 étages, 150 aux boss (tous les 10).
- Étages fixes (équipe tirée à partir du numéro d'étage). Ennemis : +1★ tous les 10 étages, niveau = étage
  (dans la limite des étoiles), plus de SR / SSR en montant, boss avec au moins un SSR et +10 %.
  Étages 1 à 5 adoucis ; au-delà du 40e, +5 % par étage.
- Calibrage : équipe de départ → étage 5 à 9 ; niv. 10 → ~11 ; niv. 20 → ~30 ; 5★ niv. 30 → ~39.

## v1.0
- Quêtes journalières : 3 par jour tirées parmi 7 (/daily, invocation, amélioration, 3 victoires de Tour, 2 duels,
  entraînement Difficile gagné, 30 000 dégâts). 50 Cristaux chacune, 500 Or quand les 3 sont faites. Versement
  automatique + message éphémère. /quetes pour la progression.
- /profil [@joueur] et /classement (même liste que le bouton de la Tour). Pas de « niveau de compte ».
- 35 personnages (15 R, 12 SR, 8 SSR). Nouvelles mécaniques : étourdissement, résurrection, purge des malus,
  soins reçus réduits, baisse de DEF, bonus de crit, PV max. Simulation (30 000 combats, 1★ et 5★) :
  SSR 59 à 77 %, SR 41 à 65 %, R 34 à 45 %.
- Portraits pixel art générés par script (npm run portraits → images/<id>.png), affichés en vignette
  sur la fiche, l'invocation et le profil.
- /equipe : le menu (25 choix maximum) garde toujours l'équipe actuelle, puis les plus puissants.

## Illustrations (scripts/portraits.mjs, `npm run portraits [ids…]`)
- Style « chibi » en pied (grosse tête, petit corps) : silhouette, arme et coiffe propres à chaque personnage.
  Dessin dans un repère modèle (pieds en (0, 0)) agrandi d'un facteur k : même description pour tous les formats.
- R / SR : 42×42 agrandi ×7 (294 px), GIF de respiration en 4 images (+ clignement). R : fond simple, cadre bleu.
  SR : halo de l'élément, motif, liseré de lumière, cadre serti.
- SSR : 64×64 agrandi ×5 (320 px), personnage ×1,5 plus détaillé, GIF 16 images : rayons, particules, effets
  propres (flammes, ailes, orbes, runes…), cadre doré à gemmes avec un éclat qui en fait le tour.
- Rendu : rampes à teinte décalée (bornée), rampe de peau douce, traits intérieurs là où une pièce en recouvre
  une autre, contour sombre, ombre au sol.
- Ajouter un SSR : une entrée dans DESSINS (peau, cheveux, yeux, coiffure, frange, tenue, couleurs c1/c2, arme,
  tete[], cape, ailes…), au besoin une arme ou un accessoire de plus, puis `npm run portraits <id>`.
  Aperçu hors du bot : `PORTRAITS_DIR=<dossier> npm run portraits <id>`.
- Moteur de dessin dans src/jeu/dessin.js (le script ne fait qu'écrire les fichiers).
- Invocation x10 : l'écran final est une planche de 10 cartes (src/jeu/planche.js), GIF généré à la volée
  (8 images, ×3, ~300 Ko) pendant l'animation : personnage qui respire, cadre de rareté, élément, étoiles,
  bandeau NEW / UP / MAX, SSR qui scintillent. Sprites mis en cache par personnage. En cas d'erreur : ancien affichage.
