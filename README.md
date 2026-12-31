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

## Ce qu'il y a dans la v0.2

- **École, deux chapitres guidés** : « Les gestes de l'atelier » (lampe de
  poche, 15 étapes) et « Signaux et oscilloscope » (radio muette, transistor
  grillé, 15 étapes) — chaque étape se coche automatiquement.
- **Huit appareils** : lampe de poche « Luma » (4,5 V), veilleuse « Lueur »
  (USB 5 V), chargeur solaire « Soleil » (condensateur de filtrage), radio
  « Ondine » (transistor + module oscillateur 1 kHz), et quatre gros appareils
  à circuits complets multi-étages : la télévision « Vision » (alimentation,
  régulation 5 V par diode zener, rétroéclairage LED, carte principale,
  étage audio), la console de jeu « Pixel » (module de jeu à signal 2 kHz,
  témoin LED bleue, audio), l'ordinateur « Nova » (rails 12 V / 5 V / 3,3 V,
  ventilateur, régulateur, carte mère, processeur) et l'imprimante « Jet »
  (commande, moteur d'entraînement du papier, capteur, tête d'impression).
  Diagnostic étage par étage aux points de test TP1 à TP9, grosses
  réparations mieux payées. Pannes aléatoires : fusible, résistance, LED,
  condensateur sec, transistor, diode zener, haut-parleur, ventilateur,
  moteur, régulateur.
- **Clients vivants** : douze clients nommés avec métier, avatar et petites
  phrases ; le symptôme raconté correspond à la panne réelle (« on entend le
  son, mais l'écran reste presque noir ») — il aide sans donner la réponse.
- **Progression** : titres selon la réputation (Apprenti → Technicien →
  Expert → Maître de l'atelier), déblocage progressif des gros appareils
  (télé à 30, console à 40, ordinateur à 45, imprimante à 55), succès à
  collectionner (première réparation, diagnostic parfait, oscilloscope,
  gros chantier…) et statistiques de l'atelier (réparations, gains,
  diagnostics parfaits, taux d'expéditions réussies).
- **Améliorations d'atelier** achetables à la boutique, à effet réel : fer à
  souder pro (maintien deux fois plus court), multimètre pro (journal annoté
  avec les valeurs attendues de la fiche), lampe d'établi LED (environnement
  plus lumineux).
- **Oscilloscope** (touche `O`) : sonde sur un point de test, trace animée,
  base de temps et calibre vertical (auto ou manuels), observations
  enregistrables dans le journal. Le signal dépend de l'état réel du circuit :
  sinus présent, trace plate si le module n'est pas alimenté, ondulation
  énorme si le condensateur de filtrage est sec.
- **Établi complet** : tournevis, main, fer à souder à maintien, pompe à
  dessouder, multimètre deux sondes (tension, résistance/continuité avec bip,
  test diode dont jonction de transistor ≈ 0,70 V), fiche technique par
  appareil (signal attendu compris), journal de mesures, expédition bloquée
  tant que l'appareil ne fonctionne pas, n'est pas complet ou que la coque
  n'est pas revissée.
- **Réparation en cours sauvegardée** : quitter l'établi ou fermer le jeu ne
  perd plus le travail — l'atelier propose de reprendre exactement où on
  s'est arrêté (ou d'abandonner, la demande revient alors dans la liste).
- **Environnement d'atelier** : décor SVG original (fenêtre, panneau
  d'outils, étagères d'appareils, établi en bois, lampe), transitions douces,
  interface clair/sombre automatique.
- **Boutique et inventaire** (fusibles, LED dont bleue, condensateurs,
  transistors, diodes zener, haut-parleurs, ventilateurs, moteurs,
  régulateurs, résistances), argent, réputation /100, sauvegarde locale
  automatique (anciennes sauvegardes compatibles),
  réglages (son, qualité, réinitialisation), raccourcis clavier (`1` `2` `3`
  `4` outils, `M` multimètre, `O` oscilloscope, `F` fiche, `Espace`
  alimentation).

Modèles simplifiés assumés : LED et diode zener = résistance équivalente,
transistor saturé = résistance équivalente, condensateur sain = sa
résistance série (sec = résistance énorme, ondulation déformée),
ventilateur et haut-parleur = résistance de bobinage, cartes et régulateur
= charge équivalente. Les fiches techniques du jeu l'expliquent au joueur.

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
Actions). Pousse un tag `v0.2.0` pour créer en plus une **release GitHub** avec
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

- **v0.3** : diviseurs de tension et choix de la résistance avec la loi d'Ohm,
  sons d'ambiance, signature de l'installateur, encore plus d'appareils.
- **Plus tard** : mode ingénieur (Thévenin, diagrammes de Bode), journal de
  comptes, nouveaux appareils.

## Licence

[MIT](LICENSE) © 2026 De-keoma. Jeu original : nom, textes, clients et visuels
inventés pour ce projet.
