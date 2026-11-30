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
| `free_1975_porsche_911_930_turbo.glb` | 1975 Porsche 911 (930) Turbo | Lionsharp Studios (Sketchfab) | CC BY 4.0, voir `free_1975_porsche_911_930_turbo.license.txt` |

Ce sont les choix « 288 GTO » et « 911 Turbo » du sélecteur de modèle de l'atelier. Le crédit de l'auteur s'affiche sous le nom de la voiture quand elle est choisie.

## Ajouter un modèle

Dans `index.html`, ajoute une entrée à `MODELS` (nom, marque, fiche technique), à `MODEL_LAYOUT` (caméras capot et intérieur, phares) et à `IMPORTED` : fichier, longueur réelle, crédit, noms des matériaux de peinture et de vitres, et comment trouver les roues.
