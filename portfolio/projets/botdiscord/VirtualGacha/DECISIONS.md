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

## Armes (moteur commun, jouables dans le jeu web)
Étape 3 du plan, liste validée par Killian. Le bot Discord a les effets dans son moteur mais aucune façon d'avoir une arme : ses combats ne changent pas.
- Une arme par personnage, stats fixes. Niveau, éveil et gains : voir « Armes : éveil, Flammes et série ». Catalogue : src/jeu/armes.js ; effets : battle.js (chercher u.arme).
- Réglé par simulation, une arme de niveau 10 sur une classe conseillée : environ +5 points de victoires en R, +8 en SR, +12 en SSR.
  Valeurs changées par rapport à la proposition : Bouclier PV 7, Dague VIT 4, Grimoire ATK 7 et 35 %, Sceptre PV 6 et soins +20 %, Égide PV 7 et bouclier 8 %,
  Calice PV 8 et soins +60 % sous 50 % PV, Chaînes 5 % et 5 %. Les PV valent plus sur un DPS que sur un healer : les ennemis visent les plus fragiles.
- Gain : une arme à la première victoire du jour de chaque entraînement, puis une chance à chaque victoire. Garantie SSR à la 10e en Difficile et Extrême (compteur commun).
- Extrême : 2 SR et 2 SSR de niveau 30, éveil +1, armes R ou SR de niveau 5. Environ 14 % de victoires avec 1 SSR et 3 SR de niveau 20 armés, 83 % avec 2 SSR de niveau 25.
- Combats sans arme identiques à avant (3 000 vérifiés) : EQUILIBRAGE reste à 9. La tier list est calculée sans arme.
- Image d'une arme : illustrations/armes/<id>.png puis npm run web. Sans image, dessin provisoire (DESSINS, jouer/armes.js).

## Armes : éveil, Flammes et série (jeu web)
Validé par Killian, d'après Etheria : chaque victoire rapporte un peu d'Or et une chance d'arme. Pas de fusion (refusée) : les armes progressent comme les personnages.
- Un seul exemplaire de chaque arme. La regagner : +1 éveil (+5 au plus), puis de l'Or (200, 600, 2 000). Plus de vente.
- Niveau maximum selon l'éveil (10 à 35), même coût qu'un personnage de même rareté. Stats x2 au niveau 10 (comme avant), x3 au niveau 35. Effet plus fort aux éveils +2 et +4.
- Une arme à fond sur une classe conseillée : environ +4 à 14 points de victoires en R, +10 à 18 en SR, +14 à 19 en SSR. Égide 8, 9, 10 % : avec 14 %, elle dépassait les SSR.
- Flammes : 10 au plus, une toutes les 30 min. La première victoire du jour est gratuite, chaque victoire suivante en brûle une, une défaite rien. Sans Flamme, on peut se battre sans rien gagner.
- Par victoire : Facile 50 Or et 10 % d'arme, Normal 100 et 15 %, Difficile 200 et 20 %, Extrême 300 et 25 %. Arme garantie à la 10e victoire sans en avoir
  (en vrai 15, 18, 22 et 26 %). Réglages : NIVEAUX et DELAI_FLAMME dans jouer/moteur/web.js.
- Enchaîner x5 : combats automatiques calculés d'un coup, dans un entraînement déjà gagné une fois, dans la limite des Flammes.
- Anciennes sauvegardes : les doublons deviennent des éveils, le meilleur niveau est gardé, l'Or dépensé en trop est rendu (fusionner, db.js).

## Skadi, Gardienne des Glaces (Eau, controller + debuffer)
Première Controller Eau. Idée : un contrôle qui donne un choix, laisser l'ennemi gelé ou briser la glace pour faire mal.
- Givre (c.givre) : -5 % VIT, gel au 3e (c.gel). La glace retient les dégâts reçus avant les bonus de dégâts subis (c.glace), pour ne pas les compter deux fois.
- Gelé et étourdi en même temps : un seul tour perdu. Le Givre ne déclenche ni La nuée de Zahra ni la Trame d'Ysolde, et compte comme un seul malus.
- En automatique, Skadi vise les ennemis non gelés, et ne brise la glace que si ça met l'ennemi K.O.
- Affaiblie après simulation (60 % de victoires) : Banquise 60 → 40 % ATK, bouclier 15 → 10 % (éveil +4 : 20 → 15 %), protection après un gel de 1 → 2 tours.
  Les ennemis perdent environ 14 % de leurs tours. REGLAGE 0,90 : 51 % de victoires, 53 % dans une équipe classique. EQUILIBRAGE 11 → 12.

## Thémis, Juge Implacable (Lumière, DPS + debuffer)
Inspirée de Kynessa (Etheria) : force sur les PV, un allié qui paie, des paliers qui démontent l'ennemi.
- Dans frapper, son ATK est remplacée par 9 % de ses PV max : les bonus et malus d'ATK ne lui font rien, les PV (armes, Sylvaris) comptent deux fois.
  D'où un profil à part (PV 1 150, ATK 70). Très sensible aux PV : 0,1 de REGLAGE change ses victoires d'environ 10 points.
