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
  2 entraînements gagnés, 30 000 dégâts). 50 Cristaux chacune, 500 Or quand les 3 sont faites. Versement
  automatique + message éphémère. /quetes pour la progression.
- /profil [@joueur] et /classement (même liste que le bouton de la Tour). Pas de « niveau de compte ».
- 35 personnages (15 R, 12 SR, 8 SSR). Nouvelles mécaniques : étourdissement, résurrection, purge des malus,
  soins reçus réduits, baisse de DEF, bonus de crit, PV max. Simulation (30 000 combats, 1★ et 5★) :
  SSR 59 à 77 %, SR 41 à 65 %, R 34 à 45 %.
- Portraits pixel art animés générés par script (npm run portraits → images/<id>.gif, plus de PNG), affichés en vignette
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

## SSR, vague 1 (39 personnages : 15 R, 12 SR, 12 SSR)
- Ligne du roster : plus de R, des SR de temps en temps, surtout des SSR (2 à 4 par mise à jour).
- Kaïra (Lumière, guerrier) : perce-armure (frapper(..., { perce })) et dégâts critiques en plus sur cible > 70 % PV.
- Morvaine (Ombre, support) : -ATK de zone et vol d'énergie partagé aux alliés ; +dégâts de l'équipe sur cibles affaiblies.
- Elwyn (Nature, soigneur) : soin de zone + retire un malus ; le surplus de soin devient un bouclier plafonné (2 tours).
- Ashkar (Feu, mage) : souffle de zone avec bonus sur les cibles déjà brûlées ; +énergie à chaque brûlure ennemie.
- Simulation (40 000 combats, 1★ et 5★) : 58 à 73 % de victoires, dans la fourchette des autres SSR.
- Correctif : plusBlesse renvoie null quand plus aucun allié n'est debout (plantage possible avec un renvoi de dégâts).
- Pity douce : dès la 50e invocation sans SSR la chance monte linéairement jusqu'à 100 % à la 80e (≈ 43 invocations par SSR).

## Étoiles = rareté, éveil = « +N »

- Des joueurs lisaient les étoiles comme une rareté (« pourquoi ma SSR n'a qu'une étoile ? »). Les étoiles
  montrent maintenant la rareté, comme dans les autres gachas : R ★★★, SR ★★★★, SSR ★★★★★.
- L'éveil (colonne stars, 1 à 5, +1 par doublon) s'affiche « éveil +0 » à « éveil +4 » (+5 depuis, voir plus bas). Bonus : passif renforcé
  à l'éveil +2, capacité active à l'éveil +4. Seul l'affichage change, pas les règles.
- Carte du x10 : étoiles de rareté en bas de l'image ; en haut à droite, pastille NEW (nouveau) ou « +N » violette (éveil).

## Combat manuel et arène en image (étape 1 : /entrainement)
- Rien n'est automatique : à chaque action d'un de ses personnages, le joueur choisit quoi faire (attaque, capacité,
  soin pour les soigneurs, défense) et sur qui. Voir aussi « Auto et Fin » plus bas.
- Arène (src/jeu/arene.js) : ennemis en haut, joueur en bas, chaque camp sur une seule ligne. Les boutons suivent
  l'ordre des cartes de gauche à droite.
- Se défendre et soigner un allié ont été retirés depuis (voir « Attaques de base propres à chaque SSR »).
- battle.js : derouler() est un générateur qui s'arrête à chaque choix ; combat() le déroule d'un coup (mode auto).
- src/jeu/partie.js : une partie = équipes + seed + liste des choix, enregistrée dans live_battles à chaque clic.
  Après un redémarrage elle est rejouée jusqu'au dernier choix. Un seul combat en cours par joueur.
- battles.teams garde les choix en 3e élément, pour que le journal rejoue exactement le combat manuel.
- Suite prévue : étape 2, boss de la Tour en manuel (attaques annoncées) ; étape 3, boss commun au serveur.

## Taille des messages
- Discord refuse un message trop lourd (erreur 40005). /equipe avait 4 menus de 25 personnages : refusé avec une grosse
  collection. Maintenant 4 boutons de place + un seul menu. Règle : un seul gros menu par écran.
- /equipe en image (src/jeu/image-equipe.js) : cartes du x10 + panneau de stats, dans l'ordre
  des boutons, place choisie entourée d'or. Sans image : ancien affichage en texte.

