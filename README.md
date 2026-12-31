# ⚡ Atelier Volt

**Atelier Volt** est un jeu de réparation électronique pour **Windows**, en français.
Tu tiens un petit atelier : des clients t'apportent des appareils en panne, tu ouvres
la coque, tu mesures les tensions aux points de test avec un vrai multimètre virtuel,
tu localises le composant fautif, tu le dessoudes patte par patte, tu le testes hors
circuit, tu poses la pièce neuve (attention au sens des LED !), tu soudes, tu vérifies
et tu expédies. Chaque réparation rapporte de l'argent et de la réputation.

Les tensions ne sont pas truquées : un moteur de simulation calcule le circuit par
analyse nodale, donc les mesures racontent vraiment où se trouve la panne — exactement
comme sur un vrai établi, avec la loi d'Ohm en fil rouge.

## ⬇️ Télécharger le jeu

**[Télécharger Atelier Volt pour Windows](https://github.com/Dekeoman/atelier-volt/releases/latest)**
— sur la page de la dernière version, prends le fichier **.exe** dans la section
**Assets**, lance-le et suis l'installation. Aucun compte GitHub nécessaire.

Windows peut afficher un avertissement « éditeur inconnu » : clique sur
**Informations complémentaires**, puis **Exécuter quand même**. L'installateur
n'est pas encore signé numériquement, c'est normal pour une première version.

## Ce qu'il y a dans la v0.1

- **École** : une leçon guidée pas à pas, « Les gestes de l'atelier », sur une lampe
  de poche à LED (15 étapes, du tournevis à l'expédition).
- **Demandes clients** : missions générées avec panne aléatoire (fusible, résistance
  ou LED) sur deux appareils : la lampe de poche « Luma » (4,5 V) et la veilleuse
  « Lueur » (USB 5 V).
- **Établi complet** : tournevis, main, fer à souder à maintien, pompe à dessouder,
  multimètre deux sondes (tension, résistance/continuité avec bip, test diode) avec
  choix explicite de la sonde rouge/noire, fiche technique par appareil, journal de
  mesures, expédition bloquée tant que l'appareil ne fonctionne pas ou que la coque
  n'est pas revissée.
- **Boutique et inventaire**, argent, réputation /100, sauvegarde locale automatique,
  réglages (son, qualité, réinitialisation), interface clair/sombre automatique,
  raccourcis clavier (`1` `2` `3` `4` outils, `M` multimètre, `F` fiche, `Espace`
  alimentation).

## Lancer le jeu en développement

Prérequis : [Node.js](https://nodejs.org) 20+ et npm.

```bash
npm install
npm run dev
```

Puis ouvre http://127.0.0.1:1420 dans ton navigateur. Le jeu tourne entièrement
dans le navigateur en dev ; la coquille Tauri ne sert qu'à l'emballage Windows.

Tests du moteur de circuit et de la logique de jeu :

```bash
npm test
```

Build web de production :

```bash
npm run build
```

## Compiler l'installateur Windows

Le jeu est emballé avec [Tauri 2](https://tauri.app) (installateur NSIS, en français).

**Le plus simple — GitHub Actions** : à chaque push sur `main`, le workflow
[`.github/workflows/ci.yml`](.github/workflows/ci.yml) lance les tests puis compile
l'installateur sur un runner `windows-latest` (artefact téléchargeable dans l'onglet
Actions). Pousse un tag `v0.1.0` pour créer en plus une **release GitHub** avec
l'installateur `.exe` en pièce jointe.

**En local sur Windows** : installe [Rust](https://rustup.rs) et les
[prérequis Tauri](https://tauri.app/start/prerequisites/), puis :

```bash
npm install
npm run tauri build
```

L'installateur est généré dans `src-tauri/target/release/bundle/nsis/`.

## Structure du projet

```
src/
  engine/   Moteur de circuit en TypeScript pur (analyse nodale, multimètre)
            + tests Vitest. Aucune dépendance à l'interface.
  data/     Appareils, pièces et fiches techniques décrits en données :
            ajouter un niveau ne touche pas au code du jeu.
  game/     État du joueur (argent, réputation, inventaire, missions,
            sauvegarde), logique d'établi et tutoriel guidé.
  ui/       Écrans React : atelier, école, demandes, boutique, établi.
src-tauri/  Coquille Tauri 2 configurée pour Windows (NSIS).
.github/    CI : tests + compilation de l'installateur Windows.
```

## Feuille de route

- **v0.2** : chapitre 2 de l'école (diviseurs de tension, choix de la résistance
  avec la loi d'Ohm), oscilloscope, licences débloquant de nouveaux appareils,
  améliorations d'outils, sons d'ambiance.
- **Plus tard** : mode ingénieur (Thévenin, diagrammes de Bode), nouveaux appareils
  (radio, chargeur…), journal de comptes.

## Licence

[MIT](LICENSE) © 2026 De-keoma. Jeu original : nom, textes, clients et visuels
inventés pour ce projet.
