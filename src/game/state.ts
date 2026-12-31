import { CLIENTS } from "../data/clients";
import { DEVICES, deviceById, faultCandidates, symptomForFault, unlockedDevices } from "../data/devices";
import { partById } from "../data/parts";
import { upgradeById } from "../data/upgrades";

/** État global du joueur, sauvegardé localement. */

export interface Settings {
  sound: boolean;
  quality: "haute" | "rapide";
}

export interface Mission {
  id: string;
  clientName: string;
  /** Client vivant (v0.2 enrichie) ; absent des anciennes sauvegardes. */
  clientId?: string;
  clientJob?: string;
  clientAvatar?: string;
  clientRequest?: string;
  clientThanks?: string;
  deviceId: string;
  faultComponentId: string;
  symptom: string;
  price: number;
}

export interface GameStats {
  /** Réparations clients expédiées. */
  repairs: number;
  /** Argent total gagné (missions + leçons). */
  totalEarned: number;
  /** Tentatives d'expédition (réussies + refusées). */
  shipAttempts: number;
  /** Diagnostics parfaits : seule la pièce fautive a été retirée. */
  perfectDiagnoses: number;
  /** Observations à l'oscilloscope enregistrées au journal. */
  scopeUses: number;
}

export function initialStats(): GameStats {
  return { repairs: 0, totalEarned: 0, shipAttempts: 0, perfectDiagnoses: 0, scopeUses: 0 };
}

export interface GameState {
  money: number;
  reputation: number; // 0..100
  inventory: Record<string, number>;
  lessonsDone: string[];
  missionsCompleted: number;
  /** Améliorations d'atelier possédées (ids de src/data/upgrades.ts). */
  upgrades: string[];
  /** Succès débloqués (ids de ACHIEVEMENTS). */
  achievements: string[];
  stats: GameStats;
  settings: Settings;
}

export function initialGameState(): GameState {
  return {
    money: 20,
    reputation: 20,
    inventory: { "fusible-500ma": 1, "led-blanche": 1, "resistance-470": 1 },
    lessonsDone: [],
    missionsCompleted: 0,
    upgrades: [],
    achievements: [],
    stats: initialStats(),
    settings: { sound: true, quality: "haute" },
  };
}

let missionCounter = 0;

/**
 * Génère une demande client : appareil débloqué à la réputation du joueur,
 * panne aléatoire parmi les composants remplaçables, client nommé avec
 * métier et phrases, symptôme cohérent avec la panne réelle.
 * `rng` injectable pour les tests déterministes.
 */
