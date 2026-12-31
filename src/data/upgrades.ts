/** Améliorations d'atelier achetables à la boutique, à effet réel en jeu. */

export interface Upgrade {
  id: string;
  name: string;
  icon: string;
  description: string;
  price: number;
}

export const UPGRADES: Upgrade[] = [
  {
    id: "fer-pro",
    name: "Fer à souder pro",
    icon: "🔥",
    description:
      "Chauffe deux fois plus vite : le maintien pour fondre ou souder une patte passe de 0,9 s à 0,45 s. Effet immédiat à l'établi.",
    price: 60,
  },
  {
    id: "multimetre-pro",
    name: "Multimètre pro",
    icon: "📟",
    description:
      "Journal enrichi : chaque mesure de tension est annotée avec la valeur attendue par la fiche technique, pour comparer d'un coup d'œil.",
    price: 75,
  },
  {
    id: "lampe-etabli",
    name: "Lampe d'établi LED",
    icon: "💡",
    description:
      "Éclairage d'atelier renforcé : l'établi et le hub sont visiblement plus lumineux, les points de test ressortent mieux.",
    price: 50,
  },
];

export function upgradeById(id: string): Upgrade {
  const upgrade = UPGRADES.find((u) => u.id === id);
  if (!upgrade) throw new Error(`Amélioration inconnue : ${id}`);
  return upgrade;
}

/** Durée de maintien du fer (ms) selon l'équipement. */
export function ironHoldMs(upgrades: string[]): number {
  return upgrades.includes("fer-pro") ? 450 : 900;
}
