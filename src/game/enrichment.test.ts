import { describe, expect, it } from "vitest";
import { CLIENTS } from "../data/clients";
import { DEVICES, deviceById, faultCandidates, symptomForFault, unlockedDevices } from "../data/devices";
import { ironHoldMs } from "../data/upgrades";
import { isDeviceFunctional, measureComponent, simulate, testPointVoltage } from "../engine/circuit";
import { scopeTrace } from "../engine/signal";
import type { ComponentStates } from "../engine/types";
import {
  checkShip,
  meltLeg,
  placePart,
  pumpLeg,
  removeComponent,
  solderLeg,
  startBench,
  toggleCover,
  toggleScrew,
  type BenchState,
} from "./bench";
import {
  buyUpgrade,
  generateMission,
  initialGameState,
  loadGame,
  nextUnlock,
  rankFor,
  recordRepair,
  shipSuccessRate,
} from "./state";

const ON = { powerOn: true, switchOn: true };

function statesFor(deviceId: string, faultId?: string): ComponentStates {
  const device = deviceById(deviceId);
  const states: ComponentStates = {};
  for (const c of device.circuit.components) {
    states[c.id] = c.id === faultId ? { present: true, faulty: true, reversed: false, soldered: [true, true] } : { present: true, faulty: false, reversed: false, soldered: [true, true] };
  }
  return states;
}

function repairFully(deviceId: string, faultId: string): BenchState {
  let bench = startBench({ deviceId, faultComponentId: faultId, kind: "mission" });
  for (let i = 0; i < 4; i++) bench = toggleScrew(bench, i);
  bench = toggleCover(bench);
  for (const leg of [0, 1] as const) {
    bench = meltLeg(bench, faultId, leg);
    bench = pumpLeg(bench, faultId, leg);
  }
  bench = removeComponent(bench, faultId);
  bench = placePart(bench, faultId, false);
  for (const leg of [0, 1] as const) bench = solderLeg(bench, faultId, leg);
  bench = toggleCover(bench);
  for (let i = 0; i < 4; i++) bench = toggleScrew(bench, i);
  return bench;
}

describe("console « Pixel » et imprimante « Jet »", () => {
  it("le catalogue compte 8 appareils", () => {
    expect(DEVICES).toHaveLength(8);
  });

  it("console saine : rails et étages aux tensions de fiche, signal présent", () => {
    const console_ = deviceById("console-jeu");
    const result = simulate(console_.circuit, statesFor("console-jeu"), ON);
    expect(isDeviceFunctional(console_.circuit, statesFor("console-jeu"))).toBe(true);
    expect(testPointVoltage(console_.circuit, result, "TP4")).toBeCloseTo(11.8, 0);
    expect(testPointVoltage(console_.circuit, result, "TP5")).toBeCloseTo(5.0, 0);
    expect(testPointVoltage(console_.circuit, result, "TP6")).toBeCloseTo(4.4, 0);
    const trace = scopeTrace(console_.circuit, console_.signal, statesFor("console-jeu"), ON, "TP6", 0.002);
    expect(trace.status).toBe("present");
    expect(trace.frequencyHz).toBe(2000);
  });

  it("console Q1 grillé : voyant vivant, signal plat, réparation complète expédiable", () => {
    const console_ = deviceById("console-jeu");
    const faulty = statesFor("console-jeu", "Q1");
    expect(isDeviceFunctional(console_.circuit, faulty)).toBe(false);
    const result = simulate(console_.circuit, faulty, ON);
    expect(testPointVoltage(console_.circuit, result, "TP7")).toBeGreaterThan(2.5); // LED bleue allumée
    const trace = scopeTrace(console_.circuit, console_.signal, faulty, ON, "TP6", 0.002);
    expect(trace.status).toBe("absent");
    expect(checkShip(repairFully("console-jeu", "Q1")).ok).toBe(true);
  });

  it("imprimante saine : commande, moteur, capteur et tête alimentés", () => {
    const printer = deviceById("imprimante");
    const result = simulate(printer.circuit, statesFor("imprimante"), ON);
    expect(isDeviceFunctional(printer.circuit, statesFor("imprimante"))).toBe(true);
    expect(testPointVoltage(printer.circuit, result, "TP5")).toBeCloseTo(4.9, 0);
    expect(result.componentCurrents["MOT"]).toBeGreaterThan(0.1);
    expect(testPointVoltage(printer.circuit, result, "TP8")).toBeCloseTo(5.2, 0);
  });

  it("imprimante MOT coupé : papier immobile, bobinage OL, réparation complète expédiable", () => {
    const printer = deviceById("imprimante");
    expect(isDeviceFunctional(printer.circuit, statesFor("imprimante", "MOT"))).toBe(false);
    const mot = printer.circuit.components.find((c) => c.id === "MOT")!;
    const healthy = measureComponent(mot, { present: true, faulty: false, reversed: false, soldered: [false, false] }, "resistance");
    expect(healthy.value).toBe(90);
    const dead = measureComponent(mot, { present: true, faulty: true, reversed: false, soldered: [false, false] }, "resistance");
    expect(dead.display).toBe("OL");
    expect(checkShip(repairFully("imprimante", "MOT")).ok).toBe(true);
  });

  it("chaque panne des deux nouveaux appareils rend l'appareil non fonctionnel", () => {
    for (const id of ["console-jeu", "imprimante"]) {
      for (const faultId of faultCandidates(deviceById(id))) {
        expect(isDeviceFunctional(deviceById(id).circuit, statesFor(id, faultId)), `${id}/${faultId}`).toBe(false);
      }
    }
  });
});