export function generateMission(
  reputation: number,
  rng: () => number = Math.random,
): Mission {
  const pool = unlockedDevices(reputation);
  const device = pool[Math.floor(rng() * pool.length)];
  const candidates = faultCandidates(device);
  const faultComponentId = candidates[Math.floor(rng() * candidates.length)];
  const client = CLIENTS[Math.floor(rng() * CLIENTS.length)];
  const reputationBonus = Math.floor(reputation / 25); // +1 € par tranche de 25
  const price = device.basePrice + reputationBonus + Math.floor(rng() * 4);
  missionCounter += 1;
  return {
    id: `mission-${Date.now()}-${missionCounter}`,
    clientName: client.name,
    clientId: client.id,
    clientJob: client.job,
    clientAvatar: client.avatar,
    clientRequest: client.request,
    clientThanks: client.thanks,
    deviceId: device.id,
    faultComponentId,
    symptom: symptomForFault(device, faultComponentId),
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


// ---------------------------------------------------------------------------
// Progression : titres, déblocages, succès, améliorations, statistiques
// ---------------------------------------------------------------------------

export interface Rank {
  title: string;
  minReputation: number;
}

export const RANKS: Rank[] = [
  { title: "Apprenti", minReputation: 0 },
  { title: "Technicien", minReputation: 25 },
  { title: "Expert", minReputation: 50 },
  { title: "Maître de l'atelier", minReputation: 75 },
];

export function rankFor(reputation: number): Rank {
  let current = RANKS[0];
  for (const rank of RANKS) if (reputation >= rank.minReputation) current = rank;
  return current;
}

export function nextRank(reputation: number): Rank | null {
  return RANKS.find((r) => reputation < r.minReputation) ?? null;
}

/** Prochain appareil à débloquer, ou null si tout est ouvert. */
export function nextUnlock(reputation: number) {
  const locked = DEVICES.filter((d) => reputation < d.unlockReputation)
    .sort((a, b) => a.unlockReputation - b.unlockReputation);
  return locked[0] ?? null;
}

export interface Achievement {
  id: string;
  icon: string;
  name: string;
  description: string;
}

export const ACHIEVEMENTS: Achievement[] = [
  { id: "premiere-reparation", icon: "🔧", name: "Première réparation", description: "Expédier ta première réparation client." },
  { id: "dix-reparations", icon: "🏆", name: "Atelier qui tourne", description: "Expédier 10 réparations clients." },
  { id: "diagnostic-parfait", icon: "🎯", name: "Diagnostic parfait", description: "Réparer en ne retirant que la pièce fautive." },
  { id: "oscilloscope", icon: "〰️", name: "Œil de lynx", description: "Enregistrer une observation à l'oscilloscope au journal." },
  { id: "gros-appareil", icon: "📺", name: "Gros chantier", description: "Réparer une télévision, un ordinateur, une console ou une imprimante." },
  { id: "maitre", icon: "👑", name: "Maître de l'atelier", description: "Atteindre 75 de réputation." },
];

const BIG_DEVICES = new Set(["television", "ordinateur", "console-jeu", "imprimante"]);

/**
 * Évalue les succès après un événement et renvoie l'état + les succès
 * nouvellement débloqués (pour les annoncer au joueur).
 */
export function evaluateAchievements(
  state: GameState,
  context: { deviceId?: string } = {},
): { state: GameState; unlocked: Achievement[] } {
  const earned = new Set(state.achievements);
  const check = (id: string, condition: boolean) => {
    if (condition) earned.add(id);
  };
  check("premiere-reparation", state.stats.repairs >= 1);
  check("dix-reparations", state.stats.repairs >= 10);
  check("diagnostic-parfait", state.stats.perfectDiagnoses >= 1);
  check("oscilloscope", state.stats.scopeUses >= 1);
  check("gros-appareil", context.deviceId !== undefined && BIG_DEVICES.has(context.deviceId) && state.stats.repairs >= 1);
  check("maitre", state.reputation >= 75);
  const unlocked = ACHIEVEMENTS.filter((a) => earned.has(a.id) && !state.achievements.includes(a.id));
  return { state: { ...state, achievements: [...earned] }, unlocked };
}

export function buyUpgrade(state: GameState, upgradeId: string): BuyResult {
  const upgrade = upgradeById(upgradeId);
  if (state.upgrades.includes(upgradeId)) {
    return { ok: false, reason: `Tu possèdes déjà : ${upgrade.name}.` };
  }
  if (state.money < upgrade.price) {
    return { ok: false, reason: `Il te manque ${upgrade.price - state.money} € pour ${upgrade.name}.` };
  }
  return {
    ok: true,
    state: { ...state, money: state.money - upgrade.price, upgrades: [...state.upgrades, upgradeId] },
  };
}

export interface RepairReport {
  /** Modes présents au journal de l'établi (dont "scope"). */
  journalModes: string[];
  /** Pièces retirées pendant la réparation, avec leur état. */
  removedParts: { componentId: string; faulty: boolean }[];
  deviceId: string;
}

/**
 * Enregistre une réparation client expédiée : paiement, réputation,
 * statistiques (tentative réussie, gains, diagnostic parfait, oscilloscope)
 * et succès. Renvoie aussi les succès nouvellement débloqués.
 */
export function recordRepair(
  state: GameState,
  price: number,
  report?: RepairReport,
): { state: GameState; unlocked: Achievement[] } {
  const perfect =
    report !== undefined &&
    report.removedParts.length === 1 &&
    report.removedParts[0].faulty;
  const scopeUses = report?.journalModes.filter((m) => m === "scope").length ?? 0;
  const next: GameState = {
    ...state,
    money: state.money + price,
    reputation: Math.min(100, state.reputation + 5),
    missionsCompleted: state.missionsCompleted + 1,
    stats: {
      repairs: state.stats.repairs + 1,
      totalEarned: state.stats.totalEarned + price,
      shipAttempts: state.stats.shipAttempts + 1,
      perfectDiagnoses: state.stats.perfectDiagnoses + (perfect ? 1 : 0),
      scopeUses: state.stats.scopeUses + scopeUses,
    },
  };
  return evaluateAchievements(next, { deviceId: report?.deviceId });
}

/** Taux de réussite d'expédition (0..1), null si aucune tentative. */
export function shipSuccessRate(state: GameState): number | null {
  if (state.stats.shipAttempts === 0) return null;
  return state.stats.repairs / state.stats.shipAttempts;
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
      upgrades: Array.isArray(parsed.upgrades) ? parsed.upgrades : [],
      achievements: Array.isArray(parsed.achievements) ? parsed.achievements : [],
      stats: {
        ...initialStats(),
        ...(parsed.stats ?? {}),
        // Ancienne sauvegarde sans stats : les réparations déjà faites comptent.
        repairs: parsed.stats?.repairs ?? parsed.missionsCompleted ?? 0,
      },
      missionsCompleted: parsed.missionsCompleted ?? 0,
    };
  } catch {
    return initialGameState();
  }
}

