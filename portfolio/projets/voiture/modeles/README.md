# Modèles 3D de l'Atelier Orage

Dépose ici les modèles téléchargés sur Sketchfab.

## Format attendu

- **De préférence** : un seul fichier `.glb` (glTF binaire). Sur Sketchfab : *Download 3D Model*, puis *glTF*, puis le choix **GLB** s'il est proposé.
- **Sinon** : le dossier glTF complet, décompressé tel quel :
  ```
  modeles/nom-du-modele/
    scene.gltf
    scene.bin
    textures/…
    license.txt
  ```
- Évite le FBX, l'OBJ et l'USDZ : le jeu charge le glTF avec le `GLTFLoader` de Three.js r128.

## À vérifier avant de le déposer

- **Licence** : le site est public (GitHub Pages). Il faut une licence qui autorise la redistribution, par exemple CC-BY ou CC0. Garde le `license.txt` : la plupart des modèles CC-BY demandent de citer l'auteur.
- **Poids** : moins de 10 Mo si possible, et moins de 100 000 triangles pour une voiture. Sketchfab affiche les deux sur la page du modèle.
- **Textures** : 2K maximum. Les textures 4K et 8K ralentissent le chargement et le jeu.

## Modèles présents

| Fichier | Modèle | Auteur | Licence |
| --- | --- | --- | --- |
| `1985_ferrari_288_gto.glb` | 1985 Ferrari 288 GTO | Ddiaz Design (Sketchfab) | CC BY-NC-SA 4.0, voir `1985_ferrari_288_gto.license.txt` |
| `1987_ferrari_f40.glb` | 1987 Ferrari F40 | Ddiaz Design (Sketchfab) | CC BY 4.0, voir `1987_ferrari_f40.license.txt` |
| `2014_ferrari_laferrari.glb` | 2014 Ferrari LaFerrari | Ddiaz Design (Sketchfab) | CC BY-NC-SA 4.0, voir `2014_ferrari_laferrari.license.txt` |
| `2018_ferrari_812_superfast.glb` | 2018 Ferrari 812 Superfast | Ddiaz Design (Sketchfab) | CC BY-NC-SA 4.0, voir `2018_ferrari_812_superfast.license.txt` |
| `2020_ferrari_roma.glb` | 2020 Ferrari Roma | Ddiaz Design (Sketchfab) | CC BY 4.0, voir `2020_ferrari_roma.license.txt` |
| `2023_ferrari_purosangue.glb` | 2023 Ferrari Purosangue | Ddiaz Design (Sketchfab) | CC BY-NC-SA 4.0, voir `2023_ferrari_purosangue.license.txt` |
| `free_1975_porsche_911_930_turbo.glb` | 1975 Porsche 911 (930) Turbo | Lionsharp Studios (Sketchfab) | CC BY 4.0, voir `free_1975_porsche_911_930_turbo.license.txt` |

Chacun est un choix du sélecteur de modèle de l'atelier. Le crédit de l'auteur s'affiche sous le nom de la voiture quand elle est choisie.

## Ajouter un modèle

Dans `index.html`, ajoute une entrée à `MODELS` (nom, marque, fiche technique), à `MODEL_LAYOUT` (caméras capot et intérieur, phares) et à `IMPORTED` : fichier, longueur réelle, crédit, noms des matériaux de peinture et de vitres, où trouver les roues (nœud ou matériau) et le volant (boîte autour de lui, ou position des yeux si l'habitacle n'en a pas de séparable).

## Compression

Les fichiers sont compressés (environ 4 à 6 fois plus légers que ceux de Sketchfab) avec
[gltf-transform](https://gltf-transform.dev), en gardant la hiérarchie des pièces (roues, étriers, vitres) :

```
npx @gltf-transform/cli resize  modele.glb a.glb --width 1024 --height 1024
npx @gltf-transform/cli webp    a.glb b.glb --quality 88
npx @gltf-transform/cli meshopt b.glb modele.glb
```

Pas de `optimize` : il fusionne les pièces dont le jeu a besoin. Le jeu décode la géométrie avec le
`MeshoptDecoder` de Three.js. Après un nouveau modèle, mettre à jour sa taille (`bytes`) dans `IMPORTED`
(index.html) : elle sert à la barre de chargement.
