import { deviceById } from "../data/devices";
import { faultyState, healthyState, isDeviceFunctional } from "../engine/circuit";
import type { ComponentStates } from "../engine/types";
import type { Mission } from "./state";

/**
 * État de l'établi et transitions de réparation.
 * Logique pure (sans UI) : chaque action renvoie un nouvel état et un message.
 */

export interface JournalEntry {
  text: string;
  display: string;
  mode: "voltage" | "resistance" | "diode" | "scope";
  red?: string;
  black?: string;
  targetComponentId?: string;
  value: number | null;
}

export interface RemovedPart {
  componentId: string;
  faulty: boolean;
}

export interface BenchState {
  deviceId: string;
  kind: "lesson" | "mission";
  lessonId?: string;
  mission?: Mission;
  faultComponentId: string;
  coverClosed: boolean;
  screws: [boolean, boolean, boolean, boolean];
  powerOn: boolean;
  switchOn: boolean;
  components: ComponentStates;
  /** Soudure fondue par le fer, en attente de la pompe. */
  melted: Record<string, [boolean, boolean]>;
  removedParts: RemovedPart[];
  journal: JournalEntry[];
  message: string;
  shipped: boolean;
}

export function startBench(options: {
  deviceId: string;
  faultComponentId: string;
  kind: "lesson" | "mission";
  lessonId?: string;
  mission?: Mission;
}): BenchState {
  const device = deviceById(options.deviceId);
  const components: ComponentStates = {};
  const melted: Record<string, [boolean, boolean]> = {};
  for (const component of device.circuit.components) {
    components[component.id] =
      component.id === options.faultComponentId ? faultyState() : healthyState();
    melted[component.id] = [false, false];
  }
  return {
    deviceId: options.deviceId,
    kind: options.kind,
    lessonId: options.lessonId,
    mission: options.mission,
    faultComponentId: options.faultComponentId,
    coverClosed: true,
    screws: [true, true, true, true],
    powerOn: false,
    switchOn: false,
    components,
    melted,
    removedParts: [],
    journal: [],
    message:
      options.kind === "lesson"
        ? "Bienvenue à l'établi ! Suis le guide à gauche, étape par étape."
        : "L'appareil est sur l'établi. À toi de trouver la panne.",
    shipped: false,
  };
}

function withMessage(state: BenchState, message: string): BenchState {
  return { ...state, message };
}

export function toggleScrew(state: BenchState, index: number): BenchState {
  if (!state.coverClosed) return withMessage(state, "La coque est ouverte, pas de vis à toucher.");
  const screws = [...state.screws] as BenchState["screws"];
  screws[index] = !screws[index];
  const remaining = screws.filter(Boolean).length;
  return {
    ...state,
    screws,
    message: screws[index]
      ? `Vis ${index + 1} serrée.`
      : remaining === 0
        ? "Toutes les vis sont retirées. Soulève la coque à la main."
        : `Vis ${index + 1} retirée (${remaining} restante${remaining > 1 ? "s" : ""}).`,
  };
}

export function toggleCover(state: BenchState): BenchState {
  if (state.coverClosed) {
    if (state.screws.some(Boolean)) {
      return withMessage(state, "La coque tient encore par ses vis. Prends le tournevis.");
    }
    return { ...state, coverClosed: false, message: "Coque ouverte. Voici le circuit !" };
  }
  return {
    ...state,
    coverClosed: true,
    message: "Coque remise en place. Il reste à visser.",
  };
}

export function setPower(state: BenchState, on: boolean): BenchState {
  return {
    ...state,
    powerOn: on,
    message: on
      ? "Alimentation branchée. Tu peux mesurer les tensions."
      : "Alimentation coupée. Tu peux souder en sécurité.",
  };
}

export function toggleSwitch(state: BenchState): BenchState {
  if (state.coverClosed) return withMessage(state, "Ouvre d'abord la coque.");
  const switchOn = !state.switchOn;
  return {
    ...state,
    switchOn,
    message: switchOn ? "Interrupteur S1 sur marche." : "Interrupteur S1 sur arrêt.",
  };
}

function requireOpenAndSafe(state: BenchState): string | null {
  if (state.coverClosed) return "Ouvre d'abord la coque.";
  if (state.powerOn) return "Coupe l'alimentation avant de souder ou dessouder !";
  return null;
}

export function meltLeg(state: BenchState, componentId: string, leg: 0 | 1): BenchState {
  const problem = requireOpenAndSafe(state);
  if (problem) return withMessage(state, problem);
  const component = state.components[componentId];
  if (!component?.present) return withMessage(state, "Il n'y a pas de composant ici.");
  if (!component.soldered[leg]) return withMessage(state, "Cette patte est déjà dessoudée.");
  const melted = { ...state.melted, [componentId]: [...state.melted[componentId]] as [boolean, boolean] };
  melted[componentId][leg] = true;
  return {
    ...state,
    melted,
    message: `Soudure de ${componentId} (patte ${leg + 1}) fondue. Aspire-la avec la pompe.`,
  };
}