describe("clients vivants et symptômes cohérents", () => {
  it("chaque mission a un client nommé, un métier et des phrases", () => {
    for (let i = 0; i < 60; i++) {
      const mission = generateMission(100, () => (i * 0.6180339887 + 0.13) % 1);
      const client = CLIENTS.find((c) => c.id === mission.clientId);
      expect(client).toBeDefined();
      expect(mission.clientName).toBe(client!.name);
      expect(mission.clientJob).toBe(client!.job);
      expect(mission.clientRequest).toBe(client!.request);
      expect(mission.clientThanks).toBe(client!.thanks);
      expect(mission.symptom).toBe(symptomForFault(deviceById(mission.deviceId), mission.faultComponentId));
    }
  });

  it("le symptôme dépend de la panne : son vs image sur la télé", () => {
    const tv = deviceById("television");
    expect(symptomForFault(tv, "HP1")).toContain("plus aucun son");
    expect(symptomForFault(tv, "D1")).toContain("écran reste presque noir");
    expect(symptomForFault(tv, "HP1")).not.toBe(symptomForFault(tv, "D1"));
  });
});

describe("progression et déblocages", () => {
  it("titres selon la réputation", () => {
    expect(rankFor(0).title).toBe("Apprenti");
    expect(rankFor(24).title).toBe("Apprenti");
    expect(rankFor(25).title).toBe("Technicien");
    expect(rankFor(50).title).toBe("Expert");
    expect(rankFor(75).title).toBe("Maître de l'atelier");
    expect(rankFor(100).title).toBe("Maître de l'atelier");
  });

  it("déblocage progressif : pas de gros appareil à 20 de réputation, tout à 100", () => {
    const at20 = unlockedDevices(20).map((d) => d.id);
    expect(at20).toContain("radio");
    expect(at20).not.toContain("television");
    expect(at20).not.toContain("imprimante");
    expect(unlockedDevices(100)).toHaveLength(8);
    expect(nextUnlock(20)?.id).toBe("television");
    expect(nextUnlock(100)).toBeNull();
    for (let i = 0; i < 200; i++) {
      const mission = generateMission(20, () => (i * 0.6180339887) % 1);
      expect(deviceById(mission.deviceId).unlockReputation).toBeLessThanOrEqual(20);
    }
  });

  it("les missions à réputation maximale tirent console et imprimante, mieux payées", () => {
    const seen = new Set<string>();
    for (let i = 0; i < 400; i++) {
      seen.add(generateMission(100, () => (i * 0.6180339887 + 0.07) % 1).deviceId);
    }
    expect(seen.has("console-jeu")).toBe(true);
    expect(seen.has("imprimante")).toBe(true);
    expect(deviceById("imprimante").basePrice).toBeGreaterThan(deviceById("ordinateur").basePrice);
  });
});

