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
    id: "resistance-220",
    name: "Résistance 220 Ω",
    description: "Résistance carbone 220 Ω, ¼ W. Limite le courant dans la LED.",
    price: 1,
    polarized: false,
  },
];

export function partById(id: string): Part {
  const part = PARTS.find((p) => p.id === id);
  if (!part) throw new Error(`Pièce inconnue : ${id}`);
  return part;
}