export function pumpLeg(state: BenchState, componentId: string, leg: 0 | 1): BenchState {
  const problem = requireOpenAndSafe(state);
  if (problem) return withMessage(state, problem);
  if (!state.melted[componentId]?.[leg]) {
    return withMessage(state, "Fais d'abord fondre la soudure avec le fer (maintien).");
  }
  const melted = { ...state.melted, [componentId]: [...state.melted[componentId]] as [boolean, boolean] };
  melted[componentId][leg] = false;
  const current = state.components[componentId];
  const soldered = [...current.soldered] as [boolean, boolean];
  soldered[leg] = false;
  const components = { ...state.components, [componentId]: { ...current, soldered } };
  const free = !soldered[0] && !soldered[1];
  return {
    ...state,
    melted,
    components,
    message: free
      ? `${componentId} est libre : retire-le à la main.`
      : `Patte ${leg + 1} de ${componentId} dessoudée.`,
  };
}

export function removeComponent(state: BenchState, componentId: string): BenchState {
  const problem = requireOpenAndSafe(state);
  if (problem) return withMessage(state, problem);
  const current = state.components[componentId];
  if (!current?.present) return withMessage(state, "Emplacement déjà vide.");
  if (current.soldered[0] || current.soldered[1]) {
    return withMessage(state, `${componentId} tient encore par ses soudures.`);
  }
  const components = {
    ...state.components,
    [componentId]: { ...current, present: false },
  };
  return {
    ...state,
    components,
    removedParts: [...state.removedParts, { componentId, faulty: current.faulty }],
    message: `${componentId} retiré et posé dans le bac. Teste-le au multimètre (Ω ou diode).`,
  };
}

export function placePart(
  state: BenchState,
  componentId: string,
  reversed: boolean,
): BenchState {
  const problem = requireOpenAndSafe(state);
  if (problem) return withMessage(state, problem);
  const current = state.components[componentId];
  if (current?.present) return withMessage(state, "L'emplacement est déjà occupé.");
  const components = {
    ...state.components,
    [componentId]: {
      present: true,
      faulty: false,
      reversed,
      soldered: [false, false] as [boolean, boolean],
    },
  };
  return {
    ...state,
    components,
    message: `Pièce neuve posée en ${componentId}. Soude chaque patte avec le fer (maintien).`,
  };
}

export function flipComponent(state: BenchState, componentId: string): BenchState {
  const current = state.components[componentId];
  if (!current?.present) return state;
  if (current.soldered[0] || current.soldered[1]) {
    return withMessage(state, "Dessoude d'abord les deux pattes pour retourner le composant.");
  }
  const components = {
    ...state.components,
    [componentId]: { ...current, reversed: !current.reversed },
  };
  return { ...state, components, message: `${componentId} retourné.` };
}

export function solderLeg(state: BenchState, componentId: string, leg: 0 | 1): BenchState {
  const problem = requireOpenAndSafe(state);
  if (problem) return withMessage(state, problem);
  const current = state.components[componentId];
  if (!current?.present) return withMessage(state, "Pose d'abord une pièce sur l'emplacement.");
  if (current.soldered[leg]) return withMessage(state, "Cette patte est déjà soudée.");
  const soldered = [...current.soldered] as [boolean, boolean];
  soldered[leg] = true;
  const components = { ...state.components, [componentId]: { ...current, soldered } };
  const done = soldered[0] && soldered[1];
  return {
    ...state,
    components,
    message: done
      ? `${componentId} soudé. Branche l'alimentation pour vérifier.`
      : `Patte ${leg + 1} de ${componentId} soudée.`,
  };
}

export function addJournalEntry(state: BenchState, entry: JournalEntry): BenchState {
  return { ...state, journal: [...state.journal, entry], message: entry.text };
}

export interface ShipCheck {
  ok: boolean;
  reason: string;
}

export function checkShip(state: BenchState): ShipCheck {
  const device = deviceById(state.deviceId);
  if (!state.coverClosed || state.screws.some((s) => !s)) {
    return { ok: false, reason: "Impossible d'expédier : la coque n'est pas refermée et vissée." };
  }
  if (!isDeviceFunctional(device.circuit, state.components)) {
    return {
      ok: false,
      reason: "Impossible d'expédier : l'appareil ne fonctionne toujours pas. Vérifie tes mesures et le sens des composants.",
    };
  }
  return { ok: true, reason: "Appareil réparé et refermé : prêt à expédier !" };
}