## Animation des combats manuels
- battle.js garde un « film » en mode manuel : une scène par action (qui, type, dégâts et soins, état après l'action).
- src/jeu/animation.js en tire un GIF de ce qui s'est passé depuis le dernier choix : élan (tank, guerrier) ou projectile
  (autres rôles), impact, chiffres, barres de vie, nom de la capacité en bandeau. 8 scènes au plus.
- Discord relance les GIF en boucle, même ceux prévus pour une seule lecture : une fois l'animation vue, le message est
  modifié avec une image fixe (sauf si le joueur a déjà continué). Le résultat est toujours en image fixe ; si le joueur
  termine le combat à la main, son dernier coup est d'abord animé. Les boutons marchent sans attendre la fin.
- gifDifferences (dessin.js) n'écrit que les pixels qui changent : ~0,2 s de calcul et ~260 Ko. En cas d'erreur : image fixe.

## Auto et Fin
- Auto : le bot joue à la place du joueur et le combat se déroule à l'écran, par morceaux d'environ 8 actions (un GIF, on
  attend sa durée, puis le message est modifié avec la suite). Choix 'ia' du moteur, un par action. Environ 1 min 15 par combat.
- « Reprendre la main » arrête l'auto ; « Fin » saute au résultat (choix 'auto' du moteur). Même combat dans les deux cas.
- Pendant l'auto, pas de journal en texte : il dévoilerait la suite de l'animation.
- Bot redémarré ou message supprimé pendant l'auto : le combat reste en pause, les boutons ou /entrainement le reprennent.

## Combats plus courts et vitesse x2
- Les combats joués à la main étaient trop longs (41 actions du joueur, 1 min 30 en auto). REGLES_RAPIDES (battle.js), seulement
  pour /entrainement : dégâts ×1,75, énergie 38 par action et 15 par coup reçu. Résultat : environ 24 actions, 5 capacités.
- Victoires en auto, avant → après : Facile 97 → 93 %, Normal 74 → 69 %, Difficile 50 → 50 %. Tour et duels : inchangés.
- Les règles sont enregistrées avec la partie (live_battles) et le combat (4e élément de battles.teams) : changer ces valeurs
  ne casse ni les combats en cours ni les anciens journaux.
- Auto : bouton Vitesse x2 / x1. La suite du morceau en cours repart à la nouvelle vitesse ; le choix est gardé d'un combat à
  l'autre jusqu'au redémarrage du bot. Environ 35 s en x1, 20 s en x2.

## SSR qui dominent : niveaux fixes, jauge à 50, ultime en cinématique
- /entrainement ne s'adapte plus au joueur (ça effaçait tout progrès). Facile : 4 R niv. 1 ; Normal : 3 R + 1 SR niv. 10 ;
  Difficile : 1 R + 2 SR + 1 SSR niv. 20 (éveil +0). En auto, équipe R/SR niv. 5 éveil +1 contre Normal : 65 % de victoires,
  94 % avec un SSR à la place d'un R. Quête « Difficile gagné » → « 2 entraînements gagnés » (impossible pour un débutant sinon).
- Tous les combats (Tour, duels, entraînement) commencent avec 50 d'énergie (REGLES_COMMUNES), enregistré avec chaque combat
  (4e élément de battles.teams) : les anciens journaux, sans règles, se relisent avec 0. Étage atteint dans la Tour avant → après :
  niv. 1 : 7 → 7, niv. 10 : 11 → 11, niv. 20 : 25 → 21, niv. 30 : 39 → 39.
- Ultime d'un SSR (animation.js, ultime) : la carte s'envole au centre, l'illustration en sort en gros plan avec le nom de la
  capacité, puis la carte retombe et le terrain explose selon l'élément (flammes, vague, ronces, lumière, gouffre) ; le sol reste
  fissuré un instant. Gros plans : images/plans/<id>.png (npm run illustrations ; cadrage « plan » dans cadrage.json).
  Sans gros plan : bandeau simple, comme les R et SR.

## Transitions entre deux images de combat
- Essayé puis retiré à la demande : un éclair coloré au début de chaque GIF, pour cacher les PV d'avant que Discord peut remontrer
  un instant quand le message change. Le GIF commence maintenant directement sur l'arène.
- Un rideau « TOUR n » entre les morceaux a été essayé puis retiré : il restait fermé pendant la création et l'envoi du GIF suivant
  (environ 2,5 s de noir). À la place, le morceau finit sur l'arène à jour, et la suite est préparée pendant qu'il se joue :
  preparerAuto avance une copie du combat, l'envoi part en avance selon la durée du dernier envoi, et adopter fait avancer la vraie
  partie une fois la suite à l'écran. Temps mort mesuré avec un envoi simulé à 1,2 s par Mo : environ 0,5 s.
- Clic pendant un envoi : on attend qu'il arrive avant de répondre (p.envoi), sinon il écraserait le nouvel écran.

## Une seule ligne, Ignara et Valka
- Plus de première et seconde ligne : tout le monde peut être visé. Les guerriers visent l'ennemi qui a le moins de PV,
  les autres un ennemi au hasard. Seule la provocation protège l'équipe. Les places ne servent qu'à l'affichage.
- Textes adaptés : Ombrelin frappe l'ennemi le plus faible, Kael ignore la provocation, Grondhal protège tous ses alliés (-6 %).
- Ignara : 120 → 80 % ATK (éveil +4 : 150 → 100 %), alliés Feu +15 → +10 % (éveil +2 : +22 → +15 %).
- Valka : 100 → 160 % ATK par coup.
- Suite : les classes ci-dessous ont remplacé les anciens rôles et corrigé la faiblesse des mages.

## Classes : DPS, Debuffer, Controller, Support, Healer
- Remplacent guerrier, mage, tank, soigneur et support (inspiré d'Etheria). Équipe type : 1 DPS, 1 debuffer, 1 controller ou support, 1 healer.
- Chaque personnage a une classe, qui fixe ses stats de base et son comportement, et parfois des touches secondaires
  (« dps+healer ») qui ne servent qu'à l'affichage : leur effet est dans la capacité ou le passif.
- Pas de jauge de tour dans le jeu : le contrôle passe par l'étourdissement, le vol d'énergie et la provocation.
- Combat automatique : les DPS visent le moins de PV, les debuffers la plus grosse ATK, les healers soignent un allié sous 70 % PV.
- Équipe automatique : puissance, +8 % par place de l'équipe type remplie.
- Corps à corps ou projectile (animation) : liste par personnage dans animation.js, la classe ne le dit plus.
- Équilibrage voulu : SSR nettement devant (×1,7 → ×1,9 : un SSR +0 renforce même une équipe de SR +4), un ou deux SR
  jouables à côté d'eux (Séraphin, Kael), Lumière et Ombre un peu au-dessus. REGLAGE (personnages.js) : réglage fin par simulation.
- Mesuré à rareté égale : Lumière et Ombre surtout entre 50 et 61 %, les autres entre 44 et 50 %. Tour : mêmes étages atteints qu'avant.
- EQUILIBRAGE (battle.js) est enregistré avec chaque combat. À augmenter à chaque changement de valeurs : un combat d'une
  autre version ne se rejoue plus (message clair au lieu d'un faux résultat). Aucun combat n'était enregistré au moment du changement.

## SSR, vague 2 : Mirabelle, Isaure, Malrik
- Mirabelle (Eau, support + dps), inspirée de Lily d'Etheria : son Double (allié avec la plus grosse ATK, remplacé s'il tombe)
  gagne de l'énergie à chaque action et frappe avec elle. Sa capacité donne 25 énergie à l'équipe et 75 au Double (valeurs voulues).
- Isaure (Lumière, healer + dps) : soigne avec ses dégâts, et une partie des PV vraiment rendus frappe l'ennemi le plus faible
  à la fin de son action (dégâts directs : ni défense, ni élément, ni critique).
- Malrik (Ombre, dps) : ombres, 4 au plus. Leurs coups ne chargent pas la jauge de la cible, sinon il nourrissait l'ennemi.
- Passifs qui suivent une action : apresAction (battle.js). L'arène affiche les étiquettes DOUBLE et OMBRE n.
- Mesuré à rareté égale : Malrik 55 %, Isaure 54 %, Mirabelle 52 %.
- Un personnage sans illustration apparaît maintenant dans l'arène avec son dessin en code (portraitCarte).
- Chaque ajout de personnage change les équipes ennemies des étages de la Tour (tirage dans la liste des personnages).

## SSR, vague 3 : Orphéa, Naïa, Hestia, Dragan, Belladone
- Orphéa (Lumière, support + healer) : trois mélodies à tour de rôle (ATK, énergie, soin), puis les trois ensemble à force double.
  Trop forte au départ (jusqu'à 85 % de victoires éveillée) : mélodie d'ATK +15 → +10 %, éveil +2 de 40 → 20 %. C'était la
  capacité qui débordait, pas les stats.
- Naïa (Eau, healer) : effet « immortel », les dégâts s'arrêtent à 1 PV. Même avec Naïa des deux côtés, aucun combat mesuré
  n'atteint la limite de 100 tours ; avec Naïa, Hestia et Orphéa des deux côtés, éveillées, environ 1 sur 1500.
- Hestia (Feu, controller + support) : resiste (battle.js) est appelé pour chaque malus, étourdissement et cumul de Maréon.
- Dragan (Ombre, dps + healer) : vol de vie ; sa capacité rend 60 % des dégâts en tout, passif compris.
- Belladone (Nature, debuffer + dps) : défense et soins reçus en baisse, bonus contre les cibles affaiblies.
- L'arène affiche les étiquettes IMMORTEL et IMMUNE. Les combats sans ces cinq-là donnent exactement les mêmes résultats qu'avant.

## Ajouter un personnage, sans tout recalculer
1. Coder : personnages.js (P et ETOILES), battle.js (capacité, passif), animation.js s'il est au corps à corps.
2. Image : illustrations/<id>.png, puis npm run illustrations <id>.
3. npm run equilibrer <id> : trouve PV et ATK, écrit REGLAGE, contrôle 400 combats (environ 15 s).
4. Écrire « apporte » et « conseil » dans page/textes.json, puis npm run page (environ 2 min pour un nouveau SSR).
5. Redémarrer le bot, puis envoyer sur GitHub : le site (portfolio/projets/virtualgacha/, créé par npm run page) part avec le portfolio.
- npm run page compare une empreinte de combat par personnage (page/donnees.json) : les textes modifiés ne relancent aucun calcul,
  une capacité ou des stats modifiées si. Un changement de règles générales relance tout (environ 10 min).
- Pour un nouveau personnage, les équipes des autres ne sont pas refaites : on essaie seulement celles qui le contiennent.
- Limites des rangs T0 à T5 : liste RG dans page/modele.html.
- La série complète de tests ne sert que si le moteur de combat change.

## Éveil maximum +5
- etoilesMax 5 → 6 (regles.js) : niveau maximum 35, soit +16 % de PV, ATK et DEF par rapport à l'éveil +4 niveau 30.
- Pas de nouveau bonus de capacité ou de passif à +5. Les ennemis de la Tour restent à +4 au plus : difficulté inchangée.

## Attaques de base qui soignent : Elwyn et Naïa
- S'ajoute à leur passif, seulement sur l'attaque de base (apresAction). Elwyn : 35 % ATK (éveil +2 : 50 %) à l'allié le plus blessé,
  le surplus devient un bouclier. Naïa : 20 % ATK (30 %) à toute l'équipe ; 12 % essayé d'abord, presque sans effet (+0,5 point).
- Stats inchangées. Dans la tier list : Elwyn 48 → 53 %, Naïa 50 % ; Pyros descend de 48 à 43 % (T2), car les healers adverses sont meilleurs. EQUILIBRAGE 3 → 4.

## Attaques de base propres à chaque SSR
- Deux choix seulement par tour : attaquer ou lancer sa capacité. « Se défendre » et « Soigner un allié » sont retirés, en automatique aussi.
- 14 SSR ont leur attaque (BASIQUES dans battle.js, textes dans personnages.js) ; les 6 autres en avaient déjà une par leur passif.
  SR et R : 100 % ATK, sauf les healers, qui soignent l'allié le plus blessé (SR 30 % ATK, R 20 %), sinon ils ne feraient rien entre deux capacités.
- Un petit malus d'attaque de base ne remplace jamais celui, plus fort, de la capacité du même personnage (petitEffet).
- Valka, passif : frapper un ennemi au-dessus de 70 % PV lui donne +15 % de taux de crit pendant 2 tours.
- Changé après simulation : Hestia bouclier 5 → 3 % (elle gagnait 63 %), Grondhal 60 → 75 % (36 %), Isaure 30 → 40 % des dégâts rendus (43 %).
- REGLAGE refait pour la plupart des SSR et quelques SR et R. EQUILIBRAGE 4 → 5.

## Naïa : PV partagés
- Capacité : avant le soin, tous les alliés debout passent au même pourcentage de PV (total de l'équipe inchangé, K.O. et boucliers ignorés,
  l'anti-soin ne bloque que le soin).
- Passif « Vases communicants » (remplace « +30 % de soin sous 30 % PV ») : 15 % de chaque coup reçu (éveil +2 : 20 %) est réparti entre
  les autres alliés, qui restent au moins à 1 PV. Seulement les coups, pas les brûlures ni les renvois. Le soin de 20 % ATK par attaque reste.
- 20 % de partage prévu d'abord : elle gagnait 73 % des combats. Chaque effet vaut environ 15 points, d'où 15 % et REGLAGE 1.29 → 0.87.
- Animation : les dégâts partagés s'affichent sans compter comme des cibles de l'attaque (evts.partage). EQUILIBRAGE 5 → 6.

## Belladone : attaque de base « dégâts reçus +15 % »
- Remplace « soins reçus -15 % ». Nouveau malus « fragile » (étiquette FRAGILE) : +15 % sur tous les dégâts reçus (dans blesser, donc aussi
  brûlures et renvois), 2 tours. Compte comme un malus pour son passif, Morvaine, Hestia et les purges. L'anti-soin de sa capacité reste.
- Stats inchangées : 43 → 51 % de victoires. EQUILIBRAGE 6 → 7.
- Site : un rang de tier list vide est caché (il bloquait toutes les fiches) ; limite du T0 58 → 56 %.

## Tier list : classement par rôle
- Le rang compare un personnage au meilleur de son rôle, plus à tout le monde : écart de victoires jusqu'à 2 points T0, 5 T0.5, 10 T1, au-delà T2.
  Sous 35 % de victoires : T3 (17,5 % et plus), T4 (9 %), T5. Fonction rang dans page/modele.html, qui remplace les limites RG. Plus de pourcentage affiché.
- Un style sombre avec cartes et panneaux par rôle a été essayé puis refusé : garder le style d'origine.

## Kaïra et Dragan renforcés
- Kaïra : sa capacité est toujours critique sur une cible au-dessus de 70 % PV (option sur de frapper). REGLAGE 1.16 → 1.07, sinon 61 % de victoires.
- Dragan : +20 % ATK au-dessus de 50 % PV au lieu de 70 %. REGLAGE inchangé (1.13).
- But : deux DPS en T0.5, à 2 ou 3 points de Solenne. Très sensible aux stats : 0.05 de REGLAGE change Dragan de 10 points environ.
- Tier list mesurée sur 8 000 combats par personnage au lieu de 3 600 (page.mjs), car les rangs par rôle sont serrés. EQUILIBRAGE 7 → 8.

## Jeu web, étape 1 : invocation et collection
- Jeu solo dans le navigateur, sans serveur : `projets/virtualgacha/jouer/` (GitHub Pages). Comptes séparés de ceux du bot.
- Une seule source pour l'équilibrage : `npm run web` recopie personnages, règles, invocation, niveaux, compte et combat dans `jouer/moteur/jeu/`
  (ne pas modifier ces copies). `npm run page` le lance aussi. Il s'arrête avec un message si un fichier du bot utilise Node ou Discord.
- `jouer/moteur/db.js` a les mêmes fonctions que `src/db.js`, mais sur le localStorage. `jouer/moteur/web.js` : départ 2 000 Cristaux et 5 000 Or,
  première x10 offerte, coffre toutes les 4 h (100 Cristaux, 500 Or).
- Le tirage est payé et enregistré avant l'animation : fermer la page ne fait rien perdre.
- Sauvegarde vérifiée à chaque lecture (navigateur et code VG1-…). Illisible : mise de côté sous `virtualgacha-sauvegarde-abimee`, nouvelle partie.
  Pas de protection contre la triche : le jeu est solo, tout est sur l'appareil du joueur.
- Les numéros `?v=` de `jouer/index.html` sont mis par `npm run web` : le relancer après toute modification de `jouer/`.
- Étapes suivantes : équipe et combat, puis Tour et quêtes.