describe("succès, statistiques et améliorations", () => {
  it("recordRepair : paiement, stats, diagnostic parfait, oscilloscope, succès", () => {
    const state = initialGameState();
    const { state: next, unlocked } = recordRepair(state, 50, {
      journalModes: ["voltage", "scope"],
      removedParts: [{ componentId: "Q1", faulty: true }],
      deviceId: "console-jeu",
    });
    expect(next.money).toBe(state.money + 50);
    expect(next.stats.repairs).toBe(1);
    expect(next.stats.totalEarned).toBe(50);
    expect(next.stats.perfectDiagnoses).toBe(1);
    expect(next.stats.scopeUses).toBe(1);
    expect(shipSuccessRate(next)).toBe(1);
    const ids = unlocked.map((a) => a.id);
    expect(ids).toContain("premiere-reparation");
    expect(ids).toContain("diagnostic-parfait");
    expect(ids).toContain("oscilloscope");
    expect(ids).toContain("gros-appareil");
    expect(next.achievements).toEqual(expect.arrayContaining(ids));
  });

  it("diagnostic non parfait si une pièce saine a aussi été retirée", () => {
    const { state: next, unlocked } = recordRepair(initialGameState(), 14, {
      journalModes: ["voltage"],
      removedParts: [
        { componentId: "R1", faulty: false },
        { componentId: "F1", faulty: true },
      ],
      deviceId: "lampe-poche",
    });
    expect(next.stats.perfectDiagnoses).toBe(0);
    expect(unlocked.map((a) => a.id)).not.toContain("diagnostic-parfait");
  });

  it("buyUpgrade : achat, doublon refusé, fonds insuffisants, effet fer pro", () => {
    const rich = { ...initialGameState(), money: 200 };
    const bought = buyUpgrade(rich, "fer-pro");
    expect(bought.ok).toBe(true);
    if (bought.ok) {
      expect(bought.state.money).toBe(140);
      expect(bought.state.upgrades).toContain("fer-pro");
      expect(buyUpgrade(bought.state, "fer-pro").ok).toBe(false);
    }
    expect(buyUpgrade(initialGameState(), "fer-pro").ok).toBe(false);
    expect(ironHoldMs([])).toBe(900);
    expect(ironHoldMs(["fer-pro"])).toBe(450);
  });
});

describe("compatibilité des anciennes sauvegardes", () => {
  it("une sauvegarde v0.1 sans stats/upgrades/succès se charge sans crash", () => {
    const store = new Map<string, string>();
    // @ts-expect-error localStorage minimal pour le test
    globalThis.localStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
      removeItem: (k: string) => void store.delete(k),
    };
    store.set(
      "atelier-volt-save-v1",
      JSON.stringify({
        money: 87,
        reputation: 45,
        inventory: { "fusible-500ma": 2 },
        lessonsDone: ["gestes-atelier"],
        missionsCompleted: 5,
        settings: { sound: false, quality: "rapide" },
      }),
    );
    const loaded = loadGame();
    expect(loaded.money).toBe(87);
    expect(loaded.reputation).toBe(45);
    expect(loaded.upgrades).toEqual([]);
    expect(loaded.achievements).toEqual([]);
    expect(loaded.stats.repairs).toBe(5);
    expect(loaded.settings.sound).toBe(false);
  });
});