export function resetSave(): GameState {
  try {
    localStorage.removeItem(SAVE_KEY);
    localStorage.removeItem("atelier-volt-bench-v2");
  } catch {
    // ignore
  }
  return initialGameState();
}

// ---------------------------------------------------------------------------
// Sauvegarde de la réparation en cours (v0.2)
// ---------------------------------------------------------------------------

import type { BenchState } from "./bench";

const BENCH_SAVE_KEY = "atelier-volt-bench-v2";

interface BenchSave {
  version: 2;
  savedAt: number;
  bench: BenchState;
}

/** Enregistre l'établi en cours pour reprendre exactement où on s'est arrêté. */
export function saveBench(bench: BenchState): void {
  try {
    const save: BenchSave = { version: 2, savedAt: Date.now(), bench };
    localStorage.setItem(BENCH_SAVE_KEY, JSON.stringify(save));
  } catch {
    // Stockage indisponible : le jeu continue sans reprise.
  }
}

/**
 * Relit la réparation en cours. Toute sauvegarde illisible, d'une autre
 * version ou référençant un appareil inconnu est ignorée proprement
 * (retour null) plutôt que de planter le jeu.
 */
export function loadBench(): BenchState | null {
  try {
    const raw = localStorage.getItem(BENCH_SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<BenchSave>;
    if (parsed.version !== 2 || !parsed.bench) return null;
    const bench = parsed.bench;
    const device = DEVICES.find((d) => d.id === bench.deviceId);
    if (!device || bench.shipped) return null;
    if (typeof bench.coverClosed !== "boolean" || !Array.isArray(bench.screws)) return null;
    // Chaque composant de l'appareil doit avoir un état complet.
    for (const component of device.circuit.components) {
      const s = bench.components?.[component.id];
      if (!s || typeof s.present !== "boolean" || !Array.isArray(s.soldered)) return null;
    }
    return {
      ...bench,
      journal: Array.isArray(bench.journal) ? bench.journal : [],
      removedParts: Array.isArray(bench.removedParts) ? bench.removedParts : [],
      message: "Réparation reprise là où tu l'avais laissée. Bon retour à l'établi !",
    };
  } catch {
    return null;
  }
}

export function clearBenchSave(): void {
  try {
    localStorage.removeItem(BENCH_SAVE_KEY);
  } catch {
    // ignore
  }
}
