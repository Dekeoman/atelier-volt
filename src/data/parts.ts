/** Catalogue de pièces de rechange vendues à la boutique. */

export interface Part {
  id: string;
  name: string;
  description: string;
  price: number; // euros du jeu
  polarized: boolean;
}

export const PARTS: Part[] = [
  {
    id: "fusible-500ma",
    name: "Fusible 500 mA",
    description: "Protège le circuit des surintensités. À remplacer quand il est ouvert.",
    price: 3,
    polarized: false,
  },
  {
    id: "led-blanche",
    name: "LED blanche 5 mm",
    description: "Diode électroluminescente blanche, tension directe ≈ 3,0 V. Attention au sens !",
    price: 4,
    polarized: true,
  },
  {
    id: "led-ambre",
    name: "LED ambre 5 mm",
    description: "Diode électroluminescente ambre, tension directe ≈ 2,0 V. Attention au sens !",
    price: 4,
    polarized: true,
  },
  {
    id: "resistance-100",
    name: "Résistance 100 Ω",
    description: "Résistance carbone 100 Ω, ¼ W. Limite le courant dans la LED.",
    price: 1,
    polarized: false,
  },
  {
    id: "led-verte",
    name: "LED verte 5 mm",
    description: "Diode électroluminescente verte, tension directe ≈ 2,2 V. Attention au sens !",
    price: 4,
    polarized: true,
  },
  {
    id: "led-rouge",
    name: "LED rouge 5 mm",
    description: "Diode électroluminescente rouge, tension directe ≈ 2,0 V. Attention au sens !",
    price: 4,
    polarized: true,
  },
  {
    id: "condensateur-470uf",
    name: "Condensateur 470 µF",
    description: "Condensateur électrolytique de filtrage. Polarisé : le + côté alimentation.",
    price: 5,
    polarized: true,
  },
  {
    id: "transistor-npn",
    name: "Transistor NPN",
    description: "Transistor de commutation. Jonction base-émetteur testable au multimètre (mode diode, ≈ 0,70 V).",
    price: 6,
    polarized: true,
  },
  {
    id: "resistance-330",
    name: "Résistance 330 Ω",
    description: "Résistance carbone 330 Ω, ¼ W. Limite le courant dans la LED.",
    price: 1,
    polarized: false,
  },
  {
    id: "resistance-220",
    name: "Résistance 220 Ω",
    description: "Résistance carbone 220 Ω, ¼ W. Limite le courant dans la LED.",
    price: 1,
    polarized: false,
  },
  {
    id: "resistance-470",
    name: "Résistance 470 Ω",
    description: "Résistance carbone 470 Ω, ¼ W. Limite le courant dans les étages 12 V.",
    price: 1,
    polarized: false,
  },
  {
    id: "resistance-680",
    name: "Résistance 680 Ω",
    description: "Résistance carbone 680 Ω, ¼ W. Pour les LED et l'étage audio en 12 V.",
    price: 1,
    polarized: false,
  },
  {
    id: "condensateur-1000uf",
    name: "Condensateur 1 000 µF",
    description: "Gros condensateur de filtrage d'alimentation (télé, ordinateur). Polarisé : le + côté alimentation.",
    price: 6,
    polarized: true,
  },
  {
    id: "diode-zener",
    name: "Diode zener 5,1 V",
    description: "Régule un rail à ≈ 5 V avec sa résistance série. Polarisée, testable au multimètre (mode diode, ≈ 0,70 V).",
    price: 3,
    polarized: true,
  },
  {
    id: "haut-parleur-8ohm",
    name: "Haut-parleur 8 Ω",
    description: "Petit haut-parleur de télé. Au multimètre, son bobinage lit quelques dizaines d'ohms avec bip.",
    price: 8,
    polarized: false,
  },
  {
    id: "ventilateur-12v",
    name: "Ventilateur 12 V",
    description: "Ventilateur de boîtier d'ordinateur. Bobinage mesurable au multimètre (Ω + bip).",
    price: 9,
    polarized: false,
  },
  {
    id: "regulateur-5v",
    name: "Régulateur 5 V",
    description: "Module régulateur qui fabrique le rail 5 V de la carte mère depuis le 12 V.",
    price: 7,
    polarized: true,
  },
  {
    id: "led-bleue",
    name: "LED bleue 5 mm",
    description: "Diode électroluminescente bleue, tension directe ≈ 3,0 V. Témoin des consoles. Attention au sens !",
    price: 4,
    polarized: true,
  },
  {
    id: "moteur-12v",
    name: "Moteur 12 V",
    description: "Moteur d'entraînement du papier d'imprimante. Bobinage mesurable au multimètre (Ω + bip).",
    price: 10,
    polarized: false,
  },
];

export function partById(id: string): Part {
  const part = PARTS.find((p) => p.id === id);
  if (!part) throw new Error(`Pièce inconnue : ${id}`);
  return part;
}
