import { beforeEach, describe, expect, it } from "vitest";
import { DEVICES, deviceById, faultCandidates } from "../data/devices";
import {
  faultyState,
  healthyState,
  isDeviceFunctional,
  measureComponent,
  simulate,
  testPointVoltage,
} from "../engine/circuit";
import { scopeTrace } from "../engine/signal";
import type { ComponentStates } from "../engine/types";
import { checkShip, startBench, toggleCover, toggleScrew } from "./bench";
import { generateMission, loadBench, saveBench } from "./state";
import { LESSON2_STEPS, LESSONS } from "./tutorial";

const ON = { powerOn: true, switchOn: true };

function statesFor(deviceId: string, faultId?: string): ComponentStates {
  const device = deviceById(deviceId);
  const states: ComponentStates = {};
  for (const c of device.circuit.components) {
    states[c.id] = c.id === faultId ? faultyState() : healthyState();
  }
  return states;
}

describe("v0.2 — catalogue d'appareils", () => {
  it("le catalogue compte 8 appareils, chacun avec des pannes remplaçables", () => {
    expect(DEVICES).toHaveLength(8);
    for (const device of DEVICES) {
      expect(faultCandidates(device).length).toBeGreaterThanOrEqual(3);
      expect(isDeviceFunctional(device.circuit, statesFor(device.id))).toBe(true);
      for (const faultId of faultCandidates(device)) {
        expect(isDeviceFunctional(device.circuit, statesFor(device.id, faultId))).toBe(false);
      }
    }
  });

  it("les missions peuvent tirer les nouveaux appareils", () => {
    const seen = new Set<string>();
    for (let i = 0; i < 200; i++) {
      seen.add(generateMission(20, () => (i * 0.6180339887) % 1).deviceId);
    }
    expect(seen.has("chargeur-solaire")).toBe(true);
    expect(seen.has("radio")).toBe(true);
  });
});

describe("chargeur solaire — condensateur sec", () => {
  const chargeur = deviceById("chargeur-solaire");

  it("sain : ≈ 6 V après C1, LED alimentée", () => {
    const result = simulate(chargeur.circuit, statesFor("chargeur-solaire"), ON);
    expect(testPointVoltage(chargeur.circuit, result, "TP4")).toBeCloseTo(6, 0);
    expect(result.componentCurrents["D1"]).toBeGreaterThan(0.008);
  });

  it("C1 sec : le continu s'effondre après lui, pas avant", () => {
    const result = simulate(chargeur.circuit, statesFor("chargeur-solaire", "C1"), ON);
    expect(testPointVoltage(chargeur.circuit, result, "TP3")).toBeCloseTo(6, 0);
    expect(testPointVoltage(chargeur.circuit, result, "TP4")).toBeLessThan(2);
    expect(isDeviceFunctional(chargeur.circuit, statesFor("chargeur-solaire", "C1"))).toBe(false);
  });

  it("condensateur absent : expédition bloquée même si la LED s'allumerait", () => {
    const states = statesFor("chargeur-solaire");
    states["C1"] = { present: false, faulty: false, reversed: false, soldered: [false, false] };
    expect(isDeviceFunctional(chargeur.circuit, states)).toBe(false);
  });

  it("condensateur à l'envers : ne conduit pas", () => {
    const states = statesFor("chargeur-solaire");
    states["C1"] = { ...healthyState(), reversed: true };
    expect(isDeviceFunctional(chargeur.circuit, states)).toBe(false);
  });

  it("hors circuit, un condensateur affiche OL au multimètre", () => {
    const cap = chargeur.circuit.components.find((c) => c.id === "C1")!;
    expect(measureComponent(cap, healthyState(), "resistance").display).toBe("OL");
    expect(measureComponent(cap, faultyState(), "resistance").display).toBe("OL");
  });
});

describe("radio — transistor et oscillateur", () => {
  const radio = deviceById("radio");

  it("saine : tensions en cascade et courant LED suffisant", () => {
    const result = simulate(radio.circuit, statesFor("radio"), ON);
    expect(testPointVoltage(radio.circuit, result, "TP4")).toBeCloseTo(5, 0);
    expect(testPointVoltage(radio.circuit, result, "TP6")).toBeCloseTo(1.9, 0);
    expect(result.componentCurrents["D1"]).toBeGreaterThan(0.008);
  });

  it("Q1 grillé : continu présent à TP4, absent dès TP5", () => {
    const result = simulate(radio.circuit, statesFor("radio", "Q1"), ON);
    expect(testPointVoltage(radio.circuit, result, "TP4")).toBeCloseTo(6, 0);
    expect(testPointVoltage(radio.circuit, result, "TP5")).toBeCloseTo(0, 2);
    expect(testPointVoltage(radio.circuit, result, "TP6")).toBeCloseTo(0, 2);
  });

  it("test diode du transistor : 0,70 V sain, OL grillé ou à l'envers", () => {
    const q1 = radio.circuit.components.find((c) => c.id === "Q1")!;
    expect(measureComponent(q1, healthyState(), "diode", true).display).toBe("0,700 V");
    expect(measureComponent(q1, healthyState(), "diode", false).display).toBe("OL");
    expect(measureComponent(q1, faultyState(), "diode", true).display).toBe("OL");
  });
});

