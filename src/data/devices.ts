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
  /** Symptôme raconté par le client quand l'appareil est en panne. */
  symptom: string;
  /** Prix de base d'une réparation (euros du jeu). */
  basePrice: number;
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

export const DEVICES: Device[] = [lampePoche, veilleuse];

export function deviceById(id: string): Device {
  const device = DEVICES.find((d) => d.id === id);
  if (!device) throw new Error(`Appareil inconnu : ${id}`);
  return device;
}

/** Composants pouvant tomber en panne et être remplacés. */
export function faultCandidates(device: Device): string[] {
  return device.circuit.components.filter((c) => c.replaceable).map((c) => c.id);
}
