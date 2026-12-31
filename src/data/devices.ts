import type { SignalConfig } from "../engine/signal";
import type { Circuit } from "../engine/types";

/**
 * Appareils réparables, décrits en données.
 * Ajouter un appareil = ajouter une entrée ici, sans toucher au moteur ni à l'UI.
 * Les positions (x, y) sont dans un repère SVG de 760 × 460.
 */

export interface ComponentLayout {
  x: number;
  y: number;
  /** Positions des deux pattes à souder. */
  legs: [{ x: number; y: number }, { x: number; y: number }];
  /** Corps dessiné à la verticale (branches des gros appareils). */
  vertical?: boolean;
  /** Décalages des étiquettes (défauts : id au-dessus, nom en dessous). */
  labelDx?: number;
  labelDy?: number;
  nameDx?: number;
  nameDy?: number;
  /** Étiquettes alignées à droite (branches des gros appareils). */
  labelAnchorEnd?: boolean;
  /** Masque la valeur dessinée dans le corps (place comptée). */
  hideValue?: boolean;
  /** Masque le nom sous le composant (place comptée, fiche technique). */
  hideName?: boolean;
}

/** Zone d'étage dessinée sur la carte des gros appareils. */
export interface StageZone {
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Device {
  id: string;
  name: string;
  tagline: string;
  /** Couleur de la coque. */
  shellColor: string;
  circuit: Circuit;
  layout: Record<string, ComponentLayout>;
  testPointLayout: Record<string, { x: number; y: number }>;
  /** Fils explicites (gros appareils multi-étages) ; sinon chaîne série. */
  wires?: { points: string; ground?: boolean }[];
  /** Zones d'étages étiquetées sur la carte. */
  stages?: StageZone[];
  /** Silhouette dessinée sur la coque fermée. */
  coverArt?: "tv" | "pc" | "console" | "printer";
  /** Symptôme raconté par le client quand l'appareil est en panne. */
  symptom: string;
  /** Prix de base d'une réparation (euros du jeu). */
  basePrice: number;
  /** Réputation minimale pour recevoir cet appareil en mission. */
  unlockReputation: number;
  /** Symptôme raconté selon le composant fautif (aide sans donner la réponse). */
  faultSymptoms?: Record<string, string>;
  /** Signal attendu à l'oscilloscope, si l'appareil en produit un. */
  signal?: SignalConfig;
  datasheet: {
    summary: string;
    formulas: string[];
    /** Plages attendues aux points de test, appareil sain sous tension. */
    expected: { testPoint: string; range: string }[];
    tips: string[];
  };
}

const lampePoche: Device = {
  id: "lampe-poche",
  name: "Lampe de poche « Luma »",
  tagline: "Trois piles, un interrupteur, une LED : le classique des débuts.",
  shellColor: "#f59e0b",
  circuit: {
    groundNode: "GND",
    components: [
      { id: "BAT", kind: "source", label: "Piles 4,5 V", nodeA: "N1", nodeB: "GND", value: 4.5, replaceable: false },
      { id: "S1", kind: "switch", label: "Interrupteur", nodeA: "N1", nodeB: "N2", value: 0.1, replaceable: false },
      { id: "F1", kind: "fuse", label: "Fusible 500 mA", nodeA: "N2", nodeB: "N3", value: 0.1, replaceable: true, partId: "fusible-500ma" },
      { id: "R1", kind: "resistor", label: "Résistance 100 Ω", nodeA: "N3", nodeB: "N4", value: 100, replaceable: true, partId: "resistance-100" },
      { id: "D1", kind: "led", label: "LED blanche", nodeA: "N4", nodeB: "GND", value: 200, replaceable: true, partId: "led-blanche", polarized: true, forwardVoltage: 3.0 },
    ],
    testPoints: [
      { id: "TP1", label: "Sortie piles", node: "N1" },
      { id: "TP2", label: "Après interrupteur", node: "N2" },
      { id: "TP3", label: "Après fusible", node: "N3" },
      { id: "TP4", label: "Anode LED", node: "N4" },
      { id: "TP5", label: "Masse", node: "GND" },
    ],
  },
  layout: {
    BAT: { x: 110, y: 230, legs: [{ x: 110, y: 170 }, { x: 110, y: 300 }] },
    S1: { x: 250, y: 150, legs: [{ x: 215, y: 150 }, { x: 285, y: 150 }] },
    F1: { x: 390, y: 150, legs: [{ x: 355, y: 150 }, { x: 425, y: 150 }] },
    R1: { x: 530, y: 150, legs: [{ x: 495, y: 150 }, { x: 565, y: 150 }] },
    D1: { x: 650, y: 230, legs: [{ x: 650, y: 180 }, { x: 650, y: 285 }] },
  },
  testPointLayout: {
    TP1: { x: 180, y: 150 },
    TP2: { x: 320, y: 110 },
    TP3: { x: 460, y: 110 },
    TP4: { x: 605, y: 150 },
    TP5: { x: 380, y: 330 },
  },
  symptom: "Elle ne s'allume plus du tout, même avec des piles neuves.",
  basePrice: 14,
  unlockReputation: 0,
  datasheet: {
    summary:
      "Circuit série : piles 4,5 V → interrupteur S1 → fusible F1 → résistance R1 (100 Ω) → LED D1 → masse. Le même courant traverse tous les composants.",
    formulas: [
      "Loi d'Ohm : U = R × I",
      "Courant LED : I = (4,5 − 3,0) / 100 ≈ 15 mA",
      "Tension anode LED (TP4) ≈ 3,0 V quand elle éclaire",
    ],
    expected: [
      { testPoint: "TP1", range: "4,5 V" },
      { testPoint: "TP2", range: "≈ 4,5 V (S1 sur marche)" },
      { testPoint: "TP3", range: "≈ 4,5 V" },
      { testPoint: "TP4", range: "≈ 3,0 V" },
      { testPoint: "TP5", range: "0 V (masse)" },
    ],
    tips: [
      "Mesure toujours par rapport à la masse TP5 (sonde noire).",
      "La tension disparaît après le composant en panne : avance de TP1 vers TP4.",
      "Une LED a un sens : anode (+) côté R1, cathode (−) côté masse.",
    ],
  },
};

const veilleuse: Device = {
  id: "veilleuse",
  name: "Veilleuse « Lueur »",
  tagline: "Alimentée en USB 5 V, elle veille sur les couloirs la nuit.",
  shellColor: "#38bdf8",
  circuit: {
    groundNode: "GND",
    components: [
      { id: "USB", kind: "source", label: "USB 5 V", nodeA: "N1", nodeB: "GND", value: 5, replaceable: false },
      { id: "S1", kind: "switch", label: "Interrupteur", nodeA: "N1", nodeB: "N2", value: 0.1, replaceable: false },
      { id: "F1", kind: "fuse", label: "Fusible 500 mA", nodeA: "N2", nodeB: "N3", value: 0.1, replaceable: true, partId: "fusible-500ma" },
      { id: "R1", kind: "resistor", label: "Résistance 220 Ω", nodeA: "N3", nodeB: "N4", value: 220, replaceable: true, partId: "resistance-220" },
      { id: "D1", kind: "led", label: "LED ambre", nodeA: "N4", nodeB: "GND", value: 150, replaceable: true, partId: "led-ambre", polarized: true, forwardVoltage: 2.0 },
    ],
    testPoints: [
      { id: "TP1", label: "Entrée USB", node: "N1" },
      { id: "TP2", label: "Après interrupteur", node: "N2" },
      { id: "TP3", label: "Après fusible", node: "N3" },
      { id: "TP4", label: "Anode LED", node: "N4" },
      { id: "TP5", label: "Masse", node: "GND" },
    ],
  },
  layout: {
    USB: { x: 110, y: 230, legs: [{ x: 110, y: 170 }, { x: 110, y: 300 }] },
    S1: { x: 250, y: 150, legs: [{ x: 215, y: 150 }, { x: 285, y: 150 }] },
    F1: { x: 390, y: 150, legs: [{ x: 355, y: 150 }, { x: 425, y: 150 }] },
    R1: { x: 530, y: 150, legs: [{ x: 495, y: 150 }, { x: 565, y: 150 }] },
    D1: { x: 650, y: 230, legs: [{ x: 650, y: 180 }, { x: 650, y: 285 }] },
  },
  testPointLayout: {
    TP1: { x: 180, y: 150 },
    TP2: { x: 320, y: 110 },
    TP3: { x: 460, y: 110 },
    TP4: { x: 605, y: 150 },
    TP5: { x: 380, y: 330 },
  },
  symptom: "Depuis hier soir, plus la moindre lueur dans le couloir.",
  basePrice: 16,
  unlockReputation: 0,
  datasheet: {
    summary:
      "Circuit série : USB 5 V → interrupteur S1 → fusible F1 → résistance R1 (220 Ω) → LED ambre D1 → masse.",
    formulas: [
      "Loi d'Ohm : U = R × I",
      "Courant LED : I = (5 − 2,0) / 220 ≈ 13,6 mA",
      "Tension anode LED (TP4) ≈ 2,0 V quand elle éclaire",
    ],
    expected: [
      { testPoint: "TP1", range: "5,0 V" },
      { testPoint: "TP2", range: "≈ 5,0 V (S1 sur marche)" },
      { testPoint: "TP3", range: "≈ 5,0 V" },
      { testPoint: "TP4", range: "≈ 2,0 V" },
      { testPoint: "TP5", range: "0 V (masse)" },
    ],
    tips: [
      "Mesure toujours par rapport à la masse TP5 (sonde noire).",
      "Compare chaque tension à la fiche : la première anormale désigne le coupable.",
      "LED ambre : anode (+) côté R1, cathode (−) côté masse.",
    ],
  },
};


const chargeurSolaire: Device = {
  id: "chargeur-solaire",
  name: "Chargeur solaire « Soleil »",
  tagline: "Un petit panneau, un condensateur de filtrage, un voyant vert.",
  shellColor: "#22c55e",
  circuit: {
    groundNode: "GND",
    components: [
      { id: "PAN", kind: "source", label: "Panneau 6 V", nodeA: "N1", nodeB: "GND", value: 6, replaceable: false },
      { id: "S1", kind: "switch", label: "Interrupteur", nodeA: "N1", nodeB: "N2", value: 0.1, replaceable: false },
      { id: "F1", kind: "fuse", label: "Fusible 500 mA", nodeA: "N2", nodeB: "N3", value: 0.1, replaceable: true, partId: "fusible-500ma" },
      // Modèle DC simplifié : le condensateur sain vaut sa résistance série
      // équivalente (1 Ω) ; sec, son ESR grimpe à ~2 kΩ (voir moteur).
      { id: "C1", kind: "capacitor", label: "Condensateur", nodeA: "N3", nodeB: "N4", value: 470, resistance: 1, replaceable: true, partId: "condensateur-470uf", polarized: true },
      { id: "R1", kind: "resistor", label: "Résistance 330 Ω", nodeA: "N4", nodeB: "N5", value: 330, replaceable: true, partId: "resistance-330" },
      { id: "D1", kind: "led", label: "LED verte", nodeA: "N5", nodeB: "GND", value: 150, replaceable: true, partId: "led-verte", polarized: true, forwardVoltage: 2.2 },
    ],
    testPoints: [
      { id: "TP1", label: "Sortie panneau", node: "N1" },
      { id: "TP2", label: "Après interrupteur", node: "N2" },
      { id: "TP3", label: "Avant condensateur", node: "N3" },
      { id: "TP4", label: "Après condensateur", node: "N4" },
      { id: "TP5", label: "Anode LED", node: "N5" },
      { id: "TP6", label: "Masse", node: "GND" },
    ],
  },
  layout: {
    PAN: { x: 100, y: 230, legs: [{ x: 100, y: 170 }, { x: 100, y: 300 }] },
    S1: { x: 215, y: 150, legs: [{ x: 185, y: 150 }, { x: 245, y: 150 }] },
    F1: { x: 325, y: 150, legs: [{ x: 295, y: 150 }, { x: 355, y: 150 }] },
    C1: { x: 435, y: 150, legs: [{ x: 405, y: 150 }, { x: 465, y: 150 }] },
    R1: { x: 545, y: 150, legs: [{ x: 515, y: 150 }, { x: 575, y: 150 }] },
    D1: { x: 660, y: 230, legs: [{ x: 660, y: 180 }, { x: 660, y: 285 }] },
  },
  testPointLayout: {
    TP1: { x: 160, y: 150 },
    TP2: { x: 280, y: 105 },
    TP3: { x: 380, y: 105 },
    TP4: { x: 490, y: 105 },
    TP5: { x: 612, y: 150 },
    TP6: { x: 380, y: 330 },
  },
  symptom: "Le voyant vert est devenu tout faible, presque éteint.",
  basePrice: 20,
  unlockReputation: 10,
  signal: {
    testPointId: "TP4",
    waveform: "ripple",
    frequencyHz: 100,
    amplitude: 0.05,
    degradedAmplitude: 0.6,
    degradedWhenFaulty: "C1",
    description:
      "À TP4, l'oscilloscope doit montrer un continu propre (≈ 6 V) avec une ondulation résiduelle de 100 Hz à peine visible. Une ondulation énorme trahit un condensateur de filtrage sec.",
  },
  datasheet: {
    summary:
      "Circuit série : panneau 6 V → interrupteur S1 → fusible F1 → condensateur de filtrage C1 → résistance R1 (330 Ω) → LED verte D1 → masse. Modèle simplifié : C1 sain = sa résistance série (1 Ω) ; C1 sec = résistance série énorme, le continu s'effondre après lui et l'ondulation explose.",
    formulas: [
      "Courant LED sain : I = (6 − 2,2) / 330 ≈ 11,5 mA",
      "C1 sec : TP4 tombe vers ≈ 1,2 V et l'ondulation à TP4 devient énorme",
      "Ondulation saine à TP4 : 100 Hz, ≈ 0,05 V — presque invisible",
    ],
    expected: [
      { testPoint: "TP1", range: "6,0 V" },
      { testPoint: "TP3", range: "≈ 6,0 V (avant C1)" },
      { testPoint: "TP4", range: "≈ 6,0 V, ondulation faible (après C1)" },
      { testPoint: "TP5", range: "≈ 1,9 V" },
      { testPoint: "TP6", range: "0 V (masse)" },
    ],
    tips: [
      "Compare TP3 et TP4 : une grosse chute entre les deux accuse C1.",
      "À l'oscilloscope (touche O), sonde sur TP4 : ondulation énorme = condensateur sec.",
      "C1 est polarisé : le + côté fusible, le − côté R1.",
      "Hors circuit, un condensateur affiche OL au multimètre : c'est en circuit qu'on le juge.",
    ],
  },
};

const radio: Device = {
  id: "radio",
  name: "Radio « Ondine »",
  tagline: "Un transistor, un module oscillateur, un voyant rouge qui chante.",
  shellColor: "#a855f7",
  circuit: {
    groundNode: "GND",
    components: [
      { id: "BAT", kind: "source", label: "Pile 6 V", nodeA: "N1", nodeB: "GND", value: 6, replaceable: false },
      { id: "S1", kind: "switch", label: "Interrupteur", nodeA: "N1", nodeB: "N2", value: 0.1, replaceable: false },
      { id: "F1", kind: "fuse", label: "Fusible 500 mA", nodeA: "N2", nodeB: "N3", value: 0.1, replaceable: true, partId: "fusible-500ma" },
      { id: "R1", kind: "resistor", label: "Résistance 100 Ω", nodeA: "N3", nodeB: "N4", value: 100, replaceable: true, partId: "resistance-100" },
      // Modèle simplifié : transistor saturé = résistance équivalente 250 Ω.
      { id: "Q1", kind: "transistor", label: "Transistor", nodeA: "N4", nodeB: "N5", value: 250, replaceable: true, partId: "transistor-npn", polarized: true },
      // Module oscillateur : produit le signal audio 1 kHz à TP6.
      { id: "OSC", kind: "oscillator", label: "Oscillateur", nodeA: "N5", nodeB: "N6", value: 1000, resistance: 50, replaceable: false },
      { id: "D1", kind: "led", label: "LED rouge", nodeA: "N6", nodeB: "GND", value: 180, replaceable: true, partId: "led-rouge", polarized: true, forwardVoltage: 2.0 },
    ],
    testPoints: [
      { id: "TP1", label: "Sortie pile", node: "N1" },
      { id: "TP2", label: "Après interrupteur", node: "N2" },
      { id: "TP3", label: "Après fusible", node: "N3" },
      { id: "TP4", label: "Avant transistor", node: "N4" },
      { id: "TP5", label: "Après transistor", node: "N5" },
      { id: "TP6", label: "Signal audio", node: "N6" },
      { id: "TP7", label: "Masse", node: "GND" },
    ],
  },
  layout: {
    BAT: { x: 95, y: 230, legs: [{ x: 95, y: 170 }, { x: 95, y: 300 }] },
    S1: { x: 200, y: 150, legs: [{ x: 172, y: 150 }, { x: 228, y: 150 }] },
    F1: { x: 300, y: 150, legs: [{ x: 272, y: 150 }, { x: 328, y: 150 }] },
    R1: { x: 400, y: 150, legs: [{ x: 372, y: 150 }, { x: 428, y: 150 }] },
    Q1: { x: 500, y: 150, legs: [{ x: 472, y: 150 }, { x: 528, y: 150 }] },
    OSC: { x: 590, y: 150, legs: [{ x: 565, y: 150 }, { x: 615, y: 150 }] },
    D1: { x: 675, y: 230, legs: [{ x: 675, y: 180 }, { x: 675, y: 285 }] },
  },
  testPointLayout: {
    TP1: { x: 148, y: 150 },
    TP2: { x: 250, y: 102 },
    TP3: { x: 350, y: 102 },
    TP4: { x: 450, y: 102 },
    TP5: { x: 548, y: 102 },
    TP6: { x: 645, y: 150 },
    TP7: { x: 380, y: 330 },
  },
  symptom: "Plus de son, plus de voyant : elle est muette depuis dimanche.",
  basePrice: 24,
  unlockReputation: 20,
  signal: {
    testPointId: "TP6",
    waveform: "sine",
    frequencyHz: 1000,
    amplitude: 0.8,
    description:
      "À TP6, l'oscilloscope doit montrer un beau sinus de 1 000 Hz, amplitude ≈ 0,8 V, centré sur le continu. Trace plate = le module oscillateur n'est pas alimenté : remonte la chaîne (Q1, R1, F1).",
  },
  datasheet: {
    summary:
      "Circuit série : pile 6 V → interrupteur S1 → fusible F1 → résistance R1 (100 Ω) → transistor Q1 (modèle simplifié : 250 Ω saturé) → module oscillateur OSC (signal 1 kHz) → LED rouge D1 → masse.",
    formulas: [
      "Courant sain : I = 6 / (100 + 250 + 50 + 180) ≈ 10 mA",
      "Signal TP6 : sinus 1 000 Hz, amplitude ≈ 0,8 V",
      "Jonction base-émetteur de Q1 au test diode : ≈ 0,70 V",
    ],
    expected: [
      { testPoint: "TP1", range: "6,0 V" },
      { testPoint: "TP3", range: "≈ 6,0 V" },
      { testPoint: "TP4", range: "≈ 5,0 V" },
      { testPoint: "TP5", range: "≈ 2,4 V" },
      { testPoint: "TP6", range: "≈ 1,9 V + sinus 1 kHz (oscilloscope)" },
      { testPoint: "TP7", range: "0 V (masse)" },
    ],
    tips: [
      "Le multimètre voit le continu ; seul l'oscilloscope (touche O) voit le signal à TP6.",
      "Signal plat à TP6 mais continu présent à TP4 : le transistor Q1 est le suspect.",
      "Q1 hors circuit, mode diode : ≈ 0,70 V sain, OL grillé.",
      "Signal présent mais LED éteinte : c'est D1, pas l'électronique de signal.",
    ],
  },
};


// ---------------------------------------------------------------------------
// Gros appareils multi-étages (v0.2) : télévision et ordinateur.
// Même repère SVG 760 × 460 : alimentation en haut, branches verticales
// (un étage par colonne), rail 12 V en haut, masse en bas.
// ---------------------------------------------------------------------------

const bigAlimLayout: Record<string, ComponentLayout> = {
  SRC: { x: 82, y: 230, legs: [{ x: 82, y: 110 }, { x: 82, y: 350 }], labelDy: -68, nameDy: 86 },
  S1: { hideName: true, x: 175, y: 105, legs: [{ x: 147, y: 105 }, { x: 203, y: 105 }], labelDy: -44, nameDy: 44 },
  F1: { hideName: true, x: 275, y: 105, legs: [{ x: 247, y: 105 }, { x: 303, y: 105 }], labelDy: -44, nameDy: 44 },
  C1: { hideName: true, x: 375, y: 105, legs: [{ x: 347, y: 105 }, { x: 403, y: 105 }], labelDy: -44, nameDy: 42, hideValue: true },
};

function branchLayout(x: number, y: number): ComponentLayout {
  return {
    x, y, vertical: true,
    legs: [{ x, y: y - 35 }, { x, y: y + 35 }],
    labelDx: -48, labelDy: -4, nameDx: -48, nameDy: 14, labelAnchorEnd: true,
  };
}

const BRANCH_X = [255, 385, 515, 645];

function bigWires(): { points: string; ground?: boolean }[] {
  return [
    { points: "82,110 82,105 688,105" },
    ...BRANCH_X.map((x) => ({ points: `${x},105 ${x},368` })),
    { points: "82,350 82,368 688,368", ground: true },
  ];
}

function bigStages(labels: [string, string, string, string]): StageZone[] {
  return [
    { label: "Alimentation", x: 42, y: 50, w: 420, h: 98 },
    ...labels.map((label, i) => ({ label, x: BRANCH_X[i] - 59, y: 156, w: 118, h: 240 })),
  ];
}

function bigTestPointLayout(): Record<string, { x: number; y: number }> {
  return {
    TP1: { x: 128, y: 80 },
    TP2: { x: 225, y: 80 },
    TP3: { x: 325, y: 80 },
    TP4: { x: 470, y: 80 },
    TP5: { x: BRANCH_X[0] + 42, y: 255 },
    TP6: { x: BRANCH_X[1] + 42, y: 255 },
    TP7: { x: BRANCH_X[2] + 42, y: 255 },
    TP8: { x: BRANCH_X[3] + 42, y: 255 },
    TP9: { x: 150, y: 368 },
  };
}

const television: Device = {
  id: "television",
  name: "Télévision « Vision »",
  tagline: "Grand écran, quatre étages : alimentation, régulation, rétroéclairage, audio.",
  shellColor: "#93c5fd",
  coverArt: "tv",
  circuit: {
    groundNode: "GND",
    components: [
      { id: "SRC", kind: "source", label: "Alim. 12 V", nodeA: "N1", nodeB: "GND", value: 12, replaceable: false },
      { id: "S1", kind: "switch", label: "Interrupteur", nodeA: "N1", nodeB: "N2", value: 0.1, replaceable: false },
      { id: "F1", kind: "fuse", label: "Fusible 500 mA", nodeA: "N2", nodeB: "N3", value: 0.1, replaceable: true, partId: "fusible-500ma" },
      // Condensateur de filtrage : modèle DC simplifié (ESR), comme le chargeur.
      { id: "C1", kind: "capacitor", label: "Condensateur", nodeA: "N3", nodeB: "RAIL", value: 1000, resistance: 1, replaceable: true, partId: "condensateur-1000uf", polarized: true },
      // Étage régulation : résistance série + diode zener (modèle simplifié).
      { id: "R1", kind: "resistor", label: "R 330 Ω", nodeA: "RAIL", nodeB: "N5", value: 330, replaceable: true, partId: "resistance-330" },
      { id: "DZ1", kind: "diode", label: "Diode zener", nodeA: "N5", nodeB: "GND", value: 240, replaceable: true, partId: "diode-zener", polarized: true, forwardVoltage: 0.7 },
      // Étage rétroéclairage : résistance + barre LED (LED blanche équivalente).
      { id: "R2", kind: "resistor", label: "R 470 Ω", nodeA: "RAIL", nodeB: "N6", value: 470, replaceable: true, partId: "resistance-470" },
      { id: "D1", kind: "led", label: "Barre LED", nodeA: "N6", nodeB: "GND", value: 200, replaceable: true, partId: "led-blanche", polarized: true, forwardVoltage: 3.0 },
      // Étage carte principale : transistor de commande + carte (non remplaçable).
      { id: "Q1", kind: "transistor", label: "Transistor", nodeA: "RAIL", nodeB: "N7", value: 250, replaceable: true, partId: "transistor-npn", polarized: true },
      { id: "M1", kind: "module", label: "Carte princ.", nodeA: "N7", nodeB: "GND", value: 350, replaceable: false },
      // Étage audio : résistance + haut-parleur (modèle résistif simplifié).
      { id: "R3", kind: "resistor", label: "R 680 Ω", nodeA: "RAIL", nodeB: "N8", value: 680, replaceable: true, partId: "resistance-680" },
      { id: "HP1", kind: "speaker", label: "Haut-parleur", nodeA: "N8", nodeB: "GND", value: 8, replaceable: true, partId: "haut-parleur-8ohm" },
    ],
    testPoints: [
      { id: "TP1", label: "Entrée alimentation", node: "N1" },
      { id: "TP2", label: "Après interrupteur", node: "N2" },
      { id: "TP3", label: "Avant condensateur", node: "N3" },
      { id: "TP4", label: "Rail 12 V", node: "RAIL" },
      { id: "TP5", label: "Rail régulé 5 V", node: "N5" },
      { id: "TP6", label: "Anode barre LED", node: "N6" },
      { id: "TP7", label: "Carte principale", node: "N7" },
      { id: "TP8", label: "Haut-parleur", node: "N8" },
      { id: "TP9", label: "Masse", node: "GND" },
    ],
  },
  layout: {
    ...bigAlimLayout,
    R1: branchLayout(BRANCH_X[0], 195), DZ1: branchLayout(BRANCH_X[0], 315),
    R2: branchLayout(BRANCH_X[1], 195), D1: branchLayout(BRANCH_X[1], 315),
    Q1: branchLayout(BRANCH_X[2], 195), M1: branchLayout(BRANCH_X[2], 315),
    R3: branchLayout(BRANCH_X[3], 195), HP1: branchLayout(BRANCH_X[3], 315),
  },
  testPointLayout: bigTestPointLayout(),
  wires: bigWires(),
  stages: bigStages(["Régulation", "Rétroéclairage", "Carte princ.", "Audio"]),
  symptom: "Écran noir et plus de son depuis hier soir. Elle ne répond plus.",
  basePrice: 45,
  unlockReputation: 30,
  faultSymptoms: {
    F1: "Écran noir, plus de son, aucun voyant : elle semble totalement morte.",
    C1: "Elle démarre parfois une seconde, puis tout s'éteint avec un petit grésillement.",
    R1: "L'image clignote et les menus répondent bizarrement.",
    DZ1: "L'image clignote et les menus répondent bizarrement.",
    R2: "On entend le son, mais l'écran reste presque noir, on devine l'image à la lampe.",
    D1: "On entend le son, mais l'écran reste presque noir, on devine l'image à la lampe.",
    Q1: "Le rétroéclairage s'allume, mais aucune image ni aucun menu.",
    R3: "L'image est parfaite, mais il n'y a plus aucun son.",
    HP1: "L'image est parfaite, mais il n'y a plus aucun son.",
  },
  signal: {
    testPointId: "TP4",
    waveform: "ripple",
    frequencyHz: 100,
    amplitude: 0.05,
    degradedAmplitude: 0.8,
    degradedWhenFaulty: "C1",
    description:
      "À TP4 (rail 12 V), l'oscilloscope doit montrer un continu propre avec une ondulation de 100 Hz à peine visible. Une ondulation énorme trahit le condensateur de filtrage C1 sec — l'alimentation s'effondre et tous les étages meurent ensemble.",
  },
  datasheet: {
    summary:
      "Quatre étages en parallèle sur un rail 12 V. Alimentation : interrupteur S1 → fusible F1 → condensateur de filtrage C1 (modèle simplifié : ESR) → rail TP4. Régulation : R1 + diode zener DZ1 fabriquent le rail 5 V (TP5). Rétroéclairage : R2 + barre LED D1 (TP6). Carte principale : transistor Q1 + carte M1 non remplaçable (TP7). Audio : R3 + haut-parleur HP1 (TP8, modèle résistif simplifié).",
    formulas: [
      "Rail sain TP4 ≈ 11,9 V ; C1 sec : TP4 s'effondre sous ≈ 1 V",
      "Rail régulé TP5 ≈ 5,0 V (R1 330 Ω + zener DZ1)",
      "Barre LED : I ≈ 18 mA, anode TP6 ≈ 3,6 V",
      "Carte principale TP7 ≈ 6,9 V ; haut-parleur TP8 ≈ 0,14 V",
    ],
    expected: [
      { testPoint: "TP1", range: "12,0 V" },
      { testPoint: "TP3", range: "≈ 12,0 V (avant C1)" },
      { testPoint: "TP4", range: "≈ 11,9 V, ondulation faible (rail)" },
      { testPoint: "TP5", range: "≈ 5,0 V (rail régulé)" },
      { testPoint: "TP6", range: "≈ 3,6 V (barre LED allumée)" },
      { testPoint: "TP7", range: "≈ 6,9 V (carte principale)" },
      { testPoint: "TP8", range: "≈ 0,14 V (haut-parleur)" },
      { testPoint: "TP9", range: "0 V (masse)" },
    ],
    tips: [
      "Méthode des gros appareils : d'abord le rail TP4. S'il est mort, tout est mort : remonte F1 puis C1.",
      "Rail bon mais un étage mort : mesure le TP de cet étage (TP5 à TP8), le coupable est dans sa colonne.",
      "À l'oscilloscope (touche O) sur TP4 : ondulation énorme = C1 sec.",
      "DZ1 hors circuit, mode diode : ≈ 0,70 V saine, OL grillée. HP1 en Ω : ≈ 8 Ω + bip sain, OL coupé.",
      "M1 ne se remplace pas : si TP7 est faux et Q1 sain, vérifie le rail avant d'accuser la carte.",
    ],
  },
};

const ordinateur: Device = {
  id: "ordinateur",
  name: "Ordinateur « Nova »",
  tagline: "Une tour complète : alimentation, rails 12 V / 5 V / 3,3 V, ventilateur, carte mère.",
  shellColor: "#c4b5fd",
  coverArt: "pc",
  circuit: {
    groundNode: "GND",
    components: [
      { id: "SRC", kind: "source", label: "Alim. 12 V", nodeA: "N1", nodeB: "GND", value: 12, replaceable: false },
      { id: "S1", kind: "switch", label: "Bouton marche", nodeA: "N1", nodeB: "N2", value: 0.1, replaceable: false },
      { id: "F1", kind: "fuse", label: "Fusible 500 mA", nodeA: "N2", nodeB: "N3", value: 0.1, replaceable: true, partId: "fusible-500ma" },
      { id: "C1", kind: "capacitor", label: "Condensateur", nodeA: "N3", nodeB: "RAIL", value: 1000, resistance: 1, replaceable: true, partId: "condensateur-1000uf", polarized: true },
      // Ventilateur : modèle simplifié, bobinage de 120 Ω (pas de contre-FEM).
      { id: "FAN", kind: "motor", label: "Ventilateur", nodeA: "RAIL", nodeB: "GND", value: 120, replaceable: true, partId: "ventilateur-12v" },
      // LED d'état du boîtier.
      { id: "R1", kind: "resistor", label: "R 680 Ω", nodeA: "RAIL", nodeB: "N5", value: 680, replaceable: true, partId: "resistance-680" },
      { id: "D1", kind: "led", label: "LED d'état", nodeA: "N5", nodeB: "GND", value: 150, replaceable: true, partId: "led-verte", polarized: true, forwardVoltage: 2.2 },
      // Rail 5 V : régulateur remplaçable + carte mère (charge simplifiée).
      { id: "REG1", kind: "module", label: "Régulateur 5 V", nodeA: "RAIL", nodeB: "N6", value: 140, replaceable: true, partId: "regulateur-5v", polarized: true },
      { id: "M1", kind: "module", label: "Carte mère", nodeA: "N6", nodeB: "GND", value: 100, replaceable: false },
      // Rail 3,3 V : diviseur R2 + processeur (charge simplifiée).
      { id: "R2", kind: "resistor", label: "R 100 Ω", nodeA: "RAIL", nodeB: "N7", value: 100, replaceable: true, partId: "resistance-100" },
      { id: "M2", kind: "module", label: "Processeur", nodeA: "N7", nodeB: "GND", value: 38, replaceable: false },
    ],
    testPoints: [
      { id: "TP1", label: "Entrée alimentation", node: "N1" },
      { id: "TP2", label: "Après bouton marche", node: "N2" },
      { id: "TP3", label: "Avant condensateur", node: "N3" },
      { id: "TP4", label: "Rail 12 V", node: "RAIL" },
      { id: "TP5", label: "Anode LED d'état", node: "N5" },
      { id: "TP6", label: "Rail 5 V carte mère", node: "N6" },
      { id: "TP7", label: "Rail 3,3 V processeur", node: "N7" },
      { id: "TP8", label: "Ventilateur (rail)", node: "RAIL" },
      { id: "TP9", label: "Masse", node: "GND" },
    ],
  },
  layout: {
    ...bigAlimLayout,
    FAN: branchLayout(BRANCH_X[0], 255),
    R1: branchLayout(BRANCH_X[1], 195), D1: branchLayout(BRANCH_X[1], 315),
    REG1: branchLayout(BRANCH_X[2], 195), M1: branchLayout(BRANCH_X[2], 315),
    R2: branchLayout(BRANCH_X[3], 195), M2: branchLayout(BRANCH_X[3], 315),
  },
  testPointLayout: {
    ...bigTestPointLayout(),
    TP5: { x: BRANCH_X[1] + 42, y: 255 },
    TP6: { x: BRANCH_X[2] + 42, y: 255 },
    TP7: { x: BRANCH_X[3] + 42, y: 255 },
    TP8: { x: BRANCH_X[0] + 42, y: 255 },
  },
  wires: bigWires(),
  stages: bigStages(["Ventilateur", "Témoin", "Rail 5 V", "Rail 3,3 V"]),
  symptom: "La tour ne démarre plus : ni ventilateur, ni LED, rien.",
  basePrice: 55,
  unlockReputation: 45,
  faultSymptoms: {
    F1: "La tour ne démarre plus : ni ventilateur, ni LED, rien.",
    C1: "Elle tente de démarrer, les voyants faiblissent, puis tout retombe.",
    FAN: "L'ordinateur démarre, mais le ventilateur ne tourne plus et ça chauffe.",
    R1: "Tout semble marcher, sauf le voyant d'état du boîtier qui reste éteint.",
    D1: "Tout semble marcher, sauf le voyant d'état du boîtier qui reste éteint.",
    REG1: "Le ventilateur tourne et le voyant s'allume, mais l'écran reste noir.",
    R2: "Le ventilateur tourne, mais la machine ne finit jamais son démarrage.",
  },
  signal: {
    testPointId: "TP4",
    waveform: "ripple",
    frequencyHz: 100,
    amplitude: 0.05,
    degradedAmplitude: 0.8,
    degradedWhenFaulty: "C1",
    description:
      "À TP4 (rail 12 V), l'oscilloscope doit montrer un continu propre avec une ondulation de 100 Hz à peine visible. Une ondulation énorme trahit le condensateur de filtrage C1 sec : les rails 5 V et 3,3 V s'effondrent avec lui.",
  },
  datasheet: {
    summary:
      "Alimentation : bouton marche S1 → fusible F1 → condensateur de filtrage C1 (modèle simplifié : ESR) → rail 12 V (TP4). Quatre branches : ventilateur FAN (bobinage 120 Ω, modèle simplifié sans contre-FEM), LED d'état R1 + D1 (TP5), rail 5 V par régulateur REG1 vers la carte mère M1 (TP6, charge simplifiée), rail 3,3 V par diviseur R2 vers le processeur M2 (TP7, charge simplifiée).",
    formulas: [
      "Rail 12 V sain TP4 ≈ 11,7 V ; C1 sec : TP4 s'effondre sous ≈ 0,5 V",
      "Rail 5 V TP6 ≈ 4,9 V ; rail 3,3 V TP7 ≈ 3,2 V",
      "Ventilateur : I = 12 / 120 ≈ 100 mA ; LED d'état TP5 ≈ 2,1 V",
    ],
    expected: [
      { testPoint: "TP1", range: "12,0 V" },
      { testPoint: "TP3", range: "≈ 12,0 V (avant C1)" },
      { testPoint: "TP4", range: "≈ 11,7 V, ondulation faible (rail 12 V)" },
      { testPoint: "TP5", range: "≈ 2,1 V (LED d'état allumée)" },
      { testPoint: "TP6", range: "≈ 4,9 V (rail 5 V)" },
      { testPoint: "TP7", range: "≈ 3,2 V (rail 3,3 V)" },
      { testPoint: "TP8", range: "≈ 11,7 V (ventilateur alimenté)" },
      { testPoint: "TP9", range: "0 V (masse)" },
    ],
    tips: [
      "D'abord le rail 12 V (TP4) : mort, il tue les rails 5 V et 3,3 V. Remonte F1 puis C1.",
      "12 V bon mais 5 V absent (TP6) : c'est le régulateur REG1. 3,3 V absent (TP7) : c'est R2.",
      "Ventilateur muet mais rails bons : FAN hors circuit en Ω ≈ 120 Ω sain, OL coupé.",
      "REG1 se juge en circuit (TP6), pas au multimètre hors circuit : il affiche OL, c'est normal.",
      "M1 et M2 ne se remplacent pas : un rail faux accuse toujours l'étage qui le fabrique.",
    ],
  },
};

const consoleJeu: Device = {
  id: "console-jeu",
  name: "Console de jeu « Pixel »",
  tagline: "Alimentation, régulation, module de jeu à signal, témoin et audio.",
  shellColor: "#f472b6",
  coverArt: "console",
  circuit: {
    groundNode: "GND",
    components: [
      { id: "SRC", kind: "source", label: "Alim. 12 V", nodeA: "N1", nodeB: "GND", value: 12, replaceable: false },
      { id: "S1", kind: "switch", label: "Bouton marche", nodeA: "N1", nodeB: "N2", value: 0.1, replaceable: false },
      { id: "F1", kind: "fuse", label: "Fusible 500 mA", nodeA: "N2", nodeB: "N3", value: 0.1, replaceable: true, partId: "fusible-500ma" },
      { id: "C1", kind: "capacitor", label: "Condensateur", nodeA: "N3", nodeB: "RAIL", value: 1000, resistance: 1, replaceable: true, partId: "condensateur-1000uf", polarized: true },
      { id: "R1", kind: "resistor", label: "R 330 Ω", nodeA: "RAIL", nodeB: "N5", value: 330, replaceable: true, partId: "resistance-330" },
      { id: "DZ1", kind: "diode", label: "Diode zener", nodeA: "N5", nodeB: "GND", value: 240, replaceable: true, partId: "diode-zener", polarized: true, forwardVoltage: 0.7 },
      { id: "Q1", kind: "transistor", label: "Transistor", nodeA: "RAIL", nodeB: "N6", value: 250, replaceable: true, partId: "transistor-npn", polarized: true },
      { id: "OSC", kind: "oscillator", label: "Module jeu", nodeA: "N6", nodeB: "GND", value: 2000, resistance: 150, replaceable: false },
      { id: "R2", kind: "resistor", label: "R 470 Ω", nodeA: "RAIL", nodeB: "N7", value: 470, replaceable: true, partId: "resistance-470" },
      { id: "D1", kind: "led", label: "LED bleue", nodeA: "N7", nodeB: "GND", value: 180, replaceable: true, partId: "led-bleue", polarized: true, forwardVoltage: 3.0 },
      { id: "R3", kind: "resistor", label: "R 680 Ω", nodeA: "RAIL", nodeB: "N8", value: 680, replaceable: true, partId: "resistance-680" },
      { id: "HP1", kind: "speaker", label: "Haut-parleur", nodeA: "N8", nodeB: "GND", value: 8, replaceable: true, partId: "haut-parleur-8ohm" },
    ],
    testPoints: [
      { id: "TP1", label: "Entrée alimentation", node: "N1" },
      { id: "TP2", label: "Après bouton marche", node: "N2" },
      { id: "TP3", label: "Avant condensateur", node: "N3" },
      { id: "TP4", label: "Rail 12 V", node: "RAIL" },
      { id: "TP5", label: "Rail régulé 5 V", node: "N5" },
      { id: "TP6", label: "Signal du module jeu", node: "N6" },
      { id: "TP7", label: "Anode LED bleue", node: "N7" },
      { id: "TP8", label: "Haut-parleur", node: "N8" },
      { id: "TP9", label: "Masse", node: "GND" },
    ],
  },
  layout: {
    ...bigAlimLayout,
    R1: branchLayout(BRANCH_X[0], 195), DZ1: branchLayout(BRANCH_X[0], 315),
    Q1: branchLayout(BRANCH_X[1], 195), OSC: branchLayout(BRANCH_X[1], 315),
    R2: branchLayout(BRANCH_X[2], 195), D1: branchLayout(BRANCH_X[2], 315),
    R3: branchLayout(BRANCH_X[3], 195), HP1: branchLayout(BRANCH_X[3], 315),
  },
  testPointLayout: bigTestPointLayout(),
  wires: bigWires(),
  stages: bigStages(["Régulation", "Module jeu", "Témoin", "Audio"]),
  symptom: "Elle ne démarre plus, mon fils est inconsolable.",
  basePrice: 50,
  unlockReputation: 40,
  faultSymptoms: {
    F1: "Plus aucun signe de vie, même le voyant reste éteint.",
    C1: "Elle s'allume une seconde, l'image tremble, puis tout coupe.",
    R1: "Le menu se fige et la console redémarre toute seule.",
    DZ1: "Le menu se fige et la console redémarre toute seule.",
    Q1: "Le voyant bleu s'allume, mais l'écran reste noir, pas de jeu.",
    R2: "La console joue, mais le voyant bleu ne s'allume plus.",
    D1: "La console joue, mais le voyant bleu ne s'allume plus.",
    R3: "Le jeu tourne, image parfaite, mais plus aucun son.",
    HP1: "Le jeu tourne, image parfaite, mais plus aucun son.",
  },
  signal: {
    testPointId: "TP6",
    waveform: "sine",
    frequencyHz: 2000,
    amplitude: 0.6,
    description:
      "À TP6, l'oscilloscope doit montrer le sinus de 2 000 Hz du module de jeu, amplitude ≈ 0,6 V. Trace plate avec voyant allumé : le module n'est pas alimenté, suspecte Q1 (puis le rail TP4).",
  },
  datasheet: {
    summary:
      "Quatre étages sur rail 12 V : régulation R1 + zener DZ1 (TP5 ≈ 5 V), module de jeu Q1 + oscillateur OSC non remplaçable (signal 2 kHz à TP6, modèle simplifié), témoin R2 + LED bleue D1 (TP7), audio R3 + haut-parleur HP1 (TP8, modèle résistif simplifié). Alimentation : bouton S1 → fusible F1 → condensateur C1 (ESR simplifiée) → rail TP4.",
    formulas: [
      "Rail sain TP4 ≈ 11,8 V ; rail régulé TP5 ≈ 5,0 V",
      "Module jeu : TP6 ≈ 4,4 V continu + sinus 2 000 Hz (≈ 0,6 V)",
      "LED bleue TP7 ≈ 3,3 V ; haut-parleur TP8 ≈ 0,14 V",
    ],
    expected: [
      { testPoint: "TP1", range: "12,0 V" },
      { testPoint: "TP3", range: "≈ 12,0 V (avant C1)" },
      { testPoint: "TP4", range: "≈ 11,8 V (rail)" },
      { testPoint: "TP5", range: "≈ 5,0 V (rail régulé)" },
      { testPoint: "TP6", range: "≈ 4,4 V + sinus 2 kHz (oscilloscope)" },
      { testPoint: "TP7", range: "≈ 3,3 V (LED bleue allumée)" },
      { testPoint: "TP8", range: "≈ 0,14 V (haut-parleur)" },
      { testPoint: "TP9", range: "0 V (masse)" },
    ],
    tips: [
      "D'abord le rail TP4, ensuite l'étage du symptôme : TP5 régulation, TP6 jeu, TP7 témoin, TP8 audio.",
      "Voyant allumé mais écran noir : oscilloscope sur TP6, trace plate accuse Q1.",
      "OSC ne se remplace pas : un signal absent accuse son alimentation (Q1, rail), pas le module.",
    ],
  },
};

const imprimante: Device = {
  id: "imprimante",
  name: "Imprimante « Jet »",
  tagline: "Commande, moteur d'entraînement du papier, capteur et tête d'impression.",
  shellColor: "#2dd4bf",
  coverArt: "printer",
  circuit: {
    groundNode: "GND",
    components: [
      { id: "SRC", kind: "source", label: "Alim. 12 V", nodeA: "N1", nodeB: "GND", value: 12, replaceable: false },
      { id: "S1", kind: "switch", label: "Bouton marche", nodeA: "N1", nodeB: "N2", value: 0.1, replaceable: false },
      { id: "F1", kind: "fuse", label: "Fusible 500 mA", nodeA: "N2", nodeB: "N3", value: 0.1, replaceable: true, partId: "fusible-500ma" },
      { id: "C1", kind: "capacitor", label: "Condensateur", nodeA: "N3", nodeB: "RAIL", value: 1000, resistance: 1, replaceable: true, partId: "condensateur-1000uf", polarized: true },
      { id: "R1", kind: "resistor", label: "R 330 Ω", nodeA: "RAIL", nodeB: "N5", value: 330, replaceable: true, partId: "resistance-330" },
      { id: "DZ1", kind: "diode", label: "Diode zener", nodeA: "N5", nodeB: "GND", value: 240, replaceable: true, partId: "diode-zener", polarized: true, forwardVoltage: 0.7 },
      { id: "MOT", kind: "motor", label: "Moteur papier", nodeA: "RAIL", nodeB: "GND", value: 90, replaceable: true, partId: "moteur-12v" },
      { id: "R2", kind: "resistor", label: "R 470 Ω", nodeA: "RAIL", nodeB: "N7", value: 470, replaceable: true, partId: "resistance-470" },
      { id: "D1", kind: "led", label: "LED capteur", nodeA: "N7", nodeB: "GND", value: 150, replaceable: true, partId: "led-rouge", polarized: true, forwardVoltage: 2.0 },
      { id: "R3", kind: "resistor", label: "R 220 Ω", nodeA: "RAIL", nodeB: "N8", value: 220, replaceable: true, partId: "resistance-220" },
      { id: "M1", kind: "module", label: "Tête imprim.", nodeA: "N8", nodeB: "GND", value: 180, replaceable: false },
    ],
    testPoints: [
      { id: "TP1", label: "Entrée alimentation", node: "N1" },
      { id: "TP2", label: "Après bouton marche", node: "N2" },
      { id: "TP3", label: "Avant condensateur", node: "N3" },
      { id: "TP4", label: "Rail 12 V", node: "RAIL" },
      { id: "TP5", label: "Rail commande 5 V", node: "N5" },
      { id: "TP6", label: "Moteur papier (rail)", node: "RAIL" },
      { id: "TP7", label: "Anode LED capteur", node: "N7" },
      { id: "TP8", label: "Tête d'impression", node: "N8" },
      { id: "TP9", label: "Masse", node: "GND" },
    ],
  },
  layout: {
    ...bigAlimLayout,
    R1: branchLayout(BRANCH_X[0], 195), DZ1: branchLayout(BRANCH_X[0], 315),
    MOT: branchLayout(BRANCH_X[1], 255),
    R2: branchLayout(BRANCH_X[2], 195), D1: branchLayout(BRANCH_X[2], 315),
    R3: branchLayout(BRANCH_X[3], 195), M1: branchLayout(BRANCH_X[3], 315),
  },
  testPointLayout: bigTestPointLayout(),
  wires: bigWires(),
  stages: bigStages(["Commande", "Moteur papier", "Capteur", "Tête"]),
  symptom: "Elle n'imprime plus rien, et j'ai un dossier urgent.",
  basePrice: 60,
  unlockReputation: 55,
  faultSymptoms: {
    F1: "Aucun voyant, aucun bruit : elle semble totalement morte.",
    C1: "Elle démarre, les voyants faiblissent, puis elle s'arrête en plein travail.",
    R1: "Les boutons répondent de travers et elle se bloque sans raison.",
    DZ1: "Les boutons répondent de travers et elle se bloque sans raison.",
    MOT: "Tout s'allume, mais le papier n'avance plus d'un millimètre.",
    R2: "Elle prétend qu'il n'y a pas de papier alors que le bac est plein.",
    D1: "Elle prétend qu'il n'y a pas de papier alors que le bac est plein.",
    R3: "Le papier passe, mais les pages sortent blanches.",
  },
  signal: {
    testPointId: "TP4",
    waveform: "ripple",
    frequencyHz: 100,
    amplitude: 0.05,
    degradedAmplitude: 0.8,
    degradedWhenFaulty: "C1",
    description:
      "À TP4 (rail 12 V), l'oscilloscope doit montrer un continu propre, ondulation de 100 Hz à peine visible. Ondulation énorme : condensateur de filtrage C1 sec, le moteur et la tête manquent de souffle.",
  },
  datasheet: {
    summary:
      "Quatre étages sur rail 12 V : commande R1 + zener DZ1 (TP5 ≈ 5 V), moteur d'entraînement MOT (bobinage 90 Ω, modèle simplifié sans contre-FEM), capteur papier R2 + LED rouge D1 (TP7), tête d'impression R3 + module M1 non remplaçable (TP8, charge simplifiée). Alimentation : bouton S1 → fusible F1 → condensateur C1 (ESR simplifiée) → rail TP4.",
    formulas: [
      "Rail sain TP4 ≈ 11,6 V ; rail commande TP5 ≈ 4,9 V",
      "Moteur : I = 12 / 90 ≈ 130 mA ; LED capteur TP7 ≈ 2,8 V",
      "Tête d'impression TP8 ≈ 5,2 V",
    ],
    expected: [
      { testPoint: "TP1", range: "12,0 V" },
      { testPoint: "TP3", range: "≈ 12,0 V (avant C1)" },
      { testPoint: "TP4", range: "≈ 11,6 V, ondulation faible (rail)" },
      { testPoint: "TP5", range: "≈ 4,9 V (commande)" },
      { testPoint: "TP6", range: "≈ 11,6 V (moteur alimenté)" },
      { testPoint: "TP7", range: "≈ 2,8 V (LED capteur allumée)" },
      { testPoint: "TP8", range: "≈ 5,2 V (tête d'impression)" },
      { testPoint: "TP9", range: "0 V (masse)" },
    ],
    tips: [
      "D'abord le rail TP4, ensuite l'étage du symptôme : TP5 commande, TP6 moteur, TP7 capteur, TP8 tête.",
      "Papier qui n'avance pas mais rail bon : MOT hors circuit en Ω ≈ 90 Ω sain, OL coupé.",
      "Pages blanches : mesure TP8 ; tête M1 non remplaçable, un TP8 faux accuse R3 ou le rail.",
    ],
  },
};

export const DEVICES: Device[] = [lampePoche, veilleuse, chargeurSolaire, radio, television, consoleJeu, ordinateur, imprimante];

/** Symptôme raconté par le client, cohérent avec la panne réelle. */
export function symptomForFault(device: Device, faultComponentId: string): string {
  return device.faultSymptoms?.[faultComponentId] ?? device.symptom;
}

/** Appareils débloqués à une réputation donnée (missions). */
export function unlockedDevices(reputation: number): Device[] {
  const unlocked = DEVICES.filter((d) => reputation >= d.unlockReputation);
  return unlocked.length > 0 ? unlocked : [DEVICES[0]];
}

export function deviceById(id: string): Device {
  const device = DEVICES.find((d) => d.id === id);
  if (!device) throw new Error(`Appareil inconnu : ${id}`);
  return device;
}

/** Composants pouvant tomber en panne et être remplacés. */
export function faultCandidates(device: Device): string[] {
  return device.circuit.components.filter((c) => c.replaceable).map((c) => c.id);
}