describe("oscilloscope — modèle de signal", () => {
  const radio = deviceById("radio");
  const chargeur = deviceById("chargeur-solaire");

  it("radio saine : sinus 1 kHz présent à TP6", () => {
    const trace = scopeTrace(radio.circuit, radio.signal, statesFor("radio"), ON, "TP6", 0.003);
    expect(trace.status).toBe("present");
    expect(trace.frequencyHz).toBe(1000);
    expect(trace.amplitude).toBeCloseTo(0.8);
    const values = trace.points.map((p) => p.v);
    expect(Math.max(...values) - Math.min(...values)).toBeGreaterThan(1.4);
  });

  it("Q1 grillé : signal absent, trace plate", () => {
    const trace = scopeTrace(radio.circuit, radio.signal, statesFor("radio", "Q1"), ON, "TP6", 0.003);
    expect(trace.status).toBe("absent");
    expect(trace.amplitude).toBe(0);
  });

  it("alimentation coupée : signal absent même appareil sain", () => {
    const trace = scopeTrace(
      radio.circuit, radio.signal, statesFor("radio"),
      { powerOn: false, switchOn: true }, "TP6", 0.003,
    );
    expect(trace.status).toBe("absent");
  });

  it("chargeur sain : ondulation faible ; C1 sec : ondulation déformée", () => {
    const sain = scopeTrace(chargeur.circuit, chargeur.signal, statesFor("chargeur-solaire"), ON, "TP4", 0.03);
    expect(sain.status).toBe("present");
    expect(sain.amplitude).toBeLessThan(0.1);
    const sec = scopeTrace(chargeur.circuit, chargeur.signal, statesFor("chargeur-solaire", "C1"), ON, "TP4", 0.03);
    expect(sec.status).toBe("degraded");
    expect(sec.amplitude).toBeGreaterThan(0.4);
  });

  it("point sans signal attendu : continu plat", () => {
    const trace = scopeTrace(radio.circuit, radio.signal, statesFor("radio"), ON, "TP1", 0.003);
    expect(trace.status).toBe("dc");
    expect(trace.dcOffset).toBeCloseTo(6, 1);
  });
});

describe("chapitre 2", () => {
  it("deux leçons, chapitre 2 sur la radio avec étapes oscilloscope", () => {
    expect(LESSONS).toHaveLength(2);
    expect(LESSONS[1].deviceId).toBe("radio");
    expect(LESSON2_STEPS.length).toBeGreaterThanOrEqual(12);
    const bench = startBench({
      deviceId: "radio", faultComponentId: "Q1", kind: "lesson", lessonId: LESSONS[1].id,
    });
    expect(LESSON2_STEPS[0].done(bench)).toBe(false);
    expect(LESSON2_STEPS[LESSON2_STEPS.length - 1].done(bench)).toBe(false);
  });
});

describe("sauvegarde de la réparation en cours", () => {
  const store = new Map<string, string>();
  beforeEach(() => {
    store.clear();
    // Stub localStorage minimal pour l'environnement de test Node.
    (globalThis as Record<string, unknown>).localStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
      removeItem: (k: string) => void store.delete(k),
    };
  });

  it("reprendre exactement où on s'est arrêté", () => {
    let bench = startBench({ deviceId: "radio", faultComponentId: "Q1", kind: "mission" });
    for (let i = 0; i < 4; i++) bench = toggleScrew(bench, i);
    bench = toggleCover(bench);
    saveBench(bench);
    const resumed = loadBench();
    expect(resumed).not.toBeNull();
    expect(resumed!.deviceId).toBe("radio");
    expect(resumed!.coverClosed).toBe(false);
    expect(resumed!.components["Q1"].faulty).toBe(true);
    expect(checkShip(resumed!).ok).toBe(false);
  });

  it("sauvegarde corrompue ou ancienne version : ignorée sans crash", () => {
    store.set("atelier-volt-bench-v2", "{pas du json");
    expect(loadBench()).toBeNull();
    store.set("atelier-volt-bench-v2", JSON.stringify({ version: 1, bench: {} }));
    expect(loadBench()).toBeNull();
    store.set(
      "atelier-volt-bench-v2",
      JSON.stringify({ version: 2, bench: { deviceId: "appareil-inconnu", components: {} } }),
    );
    expect(loadBench()).toBeNull();
  });
});
