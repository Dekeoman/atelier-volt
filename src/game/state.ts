import { DEVICES, deviceById, faultCandidates } from "../data/devices";
import { partById } from "../data/parts";

/** État global du joueur, sauvegardé localement. */

export interface Settings {
  sound: boolean;
  quality: "haute" | "rapide";
}

export interface Mission {
  id: string;
  clientName: string;
  deviceId: string;
  faultComponentId: string;
  symptom: string;
  price: number;
}

export interface GameState {
  money: number;
  reputation: number; // 0..100
  inventory: Record<string, number>;
  lessonsDone: string[];
  missionsCompleted: number;
  settings: Settings;
}

export function initialGameState(): GameState {
  return {
    money: 20,
    reputation: 20,
    inventory: { "fusible-500ma": 1, "led-blanche": 1 },
    lessonsDone: [],
    missionsCompleted: 0,
    settings: { sound: true, quality: "haute" },
  };
}

const CLIENTS = [
  "Nadia B.", "Karim L.", "Sofia M.", "Hugo P.", "Léa D.", "Yanis R.",
  "Chloé V.", "Mamadou S.", "Inès F.", "Théo G.", "Aïcha N.", "Paul B.",
];

let missionCounter = 0;

/**
 * Génère une demande client : appareil au hasard, panne aléatoire parmi les
 * composants remplaçables, prix selon l'appareil et la réputation.
 * `rng` injectable pour les tests déterministes.
 */
export function generateMission(
  reputation: number,
  rng: () => number = Math.random,
): Mission {
  const device = DEVICES[Math.floor(rng() * DEVICES.length)];
  const candidates = faultCandidates(device);
  const faultComponentId = candidates[Math.floor(rng() * candidates.length)];
  const clientName = CLIENTS[Math.floor(rng() * CLIENTS.length)];
  const reputationBonus = Math.floor(reputation / 25); // +1 € par tranche de 25
  const price = device.basePrice + reputationBonus + Math.floor(rng() * 4);
  missionCounter += 1;
  return {
    id: `mission-${Date.now()}-${missionCounter}`,
    clientName,
    deviceId: device.id,
    faultComponentId,
    symptom: device.symptom,
    price,
  };
}

export function generateMissions(
  reputation: number,
  count = 3,
  rng: () => number = Math.random,
): Mission[] {
  return Array.from({ length: count }, () => generateMission(reputation, rng));
}

export type BuyResult =
  | { ok: true; state: GameState }
  | { ok: false; reason: string };

export function buyPart(state: GameState, partId: string): BuyResult {
  const part = partById(partId);
  if (state.money < part.price) {
    return { ok: false, reason: `Il te manque ${part.price - state.money} € pour ${part.name}.` };
  }
  return {
    ok: true,
    state: {
      ...state,
      money: state.money - part.price,
      inventory: { ...state.inventory, [partId]: (state.inventory[partId] ?? 0) + 1 },
    },
  };
}

export function consumePart(state: GameState, partId: string): GameState {
  const count = state.inventory[partId] ?? 0;
  if (count <= 0) return state;
  return { ...state, inventory: { ...state.inventory, [partId]: count - 1 } };
}

/** Récompense d'une réparation expédiée : paiement + réputation (plafonnée à 100). */
export function rewardRepair(state: GameState, price: number): GameState {
  return {
    ...state,
    money: state.money + price,
    reputation: Math.min(100, state.reputation + 5),
    missionsCompleted: state.missionsCompleted + 1,
  };
}

export function missionDeviceName(mission: Mission): string {
  return deviceById(mission.deviceId).name;
}

// ---------------------------------------------------------------------------
// Sauvegarde locale
// ---------------------------------------------------------------------------

const SAVE_KEY = "atelier-volt-save-v1";

export function saveGame(state: GameState): void {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(state));
  } catch {
    // Stockage indisponible : le jeu continue sans sauvegarde.
  }
}

export function loadGame(): GameState {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return initialGameState();
    const parsed = JSON.parse(raw) as Partial<GameState>;
    const base = initialGameState();
    return {
      ...base,
      ...parsed,
      inventory: { ...base.inventory, ...(parsed.inventory ?? {}) },
      settings: { ...base.settings, ...(parsed.settings ?? {}) },
      lessonsDone: parsed.lessonsDone ?? [],
    };
  } catch {
    return initialGameState();
  }
}

export function resetSave(): GameState {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {
    // ignore
  }
  return initialGameState();
}