- Faute (c.faute, 8 au plus) : +6 % de ses dégâts, paliers à 3 (soins et boucliers -50 %), 5 (la jauge n'avance plus par un effet), 7 (aucun bonus). Elles restent si Thémis tombe.
  Compte comme un seul malus pour les purges, et ne déclenche ni La nuée de Zahra ni la Trame d'Ysolde.
- Changé après simulation : Grand Procès donne 1 Faute sûre par coup (70 % prévus) et le dernier palier est à 7 (8 prévu), sinon les paliers ne servaient presque jamais.
  Maintenant : 28 % du temps à 3 Fautes ou plus, 10 % à 5, 4 % à 7.
- Serment (faireJurer) : seulement sur les attaques de base de l'allié. S'il tombe, Grand Procès part à la fin de l'action en cours (c.appel), une fois par combat.
- REGLAGE 1,05 : 53 % de victoires, 59 % dans une équipe classique, au niveau de Kaïra. EQUILIBRAGE 10 → 11.

## Naïa renforcée
- Eaux éternelles : +20 % DEF aux alliés pendant 2 tours, et immortalité pendant 2 tours au lieu de 1 (demande de Killian). Avec les mêmes stats : 55 % de victoires,
  d'où REGLAGE 0,86 → 0,78. Au final, 44 → 49 % dans une équipe classique.

## Rielle, Renarde aux Neuf Queues (Nature, DPS + debuffer)
Premier DPS SSR Nature. Idée de Killian : un DPS qui vole les bonus. Le personnage qui échange bonus et malus entre les équipes a été refusé.
- Vol (derober, battle.js) : le bonus passe sur elle avec sa durée restante. Un bonus déjà reçu de la même source est remplacé, pas cumulé. L'immunité et l'immortalité se volent.
  Ne se volent pas : boucliers, Songes, provocation, bonus permanents des passifs.
- Sans bonus à voler : 10 énergie et 1 queue quand même, pour que le passif serve dans tous les combats (3 vols sur 4 en simulation).
- REGLAGE 0,93 : 47,8 % de victoires, au niveau des DPS non rares. 72 % face à Naïa, 39 à 43 % face aux DPS qui frappent fort (Dragan, Valka, Malrik).
- Combats sans elle identiques (4 000 vérifiés) : EQUILIBRAGE reste à 13.

## Naïa remontée après Rielle
Rielle vole l'immunité et l'immortalité : Naïa perdait 2 points (51 → 49 %). Soin de l'ultime 8 → 9 % (éveil +4 : 12 → 13 %), de l'attaque 3 → 4 % (éveil +2 : 5 → 6 %) de ses PV max.
Résultat : 52,2 % en équipe type, juste derrière Isaure. 10 % et 4 % essayés : 53,4 %, trop. EQUILIBRAGE 13 → 14.

## Soins par source, limite des malus et réglage général (EQUILIBRAGE 13)
Killian a trouvé la tier list trop déséquilibrée. Dans le jeu web, les dégâts étaient multipliés par 1,75 mais pas les soins : une équipe avec healer ne gagnait que 43 % contre une équipe sans.
- Chaque healer a sa source : ATK ou dégâts (Isaure, Pyros), PV max de l'allié (Elwyn, Sylve), ses propres PV max (Naïa, Varn, Maëlis), PV manquants de l'allié (Aube, Lysa).
- Les textes donnent les valeurs du jeu web. Dans le bot, les combats durent plus longtemps : REGLES.soins = 0,6 (à 1, les équipes avec healer gagnaient 62 %). La fiche Discord le dit.
  Les soins tirés des dégâts infligés (dernier paramètre de soigner, vol) ne sont pas touchés.
- Limites par ennemi : +40 % de dégâts subis (Morvaine et Belladone comprises), -50 % DEF, -30 % ATK (35 % pour Morvaine seule à l'éveil +4).
- Ces limites ne suffisaient pas : le cumul venait surtout de la jauge. La Trame d'Ysolde et La nuée de Zahra jouent donc une fois par personnage et par action (3 avant).
- Maréon : +20 % de dégâts contre une cible à la DEF réduite. Dragan : vol de vie 20 → 25 %, ATK +20 → +30 %.
- Tous les REGLAGE refaits ensemble (moyenne équipes libres et équipes types), de 0,65 à 1,5 au lieu de 0,7 à 1,3. But : 51,5 % pour Lumière et Ombre, 48,5 % pour les autres.
- Naïa, réponse aux debuffers (demande de Killian) : Eaux éternelles retire tous les malus et donne 2 tours d'immunité (malus et étourdissement) à la place de +20 % DEF.
  Avec l'ancien soin (18 %), elle gagnait 66 % : soin de l'ultime 18 → 8 % de ses PV max (éveil +4 : 24 → 12 %), REGLAGE 0,65.
  Son immunité affaiblissait Skadi, Hestia, Thémis et Ashkar (43 à 45 %) : les SSR ont été réglés une deuxième fois autour d'elle.
- Résultat : SSR en équipe type entre 46,5 et 51,6 % (45 à 59 avant) ; avec healer contre sans : 50 % bot, 47 % web ; trois debuffers : 78 → 61 % (web), 60 % (bot).
  Reste le meilleur cumul : Belladone + Ysolde + Zahra, 71 %.
- Guide : la recherche des meilleures équipes trie en trois passes (simulation.mjs), deux fois plus rapide pour les mêmes équipes. À lancer une seule fois, avant la mise en ligne.

## Tier list : par rôle
Remplace la note méta (bonus de présence), qui creusait les écarts.
- Chaque SSR est comparé aux SSR de son rôle (victoires en équipe type). T0 : le meilleur et ceux à 2 points au plus ; T1 : jusqu'à 2 points sous la moyenne du rôle ; T2 : plus bas.
- T3 : les SR, T4 : les R. Les raretés restent dans la même liste (choix de Killian). Un rang vide est normal, et caché.

## Valka, Belladone, Pyros et Mirabelle renforcés
Les SSR Lumière et Ombre gagnaient 53 % des combats contre 47 % pour les autres, et occupaient 76 % des places des meilleures équipes. Choix de Killian : renforcer les plus faibles, ne pas baisser les forts.
- Valka : REGLAGE 1,10 → 1,16. Pyros : REGLAGE 1,25 → 1,30, attaque qui soigne 40 → 50 % des dégâts. Mirabelle : le Double frappe à 60 % ATK au lieu de 50.
- Belladone (PV et ATK déjà au maximum) : capacité 110 → 130 % ATK (éveil +4 : 140 → 170 %), passif 15 → 20 % (éveil +2 : 22 → 35 %), dégâts reçus de son attaque 15 → 20 %.
- Victoires, par rôle : Valka 42 → 49 %, Belladone 40 → 49 %, Pyros 44 → 48 %, Mirabelle 47 → 50 %. EQUILIBRAGE 9 → 10.

## Zahra, Reine des Scorpions (Ombre, debuffer + support)
Inspirée de Plume (Etheria). Un premier thème (cire et cierges) a été refusé. Ombre plutôt que Feu, pour être plus rare.
- Venin : compteur c.venin (8 doses), par dose +3 % de dégâts reçus et -2 % VIT, une dose part à la fin de chaque tour du porteur. Il compte comme un seul malus
  (purges, passifs de Morvaine et Belladone), mais ne déclenche ni La nuée ni la Trame d'Ysolde.
- La nuée (nuee, battle.js) : chaque coup d'un allié ajoute 1 dose, à la demande de Killian (d'abord : seulement les malus, jugé trop rare). Plus 1 par malus, 3 en tout
  par ennemi et par action. Les coups de Zahra ne comptent pas. Hestia et les Songes arrêtent le Venin de son attaque ; celui de la nuée, seulement l'immunité.
- Jauge des alliés +3 % après l'action d'un ennemi empoisonné (8 % chez Plume : trop avec 4 ennemis).
- Réglage 1,11 pour 56 % de victoires, kit inchangé. Combats sans elle identiques (4 000 vérifiés).
- À surveiller : Belladone + Ysolde + Zahra est la meilleure équipe de beaucoup de personnages (84 à 93 % de victoires).

## Ysolde, Tisseuse de Songes (Lumière, debuffer + support)
- Songe : charge (c.songe, 2 au plus) gardée jusqu'à son usage, annule un malus ou un étourdissement. Passe après l'immunité et Hestia (resiste).
- Cauchemar : +15 % de dégâts reçus, ceux qui frappent la cible récupèrent 10 % des dégâts. Chances montées à 60 % (attaque) et
  40 % par coup (capacité, soit environ 3 ennemis sur 4) à la demande de Killian.
- Trame du destin (trame, battle.js) : 4 % de jauge par bonus ou malus, 8 % pour les siens, 3 fois par personnage et par action.
  Comptent : effets (sauf la provocation), Songes et boucliers offerts. Ne comptent pas : soins, énergie, étourdissements, surplus d'Elwyn.
- Réglage 0,78 : sans lui, 72 % de victoires. Les combats sans elle sont identiques à avant (4 000 vérifiés) : EQUILIBRAGE reste à 9.

## Ajouter un personnage, sans tout recalculer
1. Coder : personnages.js (P et ETOILES), battle.js (capacité, passif), animation.js s'il est au corps à corps.
2. Image : illustrations/<id>.png, puis npm run illustrations <id>.
3. npm run equilibrer <id> : trouve PV et ATK, écrit REGLAGE, contrôle 400 combats (environ 15 s).
4. Écrire « apporte » et « conseil » dans page/textes.json, puis npm run page (environ 2 min pour un nouveau SSR).
5. Redémarrer le bot, puis envoyer sur GitHub : le site (portfolio/projets/virtualgacha/, créé par npm run page) part avec le portfolio.
- npm run page compare une empreinte de combat par personnage (page/donnees.json) : les textes modifiés ne relancent aucun calcul,
  une capacité ou des stats modifiées si. Un changement de règles générales relance tout (environ 10 min).
- Pour un nouveau personnage, les équipes des autres ne sont pas refaites : on essaie seulement celles qui le contiennent.
- Limites des rangs T0 à T2 des SSR : calculées par scripts/page.mjs (MARGE) et gardées dans page/donnees.json (tier) ; SR en T3 et R en T4 dans page/modele.html.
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

## Jeu web, étape 2 : équipe et combat
- `jouer/equipe.js` (4 places, choix, équipe auto, entraînement), `jouer/arene.js` (combat), `jouer/outils.js` (fonctions communes).
- Même moteur et mêmes règles rapides que /entrainement. `arene.js` ne calcule rien : il montre les scènes du « film » du moteur.
- Récompense propre au web : première victoire du jour par difficulté (20/300, 40/600, 60/1 000 Cristaux/Or). NIVEAUX est dans `moteur/web.js` :
  si les ennemis de /entrainement changent dans le bot, les changer aussi là.
- Un combat est enregistré par sa graine et ses choix, puis rejoué pour le reprendre. Si EQUILIBRAGE change, il est abandonné (rien n'est perdu).
  La récompense est donnée dès le dernier choix, avant l'animation. Deux onglets sur le même combat : l'onglet en retard se remet à jour.
- Une capacité de zone se lance en un appui ; une capacité ciblée est choisie d'office quand elle est prête, il reste à toucher la cible.
- Étape suivante : Tour et quêtes.

## Jeu web : identité « le Sanctuaire des vitraux »
- Seul le jeu change de style (`jouer/`). Le site de guide garde le sien.
- Chaque héros est un vitrail éteint que l'invocation rallume. La rosace du portail a 80 verres autour : un verre allumé par invocation sans SSR,
  c'est le compteur de garantie. En combat, un K.O. brise le vitrail.
- Tout le décor est dessiné en SVG par `jouer/decor.js` (cadres, rosace, éclats, nef, poussière) : aucune image ajoutée. Couleurs par élément dans VERRE.
- Le cadre d'un vitrail dit la rareté, pas l'élément (CADRE) : R acier sobre, SR améthyste avec une pierre, SSR or avec cinq rubis, plus une plaque R/SR/SSR.
  Avant, le cadre suivait l'élément et on confondait un R et un SSR.
- Sons fabriqués par le navigateur (`jouer/sons.js`), aucun fichier audio. Activés au départ, coupables sur l'écran titre, dans l'en-tête et le menu.
- Accueil : l'illustration du héros remplit l'écran, séparée du texte par trois lames de verre aux couleurs de son élément. Les vignettes de l'équipe
  changent de héros sans toucher au favori. Les rangées de vitraux (5 places, 4 inégales, verrière symétrique) ont été refusées.
- Écran titre seulement si l'adresse n'a pas de # : un lien direct vers un écran ne le montre pas.
- Sauvegarde (copier, coller, effacer) et lien du guide dans le menu. Polices : Jacquard 24 pour les titres, Grenze pour le texte.
- Si l'appareil demande moins d'animations, elles sont coupées.

## Jeu web : mise en scène du combat
- `jouer/effets.js` dessine les effets sur un calque au-dessus de l'arène (une matière par élément). `arene.js` règle le rythme. Les règles ne changent pas.
- Une « vague » par coup : les coups sur une même carte tombent l'un après l'autre. Entre deux coups, les PV affichés sont une moyenne ;
  le moteur ne donne que l'état final de l'action.
- Le vitrail se fissure sous 50 % puis 25 % de PV, et se brise au K.O. Capacité d'un SSR : image en lames de verre, tranchée en deux.
- Éviter les filtres CSS sur le fond ou sur plusieurs cartes à la fois : ils divisaient la fluidité par deux. Assombrir avec un voile ou une opacité.
- Avec moins d'animations demandées par l'appareil : pas d'effets, juste les chiffres et les barres.

## Garantie de SR (bot et jeu web)
- Compteur caché pity_sr : la chance de SR monte dès la 8e invocation sans SR (9, 39, 70, 100 %), SR garanti à la 10e. Environ 1,58 SR pour 10 (avant : 1,2 en x10, 0,9 en x1).
- Il est gardé d'une invocation à l'autre, donc dix x1 valent une x10. L'ancienne règle « un SR sur la dernière d'une x10 » est retirée.
- Un SSR ne le remet pas à zéro. Un SSR tombé à la 10e passe avant : le SR vient à la suivante. Taux et pity des SSR inchangés.
- Réglages refusés car trop généreux : montée dès la 6e (1,76), base à 13 % (1,81). Colonne ajoutée à players au démarrage du bot, sans rien effacer.

## Débuts de partie (bot et jeu web), vitesse x3 (jeu web)

Étape 1 d'un plan en trois étapes validé par Killian : débuts, puis jauge de tour, puis armes.

- Premier SSR garanti à la 40e invocation : la chance monte dès la 30e, et il tombe en moyenne à la 28e (43e avant). Ensuite, règles normales (50e et 80e). « Premier » veut dire que le joueur ne possède aucun SSR : c'est lu dans sa collection, sans nouvelle colonne. Un joueur sans SSR au-delà de 40 l'a dès son invocation suivante. Règle commune au bot et au jeu web.
- Jeu web seulement : parcours de 9 objectifs payés une fois (2 000 Cristaux et 5 000 Or en tout) et calendrier de 7 jours (1 800 Cristaux et 10 000 Or). Un jour manqué ne fait rien perdre. Les objectifs se lisent dans la sauvegarde, donc les parties déjà commencées sont payées aussi. Le bouton « Débuts » de l'accueil disparaît quand tout est pris.
- Le jour 7 donne 1 000 Cristaux et une arme SSR au choix (voir Armes).
- Combat : x1, x2 puis x3. Le choix est gardé dans le navigateur, hors de la sauvegarde.

## Jauge de tour et vitesse (bot et jeu web)

Étape 2 du plan, validée par Killian. Avant, tout le monde jouait une fois par tour et la vitesse ne donnait que l'ordre.

- Chaque personnage a une jauge de tour qui monte selon sa VIT. À 100 il joue, puis elle repart à 0. Vitesses de 80 à 130 (table VITESSE, personnages.js).
- La VIT monte de 0,5 % par niveau et de 2 % par éveil. C'est peu exprès : elle décide du nombre d'actions, donc elle vaut beaucoup plus que l'ATK. Kael va de 130 à 167.
- Tous les bonus et malus de VIT sont en pourcentage de la VIT de base et s'additionnent (demande de Killian pour Ondine, étendue à Kesh, Fenna, Nérée et Sylvaris).
- « 2 tours » = les 2 prochains tours de celui qui porte l'effet. Posé pendant son propre tour, celui-ci ne compte pas. Brûlure et régénération tombent au début de son tour.
- Le numéro de tour affiché est une horloge : un personnage de VIT moyenne joue une fois par tour. Les dégâts montent toujours dès le tour 15 ; en plus, les soins baissent dès le 25e et plus personne n'est immortel au 35e, sinon certains combats ne finissaient pas.
- Ondine devient Support : la marée monte à chaque fois qu'elle joue (+4 % de VIT à l'équipe, 5 fois, 7 à l'éveil +2) et tout est perdu si elle tombe. Raz avance la jauge des alliés de 25 % (35 % à l'éveil +4).
- Autres effets de jauge : Sœur Alba +15 % aux alliés, Grondhal -20 % aux ennemis, Torrek -10 % à ceux qui le frappent pendant sa provocation, Garrak +50 % quand il met un ennemi K.O. ; Sylvaris donne +10 % de VIT.
- Les 47 personnages sont rééquilibrés. Pour ceux que les PV et l'ATK ne suffisaient pas à régler : Vaëlor (renvoi 50 %), Grondhal (Séisme 120 %, protection 8 %), Belladone (110 %), Maréon (3 × 95 %), Malrik (220 %), Sylvaris (25 %).
- EQUILIBRAGE passe à 9 : les combats en cours sont annulés et les anciens journaux ne sont plus rejouables.
- Écran : barre violette sous chaque carte, et bande des 6 prochains à jouer (fonction prochains du moteur, même calcul que le combat). Dans le jeu web, l'eau monte sur la rangée avec la marée d'Ondine.

## Tier list : marge d'1 point
- Le guide mesure chaque personnage à environ 1 point près : ceux qui sont près d'une limite changeaient de rang à chaque recalcul sans vraiment changer de force.
- Un SSR ne change de rang que s'il passe la limite d'au moins 1 point (MARGE dans scripts/page.mjs). Son rang précédent est gardé dans page/donnees.json (tier).
- Point de départ : les rangs affichés au moment du changement.

## Liora et Sybil (SSR Support)
- Inspirées des supports d'Etheria (boucliers et tour en plus ; DokiDoki pour Sybil). Le Feu et l'Ombre n'avaient pas de Support.
- Liora (Feu) : Flamme du foyer donne un bouclier de 15 % de ses PV max (20 % à l'éveil +2) et +20 % ATK à toute l'équipe pendant 2 tours, puis l'allié à la plus grosse ATK joue juste après (jauge +100 %).
  Passif : +10 % de dégâts (15 % à l'éveil +4) aux alliés qui ont un bouclier, et +10 énergie quand un de ses boucliers casse (une fois par action, c.foyer). Attaque de base : bouclier de 5 % à l'allié le plus blessé.
- Sybil (Ombre) : Réécriture donne 5 fois 10 énergie (à l'allié qui en a le moins), puis 4 fois +12 % de jauge (au plus en retard, jamais deux fois de suite le même), 1 Flux par aide, et 3 Sauvegardes.
  Sauvegarde (6 au plus) : avant qu'un allié affaibli joue, retire 2 malus (3 à l'éveil +4) et donne 1 Flux. Flux (8 au plus, c.flux) : +2 % de dégâts et +1,5 % VIT, permanent, ni retiré ni volé.
- Les boucliers passent tous par encaisser (battle.js). Combats sans elles identiques (3 000 vérifiés) : EQUILIBRAGE reste à 14.
- Réglages : Liora 0.74 (64 % avec 1, le tour en plus est fort), Sybil 1.06.
- Les images se font avec le modèle de prompt Gemini chibi 16 bits (pixels visibles) : un prompt libre donne un style différent des autres personnages.

## Séverine et Célestia (SSR)
- Séverine (Ombre, DPS, inspirée de Raymerry d'Etheria) : Tourment (c.tourment, 0 à 100) +1 par 4 % de PV max perdus par n'importe qui, +30 par K.O. ; à 100, Glas funèbre gratuit à la fin de l'action, puis 0.
  Attaque de base 110 % +10 Tourment, exécute une cible sous 15 % de PV. Choix de Killian : l'exécution n'est définitive (c.fin : ni survie de Vaëlor, ni retour de Pyros, ni immortalité, ni résurrection) qu'à l'éveil +2, le seuil reste 15 %.
  Glas funèbre : 150 % (190 % à l'éveil +4) à tous, Fragile +20 % 2 tours, un critique vole 15 % de jauge.
- Célestia (Lumière, Controller) : Silence, nouveau malus (pas de capacité, l'énergie est gardée). Arrêt du temps : 120 % à tous, jauge -20 % (-30 % à l'éveil +2), Silence 1 tour (2 à l'éveil +4). Un ennemi en Silence qui aurait lancé sa capacité attaque à la place, et Célestia gagne 15 énergie.
- Combats sans elles identiques (3 000 vérifiés) : EQUILIBRAGE reste à 14. Réglages : Séverine 0.93, Célestia 1.

## Jin, Rōnin des Brumes (SSR Eau, DPS)
- Plus fort à chaque allié tombé : +15 % ATK, +10 % de taux de crit, +10 % VIT par allié tombé (20/12/12 à l'éveil +2). Dernier debout : ne peut plus être étourdi, jauge +30 % après chaque action.
- Camouflage (nouvel effet, ni bonus volable ni malus) : 2 tours au début du combat, 1 tour après Lame unique. Il n'est pas visé par les coups sur une seule cible (cibleUnique et combat manuel), sauf s'il est le dernier debout ou si tous les ennemis sont camouflés. Les zones le touchent.
- Lame unique : 260 % (300 % à l'éveil +4), effets cumulés selon les alliés tombés : 1, ignore 30 % de DEF ; 2, refrappe à 150 % s'il met K.O. ; seul, toujours critique et 25 % des dégâts rendus en PV.
- Killian a d'abord voulu qu'il refuse toute aide des alliés, puis l'a retiré : il reçoit soins et bonus comme les autres.
- Combats sans les nouveaux identiques (3 000 vérifiés) : EQUILIBRAGE reste à 14. Réglage 1.19 (30 % avec 1).
- Renforcé à la demande de Killian (il était T2 à 43,8 %) : Camouflage 3 tours au début, 2 tours après Lame unique ; par allié tombé +20 % ATK, +20 de taux de crit et +20 % VIT (25 à l'éveil +2).
  Réglage 1.09 et non 1.05 (valeur d'equilibrer) : à 1.05 il retombait à 44 % dans la tier list ; à 1.09, 49 % en équipe type et 53,6 % en équipes libres. EQUILIBRAGE 14 → 15.
- Erreur corrigée : Jin a été mis en ligne avec le réglage 1.12 au lieu de 1.09 (dernière valeur d'une boucle d'essai), d'où 53 % et T0. Killian le veut en T1 : réglage 1.06 (48,7 % dans la tier list, 51,9 % en équipes libres). EQUILIBRAGE 15 → 16.

## Évanne, Cœur d'Obsidienne (SSR Ombre, Healer)
- Vitalité : vole des PV max (prendreVie, au plus 30 % des PV max de départ u.pvBase) et en donne (donnerVie, PV max en plus déjà remplis, jusqu'à +40 % ; +50 % à l'éveil +2). Le vol ne se retire pas.
- Attaque de base : 100 %, vole 4 % des PV max de la cible pour l'allié le plus blessé. Pacte d'obsidienne : vole 8 % (12 % à l'éveil +4) à chaque ennemi, partagé entre les alliés, puis soin de 10 % des PV max.
- Cœur battant : +15 % ATK à un allié qui a au moins +20 % de PV max, tant qu'elle est debout.
- 4 000 combats : en moyenne +20 % de PV max aux alliés, -19,5 % aux ennemis. Réglage 1.35 (equilibrer plafonnait à 49 % avec 1.22) : 51 % en équipes libres, 50,4 % dans la tier list.

## Or plus généreux (2026-12-20)
- Demande de Killian : bien plus d'Or. /daily : 1 000 → 3 000 Or (bot et web, ECO.dailyOr).
- Jeu web : coffre 500 → 2 000 Or ; première victoire du jour de chaque groupe ×2 (600 à 6 000) ; victoires suivantes (Flammes) ×3 (150 à 1 500).
- Environ 20 000 Or par jour au lieu de 7 000 pour un joueur régulier. Coût des niveaux inchangé.

## Soins d'Elwyn et de Naïa (2026-12-20)
- Demande de Killian : soins d'Elwyn et de Naïa renforcés, et Naïa ne soigne plus selon les PV manquants. EQUILIBRAGE 17 → 18.
- Elwyn : Sève 30 → 40 % des PV max (35 → 45 % à l'éveil +4), attaques 5 → 8 % (8 → 11 % à l'éveil +2). 44,6 % → 52 % entre SSR.
- Naïa : Eaux éternelles rend 20 % des PV max de chaque allié (25 % à l'éveil +4) au lieu de 30 % des PV manquants ; attaques 10 → 12 % de ses PV max (13 → 15 %).
- Naïa mesurée à 64 % entre SSR (cible 48,5 %), réglage déjà au plancher (0,65). Pistes testées : sans immortalité ni partage et capacité à 15 % → 51 %.
  Killian a choisi de la laisser telle quelle.
- Puis, à la demande de Killian : Eaux éternelles ne rend plus que 5 % des PV max de chaque allié (7 % à l'éveil +4). Naïa : 54,5 % entre SSR, 54,3 % dans la tier list.

## Tier list en deux phases (2026-12-20)
- L'ancien calcul était à somme nulle dans chaque rôle (moyenne collée à 50 %) et T0 dépendait du meilleur du rôle : un héros
  renforcé (Naïa) faisait chuter les autres healers sans qu'ils changent.
- Nouveau calcul (scripts/page.mjs, noter) : 60 000 combats par phase entre équipes type de SSR tirées au hasard (une fois sur deux
  en règles rapides), modèle de Bradley-Terry (la force des adversaires est prise en compte), note centrée sur le SSR médian de sa place
  (Controller et Support partagent la même). Note = % de victoires de l'équipe s'il remplace ce médian.
- Choix de Killian : comparaison dans le rôle plutôt qu'une échelle commune (en équipes libres, empiler les DPS gagne en début de jeu,
  ce qui aurait mis presque tous les Supports en T2).
- Deux tier lists : début (niveau 10, éveil +0) et fin de jeu (niveau 30, éveil +4). Seuils fixes : T0 dès 53 %, T1 dès 47 %, T2 en dessous,
  marge d'1 point. SR en T3, R en T4 comme avant. La fiche affiche les deux rangs.
- 2026-12-21 : après les renforts, les notes de fin de jeu se sont resserrées (44 à 55,5) et il ne restait que 2 T0, aucun DPS.
  Choix de Killian : seuils propres à la fin de jeu, T0 dès 51, T1 dès 48, marge de 0,5 point (11 T0, 16 T1, 6 T2). Début de jeu inchangé.

## Zone Exclusive (2026-12-20)
- Mode de défi contre des boss, inspiré de la Zone Exclusive d'Etheria: Restart. Première version sans modules (choix de Killian).
- Boss dans `src/jeu/boss.js` (rareté `BOSS`, hors invocation) ; mécaniques dans `battle.js` :
  - Golgoth (Feu, seul) : carapace de 12 % de ses PV max tous les 3 tours. Brisée avant son tour suivant : étourdi et +30 % de dégâts subis 2 tours. Intacte : Éruption (180 % ATK à tous, brûlure).
  - Nyxara (Ombre) avec 2 Familiers : +8 % d'ATK par malus actif sur l'équipe adverse (max +80 %), dégâts reçus −60 % tant qu'un Familier vit.
  - Les boss sont insensibles à l'étourdissement, au gel et à l'exécution.
- Web seulement (`jouer/moteur/web.js`, écran `jouer/zone.js`) : 4 difficultés (Normal niv. 10, Difficile niv. 20 éveil +2, Cauchemar niv. 30 éveil +4, Pandémonium niv. 35 éveil +5), chacune ouverte par la victoire dans la précédente.
- Forces réglées par simulation : l'équipe de référence du palier d'entraînement de même rang gagne environ 3 fois sur 4 en automatique ; celle du rang en dessous presque jamais.
- 3 étoiles : gagner ; gagner en N tours (Golgoth 12/20/20/20, Nyxara 19/23/24/24) ; défi (Golgoth : briser 2 carapaces ; Nyxara : aucun héros K.O.). Chaque nouvelle étoile et la première victoire donnent des Cristaux.
- 15 victoires récompensées par jour (Or et chance d'arme), remises à zéro à minuit ; une défaite ne coûte rien. Balayage sans combat quand une difficulté a ses 3 étoiles.
- Images des boss générées avec Gemini (WebP 1024 × 1024 dans `jouer/boss/`).

## Zone Exclusive : 3 nouveaux boss (2026-12-20)
- Un boss par élément manquant, chacun seul, chacun contré autrement (mécaniques dans battle.js, mecaniqueBoss au début de leur tour) :
  - Thalassa (Eau) : gagne une Vague à chaque tour (5 au plus) et se soigne de 2 % de ses PV max par Vague ; chaque critique reçu brise une Vague. Contre : les critiques. Défi : briser 6 Vagues.
  - Sylvaran (Nature) : sans brûlure, −30 % de dégâts subis et renvoie 15 % des dégâts directs ; en brûlure, +25 % de dégâts subis. Contre : les brûlures. Défi : le faire brûler 2 fois.
  - Auréa (Lumière) : scelle le héros à la plus grosse ATK ; à son tour suivant, Sentence 200 % sur lui, sauf s'il lui a infligé 5 % de ses PV max entre-temps. Contre : le burst du héros scellé. Défi : briser 2 Sceaux.
- Forces réglées comme Golgoth et Nyxara (équipe de référence du même rang : environ 75 à 85 % de victoires ; rang en dessous : presque jamais) :
  Thalassa 0.54 / 0.86 / 0.97 / 1.33, Sylvaran 0.575 / 0.95 / 1.06 / 1.28, Auréa 0.55 / 0.87 / 0.98 / 1.3.
  Tours pour la 2e étoile (médiane des victoires) : Thalassa 18/29/30/27, Sylvaran 18/25/27/29, Auréa 9/12/13/15.
- Images générées avec Gemini (WebP dans jouer/boss/). web.mjs accepte aussi un .svg provisoire pour un futur boss.

## Grondhal, Pyros et Isaure renforcés en fin de jeu (2026-12-20)
- Ils étaient T2 en fin de jeu (éveil +4, niv. 30) : Grondhal 40, Pyros 41,4, Isaure 44,3. Renforts seulement à l'éveil +2 et +4 : le début de jeu ne change pas.
  - Grondhal : Séisme recule la jauge de 30 % (éveil +2) ; 170 % ATK au lieu de 120 % (éveil +4).
  - Pyros : attaques à 125 % ATK et soin de 80 % des dégâts (éveil +2) ; Renaissance sans mort à ressusciter : 240 % ATK au lieu de 175 % (éveil +4).
  - Isaure : attaques, 60 % des dégâts rendus au lieu de 40 % (éveil +2) ; Moisson sacrée, 70 % au lieu de 50 % (éveil +4).
- Fin de jeu après coup : Grondhal 49,4, Pyros 49,9, Isaure 50 (T1). Évanne passe de 50 à 45,5 (T2) sans avoir changé : la note est relative à la médiane des healers. EQUILIBRAGE 18 → 19.

## Fin de jeu resserrée : 6 renforcés, 4 allégés (2026-12-20)
- Seulement les bonus d'éveil (+2 et +4) : le début de jeu ne change pas. EQUILIBRAGE 19 → 20.
- Trop forts en fin de jeu (bonus d'éveil trop gros) :
  - Célestia 61,8 → 50,2 : Silence de 2 tours (éveil +4) seulement sur les 2 ennemis qui ont le plus d'énergie, les autres 1 tour. Un essai avec un seul ennemi à 2 tours (et un recul de jauge à 25 %) la faisait tomber à 41.
  - Maréon 57,5 → 49 : à l'éveil +4, 4 coups de 80 % au lieu de 95 % ; +25 % de dégâts au lieu de +30 % (éveil +2).
  - Kaïra 57,3 → 51,5 : ignore 50 % de la DEF au lieu de 60 % ; +30 % de dégâts critiques au lieu de +35 %.
  - Morvaine 57,2 → 51,3 : −30 % ATK et 20 énergie volée au lieu de −35 % et 25.
- Trop faibles :
  - Ashkar 42,6 → 48,4 : Souffle à 150 % au lieu de 130 % (éveil +4).
  - Mirabelle 43,4 → 48,1 : le Double frappe à 90 % au lieu de 60 % (éveil +2).
  - Jin 43,9 → 48,5 : Lame unique 340 % au lieu de 300 % (éveil +4).
  - Belladone 44,8 → 48,7 : 180 % ATK et −40 % DEF au lieu de 170 % et −30 % (éveil +4).
  - Solenne 45 → 50 : Jugement 185 % au lieu de 170 % (éveil +4).
  - Évanne 45,5 → 50 : soin du Pacte 15 % au lieu de 10 % (éveil +4).
- Écart en fin de jeu : de 40–61,8 avant ces deux passes à 44,5–54,7. Les plus bas sont maintenant Ondine (44,5) et Zahra (44,7).

## Modules (jeu web, 2026-12-20)
- Nouvel équipement gagné dans la Zone Exclusive : 4 emplacements par héros (I : PV, II : ATK, III et IV : stat principale au hasard),
  raretés R / SR / SSR (1, 2 ou 3 stats secondaires), amélioration +0 à +15 contre de l'Or (une secondaire grimpe à +5, +10, +15).
  Données, tirages et stats : src/jeu/modules.js (pur, copié dans le jeu web) ; stats dans statsDe, effets à 4 pièces dans battle.js (sets4).
- Un set par boss : Basalte (Golgoth), Voile (Nyxara), Abysses (Thalassa), Ronces (Sylvaran), Zénith (Auréa), bonus à 2 et 4 pièces.
- Chaque victoire récompensée de la Zone (balayage compris) donne un module du set du boss. Rareté selon la difficulté (Pandémonium : 35 % SSR).
- Recyclage contre de l'Or (base selon la rareté + moitié de l'Or investi), recyclage automatique réglable (aucun, R, R et SR), 300 modules au plus.
- Équipement automatique selon la classe du héros (poids des stats par rôle, compare aussi les sets à 2 et 4 pièces).
- Killian a demandé que le jeu ne devienne pas plus facile : les adversaires portent les « modules attendus » à leur stade
  (modulesAttendus : stats moyennes, 4 sets différents donc aucun bonus de set). Paliers : Normal 3 R +5, Difficile R +10 → SR +10,
  Enfer SR +15 → SSR +15, Ultime SSR +15. Zone : Difficile R +10, Cauchemar SR +15, Pandémonium SSR +15 (Normal : aucun).
  Mesuré : équipe miroir avec les modules attendus ≈ 50 % sur les paliers (comme avant) ; sans modules, 2 à 28 %.
  Zone : équipe de référence avec modules 79 à 89 % ; Cauchemar allégé pour Nyxara, Thalassa, Sylvaran et Auréa (force −4 à −8 %).
- La tier list reste calculée sans modules (elle compare les héros eux-mêmes). Le bot Discord n'a pas de modules.
- Correctif : un combat en cours contre l'Ultime ou un palier Enfer était refusé au rechargement de la page (armes ennemies plus montées
  que leur éveil). La vérification accepte maintenant ces armes côté ennemi ; l'arme de l'Ultime passe à l'éveil +5 (mêmes stats, même effet).
- Images des modules (2026-12-20) : 20 icônes générées avec Gemini (5 sets × 4 emplacements), recadrées pareil et réduites à 256 px
  dans jouer/modules/<set>-<place 1 à 4>.png ; web.mjs les versionne (IMAGES_MODULES). Sans image, le dessin SVG reste en secours.

## Roderic et Maëra (SSR, 2026-12-21)
- Inspirés de Holden et Nahor (Etheria). Ils remplissent les deux cases vides : aucun SSR debuffer Feu ni Eau.
- Roderic (Feu, debuffer + DPS) : ses coups suivent sa DEF (90 de base), pas son ATK. Mode Exécution : 35 % de chances de contre-attaquer, +1 % par 20 DEF, 60 % au plus ; un seul tirage par action ennemie, contre-attaque jouée après l'action (ripostes), jamais en réponse à une autre contre-attaque, ni étourdi ou gelé.
- Maëra (Eau, debuffer + controller) : Noyade, nouveau malus (ni bonus ni bouclier reçus). Les bonus sont retirés avant de poser Noyade : l'immunité ne la protège donc pas. Pression : -10 % de jauge par bonus retiré ou bloqué, 30 % au plus par action (c.pression).
- Maëra à 120 % ATK et -20 % DEF demandait un réglage de 1.42 et restait à 45 % en fin de jeu : passée à 140 % (170 % à l'éveil +4) et -25 % DEF.
- Réglages : Roderic 0.90, Maëra 1.23 (50 et 48 % de victoires). Avec des modules SSR +15 : 52 et 47 % (Belladone 56 %). L'équipement automatique donne de la DEF à Roderic (roleModules).
- 3 000 combats sans eux identiques : EQUILIBRAGE reste à 22.
- Renforcés en fin de jeu à la demande de Killian (ils étaient T2 : 45,6 et 46,9) : à l'éveil +4, Sentence ardente 170 % DEF au lieu de 130 %, Verdict des profondeurs 185 % ATK au lieu de 170 %. Environ 48,6 chacun. Début de jeu inchangé. EQUILIBRAGE 22 → 23.

## Valka renforcée (2026-12-21)
- Elle était T2 dans les deux phases (43,5 et 45,4). Fureur solaire : coups à 185 % ATK au lieu de 160 %, soit environ 52 en début et 53 en fin de jeu. Choix de Killian.
- Essayés dans des copies : +8 % ATK par critique au lieu de +5 % (47,4 et 51,1, trop peu) ; les deux ensemble (55,3 et 57,1, trop fort). EQUILIBRAGE 23 → 24.

## Varr et Kaelen (SSR, 2026-12-21)
- Varr (Ombre, controller + support) : Fracture sort un ennemi du combat (ni tour, ni soin, ni bonus, ni bouclier, ni énergie), mais on peut le frapper. 2 tours, 1 seul sur un boss, le dernier ennemi debout ou un ennemi immunisé, puis 2 tours sans pouvoir être Fracturé. Analyses : 5 au plus, +3 % de dégâts d'équipe chacune.
- Kaelen (Lumière, DPS + support) : sa capacité le fait passer à la posture suivante, puis agit (Sabre, Rempart, Guide). La posture change AVANT l'effet, pour qu'il ait la réduction de dégâts pendant qu'il provoque (choix de Killian). Il commence en Soutien. Harmonie après les trois Voies.
- capaciteDe(u) et basiqueDe(u) (battle.js) donnent la capacité et l'attaque du moment : ne plus lire def.active dans un écran de combat.
- Réglages : Varr 0.86 (51 %), Kaelen 1.19 (52 %). 1 500 combats sans eux identiques : EQUILIBRAGE reste à 24.

## Bramgar et Tilleul (SSR, 2026-12-22)
- Bramgar (Feu, support) : Livraison donne un objet pour tout le combat, dans l'ordre Arme, Trousse de soin, Bouclier (Jetpack à l'éveil +4), puis une amélioration, puis de l'énergie. L'Arme est livrée dès le début du combat : sans ça il livrait trop tard (34 % de victoires). Objets à +25/+25/+30 % (+35/+35/+45 % améliorés), 5 % des PV max par tour au porteur.
- Tilleul (Nature, healer) : n'attaque jamais (Méditation soigne 15 % de ses PV max), Enseignement fait d'un allié son Disciple (+25 à +45 % ATK, +15 à +25 % VIT, 6 % des PV max par tour). +50 énergie si le Disciple tombe ; seul, il frappe.
- Objets et Disciple ne sont pas des bonus (compteurs u.c.objet, u.c.disciple) : Rielle, Maëra et Thémis ne peuvent ni les voler ni les retirer.
- REGLAGE : bramgar 1.01, tilleul 1.18 (48 % de victoires tous les deux, objectif 48,5 %).
- Tilleul, refonte (même jour) : Dernière leçon remplace Patience. Si son Disciple devait tomber, Tilleul tombe à sa place et le Disciple garde 30 % de ses PV max (d'abord « les PV restants de Tilleul » : trop fort, 59 %). Quand Tilleul tombe, ses Disciples passent au niveau 3. Attaque de base Démonstration : le Disciple frappe la cible à 45 % de son ATK (60 % était trop fort) et Tilleul le soigne de 8 % de ses PV max ; sans Disciple, Méditation. REGLAGE 0.86 (50 % ; niveau 10 : 57 %, à surveiller). EQUILIBRAGE 25.

## Jin refait (2026-12-22)

- Il était T0 en début et en fin de jeu et présent dans 69 des 128 meilleures équipes du guide (42 fois avec Tilleul) : camouflage presque permanent (3 tours au départ, 2 après chaque Lame unique) et bonus par allié tombé, que le sacrifice de Tilleul déclenchait aussi.
- Nouveau kit, maître du iaï : Concentration (0 à 3, +1 au début de son tour et à chaque attaque de base, +10 de crit chacune). Iaï, Lame unique : 160 % ATK + 50 % par Concentration consommée, +40 % sous 30 % de PV, garde 1 Concentration sur un K.O. Camouflage 1 tour au départ seulement. Riposte à 60 % ATK à 3 Concentration, une fois par tour, seulement contre un coup sur lui seul (pas une zone).
- Retirés : bonus par allié tombé, camouflage après Lame unique, effets du dernier debout. Éveils : +2 commence avec 1 Concentration, +4 Lame unique ignore 25 % de la DEF.
- La frappe de la Démonstration de Tilleul ne donne pas de Concentration. EQUILIBRAGE 26. REGLAGE jin 1.06 → 1.30, tilleul 0.86 → 0.88 (environ 48-49 %).

## Aldric, Maréchal de Fer (SSR Nature, 2026-12-22)

- Général qui ne sert qu'avec des soldats (alliés R et SR). Ordre de charge : 90 % ATK, puis son Capitaine joue sa propre attaque de base. Assaut général : chaque soldat joue son attaque de base, +15 % de jauge, puis le soldat qui a fait le plus de dégâts est promu (Caporal +10 %, Sergent +20 % et pas d'étourdissement, Capitaine +30 % ; un seul Capitaine, un Sergent le remplace s'il tombe). Sans soldat : 200 % ATK seul.
- Discipline de fer (DISCIPLINE dans battle.js) : escouade complète (3 soldats), R +155 % et SR +102 % en ATK, DEF et PV max, +10 % VIT ; moitié avec 1 ou 2 soldats. Une fois par combat, le premier soldat qui devrait tomber garde 1 PV.
- Pourquoi si haut : un SSR a 1,9 fois les stats d'un R. Avec +20 %, une escouade de R gagnait 0 % contre des équipes de SSR. Mesures (contre équipes types SSR, niveaux 10 et 30) : Aldric + 3 R 50 %, + 3 SR environ 48 %, équipes mixtes avec des SSR 0 à 3 %, Aldric + 3 SSR 17 % (voulu).
- Si Aldric tombe, ses soldats perdent la Discipline de fer (ATK, DEF, VIT, et leurs PV max en proportion) et leurs grades (demande de Killian). Sans compensation, l'escouade tombait à 26 % (R) et 18 % (SR) : les ennemis visent Aldric. D'où ses PV et son ATK plus hauts (REGLAGE 1.35) et le SR à +102 %. Mesures finales : + 3 R 53 %, + 3 SR 48 %, mixtes 0 à 2 %, + 3 SSR 20 %.
- REGLAGE aldric 1.35, fixé à la main : ne pas lancer equilibrer sur lui, il mesure avec des coéquipiers SSR et gonflerait ses stats. La tier list (équipes de SSR) le classe en bas, c'est voulu.

## Rééquilibrage de fin de jeu après le nouveau ciblage (2026-12-22)

- Depuis que tout le monde vise l'ennemi qui a le moins de PV, les notes de fin de jeu allaient de 37 à 60 % (hors Aldric). Elles vont maintenant de 45 à 54 % (écart-type 6,0 → 2,1), vérifié sur deux séries de combats. En début de jeu : écart-type 6,7 → 4,3.
- Décalés seulement en fin de jeu : bonus d'éveil. Baissés : Pyros, Naïa, Kaelen, Hestia. Montés : Isaure, Ondine, Zahra (-25 % ATK en plus), Tilleul (son Disciple frappe à 70 % ATK dans la Démonstration, éveil +2).
- Décalés dans les deux phases, ou ajustement fin : REGLAGE (PV et ATK), ce qui change aussi le début de jeu. Baissés : Malrik, Valka, Belladone, Roderic, Sybil. Montés : Séverine, Liora, Orphéa, Ysolde, Elwyn, Rielle, Grondhal, Ondine, Maëra, Ashkar.
- Séverine est très sensible à son réglage : 16 % de victoires en fin de jeu à 0.83, 51 % à 0.99, 65 % à 1.06. Ne la modifier que par pas de 0.01.
- Aldric n'a pas été touché. EQUILIBRAGE 29 → 30.
- Effet de bord mesuré : ses escouades perdent 7 à 8 points contre des équipes de SSR (niveaux 10 / 30 : + 3 R de 42 / 47 % à 34 / 40 %, + 3 SR de 43 / 56 % à 35 / 49 %). À revoir à la main.
- Zone Exclusive : 0 à 4 points de victoires en plus pour l'équipe de référence ; paliers d'entraînement toujours vers 50 %.

## Aldric renforcé (2026-12-22)

- Le rééquilibrage de fin de jeu avait fait baisser ses escouades (voir plus haut). Discipline de fer, escouade complète : R +165 % au lieu de +155 %, SR +106 % au lieu de +102 % (la moitié avec 1 ou 2 soldats, comme avant). Son REGLAGE reste à 1.35.
- Mesures (moyenne des niveaux 10 et 30, règles communes et rapides, contre des équipes types de SSR) : + 3 R 51 %, + 3 SR 49,5 %, + 2 R et 1 SR 50 %. Toujours inutile avec des SSR, comme voulu : + 2 SR et 1 SSR 3 %, + 3 SSR 16 % (inchangé).
- Pour le régler : changer DISCIPLINE (battle.js), qui ne profite qu'aux soldats. +10 points de Discipline pour les R donnent environ +8 points de victoires. EQUILIBRAGE 30 → 31.

## Tour du jeu web (2026-12-22)

- Équipe de départ : `slotsDe` n'enregistre plus l'équipe automatique tant que le joueur n'a aucun personnage (sinon une équipe vide restait figée après l'invocation de départ).
- Équipe vide : Combat, Zone et Entraînement affichent `EQUIPE_VIDE` (combats.js), avec un bouton « Équipe auto ».
- La scène d'invocation ignore l'événement « close » s'il arrive après sa réouverture (elle restait vide).

## Dorian, Lame Virtuose (2026-12-23)
- SSR Lumière DPS. Style : rang D à S (`c.style` 0 à 4, `RANGS` dans battle.js). +1 rang après chaque action (`styler`), -1 rang par coup direct d'un ennemi (dans `frapper`).
- Par rang : +5 % ATK et +5 % VIT. Estoc : C jauge +25 %, B 2e ennemi à 50 % ATK, A vol de vie 20 %, S double ces trois bonus.
- Grand Final : 120 % ATK + 40 % par rang, sans perte de rang. Éveils : +2 commence au rang C, +4 ignore 30 % de la DEF.
- Réglage 1,29 : 49 % de victoires (niveau 10 53 %, éveil +4 niveau 30 54 %). EQUILIBRAGE 32.
- Tier list : recherche des équipes accélérée (balayage commun des équipes, puis affinage par personnage) : environ 22 min au lieu de 45.

## Aéline, la Jeune Régente, et Sire Bastien (2026-12-23)
- SSR Lumière support+healer qui n'attaque jamais. Son chevalier, Sire Bastien, est une 5e unité de son camp (uid <camp>4, `c.invoque`), créée avec le combat mais absente (0 PV, `c.absent`) jusqu'à sa première capacité. Il n'est pas dans la collection (`BASTIEN` dans battle.js), il a sa carte en combat (img/bastien.jpg, cartes/bastien.png, source illustrations/invoques/bastien.png).
- Les comptes de « toute l'équipe » l'ignorent : escouade d'Aldric, « À couvert », KO ennemis (Bruyère), résurrection de Pyros, Disciple de Tilleul.
- Appel aux armes : Bastien entre (100 % PV), revient (50 %), ou prend du galon (Écuyer 70 % des stats d'Aéline, Chevalier +20 %, Paladin +40 % et insensible aux critiques) ; déjà Paladin, il frappe. Puis le Ralliement selon le rôle principal de chaque allié.
- Couronne : Bastien prend les coups sur une seule cible qui visent Aéline (+10 % ATK par coup, 3 au plus). +8 % ATK et DEF à l'équipe tant qu'elle est debout. Bastien tombe : +50 énergie ; Aéline tombe : il quitte le combat.
- Éveil +2 : il arrive directement Chevalier (au lieu d'être là dès le début : 62 % de victoires à l'éveil +4). Réglage 0,81 : 52 % de victoires (niveau 10 54 %, éveil +4 niveau 30 61 %, à surveiller).

## Sire Bastien devient un vrai personnage (EQUILIBRAGE 33)
- Bastien garde 70 % des stats d'Aéline (sa VIT entière au lieu de ×0.95) et gagne une capacité et un passif à lui. Essayé à 100 % puis 85 % : c'est un 5e combattant, qui gagne en force à mesure que les combats s'allongent (niveau 30 : 13,6 tours contre 11,2 au niveau 10) ; plus il porte la force d'Aéline, plus elle grimpe en fin de jeu.
- Coup de taille : 100 % ATK ; Paladin, il touche aussi un 2e ennemi à 50 %.
- Lame du Serment (capacité) : 160 % ATK, bouclier de 15 % de ses PV max pour lui et Aéline (2 tours), puis provoque 1 tour. Il peut désormais lancer sa capacité (avant, les unités invoquées ne le pouvaient pas).
- Serment du Lige : il prend toujours les coups sur une seule cible qui visent Aéline. Chaque fois qu'Aéline joue, il fait une attaque de base et gagne 1 Serment (+10 % ATK et DEF, 3 au maximum), tous perdus s'il tombe. Paladin : plus aucune immunité (critiques, gel, étourdissement) ; son attaque de base touche 2 ennemis.
- Pour compenser, le réglage d'Aéline passe de 0.81 à 0.65 (52 % de victoires). Ses stats servant de base à Bastien, il baisse aussi un peu ; ses bonus font la différence.
- À surveiller : éveil +4 niveau 30 à 71 % (61 % avant).
- Bénédiction royale (attaque de base d'Aéline) : chaque allié récupère 10 % de ses PV max (au lieu de 5 %) ; réglage d'Aéline 0.76 → 0.71.

## Aéline : Bastien arrive plus tôt (2026-12-23, EQUILIBRAGE 34)
- Constat : Bastien arrivait au tour 2,5 et jamais dans 26 % des combats au niveau 10. Aéline était moyenne au début (48 %) et trop forte à la fin (58 %).
- Appel rapide : elle commence avec +30 énergie. C'est le levier le plus fort (+13 points au niveau 10, +7 à l'éveil +4 niveau 30).
- Entrée fracassante : Bastien fait une attaque de base dès qu'il entre ou revient.
- Éveil +2 : Promotion (à 3 Serments, il gagne un grade, une fois par combat, `c.promu`) à la place de l'arrivée directe en Chevalier.
- Compensation : réglage 0,71 → 0,625 (PV et ATK -12 %).
- Mesuré sur 16 000 combats par phase : 53 % au niveau 10, 55 % à l'éveil +4 niveau 30. Bastien arrive au tour 1,7 et manque dans 13 % des combats au niveau 10.

## Aéline, éveil +4 : Bastien dès le début du combat (2026-12-23, EQUILIBRAGE 35)
- Demandé par Killian : remplace « Ralliement plus fort » (70 % et 10 %). Le Ralliement reste à 60 % et 8 % à tous les éveils.
- Bastien est posé Écuyer, avec 70 % de ses PV, après les bonus de début de combat. Le premier Appel aux armes le fait donc passer Chevalier.
- Mesuré à l'éveil +4 niveau 30 (55 % avant) : 60 % avec tous ses PV, 56 % avec 70 % (choix de Killian), 52 % avec 50 %. Le niveau 10 ne change pas (53 %).
- Bug corrigé : avec Sylvaris ou Cœur de Titan dans l'équipe, le bonus de PV max rendait ses PV à Bastien alors qu'il était encore absent. Il se battait sans être affiché.

## Serments de Bastien : jamais perdus, consommés à 3 (2026-12-23, EQUILIBRAGE 35)
- Demandé par Killian : on voyait trop peu le Paladin (27 % des combats en fin de jeu, 0 % au niveau 10).
- Bastien garde ses Serments quand il tombe. À 3, il les consomme et monte d'un grade, à tous les éveils et sans limite par combat. Paladin, il les garde (3 au maximum).
- Éveil +2 : la Promotion devient la règle de base, remplacée par l'Adoubement : à chaque nouveau grade, chaque allié gagne un bouclier de 5 % de ses PV max (2 tours). À 10 %, elle gagnait 2 points de plus.
- Compensation : réglage 0,625 → 0,59 (PV et ATK -6 %). Mesuré sur 24 000 combats par phase : 50 % au niveau 10, 57 % à l'éveil +4 niveau 30. Paladin dans environ 45 % des combats en fin de jeu, 10 % au niveau 10.

## Énergie au maximum dès le début du combat (2026-12-23, EQUILIBRAGE 36)
- Demandé par Killian : `energieDepart` passe de 50 à 100, pour tout le monde (héros, adversaires, boss), sur le web et le bot. Chaque personnage peut lancer sa capacité dès sa première action.
- Bonus d'énergie de départ devenus inutiles, remplacés : Nérée (Ressac) rend 15 énergie (22 à l'éveil +2) à chaque allié Eau qui lance sa capacité, elle comprise ; Aéline avance sa jauge de tour de 30 % au début du combat, donc Bastien arrive presque toujours au tour 1 ; l'Arme livrée au départ par Bramgar avance la jauge de son porteur de 20 % (ses 15 énergie étaient perdues). Compensation : PV et ATK d'Aéline -8 %.
- Difficulté mesurée avec les équipes de référence : paliers 46 à 53 % (48 à 52 % avant), Zone 66 à 93 % (60 à 92 % avant). Pas de réglage nécessaire.

## Rééquilibrage après l'énergie au maximum (2026-12-23, EQUILIBRAGE 36)
- Les héros qui montent en puissance lançaient leur première capacité à vide. Jin commence avec 1 Concentration (2 à l'éveil +2), Dorian au rang C (B à l'éveil +2).
- Éveils : Bramgar donne 15 énergie par objet (40 à l'éveil +2) ; le Disciple de Tilleul frappe à 110 % à l'éveil +2 (70 % avant) ; Aéline : Adoubement 3 % (5 % avant), Bastien revient avec 40 % de ses PV (50 % avant), et à l'éveil +4 il commence sans énergie, comme à chaque appel.
- Réglages PV et ATK : 17 SSR et tous les SR et R. Les R et SR allaient de 38 à 67 % juste après le changement (31 à 70 % avant), ils vont maintenant de 48 à 54 %.
- SSR en fin de jeu, hors Aldric : 46,5 à 54,4 % (38 à 60 % juste après le changement). Escouades d'Aldric : 48 à 52 %, Discipline de fer inchangée.
- Aéline : 50 % au début, 54,4 % en fin de jeu.

## Textes courts sur les boutons de combat du jeu web (2026-12-23)
- Les capacités et attaques au texte trop long ont un résumé sur le bouton (COURT_CAPACITE et COURT_ATTAQUE, jouer/arene.js), sans valeurs qui changent avec l'éveil. Le texte complet reste sur la fiche et au survol.
- Un nouveau personnage au texte long (plus de 90 caractères environ) doit y avoir son résumé.

## Sire Bastien : une illustration par grade (jeu web)
- Écuyer : illustrations/invoques/bastien-ecuyer.png, Chevalier : bastien.png, Paladin : bastien-paladin.png. Images du site : img/ et cartes/ sous le même nom (page.mjs ne les supprime pas, INVOQUES).
- En combat, la carte change d'illustration à chaque nouveau grade, avec un éclat doré (classe adoube). Le bot Discord ne change pas.

## Aéline retouchée (EQUILIBRAGE 37)
- Retirés : le Conseil royal (+8 % ATK et DEF à l'équipe) et l'ancien Adoubement (bouclier de 3 % à chaque allié).
- Éveil +2, Adoubement : à chaque nouveau grade, Bastien seul reçoit un bouclier de 20 % de ses PV max (2 tours).
- Si Bastien tombe, la jauge de tour d'Aéline se remplit (au lieu de +50 énergie).
- Appel aux armes, Bastien déjà Paladin : il se soigne de 30 % de ses PV max et reçoit un bouclier de 30 % (au lieu de frapper).
- Ralliement retiré, remplacé par la Proclamation royale : à chaque Appel aux armes, chaque allié régénère 8 % de ses PV max par tour et gagne +20 % DEF, pendant 2 tours.
- Plus d'avance de 30 % de sa jauge au début du combat (Appel rapide retiré) : c'était le plus gros levier, Bastien arrivait au tour 1 et le combat était vite plié.
- Stats de Bastien selon son grade (STATS_GRADE) : Écuyer 40 %, Chevalier 70 %, Paladin 120 % de celles d'Aéline (au lieu de 70 % fixe et +20 / +40 % de bonus). S'il tombe (ou part avec Aéline), il redevient Écuyer et perd ses Serments (retour sur la règle du 23/12).
- Serments : chaque attaque de base de Bastien lui en donne 1 (avant : chaque action d'Aéline). Il fait toujours une attaque de base chaque fois qu'Aéline joue.
- Réglage d'Aéline remonté à 0.76 (0.54 avant) : ses stats étaient ridiculement faibles, car toute sa force venait de son kit. Mesuré : 51 % (niveau 10 48 %, éveil +4 niveau 30 61 %).

## Aéline plus forte en début de jeu (EQUILIBRAGE 38)
- Grades de Bastien : Écuyer 55 %, Chevalier 75 %, Paladin 100 % des stats d'Aéline (au lieu de 40 / 70 / 120 %). Il est utile dès son arrivée et s'emballe moins en fin de jeu.
- Les Serments ne font plus monter Bastien en grade : seul l'Appel aux armes le promeut. Il en garde 3 au maximum (+10 % ATK et DEF chacun) tant qu'il est debout, et les perd s'il tombe.
- Essai écarté : 2 Serments pour devenir Chevalier. Il aidait surtout la fin de jeu, et le réglage serait tombé à 0.66.
- Réglage d'Aéline fixé à la main à 0.85 (choix de Killian, au-dessus de l'objectif). Mesuré : niveau 10 54 %, éveil +4 niveau 30 63 %, moyenne 59 %.

## Des héros méta, assumés (2026-12-24, EQUILIBRAGE 39)
- Choix de Killian : certains héros peuvent être plus forts que les autres. Les passes d'équilibrage vers 50 % rabotaient leurs effets signature. Les simulations servent à informer, plus à tout ramener au même niveau.
- Sire Bastien garde son grade quand il tombe (il perd toujours ses Serments). S'il quitte le combat avec Aéline, il redevient Écuyer. Paladin en fin de jeu : 14 → 20 % des combats. Réglage d'Aéline inchangé (0.85).
- Bonus d'éveil rendus (retirés les 20 et 22/12) : Célestia (Silence 2 tours sur tous les ennemis), Kaïra (60 % de la DEF ignorée, +35 % de dégâts critiques), Morvaine (-35 % ATK, 25 énergie), Maréon (4 coups de 95 %, +30 %), Pyros (80 %, 45 % PV, 240 % ATK), Hestia (45 %), Naïa (15 % et 20 %), Kaelen (310 %, 16 %, +30 énergie).
- Réglages rendus : Malrik 1.35, Valka 1.23, Sybil 1.06, Roderic 0.9, Vaëlor 1.34, Varr 0.86, Solenne 1.41.
- Effets signature renforcés : Orphéa (mélodies +15 % ATK, soin 90 % ATK), Rielle (+5 % ATK par queue, commence avec 2 queues, 3 à l'éveil +2), Tilleul (Disciple à 25 / 40 / 55 % ATK, Démonstration 130 % à l'éveil +2), Ondine (marée +5 % VIT), Dragan (+40 % ATK), Évanne (attaque de base : 6 % des PV max), Mirabelle (Double 80 %, 110 % à l'éveil +2), Elwyn (bouclier de surplus 30 / 40 %), Thémis (+8 % par Faute), Séverine (exécution sous 20 %), Ashkar (+60 / +90 % sur les ennemis qui brûlent).
- Méta attendue en fin de jeu : Kaïra, Célestia, Morvaine, Orphéa, Maréon, Aéline, Rielle.

## Aldric renforcé après les héros méta (2026-12-24, EQUILIBRAGE 40)
- Les SSR plus forts d'en face avaient fait reculer ses escouades. Discipline de fer, escouade complète : R +175 % au lieu de +165 %, SR +120 % au lieu de +106 % (la moitié avec 1 ou 2 soldats, comme avant).
- Rien d'autre ne change : ni ses stats (REGLAGE 1.35, fixé à la main), ni les autres héros. Avec des SSR, il reste volontairement faible.

## Thémis et Séverine méta en fin de jeu, DPS de départ (2026-12-24, EQUILIBRAGE 41)
- Demande de Killian : les deux plus fortes en fin de jeu. Seul l'éveil +4 change, donc pas le début de jeu. Thémis : Grand Procès à 5 % de ses PV max par coup au lieu de 4 % (47 → 58 %). Séverine : Glas funèbre à 230 % ATK au lieu de 190 % (47 → 57 %).
- Essayés et écartés, trop au-dessus des autres méta : en plus, +12 % de dégâts par Faute et exécution sous 30 % (65 et 61 %).
- Jeu web, invocation de départ : le SSR DPS est Ashkar, Jin ou Maréon (DEPART_SSR). Rielle et Valka sont retirées : trop fortes au début, et le tirage se relance gratuitement.

## Bannière débutant : un bon héros par rôle (2026-12-25, jeu web)
- 8 choix (VEDETTES dans jouer/moteur/web.js) au lieu des 21 SSR Feu, Eau et Nature, très inégaux pour un débutant : Kaïra (DPS monocible), Séverine (DPS de zone), Rielle (DPS voleur), Roderic (debuffer), Naïa (healer), Vaëlor (tank), Orphéa (support), Célestia (contrôleur). Lumière et Ombre sont permises, à la demande de Killian. Aucun n'est un DPS de départ, donc pas de doublon.
- Valka est écartée (vedette de l'autre bannière), Aldric aussi (inutile avec des SSR).
- Un joueur qui avait choisi un autre héros le garde tant qu'il ne change pas.

## Tier list par mode de jeu (2026-12-25)
- Demande de Killian, sur le modèle de Prydwen (Etheria: Restart) : une tier list par mode (Début de jeu, Fin de jeu, puis les 5 boss de la Zone Exclusive), des filtres (nom, rareté, élément) et une carte au survol avec le rang dans chaque mode. Les rangs sont aussi en haut de la fiche des SSR, donc visibles sur téléphone.
- Boss : 20 000 combats par boss en Pandémonium, équipes type de SSR avec armes SSR et modules attendus, même calcul de note que les deux autres listes. Le boss est renforcé de 30 % (DURCI) : au vrai réglage, 86 à 94 % des équipes gagnent et rien ne départage les héros.
- Seuils des boss plus larges (T0 dès 75, T1 dès 40), car un héros y change beaucoup plus le résultat. SR en T3 et R en T4 partout, sans mesure.
- `npm run page` relit ZONE et DIFFICULTES dans jouer/moteur/web.js, et ne refait la liste d'un boss que si un héros ou ce boss a changé (environ 7 s par boss).
- Même jour : « Début de jeu » et « Fin de jeu » n'étaient pas des modes, et la liste de début testait 4 SSR au niveau 10, ce qu'aucun débutant ne possède. Il reste 6 boutons : Entraînement (l'ancienne liste Fin de jeu, mêmes notes) et les 5 boss. La note de début est toujours calculée dans donnees.json, pour l'équilibrage, mais n'est plus affichée.

## Renforts dans la spécialité de chacun (2026-12-25, EQUILIBRAGE 42)
- Principe de Killian : un héros de zone est fort contre un groupe et faible contre un ennemi seul, c'est son identité. Pas de bonus de dégâts de zone contre une cible unique, et un T2 contre un boss n'est pas à corriger si c'est la faiblesse normale du héros. De même, les boss ignorent le gel et l'étourdissement : pas d'effet de remplacement pour Skadi, Grondhal ou Vaëlor.
- Isaure : la capacité rend 80 % des dégâts (130 % à l'éveil +4) au lieu de 50 (80). Ashkar : 150 % ATK (175) au lieu de 130 (150). Dragan : 250 % ATK (310) au lieu de 220 (270). Sylvaris : bonus de 3 tours au lieu de 2. Maëra : la Noyade bloque aussi les soins, et un soin bloqué recule la jauge comme un bonus bloqué.
- Orphéa, Zahra, Dorian et les autres héros méta ne sont pas touchés.

## Lumière et Ombre un cran au-dessus (2026-12-25, EQUILIBRAGE 43)
- Principe de Killian : les héros Lumière et Ombre gardent une certaine supériorité. À rôle égal, leur avance en Entraînement était tombée à 1 point (DPS) et 2 points (healers) ; elle passe à environ 5 et 4 (2,5 pour les debuffers, 6 pour les contrôleurs et supports).
- Malrik : ombres à 30 % ATK par attaque (20), capacité 250 % (220). Kaelen : Offense +40 % ATK (25), Voie du Sabre 280 % et 350 % à l'éveil (250 et 310), Harmonie +80 % (60). Évanne : soin de 12 % et 18 % (10 et 15). Vaëlor : renvoi de 60 % et 80 % (50 et 65), survie avec 15 % et 30 % des PV (1 PV et 15 %). Solenne : 160 % et 210 % (140 et 185). Dragan : +50 % ATK au-dessus de la moitié de ses PV (40).
- Solenne et Séverine restent faibles contre un boss seul : ce sont des héros de zone.
- Pour vérifier l'avance, comparer Lumière et Ombre aux autres éléments à place égale dans l'équipe : la note de la tier list est relative au SSR médian de chaque place.
- Monter et baisser (demande de Killian) : ne pas seulement renforcer les faibles, baisser aussi les héros forts sans raison. En deux jours, les dégâts par tour avaient pris 10 % et les victoires contre les boss renforcés étaient passées de 51 à 66 %. À mesurer à chaque série de changements.
- Baissés : Zahra (Venin à 5 doses au lieu de 8 : héroïne de zone, elle était T0 contre les 5 boss), Orphéa (mélodie à +12 % ATK au lieu de 15 : seule T0 dans les 6 modes), Sylvaris (+20 % et +30 % ATK et DEF au lieu de 25 et 35, toujours 3 tours), Maëra (un soin bloqué par la Noyade ne recule plus la jauge ; un bonus ou un bouclier bloqué, si).
- Varr, Dorian et Séverine : renforts essayés puis retirés, ils étaient déjà T0 dans leur spécialité. Célestia et Morvaine restent méta, c'est voulu.

## De vrais sons (2026-12-25)
- Killian ne veut plus des sons fabriqués par le navigateur : jouer/sons.js joue les fichiers de jouer/sons/. Premier essai avec des bruitages CC0 mélangés, refusé. Les sons viennent maintenant surtout de Pixel Combat (Helton Yan, CC BY 4.0), fait pour les combats de JRPG en pixel art, presque sans retouche.
- Les auteurs doivent rester cités : ligne dans le menu du jeu et jouer/sons/CREDITS.txt. La mettre à jour si un son change d'origine.
- Format WAV mono 44,1 kHz : lu par tous les navigateurs, iPhone compris. Augmenter V dans sons.js quand un fichier change.
- Les sons répétés (coups, critiques, lames, éléments, gains) ont 2 à 4 versions et une hauteur un peu variable. Chargés au premier geste du joueur ; un son arrivé plus de 0,4 s trop tard n'est pas joué.

## Menu commun des armes et des modules (2026-12-25)

- Avant, toucher une carte l'équipait aussitôt, et « Améliorer », en bas, ne disait pas sur quelle pièce il agissait. Jugé difficile à comprendre.
- Maintenant (`jouer/atelier.js`, inspiré d'Etheria) : la pièce choisie à gauche, la liste à droite. Toucher une pièce la montre ; seul « Équiper » ou « Remplacer » l'équipe.
- La fiche montre les vraies stats du héros avant et après, le bonus de set perdu et à qui la pièce est prise.
- « Améliorer » concerne la pièce affichée : niveau avant et après, stat avant et après, coût, puis un seul bouton.
- Le menu reste ouvert après une action. Son message s'affiche dans la fiche : le bandeau du jeu passe derrière une boîte ouverte.

## Jeu web : deux styles, Rétro et Moderne (25/12/2026)
- Le joueur choisit dans le menu, sous le son. Le Rétro reste le style par défaut et ne change pas ; le choix est gardé dans le navigateur.
- Le Moderne est une feuille à part (`jouer/moderne.css`, icônes dans `jouer/moderne/`), posée par-dessus `style.css` seulement quand il est choisi. `jouer/style.js` gère le choix et donne `moderne()` aux dessins faits en code (cristal, effets, révélation).
- Style : fond gris très sombre, police haute et serrée, traits fins, une seule couleur vive (celle du héros), doré réservé aux SSR. Pas de néon, de dégradé violet ni d'effet verre.
- **Les images des héros, des boss, des armes, des modules et des attaques sont les mêmes dans les deux styles** : ni nouvelle illustration, ni lissage. Seuls les décors changent.
- Tout nouvel écran doit être vérifié dans les deux styles.

## Site du guide : refait en style Moderne (25/12/2026)
- Trois pages dans une barre toujours visible : Personnages, Tier list, Règles, et le bouton Jouer. Le bandeau animé et le thème clair sont supprimés.
- Personnages : des cartes par défaut, l'ancien tableau reste disponible (« Tableau ») pour comparer les textes. Filtres communs aux personnages et à la tier list ; la recherche trouve aussi un effet (« brûlure »).
- Tier list : les portraits et les noms seulement, pour voir un rang d'un coup d'œil ; ce que le héros apporte est dans la carte au survol. La méthode de calcul est repliée en bas.
- Fiche : compétences avant les équipes, et boutons précédent / suivant dans l'ordre de la liste d'où l'on vient.
- Même règle que le jeu : images des héros jamais retouchées. Les icônes viennent de `jouer/moderne/`. Les adresses (#tier-list, #kaira) n'ont pas changé.

## Site du guide : disposition à la Prydwen (25/12/2026)
- Demande de Killian : s'inspirer beaucoup de la tier list de Prydwen (Etheria). On reprend la disposition, pas leurs images ni leurs textes, et sans publicité.
- Menu à gauche (en bas sur téléphone) : Personnages, Comparer (l'ancien « Tableau »), Tier list, Règles, Jouer. Il remplace la barre du haut.
- Tier list : « Vue par rang » (un mode, une colonne colorée par rôle, rangs en aplats de couleur) et « Vue tableau » (les SSR et leurs 6 rangs, triables par mode).
- Les effets sont de retour sous les portraits, en couleur : vert aide l'équipe, rouge affaiblit l'ennemi, bleu dégâts et mécanique propre. Le tri se fait dans `sorte()`, dans page/modele.html : à compléter si un nouvel effet tombe dans la mauvaise couleur.
- Aucune image de héros en décor assombri ou agrandi : seulement les boss et des icônes.

## Jeu web : invocation du style Moderne

- **Affiche à la place du cristal** : chaque bannière montre ses héros en grand (vedette ou héros choisi seul ; trois SSR du jour pour la permanente, un Lumière et un Ombre pour Éclipse, les trois DPS de départ pour l’invocation offerte). Les images ne sont pas retouchées, seulement cadrées et fondues au bord.
- **On ouvre un paquet de cartes**, pas un cristal (Killian n’aimait pas le cristal) : il est imprimé avec le héros de la bannière, et le joueur le déchire en glissant, ou le touche. Il n’annonce jamais la rareté.
- **Dos des cartes : celui du Rétro sans les pixels** (demandé par Killian, après un essai avec « VG » puis une rosace) : cristal, hexagones et coins coupés, à la couleur de la bannière. Il ne change de couleur que pendant le suspense, violet puis doré. Dessin : `dosCarte`, `rituel.js`. Le devant a la même découpe et le même cadre (`cadreCarte`), à la couleur de la rareté. Sur la permanente et au départ, le dos prend le bleu de la rareté R (un bleu plus vif a été refusé).
- **Sur les cartes, seulement « Nouveau ! »** : ni l’éveil gagné, ni les Cristaux.
- **Une couleur vive par bannière**, l’or restant aux SSR (et aux héros Lumière). Le bouton x10 reprend l’angle coupé du bouton « Combattre ».
- Le code est dans `jouer/rituel.js` et `jouer/moderne.css` ; le Rétro garde son écran et son animation (`app.js`).

## Missions du jour et de la semaine (jeu web, 25 décembre 2026)

- 5 missions du jour (30 Cristaux et 1 000 Or chacune) et un bonus à 4 sur 5 (100 Cristaux et 3 000 Or), pour qu'un débutant qui ne bat pas encore les boss puisse l'avoir. Remise à zéro à minuit, heure de Paris.
- 5 missions de la semaine (150 Cristaux et 5 000 Or chacune) et un bonus quand les 5 sont faites : 1 module SSR, set au choix. Remise à zéro le lundi.
- Au plus 2 500 Cristaux par semaine, soit environ 25 % de plus pour un joueur en Normal et 12 % pour un joueur avancé.
- La série et le balayage comptent comme des combats gagnés. Une amélioration = un niveau gagné. L'énergie achetée ne compte pas, seulement celle dépensée.
- Rien n'est perdu : une récompense terminée mais pas prise est versée d'office à la remise à zéro, et le module à choisir reste en attente.
- Règles dans `jouer/moteur/missions.js`, fenêtre dans `jouer/missions.js`. Le bot garde ses propres quêtes.

## Tuto de départ et cadeau de 400 invocations (jeu web, 25 décembre 2026)

- Un nouveau joueur commence avec 0 Cristal (3 000 avant), 1 500 Or et l'invocation de départ offerte.
- 9 quêtes, une à la fois sur l'accueil, 500 Or chacune : tirage de départ, Facile 1, équiper une arme, héros niveau 3, Facile 2, Facile 3, Normal 1, Golgoth en Normal, équiper un module. Aucune ne dépend de la chance ou d'un doublon.
- La dernière donne 40 000 Cristaux (400 invocations, environ 9 SSR et 36 héros différents) et 30 000 Or.
- Invocations, Signal du jour, coffre, missions et cadeaux de début s'ouvrent à la fin du tuto. Les Cristaux gagnés en combat avant (environ 800) sont gardés.
- Simulé sur 60 comptes sans Cristaux, en automatique : tout se gagne en 2 essais au plus.
- Une partie commencée avant le tuto (`libre: 1`) garde tout ouvert ; ses quêtes déjà remplies se prennent d'un coup dans « Débuts ».
- Objectifs de début réduits à 6 : héros niveau 10, équiper 4 armes, arme niveau 5 (10 avant), Normal 3, les 5 boss en Normal, Difficile 1. Retirés : 15 et 25 héros (finis d'office avec 400 invocations), éveiller un héros ou une arme (chance), et ceux repris par le tuto.
- Règles dans `jouer/moteur/tuto.js`, affichage dans `jouer/tuto.js`.

## Jeu web : préparer son équipe avant chaque combat (26/12/2026)

- « Combattre » (entraînement et Zone) ouvre un écran de préparation (`#preparation:<niveau>`) ; le combat ne part que de là. « Rejouer », la série et le balayage restent directs.
- Les ennemis montrés sont ceux du combat : l'équipe adverse est tirée à l'ouverture de l'écran et gardée jusqu'au combat (`adversaires()` dans `moteur/web.js`). Recharger la page en tire une autre.
- La préparation suit l'écran d'Etheria (demande du joueur) : décor du combat en plein écran, ennemis en haut, équipe devant eux, héros en bande en bas, gros bouton « Combattre ». ▲ et ▼ indiquent l'avantage d'élément contre ces ennemis.
- Le bouton « Combattre » de la préparation reste le losange rouge d'Etheria : celui de l'accueil, essayé à sa place, prenait trop de place (avis du joueur). Le tableau des éléments suit le style du jeu.
- Toucher un héros de la bande l'ajoute ou le retire ; toucher un héros du terrain ouvre son panneau (niveau, arme, modules), et le prochain héros touché dans la bande le remplace.
- Plus d'onglet ni de page Équipe (demande du joueur) : l'équipe se choisit et s'améliore dans la préparation. L'ancienne adresse `#equipe` mène à l'écran Combat.
- Style Moderne : les décors de combat ne sont plus floutés (demande du joueur), ni en combat, ni dans la préparation, ni dans les menus Combat, Zone et Entraînement.
- Style Moderne : les 6 lieux (arène et 5 boss) sont des décors peints fournis par le joueur (Gemini), dans `jouer/decors/<lieu>.webp`, 16:9 avec le sujet au centre. Le Rétro garde ses décors en pixels de `scenes.js`.
- Style Moderne : logo des épées croisées redessiné, plein et sans contour. `moderne/embleme.svg` en grand (lames à deux tons), `moderne/epees.svg`, `moderne/n_combats.svg` et le symbole `i-equipe` de `style.js` en petit (un seul ton, plus épais).
- Zone Exclusive (Rétro et Moderne) : deux écrans d'après Etheria, essayés puis gardés par le joueur. D'abord les boss en grandes cartes qui défilent, puis le boss choisi au milieu de son décor, ses difficultés à gauche et sa fiche à droite. Pas de recyclage automatique des modules. En Moderne, les bords de l'image du boss se fondent dans le décor par un masque : le fichier ne change pas.
- Entraînement (Rétro et Moderne) : un parcours de paliers devant l'arène et la fiche du palier choisi à droite, à la place des cartes par groupe (demande du joueur, d'après les Enquêtes d'Etheria). Un palier verrouillé se regarde, mais ne se joue pas.
- Invocation : « Tout passer » s'arrête sur chaque SSR pas encore découvert ; un second « Tout passer » les passe aussi.

## Aldric : son passif devient fort à l'éveil +2 (26/12/2026, EQUILIBRAGE 44)

- Le jeu était trop facile : avec Aldric éveil +0 niveau 10 et trois R au niveau 35, le Pandémonium se gagnait dès le premier jour. Aucune autre équipe de compte neuf n'y arrive (R, SR ou SSR niveau 20 : 0 à 7 %), donc les boss ne changent pas.
- Demande de Killian : avant l'éveil +2, Discipline de fer donne +70 % à un R et +50 % à un SR (la moitié avec 1 ou 2 soldats). Dès l'éveil +2, le bonus entier (+175 % et +120 %), et ses soldats commencent Caporal comme avant. Protections, grades et VIT inchangés.
- Écarté pour le moment : des compétences à améliorer du niveau 1 à 10 (Manuels et Sceaux). Proposée et pas choisie : une difficulté Abîme.

## Aldric refait : ses soldats gagnent 60 % de ses stats (26/12/2026, EQUILIBRAGE 45)

- Remplace le bonus fixe et son palier d'éveil +2 (EQUILIBRAGE 44) : ce palier avait réglé le Pandémonium, mais Aldric + 3 R perdait tout contre 4 SSR au niveau 10. Refonte choisie par Killian.
- Discipline de fer : chaque soldat (R ou SR) gagne 60 % de l'ATK, de la DEF et des PV max d'Aldric, niveau, éveil, arme et modules compris (30 % et pas de VIT avec 1 ou 2 soldats). Le reste ne change pas : +10 % VIT, grades, survie à 1 PV, « À couvert », perte des bonus s'il tombe, éveil +2 et +4.
- Mesuré sur le prototype, + 3 R : 58 et 64 % contre 4 SSR (niveaux 10 et 30) ; + 3 SR : 35 et 49 %. Pandémonium avec Aldric +0 niveau 10 et 3 R niveau 35 : 0 à 1 %.
- Écartés : 70 et 80 % (80 à 90 % contre 4 SSR), et une escouade promue à chaque Assaut (le Pandémonium redevenait facile avec Aldric +0).

## Aldric jouable avec des SSR (26/12/2026, EQUILIBRAGE 46)

- Demande de Killian : un texte plus court, et un Aldric jouable avec des SSR. Il leur donne 5 % de ses stats (60 % aux R et SR), et Assaut général fait attaquer toute l'équipe (jauge et bouclier de l'éveil +4 compris). Grades, VIT et survie à 1 PV restent réservés aux R et SR.
- Un R ou un SR garde ses 60 % et sa VIT même sans 3 soldats : les équipes mélangées passent de 1-2 % à 21-36 % contre 4 SSR.
- Mesuré, + 3 SSR contre 4 SSR : 53 % (niveau 10) et 51 % (niveau 30), au lieu de 22 et 12 %. Écarté : 10 % sans l'Assaut pour les SSR (54 puis 34 %, faible en fin de jeu).
- Bastien n'est ni renforcé ni appelé par Aldric.
- Tier list : Aldric passe T0 à l'Entraînement (53,2) et T1 contre les 5 boss (T2 partout avant). Neuf SSR perdent un rang par endroits sans avoir changé : les notes se comparent au héros médian du rôle, et les adversaires ont changé.
- L'empreinte de `scripts/simulation.mjs` teste aussi chaque héros avec des alliés SSR : sans cela, le changement d'Aldric n'était pas vu et la tier list restait en partie ancienne.

## Aldric : les galons deviennent des attaques (26/12/2026, EQUILIBRAGE 47)

- Demande de Killian : les SSR montent en galon comme les R et SR, et le Capitaine attaque toujours avec Aldric. Choix retenu, le « Duelliste » : Caporal riposte (60 % ATK, une fois par tour), Sergent attaque encore après sa capacité, Capitaine attaque avec Aldric. Les effets s'additionnent.
- Retirés : +10 % ATK et DEF par grade (avec des SSR promus, 90 % de victoires au niveau 30), la survie à 1 PV et l'immunité à l'étourdissement. Les R et SR gagnent toujours 60 % des stats d'Aldric, les SSR 2 % au lieu de 5, sans VIT : à 65 et 5 %, Aldric était T0 dans les 6 modes et premier à l'Entraînement.
- Éveil +2 : toute l'équipe commence Caporal.
- Écartés après mesure : vol d'énergie (jusqu'à 97 %), recul de jauge et étourdissement (trop forts contre les boss), un poste par rôle (trop compliqué à lire), étoiles, promotion au mérite.
- Mesuré contre 4 SSR (niveau 10 / 30) : + 3 SSR 51 / 60 %, + 3 R 51 / 58 %, + 3 SR 30 / 38 %. Avec des R ou SR, c'est un peu moins qu'avant (57 / 66 et 32 / 45) : choix de Killian.

## Aldric : les galons suivent ses attaques (26/12/2026, EQUILIBRAGE 48)

- Demande de Killian : à chaque attaque de base d'Aldric, l'allié gradé joue aussi la sienne, à 20 % de puissance (Caporal), 50 % (Sergent) ou 100 % (Capitaine, un seul). La riposte et l'attaque après la capacité disparaissent.
- Healers : dégâts et soins sont réduits pareil. Elwyn et Naïa soignent aussi en suivant Aldric (avant, non) ; le coup du Disciple de Tilleul et le vol de PV d'Evanne suivent la même règle. Les boucliers et les malus d'une attaque de base ne sont pas réduits.
- La promotion va toujours à celui qui a fait le plus de dégâts : compter les soins ne change presque pas les victoires et donne souvent la place de Capitaine à Isaure.
- Jeu web : ceux qui suivent attaquent dans la même scène qu'Aldric, pour ne pas allonger les combats.
- D'abord 30 et 60 % : pas un vrai nerf (T0 presque partout), donc baissés.
- Essayé puis retiré : +5 % de jauge de tour aux alliés à chaque attaque de base d'Aldric. Elle annulait presque tout le nerf (+ 3 SSR 54 / 61 %).
- Mesuré contre 4 SSR (niveau 10 / 30) : + 3 SSR 50 / 58 %, + 3 R (Pique, Aube, Lysa) 47 / 56 %, + 3 SR (Garrak, Sylve, Maëlis) 30 / 38 %.
- Avec des équipes au hasard, les SR font mieux que les R (31 / 35 % contre 15 / 20 %, mesuré à 30 et 60 %) : le tableau ci-dessus compare un très bon trio de R à un trio de SR ordinaire.

## Zone Exclusive : la difficulté Abîme (26/12/2026, jeu web seulement)

- Demande de Killian : le jeu était trop facile, tous les boss en Pandémonium battus le premier jour. 5e difficulté, ouverte par la victoire en Pandémonium contre le même boss. Mêmes capacités, niveau 35 et éveil +5 : seules les stats montent (Golgoth +45 %, Thalassa +43 %, Sylvaran et Auréa +35 %, Nyxara et ses Familiers +33 %), réglées boss par boss pour qu'ils soient aussi durs.
- Récompenses : 1 200 Cristaux et 1 module SSR garanti à la première victoire (même sans énergie), 300 Cristaux par étoile, 7 000 Or, 70 % d'arme (40 % SSR, 60 % SR), module 50 % SSR et 50 % SR. Module garanti recyclé d'office si l'inventaire est plein, comme les autres.
- Mesuré en automatique, armes SSR et modules SSR +15 au maximum : 4 SSR au hasard éveil +5 54 à 61 % ; 4 SSR T0 du boss 92 à 100 % à l'éveil +5, 78 à 100 % à +4, 0 à 22 % à +3 ; Pique, Aube, Lysa et Aldric au maximum : Auréa 88 %, Golgoth 25 %, 0 % ailleurs.
- La tier list des boss reste calculée sur le Pandémonium renforcé de 30 % : scripts/page.mjs le cherche par son nom, plus par sa place dans la liste.

## Jeu web : toutes les difficultés augmentées (26/12/2026)

- Demande de Killian : le jeu était trop simple. Les paliers étaient réglés pour qu'une équipe moyenne gagne 1 fois sur 2 et les boss 3 fois sur 4 : 4 SSR bien choisis gagnaient 100 % des combats jusqu'au Pandémonium, même avec des boss 50 % plus forts.
- Entraînement : force +5 à +30 % selon le palier (écrite dans la fiche : « +25 % de stats »). Peu au début (Facile 1 à Normal 1 sont dans le tuto), plus à partir de Normal 2.
- Zone : stats des boss en plus par rapport à avant : Normal x2 (Golgoth +4 % seulement, c'est le boss du tuto), Difficile +34 à +50 %, Cauchemar +65 à +90 %, Pandémonium +35 à +55 %, Abîme +27 à +50 %. Limites de tours de la 2e étoile refaites sur les nouveaux combats.
- Mesuré en automatique au niveau du boss : 4 SSR au hasard 64 à 84 % en Difficile, 39 à 57 % en Cauchemar, 38 à 58 % en Pandémonium, 1 à 6 % en Abîme ; 4 SSR T0 du boss 91 à 100 %, et 62 à 67 % en Abîme.
- Compte neuf simulé (sans réfléchir, en automatique) : au jour 3, 2 boss sur 5 battus en Difficile au lieu de 5, et aucun en Cauchemar au lieu de 1. Golgoth en Normal à 0,57 bloquait 1 tuto sur 120 (27 essais), d'où 0,52.
- Bug corrigé : depuis l'énergie de départ au maximum, les ennemis pouvaient gagner avant le premier choix du joueur, et le combat disparaissait sans rien afficher. Il est maintenant montré, avec son écran de défaite.
- La force de référence des boss pour la tier list est fixe dans scripts/page.mjs (REFERENCE) : la difficulté du jeu ne change plus les rangs. Récompenses inchangées. Le bot Discord garde ses difficultés.

## Jeu web : l'Ascension, le niveau maximum sans doublon (26/12/2026)

- Demande de Killian : trop dur d'avoir des SSR forts. Le niveau maximum dépendait de l'éveil : un SSR sans doublon restait au niveau 10, alors qu'un R montait vite à 35 (vedette : environ 130 invocations pour l'éveil +1, 195 pour +2, 386 pour +5).
- Comme dans Etheria: Restart, le niveau maximum se paie en matériaux. Il commence à 10, chaque ascension le monte de 5, jusqu'à 35 : 4 bleus ; 8 bleus et 2 violets ; 8 violets ; 12 violets et 2 jaunes ; 6 violets et 6 jaunes. Même prix pour R, SR et SSR. L'éveil garde ses stats et ses bonus, mais plus le niveau maximum.
- Éclats à l'entraînement seulement (demande de Killian), à chaque victoire récompensée : Facile 1 bleu ; Normal 2 bleus et 30 % de chances d'un violet ; Difficile 2 violets et 25 % d'un jaune ; Enfer 2 violets et 1 jaune ; Ultime 2 violets et 2 jaunes. Rien contre les boss de la Zone.
- Anciennes parties : chaque éveil compte comme une ascension déjà faite, donc personne ne perd de niveau.
- Compte neuf simulé (24 parties, automatique) : au jour 3, 3,5 SSR dans l'équipe (2,3 avant) et niveau moyen 26 (21 avant) ; au jour 5, niveau 32 (22 avant) et 4,9 boss sur 5 battus en Difficile (4,0 avant), presque aucun en Cauchemar. D'abord fait avec deux couleurs : Killian en voulait trois.
- Règle partagée : plafondDe dans progression.js. Le bot Discord n'a pas d'ascension et garde le niveau maximum par éveil. Les armes gardent aussi leur règle.

## Jeu web : Éclats plus rares, niveau moins fort, modules plus forts (26/12/2026)
- Demande de Killian : monter au niveau max était trop facile, les Éclats jaunes devaient être vraiment rares, et le niveau comptait trop par rapport aux modules.
- Éclats (toujours à l'entraînement seulement) : Facile 50 % d'un bleu ; Normal 1 bleu et 10 % d'un violet ; Difficile 50 % d'un violet et 2 % d'un jaune ; Enfer 1 violet et 15 % d'un jaune ; Ultime 1 violet et 30 % d'un jaune.
- Prix des ascensions : 5 bleus, 10 bleus, 10 violets, 20 violets, 5 jaunes (remplace ceux de l'entrée précédente). Les ascensions déjà faites restent.
- Niveau : +2 % de PV, ATK et DEF par niveau dans le jeu web (REGLES.parNiveauWeb, mis en place par scripts/web.mjs). Le bot garde +3 % : il n'a pas de modules.
- Modules : toutes les stats x1,5 (FORCE_MODULE), bonus à 2 pièces compris ; effets à 4 pièces inchangés. La sauvegarde garde les tirages d'avant le facteur : les modules déjà gagnés en profitent aussi. Les ennemis portent des modules, donc la difficulté suit.
- Abîme : boss remontés de 2 à 4 % (sauf Auréa) pour garder environ 60 % de victoires avec 4 SSR bien choisis au maximum. Les autres difficultés n'ont presque pas bougé.
- Nouveau joueur simulé : niveau moyen de l'équipe 21 au jour 3 et 25 au jour 5 (26 et 32 avant).
- Version des combats du jeu web : 1000 + EQUILIBRAGE. Un combat en cours d'avant ne peut pas être repris. Le bot n'a pas à être redémarré.

## Jeu web : plus d'armes dans la Zone Exclusive (26/12/2026)

- Demande de Killian : la Zone ne donne plus d'armes, à aucune difficulté, ni en combat ni en balayage. Elle garde l'Or, les Cristaux et les modules.
- Les armes viennent de l'entraînement (et de l'arme SSR au choix du 7e jour). Leur garantie ne compte plus que les victoires à l'entraînement ; un compteur déjà commencé reste.
- Chaque mode a donc son butin : entraînement = armes et Éclats, Zone = modules.

## Jeu web : l'Arsenal, un mode pour gagner des armes (26/12/2026)

- Troisième mode de combat, validé par Killian. 5 salles, une par rôle : chaque victoire donne une arme de ce rôle (10 d'énergie). 5 difficultés, avec les niveaux de la Zone ; la suivante s'ouvre salle par salle.
- 3 vagues à la suite avec la même équipe (3, 3 puis 4 ennemis, toujours les mêmes). Les PV et l'énergie restent, un héros K.O. le reste, les bonus de combat repartent de zéro. Une vague gagnée est enregistrée : on peut quitter et reprendre.
- Forces réglées par simulation, salle par salle (SALLES et FORCE_VAGUE dans jouer/moteur/web.js) : 4 SSR au hasard au maximum gagnent environ 1 fois sur 2 en Pandémonium et 3 à 12 % en Abîme ; bien choisis, 71 à 98 % en Abîme.
- Armes R / SR / SSR : 90/10/0, 64/35/1, 43/55/2, 27/70/3 et 11/85/4 %. À partir de Difficile, une SSR au plus tard à la 40e victoire sans en avoir (compteur commun aux salles). Or : 500, 1 000, 1 800, 2 500, 3 500.
- Première victoire : 100, 200, 300, 500 et 800 Cristaux, plus une arme SSR de la salle en Abîme.
- Balayage après une victoire sans héros K.O.
- Entraînement : il ne donne plus que l'arme de la première victoire du jour de chaque groupe. Son butin principal : les Éclats. Le compteur « sans_arme » ne sert plus, il reste lu dans les anciennes sauvegardes.
- Moteur commun (battle.js, equipe.js) : une unité peut recevoir « reprise » ({ pv, energie }). Le bot ne s'en sert pas et ses combats sont identiques (1 500 combats comparés) : EQUILIBRAGE ne change pas.
- Nouveau joueur simulé, qui met environ un tiers de son énergie dans l'Arsenal : 16 armes dont 2 SSR au jour 9, équipe niveau 25 au lieu de 30.
- Écrans (retour de Killian : la première version, avec les 3 vagues affichées, était moche) : le choix de la salle en grandes cartes comme les boss de la Zone (carrousel.js, commun aux deux), puis l'écran d'une salle comme celui d'un boss, avec le SSR qui la garde en grand et une fiche comme à l'Entraînement. On ne montre que la dernière vague. Chaque salle a le décor d'un des 5 boss.

## 24 nouvelles armes (27/12)
- Demande de Killian : bien plus d'armes, inspirées des Shells d'Etheria, mais seulement des passifs (pas de compétence ni de compteur de tours). On passe de 22 à 46 armes : 4 SSR par rôle. Serpe, Masse cloutée, Clochette et Bâton de pèlerin (R) n'ont que des stats.
- Les ennemis et la tier list des boss gardent les 22 premières (ARMES_ENNEMIS) : ni la difficulté ni les rangs ne changent. Une nouvelle arme s'ajoute donc toujours après « serpe ».
- Réglage : même porteur, mêmes combats avec et sans l'arme (niveau 20 et au maximum), comparé aux anciennes armes de la même rareté. Les valeurs ont bougé par rapport à la proposition, surtout la Carapace des Âges (bouclier divisé par deux), la Harpe, la Lanterne, le Phare et le Tambour (renforcés).
- Faux des Moissons : le bonus part du 2e ennemi touché (le moteur ne connaît pas d'avance le nombre de cibles).
- Arme visée (jeu web) : une SSR par salle de l'Arsenal, 1 chance sur 2 à chaque SSR gagnée, sinon une des trois autres. Sans elle, une arme précise demanderait deux fois plus de victoires qu'avant. Champ « visees » de la sauvegarde.
- Combats sans nouvelle arme identiques (1 500 comparés) : EQUILIBRAGE ne change pas. Dessins provisoires dans jouer/armes.js, remplacés dès qu'une image illustrations/armes/<id>.png existe.

## Jeu web : combat auto et vitesse x5 après le tuto (27/12)
- Demande de Killian. Pendant le tuto, « Auto » et « Passer à la fin » (qui joue aussi le combat tout seul) portent un cadenas et la vitesse s'arrête à x3. Tout s'ouvre avec le cadeau de fin (ouvert() de moteur/tuto.js).
- Une partie commencée avant le tuto (joueur.libre) garde tout ouvert.

## Jeu web : illustrations nettes du style Moderne (27/12)
- Les images de héros redessinées sans pixels vont dans `jouer/moderne/heros/<id>.webp`, sans retouche, puis `npm run web`. Elles ne servent qu'au style Moderne : le Rétro garde l'image pixel, et le guide et le bot aussi.
- À l'invocation, elles remplacent aussi le portrait animé (GIF en pixels). Première image : Maëra.

## Isaure : la Lame partagée (27/12)
- Demande de Killian : qu'elle soigne plus, en restant une healer DPS. Avant, elle faisait 30 à 40 % des dégâts de l'équipe mais ses soins, tirés de ses seuls dégâts et partagés en 4, ne valaient presque rien contre un boss seul.
- Moisson sacrée : 80 % ATK à tous les ennemis, chaque allié récupère 15 % de ses PV max, puis 20 % des dégâts qu'il inflige pendant 2 tours (effet `lame`, un vrai bonus : il peut être retiré ou volé). Éveil +4 : 120 %, 25 % et 30 %.
- Grâce vengeresse : 20 % des PV rendus au lieu de 30 % (30 % à l'éveil +2 au lieu de 45 %). Les soins de la Lame partagée comptent. Attaque et stats inchangées.
- Mesuré (équipes de SSR au hasard, combat automatique) : boss en Pandémonium 18 → 71 %, duels 50 → 51 % au début, 55 → 53 % en fin de jeu ; soins contre les boss x3,5.
- Doubler seulement ses anciens chiffres : 75 % des duels en fin de jeu et 35 % des boss, refusé. EQUILIBRAGE 48 → 49.
- La tier list des boss bouge pour d'autres héros sans qu'ils changent (vérifié en recalculant avec l'ancienne Isaure : résultat d'avant à l'identique). Orphéa et Aéline, qui soignent aussi, ne compensent plus un healer trop faible : T0 → T1 contre plusieurs boss.

## Isaure : l'élan et la Dette de sang (27/12)
- Demande de Killian : un peu plus haut dans la tier list, en s'inspirant de Fiamelia (Etheria: Restart). S'ajoute à la Lame partagée ; Moisson sacrée et ses stats ne changent pas.
- Attaque : en plus, la jauge de tour des autres alliés sans malus avance de 15 %.
- Dette de sang (nouveau passif) : quand l'équipe a perdu l'équivalent de 2 barres de vie (somme des PV perdus par coups, chacun en part de ses PV max), chaque allié récupère 6 % de ses PV max (8 % à l'éveil +2) et Isaure rejoue aussitôt, une fois entre deux de ses tours. Un compteur « Dette x % » le montre sur sa carte.
- Grâce vengeresse : 10 % au lieu de 20 % (15 % à l'éveil +2 au lieu de 30 %), en échange.
- Mesuré : boss en Pandémonium 71 → 79 %, duels 52 → 60 % au début, 54 → 59 % en fin de jeu. Choisie en sachant qu'elle devient la meilleure healer en duel.
- La purification de Fiamelia n'a pas été gardée : elle la renforçait surtout en duel. EQUILIBRAGE 49 → 50.
- Tier list : T0 en Entraînement et contre Golgoth, T1 contre Nyxara, Thalassa et Auréa ; T2 contre Sylvaran, à un point près (41 : il faut dépasser 42 pour monter, marge comprise).

## Isaure : la Dette de sang la fait frapper (27/12)
- Demande de Killian : retirer Grâce vengeresse, déclencher son passif plus souvent et la rendre un peu plus DPS.
- Dette de sang : 1,5 barre de vie perdue au lieu de 2 (environ un tiers plus souvent en duel). Chaque allié récupère 10 % de ses PV perdus (au lieu de 6 % de ses PV max), puis elle rejoue aussitôt et sa prochaine attaque ou capacité fait +100 % de dégâts (+150 % à l'éveil +2).
- Attaque : 100 % ATK au lieu de 90 %. L'élan (jauge des alliés +15 %) est retiré, à sa demande. Soins de l'attaque et Moisson sacrée inchangés.
- Mesuré : part des dégâts de l'équipe en duel 29 → 33 % au début, 31 → 35 % en fin de jeu ; boss en Pandémonium 79 → 75 % ; duels 60 → 67 % et 59 → 63 %. 15 % des PV perdus (20 % à l'éveil +2) donnait 70 et 67 % en duel, et 110 % ATK montait trop aussi : refusés. Rangs : T1 → T2 contre Auréa, les autres inchangés (Thalassa T1 58,8 → 49,1). EQUILIBRAGE 50 → 51.

## Jeu web : l'arme visée retirée de l'Arsenal (27/12)
- Demande de Killian. Chaque SSR gagnée est une des 4 de la salle, à parts égales : une arme précise demande environ 80 victoires en Abîme au lieu de 40. Le champ « visees » est effacé des sauvegardes. La fiche montre les 4 SSR de la salle.

## Isaure : très proche de Fiamelia (27/12)
- Kit donné par Killian, d'après Fiamelia (Etheria: Restart), dont la capacité dépend de ses propres PV max.
- Attaque : 100 % ATK, 40 % des dégâts rendus à l'allié le plus blessé (60 % à l'éveil +2), au lieu d'être partagés.
- Moisson sacrée : inflige 14 % de ses PV max à tous les ennemis (20 % à l'éveil +4), puis soigne chaque allié de 14 % (20 %) de ses PV max à elle. C'est un coup normal : élément, DEF et critiques comptent. Le vol de vie de 2 tours est retiré du jeu, personne d'autre ne l'utilisait.
- Dette de sang : 10 % des PV perdus rendus (15 % à l'éveil +2) et elle rejoue. Le bonus de +100 % de dégâts est retiré : avec lui, elle gagnait 87 % des duels en début de jeu et 82 % à la fin.
- Dégâts fixes, sans DEF, comme chez Fiamelia : 98 % des duels gagnés, refusé. Purification et recul de jauge de Fiamelia : 88 à 90 % en fin de jeu avec le bonus de dégâts, non gardés.
- Mesuré : duels 67 → 78 % au début, 63 → 72 % en fin de jeu ; boss en Pandémonium 75 → 82 % ; part des dégâts de l'équipe en duel 33 → 37 % et 35 → 39 %, contre les boss 20 → 24 %. D'abord 17 % à l'éveil +4 ; monté à 20 % à la demande de Killian, qui voulait la renforcer (fin de jeu seulement). Proposés mais non retenus : jauge des ennemis -10 % (78 % des duels en fin de jeu) et, en plus, purification de l'équipe (83 %). EQUILIBRAGE 51 → 52.
- Salle Healer de l'Arsenal (jeu web) : Isaure en est la gardienne, la salle était passée de 77 à 47 % de victoires en Normal et de 51 à 72 % en Pandémonium. Forces réglées de nouveau pour retrouver la difficulté validée : 0,78 / 1,32 / 1,49 / 1,69 / 2,06. À revérifier à chaque changement d'un gardien (Séverine, Zahra, Vaelor, Liora, Isaure).
- Tier list : T0 en Entraînement et contre Golgoth, T1 contre Nyxara, Thalassa et Auréa, T2 contre Sylvaran. Sa note en Entraînement (71) dépasse nettement la 2e, Morvaine (60) : à surveiller. Kaelen passe T0 et Ondine T1 en Entraînement, Pyros et Tilleul T2 contre Nyxara.

## Mirabelle : plus proche de Lily (27/12)
- Demande de Killian, qui a choisi l'idée 1 sur trois. Lily (Etheria: Restart) avance les jauges en attaquant, accélère l'équipe, frappe tous les ennemis et remet à zéro les compétences de son jumeau.
- Attaque : en plus de son Double, 1 chance sur 2 de faire avancer de 20 % sa jauge et celle de l'allié le plus en retard. Le Double ne change pas.
- Grand Final : 60 % ATK à tous les ennemis, +15 % VIT à l'équipe (2 tours), énergie du Double au maximum et +30 % de taux de crit pour lui (2 tours). Le bonus de crit et l'énergie donnés à toute l'équipe sont retirés. Éveil +4 : le Double rejoue aussitôt.
- Proposés mais non retenus : retirer 10 d'énergie aux ennemis touchés (68 et 65 % des duels) ; l'avance de jauge seule (54 et 51 %). Retirer 20 d'énergie montait à 71 % ou plus en fin de jeu : pas proposé.
- Mesuré : duels 49 → 58 % au début, 47 → 60 % en fin de jeu ; boss en Pandémonium 85 → 88 %. EQUILIBRAGE 52 → 53.
- Tier list : T2 → T0 en Entraînement, T1 → T0 contre Golgoth et Auréa, T1 contre Nyxara, Thalassa et Sylvaran. Solenne passe T1 en Entraînement, Pyros T1 contre Sylvaran.

## Tier list à cinq rangs, de vrais écarts entre les héros (2026-12-27, EQUILIBRAGE 54)
- Demande de Killian : des héros méta, des bons et des moyens, pas tout au même niveau, en s'inspirant de la tier list d'Etheria (Prydwen : 11 persos sur 104 en T0, puis jusqu'à T5). Avant, 16 SSR sur 40 étaient T0 en Entraînement.
- Rangs des SSR : T0, T0.5, T1, T2, T3. Entraînement : dès 57, 53, 48 et 44. Boss : dès 88, 75, 45 et 20. SR en T4 et R en T5, sans mesure. Seuils écrits dans scripts/page.mjs et page/modele.html.
- Montés, surtout des DPS Lumière et Ombre, car la méta n'avait que des healers, des supports et du contrôle : Thémis (+12 % par Faute au lieu de 8), Séverine (1 Tourment par 3 % de PV perdus au lieu de 4, Fragile à 25 % au lieu de 20), Malrik (ombres à 40 % ATK par attaque au lieu de 30), Kaïra (éveil +4 : 300 % ATK au lieu de 270), Solenne (éveil +4 : 230 % ATK au lieu de 210).
- Baissés : Isaure (REGLAGE 1.32 → 1.25, soit -5 % de PV et d'ATK, ses 14 % ne changent pas) et Aldric (Assaut général : jauge des alliés +10 % au lieu de 15).
- Les 33 autres SSR ne sont pas touchés, même les faibles : un T2 ou un T3 n'est pas un défaut à corriger. La plupart ont un boss où ils brillent ; Grondhal n'a aucun bon mode.
- Inflation mesurée : environ 1 point de victoires en plus contre les boss, combats aussi longs.
- Arsenal : Séverine et Isaure gardent une salle, donc les salles DPS (0,57 / 1,07 / 1,15 / 1,28 / 1,67) et Healer (0,80 / 1,36 / 1,54 / 1,74 / 2,13) sont réglées de nouveau à la difficulté d'avant. À refaire à chaque changement d'un gardien.
- Résultat en Entraînement : T0 Isaure, Mirabelle, Thémis, Morvaine, Célestia, Kaïra, Aéline ; T0.5 Séverine, Malrik, Solenne, Aldric.

## Jeu web : l'Ascension plus chère, selon la rareté (2026-12-27)
- Demande de Killian : un prix par rareté, et plus cher qu'avant pour tous. Avant, même prix pour R, SR et SSR (5 et 10 bleus, 10 et 20 violets, 5 jaunes).
- Niveau max 10 → 15, 15 → 20, 20 → 25, 25 → 30, 30 → 35. R : 6 et 12 bleus, 12 et 24 violets, 6 jaunes. SR : 8 et 15 bleus, 15 et 30 violets, 8 jaunes. SSR, le double d'avant : 10 et 20 bleus, 20 et 40 violets, 10 jaunes.
- Compte neuf simulé (10 parties) : niveau moyen de l'équipe 19 au jour 3 et 22 au jour 5 (22 et 25 avant), 4,3 boss sur 5 battus en Difficile au jour 5 (4,9 avant), personne n'est bloqué au tuto.
- Les gains d'Éclats ne changent pas, les ascensions déjà faites restent. Prix dans ASCENSION (jouer/moteur/web.js).

## Maréon, Corsaire des Abysses (2026-12-28, EQUILIBRAGE 55)
- Demande de Killian : un gameplay de pirate, avec sa nouvelle image du style Moderne (sabre et pistolet, jouer/moderne/heros/mareon.webp). Rôle DPS + support au lieu de DPS + debuffer.
- Attaque, Sabre et pistolet : 90 % ATK à un ennemi, puis 40 % au pistolet sur la cible mise à prix (sinon la même cible).
- Avis de recherche : au début du combat, une Prime sur l'ennemi qui a la plus grosse ATK, une seule par combat (elle ne passe à personne d'autre). L'équipe lui fait +15 % de dégâts (+25 % à l'éveil +2). Quand il tombe, ou qu'un boss passe sous 50 % de ses PV, chaque allié de Maréon a jusqu'à la fin du combat +25 de taux de crit, 25 % de vol de vie et +25 % VIT (c.butin, ne peut pas être retiré).
- Moulinet et coup de grâce : 80 % ATK à tous les ennemis, puis 150 % au pistolet sur la cible mise à prix (sinon l'ennemi qui a le moins de PV). Éveil +4 : 100 % et 190 %.
- Écartés : le butin de Doublons gagnés sur les critiques (trop proche de Valka) et une capacité tirée par son navire (Killian la voulait centrée sur lui).
- Si Maréon est trop fort : baisser d'abord les chiffres du butin (choix de Killian). Réglage et tier list pas encore recalculés : Killian les fait sur son autre PC.
- L'animation au trident de l'ancienne capacité est retirée : la capacité prend l'animation commune des SSR en attendant une image d'attaque.

## Jeu web : le style Rétro retiré (2026-12-28)
- Demande de Killian : on ne garde que le style Moderne. Le choix « Style du jeu » est retiré du menu, index.html pose toujours data-style="moderne" et charge moderne.css, et moderne() (style.js) renvoie toujours vrai. L'ancien choix gardé dans le navigateur (virtualgacha-style) est effacé.
- Remplace la règle « tout nouvel écran doit être vérifié dans les deux styles » : un seul style à vérifier.
- Le code propre au Rétro (cristal en pixels, décors de scenes.js, branches « sinon » de moderne()) est encore là, sans servir. Les images des héros restent les illustrations en pixels tant qu'un héros n'a pas son image nette (moderne/heros/<id>.webp). Le guide et le bot ne changent pas.
- Même jour, demande de Killian : le guide montre aussi les illustrations nettes. `npm run page` refait img/<id>.jpg et cartes/<id>.png à partir de jouer/moderne/heros/<id>.webp (scripts/nette.php, avec le PHP de WAMP pour lire le WebP). Concerne Maréon, Maëra, Pyros, Solenne, Ondine, Morvaine, Kaïra, Grondhal, Valka et Vaëlor. Le bot garde ses images en pixels (illustrations/ et images/cartes/ ne changent pas). Sur un PC sans WAMP, c'est Windows qui lit le WebP. Les deux ne donnent pas exactement les mêmes fichiers : page/nettes.json retient donc l'empreinte de chaque illustration déjà reprise, et la commande ne refait que les nouvelles et les remplacées (29/12). Commiter ce fichier avec les images.
- 28/12, images de Killian (Gemini, à partir des originaux) : 22 illustrations nettes de plus, mises en place sans retouche : Elwyn, 7 SR et tous les R sauf Torrek. À demander image par image : dans un zip, Gemini ne voit pas les originaux et invente d'autres personnages.

## Maréon : Saignement et coup de grâce qui consomme (2026-12-28, EQUILIBRAGE 56)
- Kit donné par Killian. Attaque : 80 % ATK au sabre, puis 40 % au pistolet sur la cible mise à prix (sinon la même), qui saigne : 20 % de l'ATK de Maréon à chacun de ses tours, 2 tours (3 à l'éveil +2). Le Saignement est un nouveau malus (MALUS), séparé de la Brûlure pour ne pas toucher Ashkar, Cendrine et Sylvaran.
- Avis de recherche : les +15 % de dégâts de l'équipe sur la cible sont retirés. Le butin ne change pas.
- Moulinet et coup de grâce : 80 % ATK et -15 % DEF (2 tours) à tous les ennemis, puis 40 % ATK sur la cible mise à prix (sinon l'ennemi qui a le moins de PV), +40 % par bonus ou malus qu'elle porte (+50 % à l'éveil +4), puis ils sont tous consommés. Venin et Fautes comptent pour un chacun ; le Givre et l'étourdissement ne sont ni comptés ni retirés.
- Mesuré (réglage 1.36 inchangé) : niveau 10 49,8 et 47,5 %, éveil +4 niveau 30 41,5 et 41,3 %, moyenne 45 % (objectif Eau 48,5). Consigne de Killian : s'il faut le changer, toucher ses capacités plutôt que ses stats, et lui proposer plusieurs versions.
- Version finale choisie par Killian (EQUILIBRAGE 57) : le Moulinet fait aussi saigner tous les ennemis, 15 % de l'ATK de Maréon par tour, 2 tours (3 à l'éveil +2). Un Saignement ne s'additionne pas à un autre du même Maréon : le plus fort reste (petitEffet). Sur la cible mise à prix, celui du Moulinet est consommé tout de suite par le coup de grâce, et compte pour un effet. Mesuré : niveau 10 54 %, éveil +4 niveau 30 47 %, moyenne 50,4 %. Écartés : coup de grâce de base 60 % et Saignement 25 % (49 %), Saignement 30 % ou DEF -25 % (47 %).
- Ensuite (EQUILIBRAGE 58), demande de Killian : tous les Saignements font les mêmes dégâts (SAIGNEMENT = 15 % de l'ATK de Maréon par tour, 2 tours, 3 à l'éveil +2) et ils s'additionnent : chacun est un effet à part (ajouterEffet ne remplace pas un Saignement). Le coup de grâce compte chaque Saignement comme un effet. Sur la carte : « Saignement ×3 ».
- Avec +40 % par effet, il montait à 52 % ; la force venait du coup de grâce, pas des dégâts des Saignements (10 ou 12 % par Saignement, ou 3 au plus : presque rien). Choisi : +30 % par effet (+40 % à l'éveil +4). Mesuré : niveau 10 50,4 %, éveil +4 niveau 30 44,8 %, moyenne 47,6 % (objectif Eau 48,5).

## Cendrelune, la Goule Sans Repos (SSR Ombre, healer + controller, EQUILIBRAGE 59)
- Kit validé par Killian (30/12), inspiré de son idée : ses dégâts dépendent de ses PV max (frapper avec { pv }), pas de son ATK.
- Griffe putride : 8 % de ses PV max à un ennemi, -15 % ATK (2 tours). Festin : 12 % de ses PV max (15 % à l'éveil +4), puis chaque allié récupère 15 % (20 %) des PV max de Cendrelune ; au-dessus de 50 % PV, elle retire ses malus.
- Sans repos (un seul passif) : provoque 1 tour au début et à chaque retour ; revient 3 fois à 40 % PV (50 % à l'éveil +2) si un autre allié est debout ; une fois par combat, meurt à la place d'un allié qui devait tomber (il garde 30 % PV) ; chaque mort compte et coûte 25 % de sa VIT de base (c.morts, dans vit()).
- Pas de classe « tank » dans le jeu : healer + controller, comme Gorm pour la provocation.
- Images directement en style net (demande de Killian) : illustrations/cendrelune.png sert aussi au bot ; attaque détourée avec la nouvelle option `net` de scripts/detourer.php (grille 1/2 au lieu de 1/4).
- Réglage automatique : 0,81. Victoires 52 % (niveau 10 55 %, éveil +4 niveau 30 44 %).
- Refonte demandée par Killian (30/12, EQUILIBRAGE 60) : elle était T3 contre les 5 boss, son soin ne suffisait pas.
  - Griffe putride : 8 % de ses PV max, puis elle se soigne de 10 % de ses PV manquants (plus de -15 % ATK).
  - Pacte funèbre (dans Sans repos) : tant qu'elle est debout, elle prend 30 % des dégâts des coups que reçoivent ses alliés (frapper, comme le partage de Naïa ; les dégâts sur la durée ne passent pas par elle).
  - Retours : 2 par combat, avec 80 % de ses PV max ; chaque retour -25 % VIT de base et +15 % de PV max (+25 % à l'éveil +2, qui remplace le retour à 50 %). « À ta place » est retiré.
  - Mesuré (copie du moteur, sans toucher à ses stats, réglage 0,81) : niveau 10 65 %, éveil +4 niveau 30 50 %. Boss (mêmes équipes, avec elle / avec un autre healer) : Golgoth 78/87, Nyxara 65/81, Thalassa 87/87, Sylvaran 53/73, Aurea 42/65 (avant : 71, 38, 73, 46, 28).
  - Choix de Killian : la garder ainsi, forte en début de jeu et normale en fin de jeu. Pistes écartées : Griffe à 5 % (presque rien), 3 retours (77 %), Pacte à 20 % (perd contre les boss), 1 retour (45 %).

## Ashkar, petit buff (EQUILIBRAGE 61)
- Demande de Killian (30/12) : la brûlure de son attaque de base dure 2 tours au lieu d'1. La cible brûle encore quand il lance son Souffle (+60 % sur les ennemis qui brûlent), et Cœur de braise lui rend plus d'énergie.
- Mesuré (copie du moteur, stats inchangées) : niveau 10 50 → 51 %, éveil +4 niveau 30 47 → 48 % (objectif Feu 48,5). Boss (avec lui) : Golgoth 59 → 75 %, Nyxara 55 → 71 %, Thalassa 53 → 56 %, Sylvaran 92 → 99 %, Aurea 43 → 53 %.
- Écarté pour l'instant : ses propres brûlures qui s'additionnent (comme les Saignements de Maréon) : 53 % en moyenne, un vrai renforcement plutôt qu'un petit buff. Les brûlures de héros différents s'additionnent déjà ; celles d'un même héros se remplacent.

## Bonus et malus uniformisés (EQUILIBRAGE 62)
- Demande de Killian : un même effet vaut la même chose pour tous les héros, avec deux niveaux, normal et fort (++). Valeurs dans `NIVEAUX_EFFETS` (battle.js) : ATK + 20 / 40 %, DEF + 25 / 50 %, VIT + 15 / 30 %, Crit + 20 / 40, ATK − 15 / 30 %, DEF − 20 / 40 %, VIT − 15 / 30 %, Anti-soin 50 %, Fragile 25 %. Dans le code : `NV('defMoins')` ou `NV('defMoins', 2)`.
- Un seul effet de chaque type par héros : un effet fort remplace un normal, un effet de même niveau prolonge la durée, un plus faible ne fait rien. Brûlures et Saignements s'additionnent toujours.
- Les durées propres à chaque héros ne changent pas (consigne de Killian). Les éveils qui montaient un chiffre ajoutent 1 tour. L'Éventail pose ATK − pendant 2, 3 ou 4 tours selon son niveau.
- Niveau fort : Alba (ATK ++), Morvaine capacité (ATK −−), Morgue et Zahra (DEF −−), Mirabelle (Crit ++ du Double), Kaelen Voie du Guide en Harmonie (ATK ++), Ysolde à l'éveil +4 (ATK ++).
- Corrections après mesure : Zahra DEF −− (elle tombait à 41 % en fin de jeu et -23 points contre les boss), Ysolde ATK ++ à l'éveil +4, Orphéa Grand Chœur ATK + (elle montait à 55-56 %), Belladone DEF − (elle montait à 52-53 %).
- Résultat (début / fin) : Zahra 52 / 49 %, Ysolde 49 / 51 %, Orphéa 44 / 47,5 %, Belladone 48 / 43 %, Varr 50 / 49 %. Les autres SSR bougent de moins de 3 points.

## Orsane, l'Ourse des Bois : nouveau SSR DPS Nature, au tirage de départ (2026-12-30, EQUILIBRAGE 63)
- Demande de Killian : que les trois DPS de départ soient un Eau, un Feu et un Nature. DEPART_SSR = Ashkar, Jin, Orsane ; Maréon (kit le plus compliqué) reste dans les autres invocations. Rielle, seul autre DPS SSR Nature, était trop forte au début.
- Kit : attaque 90 % ATK ; Métamorphose = +20 % de ses PV max, 150 % ATK à deux ennemis, puis 3 tours en ourse (attaque 110 % ATK à deux ennemis, -20 % de dégâts reçus). Rage : +5 % ATK par coup reçu, 5 au plus. Éveil +2 : +8 %. Éveil +4 : 220 % ATK et 4 tours.
- Mesuré avant l'ajout : 46 au début (Jin 43, Ashkar 50, Maréon 50), 45 en fin de jeu. Sans dégâts à la transformation, elle tombait à 12 : c'est pour ça que Métamorphose frappe.
- Point faible voulu : contre un ennemi seul, le deuxième coup ne sert à rien.
- Trois images faites avec Gemini : l'humaine et l'ourse sans retouche (jouer/moderne/heros/orsane.webp et orsane-ourse.webp), le coup de griffes détouré (jouer/attaques/orsane.png). L'ourse remplace sa carte seulement en combat, tant que dure la Métamorphose ; elle est aussi en img/orsane-ourse.jpg et cartes/orsane-ourse.png, que `npm run page` ne refait pas.

## Drakaïa, Mère des Dragons : nouveau SSR Feu, healer (2026-12-30, EQUILIBRAGE 64)
- Demande de Killian : un héros inspiré d'Etheria ou de SWGOH. Elle vient de Tiamat (Etheria). Le Feu n'avait qu'un healer, Pyros, T3 à l'Entraînement.
- Kit : attaque 8 % de ses PV max, elle perd 5 % de ses PV et l'allié le plus blessé récupère 12 % des PV max de Drakaïa. Sacrifice : -25 % de ses PV, bouclier égal aux PV sacrifiés et régénération de 4 % de ses PV max par tour pour chaque allié, 2 tours. Sang de dragon : une barre de vie perdue et récupérée en tout = dragon pendant 3 tours, +10 % de PV, et elle rejoue aussitôt. En dragon, son attaque inflige 18 % de ses PV max à tous les ennemis et lui rend 30 % des dégâts. Éveil +2 : 70 % d'une barre. Éveil +4 : bouclier de 140 %.
- Le Sang compte les PV vraiment perdus ou récupérés (pas ce que prend un bouclier). Il ne monte pas en dragon, et repart de 0 si elle tombe. Si elle se transforme pendant sa propre action, cette action ne compte pas dans les 3 tours.
- Force voulue : bonne partout, méta nulle part. La régénération est le chiffre qui la rend vite trop forte contre les boss.
- Point faible voulu : elle se met elle-même en danger.
- Images faites avec Gemini, sans retouche pour les deux portraits (jouer/moderne/heros/drakaia.webp et drakaia-dragon.webp) ; le feu est détouré et son halo rosé réchauffé (jouer/attaques/drakaia.png). Il sert à son attaque en dragon, pas à sa capacité. Le dragon est aussi en img/drakaia-dragon.jpg et cartes/drakaia-dragon.png, que `npm run page` ne refait pas.

## Zone Exclusive : 3e étoile « Aucun héros K.O. » pour les 5 boss (2026-12-31)
- Demande de Killian : une équipe trop forte ne pouvait pas avoir les 3 étoiles. Briser 2 carapaces, 6 Vagues ou 2 Sceaux et brûler Sylvaran 2 fois demandaient que le combat dure : en Normal, une équipe au maximum réussissait 0 fois sur 100.
- Le défi de Nyxara, « Aucun héros K.O. », sert maintenant pour tous : 100 % de réussite en Normal pour une équipe au maximum, environ 50 à 95 % des victoires pour une équipe du niveau du boss. Sire Bastien ne compte pas, comme dans l'Arsenal.
- Écarté après mesure : « ne subir aucune Éruption, aucune Sentence ». Bon pour les équipes fortes, mais presque impossible en Cauchemar et au-dessus (0 % contre Auréa en Abîme).
- Les étoiles déjà gagnées restent. Règle pour la suite : un objectif doit devenir plus facile quand l'équipe est plus forte.

## Point équilibrage : Abîme égalisé, Zahra, Grondhal, Solenne (2026-12-31)
- Demande de Killian : un point complet sur l'équilibrage. Nouveaux joueurs, éléments et progression sont bons et n'ont pas changé. Pour les héros, écarts gardés entre méta, bons et moyens.
- Abîme : la part de victoires d'équipes au maximum avec des héros bien choisis allait de 7 % (Golgoth) à 44 % (Sylvaran). Forces : Golgoth 2.66 → 2.35, Nyxara 3.57 → 3.25, Thalassa 2.71 → 2.66, Sylvaran 2.47 → 2.72, Auréa 2.24 → 2.26. Résultat : 24 à 31 % pour les cinq.
- Zahra était l'héroïne qui aidait le plus contre les boss. Éveil +4 : malus de 2 tours (3 avant), mais vagues à 60 % ATK (40 avant). T1 contre Thalassa (T0 avant) et contre Auréa (T0.5 avant), encore T0 contre Golgoth ; T1 à l'Entraînement, comme avant.
- Grondhal n'avait aucun bon mode : Séisme 140 % (120), 200 % à l'éveil +4 (170). T1 à l'Entraînement ; il reste faible contre les boss, comme tous les controllers.
- Solenne : Jugement +60 % (50) sur les ennemis au-dessus de 70 % PV. T0.5 à l'Entraînement, toujours faible contre un ennemi seul : c'est une héroïne de zone.
- Zahra garde la salle Debuffer de l'Arsenal, devenue plus dure (53 % au lieu de 67 % en Cauchemar). Forces 1.73, 1.92, 2.6 → 1.63, 1.82, 2.4 : même difficulté qu'avant.
- Messages de combat corrigés : ceux de Zahra et de Roderic affichaient les pourcentages d'avant l'uniformisation des malus.
- Pas touchés : Évanne (dans 13 des 15 meilleures équipes d'Abîme mesurées, à surveiller) et Skadi (T1 à l'Entraînement). EQUILIBRAGE 64 → 65.

## Lorelei, Cantatrice des Abysses : nouveau SSR Eau, debuffer (2026-12-31, EQUILIBRAGE 66)
- Demande de Killian : un nouveau SSR. Elle vient de Sharon (Etheria). L'Eau n'avait que 7 SSR et un seul debuffer, Maëra ; aucun SSR n'était construit autour des Saignements et des Brûlures.
- Kit : attaque 90 % ATK et 1 Saignement (15 % ATK par tour, 3 tours), puis les Saignements et Brûlures de la cible agissent tout de suite. Aria écarlate : 80 % ATK à tous, change tous les bonus en Saignements et en ajoute 1 à chacun, puis tous leurs Saignements et Brûlures agissent. Refrain : +50 % de dégâts pour les Saignements et Brûlures de son équipe. Éveil +2 : +75 %. Éveil +4 : Aria à 100 % ATK.
- Faire agir un effet ne raccourcit pas sa durée (reveiller, ronger dans battle.js). Une Brûlure réveillée donne aussi son énergie à Ashkar.
- Force voulue : bonne presque partout, méta nulle part. T0.5 contre Golgoth, T1 à l'Entraînement et contre Nyxara, Sylvaran et Auréa, T2 contre Thalassa.
- Point faible voulu : elle ne protège personne et n'affaiblit pas les ennemis.
- Images faites avec Gemini : portrait sans retouche (jouer/moderne/heros/lorelei.webp), vague détourée de son fond magenta (jouer/attaques/lorelei.png).

## Kobalt, l'As des Ombres : nouveau SSR Ombre, DPS (2027-01-01, EQUILIBRAGE 67)
- Demande de Killian : un héros inspiré du Dark Trooper (SWGOH) pour le gameplay seulement. Pas de robot : un homme stylé, de l'Ombre. C'est un joueur de cartes dont chaque carte est une vie.
- Kit : 4 cartes (c.cartes), chacune est une barre de vie complète. Quand une barre se vide, il perd une carte et repart avec tous ses PV, sans malus ; le surplus du coup est perdu. Attaque : 1 coup de 50 % ATK par carte. Quinte fatale : 40 % ATK par carte à tous les ennemis ; à 1 ou 2 cartes, il en repioche une, puis attaque. Éveil +2 : +50 % de jauge de tour par carte perdue. Éveil +4 : 60 % ATK par carte.
- Les ennemis automatiques comptent toutes ses cartes pour choisir la cible qui a le moins de PV, sinon ils le viseraient toujours. Une carte ne compte que pour un quart de sa vie dans la Dette d'Isaure et le Tourment de Séverine. L'exécution de Séverine ne prend que la carte en jeu.
- Ressuscité, il n'a plus qu'une carte. Dans l'Arsenal, il garde ses cartes d'une vague à l'autre (reprise.cartes).
- Force voulue : T0.5 à l'Entraînement, T1 contre Nyxara et Auréa, T2 contre Golgoth et Sylvaran, T3 contre Thalassa.
- Point faible voulu : chaque carte perdue l'affaiblit, et un soin ne remplit que la carte en jeu.

## Kaelen : une image par posture en combat, jeu web (2027-01-01)
- Demande de Killian : comprendre d'un coup d'œil dans quelle forme il est. Offense rouge (kaelen-offense), Défense bleue (kaelen-defense), Soutien verte (kaelen-soutien), comme les halos déjà affichés autour de sa carte.
- En Harmonie, sur sa fiche et dans la collection, il garde son image habituelle, qui montre les trois orbes. Une posture sans image garde aussi celle-là.
- Aucun changement de règles ni d'équilibrage. Le bot Discord garde une seule image et son étiquette de posture.

## Jin : la Garde (2027-01-01, EQUILIBRAGE 68)
- Il était T0 contre Golgoth mais T3 à l'Entraînement (36,8) : il tue un ennemi, puis repart de zéro, et sa riposte ne sortait qu'une fois par combat environ.
- Choix de Killian parmi trois refontes testées (la Garde, la Lame qui enchaîne, les Entailles) : à 2 Concentrations ou plus, Jin est en garde. Une fois par tour, il tranche l'ennemi qui le frappe ou qui frappe un allié, zones comprises, à 60 % ATK, sans rien dépenser. Remplace la riposte à 3 Concentrations.
- Éveil +2 inchangé (2 Concentrations au départ), il commence donc en garde. Éveil +4 : coups de garde à 120 % ATK, à la place du -25 % de DEF de Lame unique.
- Reste un DPS d'une seule cible. Point faible voulu : juste après Lame unique, il n'est plus en garde.
- Il sort au tirage de départ : il doit rester raisonnable en début de jeu. Réglage 1.42 inchangé.
- Résultat : T2 à l'Entraînement (45,1), T0 contre Golgoth, 47 en début de jeu. Killian garde 120 % à l'éveil +4 : 160 % l'aurait mis T1 (52,6 en mesure rapide).
- Jeu web : en garde, sa carte prend l'image jin-garde (sabre au fourreau, la nuit) ; elle redevient l'image habituelle après Lame unique ou s'il est K.O. Le badge dit « En garde » et l'annonce « Jin : Garde ».

## Nérissa, Garde du Trône Englouti (SSR Eau, support) (2027-01-01, EQUILIBRAGE 69)
- Gameplay inspiré du Garde royal de SWGOH à partir de deux captures de Killian ; personnage et dessin originaux.
- Passif Défenseuse acharnée : +5 % des PV max de chaque allié au départ ; après chaque action où un autre allié a pris des dégâts, 2 % des PV max à toute l'équipe (3 % à l'éveil +2 ; le 6 % d'origine était trop fort, il se déclenche 14 à 17 fois par combat) ; provoque 1 tour quand un autre allié passe sous 50 % de ses PV.
- Capacité : DEF + et +20 % de PV max 2 tours (30 % à l'éveil +4), provoque 1 tour. Killian a fait retirer la Riposte et la régénération de la première version, puis le bouclier de 5 %.
- PV max + (effet pvPlus, nouveau bonus, peut être volé ou dissipé) : les PV gardent leur proportion à l'arrivée et à la fin. En ajoutant 20 % de vrais PV à chaque lancement, elle montait à 72 à l'Entraînement.
- Attaque : 90 % ATK, VIT -, 25 % de chances d'étourdir au-dessus de 50 % de ses PV.

## Bramgar : objet au choix (2027-01-01, EQUILIBRAGE 70)
- Demandé par l'utilisateur : Livraison fait choisir l'allié, puis l'objet. Avant, l'ordre (Arme, Trousse, Bouclier, Jetpack) et l'allié étaient automatiques.
- Effets donnés par l'utilisateur : Arme +25 de taux de crit et +25 % de dégâts critiques ; Trousse de soin 10 % des PV max au début de chaque tour du porteur ; Jetpack +10 % de jauge à chaque tour d'un ennemi, +30 % si c'est un boss. Bouclier retiré.
- Un seul objet par allié, à la demande de l'utilisateur. Quand tous les alliés en ont un, la capacité devient « Livraison express » : +20 % de jauge de tour à toute l'équipe, sans rien d'autre. Un allié Fracturé ne compte pas.
- Éveil +4 : le Jetpack étant devenu un objet normal, la Livraison express passe à 30 %.
- Moteur : choix manuel « c:uid:objet », `possibles.objets` non nul pour Bramgar seulement. En automatique, le moteur prend l'objet le plus utile sur le moment.
- Discord : même choix en deux étapes dans /entrainement (`choisirColis`, gardé en mémoire seulement).
- Jeu web : la sauvegarde vérifie chaque choix (`partie.choix` dans `jouer/moteur/db.js`). Tout nouveau type de choix doit y être ajouté, sinon l'action suivante fait perdre le combat.
- Mesuré : Entraînement, Golgoth, Nyxara et Thalassa T1, Sylvaran T0, Auréa T2. Difficulté des modes : 2 points d'écart au plus.

## Ombo, Prince de l'Arène : le héros qui se joue seul (2027-01-01, EQUILIBRAGE 71)
- SSR DPS Nature. Kit donné par l'utilisateur, inspiré du gameplay de Rotta (SWGOH) : tout son passif ne marche que s'il commence le combat seul. Le visuel (prince gladiateur) n'en reprend rien.
- Passif, seul : +250 % PV max, +50 % ATK (+100 % à l'éveil +2), +50 % DEF, +25 % VIT, 25 % de vol de vie, contre-attaque. Les héros tombés à une vague précédente de l'Arsenal comptent comme envoyés ; les unités invoquées ne comptent pas.
- Réglé par rapport à la demande : tel quel, il gagnait 100 % de ses combats contre 4 SSR. La contre-attaque est donc limitée à une fois entre deux de ses tours (toujours à 100 %), l'ATK passe de +250 à +50 % et le vol de vie de 50 à 25 %. Le reste est celui demandé.
- Attaque : 150 % ATK ; seul, +5 VIT (en points, 50 au maximum) et 5 % de ses PV max. Capacité : ATK ++ avant le coup (seul), retire 1 bonus et 130 % ATK à tous (160 % à l'éveil +4), et sur un K.O. +20 % PV max et il rejoue.
- Moteur : `mods.contre` (0 à 1) est une stat cachée de contre-attaque, réutilisable pour un autre héros. Sans elle, aucun tirage de plus : les combats des autres héros n'ont pas changé.
- `SOLITAIRES` (personnages.js) : jamais dans une équipe automatique (sauf si on n'a que lui), ni chez les ennemis tirés au hasard, ni dans les équipes simulées de la tier list.
- Tier list : noté seul, sur son % de victoires contre des équipes type de 4 SSR, et contre chaque boss. Même échelle que les autres. Sa fiche dit « À jouer seul » et montre ce résultat à la place des meilleures équipes.
- Discord : /equipe ne permettait pas de vider une place, donc pas d'envoyer un héros seul. Bouton « Vider la place » ajouté (la dernière place remplie ne se vide pas).

## Bramgar : il joue en premier et prête main-forte (2027-01-02, EQUILIBRAGE 72)
- Demandé par Killian : 100 % de jauge de tour au départ et première action forcément une Livraison, l'allié choisi avance de 20 %, attaque de base à chaque action d'un allié équipé, attaque à deux effets inspirée de Wat (SWGOH).
- Attaque à son tour : retire tous les malus d'un allié au choix (étourdissement compris) et Régénération à l'équipe (4 % des PV max, 2 tours), sans dégâts. Hors de son tour : 2 Brûlures de 15 % ATK (2 tours) et -15 % de jauge.
- Retirés : l'Arme offerte au début et les 5 % de PV par tour des porteurs, remplacés par la Régénération. Les objets et les éveils ne changent pas.
- Limites, sans elles il était T0 dans les 6 modes : 2 Brûlures au plus par ennemi, -5 % de jauge contre un boss, REGLAGE 1.09 → 0.95.
- L'aide part après l'action de l'allié pendant son propre tour seulement : ni contre-attaque, ni attaque avec Aldric. Pas d'aide s'il est étourdi, gelé ou Fracturé.
- Moteur : son attaque vise un allié (`possibles.attaqueAllie`, `cibles` = alliés) ; `possibles.force` : seule la capacité est possible. `scene.renfort` : aide montrée par le jeu web à la fin de l'action.
- Arsenal : les objets ne passent pas d'une vague à l'autre, mais il recommence chaque vague en premier avec une Livraison prête.
- Mesuré : Entraînement T0.5 (54,8), Golgoth, Nyxara et Auréa T1, Thalassa T0.5, Sylvaran T0. Difficulté des modes : 1,7 point d'écart au plus.
