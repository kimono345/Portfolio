# Relais : attaques des SSR de VirtualGacha (21/12/2026)

Note pour le Claude qui reprend sur un autre PC. À supprimer avant de fusionner dans `main`.

## Où on en est

- Jeu web : `portfolio/projets/virtualgacha/jouer/`. Bot Discord : `portfolio/projets/botdiscord/VirtualGacha/`.
- Branche `attaques-ssr` : rien de ce qu'elle contient n'est en ligne. **Tout push sur `main` publie le site**, donc on n'y touche que si l'utilisateur dit « oui mets en ligne ».
- Chacun des 33 SSR a sa propre attaque animée (capacité). L'utilisateur aime l'idée mais trouve les dessins faits en code « pas très beaux ». Il fait donc générer 33 images par Gemini. S'il n'aime toujours pas : on revient aux effets d'avant (voir plus bas).
- L'eau qui montait sur la rangée avec la Marée d'Ondine a été retirée à sa demande. Ne pas la remettre.

## Ce qu'il reste à faire

L'utilisateur dépose les images dans `portfolio/projets/virtualgacha/jouer/attaques/<id>.png` (ids et prompts dans `attaques/prompts.html`, à ouvrir dans le navigateur) et dit « voilà ».

1. **Regarder chaque image** : un seul objet, entier, fond uni, bon sens (armes pointe en bas ; dragon, vague et corbeau vers la droite). Signaler celles à refaire.
2. **Détourer** : fond magenta (#FF00FF), ou vert (#00FF00) pour `ysolde` et les 8 Ombre (`vaelor morvaine malrik dragan zahra sybil severine evanne`). Lire la vraie couleur dans les coins, Gemini n'est jamais exact. Enlever aussi le liseré coloré des bords et les trous (ex. entre les cordes de la harpe). Recadrer au plus près, réduire à environ 256 px au plus proche voisin, enregistrer en PNG transparent léger. Outil déjà utilisé : PHP avec GD (celui de WAMP). Garder les originaux hors du dépôt.
3. **Brancher** : `lutin(nom, blanc)` dans `lutins.js` rend un canvas, `signatures.js` le pose. Le plus simple est que `lutin()` rende l'image détourée quand elle est chargée, et le dessin en code sinon. `blanc` = la même silhouette toute blanche. Précharger les images des SSR présents au début du combat (`monterArene` dans `arene.js`).
4. **Noms des dessins actuels par héros** (dans `signatures.js`) : valka `epee`, pyros `phenix`, ashkar `dragon`, hestia `flamme`, liora `ecu`, roderic `marteau`, mareon `trident`, mirabelle `chapeau`, naia `goutte`, skadi `glace`, maera `ancre`, sylvaris `arbre`, grondhal `poing`, elwyn `fleur`, belladone `rose`, rielle `queue`, solenne `soleil`, kaira (étoile et entaille), isaure `faux`, orphea `note`, ysolde `papillon`, celestia `sablier`, themis `balance`, vaelor `lune`, morvaine `corbeau`/`corbeau2`, malrik `dague`, dragan `crocs`, zahra `dard`, sybil `livre`, severine `cloche`, evanne `coeur`. `ondine` et `jin` sont dessinés directement, sans lutin.
5. **Animations à adapter**, car l'image n'est pas l'équivalent du dessin : `ondine` (une vague entière qui traverse l'écran), `rielle` (les neuf queues en une seule image), `dragan` (la bouche entière au lieu de deux mâchoires), `naia` (fontaine qui jaillit), `belladone` (rose et ronces ensemble), `orphea` (harpe), `jin` (entaille), `kaira` (épée qui tombe).
6. **Vérifier l'échelle** : `pose()` calcule une échelle par demi-pas d'après la taille du dessin (de 20 à 78 px de côté). Avec des images de 256 px, il faudra une échelle libre ou des images réduites.
7. Montrer d'abord 3 attaques en local, puis continuer s'il valide.

## Varr et Kaelen (nouveaux SSR, dans la branche)

Codés, équilibrés, avec leurs vraies images, et testés (détails à la fin de `DECISIONS.md`). Il reste, seulement quand l'utilisateur veut publier : `npm run page` une fois (tier list et guide, 6 à 8 min), puis redémarrer le bot. Leurs attaques sont dessinées en code (`varr` et `kaelen` dans `signatures.js`, une par Voie pour Kaelen), sans prompt Gemini pour l'instant.

## Comment ça marche

- `signature(id, moi, cibles, equipe, ennemis)` lance le spectacle et rend le temps avant le choc. `salve()` montre chaque coup de valka, mareon, themis, zahra et ysolde. `choc()` est l'impact en pixels. Le tout est appelé dans `montrerScene` (`arene.js`), les tracés passent par `effets.js`.
- **Après chaque modification du jeu web : `npm run web` dans `botdiscord/VirtualGacha`** (versions `?v=` et importmap). Tout nouveau fichier `.js` doit être ajouté à la liste de `scripts/web.mjs`.
- **Revenir aux effets d'avant** : dans `arene.js`, mettre `sig` à `null` dans `montrerScene`, puis retirer `signatures.js`, `lutins.js` et leurs deux entrées dans `scripts/web.mjs`.

## Règles de l'utilisateur

- Répondre en français, simple et direct, en le tutoyant.
- Commit et push seulement quand il le demande. `git fetch` avant.
- Les changements visuels vont seulement dans le jeu web, jamais dans le bot Discord. Dégâts et équilibrage ne bougent pas.
- Ne pas lui ouvrir de captures d'écran : les regarder soi-même et décrire en texte.
- Tests légers : un seul navigateur sans fenêtre à la fois, seulement ce qui concerne le changement. Vérifier sur ordinateur et téléphone (360 px).
- Ne jamais lire ni afficher les `.env`, ne jamais supprimer les bases de données des bots.
- L'ouverture plein écran d'un SSR (`revelation.js`) est validée : ne plus y toucher.

## Tester vite

Sur le jeu local, ouvrir la console (F12) et coller ce code : il débloque les 35 SSR (la sauvegarde est mise de côté dans `virtualgacha-sauvegarde-avant`).

```js
(()=>{const k='virtualgacha-sauvegarde',s=JSON.parse(localStorage[k]);localStorage[k+'-avant']??=localStorage[k];let n=Math.max(0,...s.persos.map(p=>p.id));for(const c of 'valka ondine vaelor pyros mareon sylvaris grondhal solenne kaira morvaine elwyn ashkar mirabelle isaure malrik orphea naia hestia dragan belladone ysolde zahra skadi rielle liora sybil severine celestia jin evanne roderic maera themis varr kaelen'.split(' '))if(!s.persos.some(p=>p.character_id===c))s.persos.push({id:++n,character_id:c,stars:3,level:20,obtained_at:Date.now()});localStorage[k]=JSON.stringify(s);location.reload()})()
```

## Pas dans la branche

Restés sur l'autre PC, à ne pas s'étonner de leur absence : des retouches de l'utilisateur dans `VirtualGacha/src/db.js` et `src/index.js`, la suppression de `gestionville/index.html` et un PDF de cahier des charges.
