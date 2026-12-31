import { describe, expect, it } from "vitest";
import { DEVICES, deviceById, faultCandidates } from "../data/devices";
import { partById } from "../data/parts";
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
import { generateMission } from "./state";

const ON = { powerOn: true, switchOn: true };

function statesFor(deviceId: string, faultId?: string): ComponentStates {
  const device = deviceById(deviceId);
  const states: ComponentStates = {};
  for (const c of device.circuit.components) {
    states[c.id] = c.id === faultId ? faultyState() : healthyState();
  }
  return states;
}

/** Réparation complète à l'établi : ouvrir, dessouder, remplacer, souder, refermer. */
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

describe("gros appareils — catalogue", () => {
  it("8 appareils, pièces et positions complètes partout", () => {
    expect(DEVICES).toHaveLength(8);
    for (const device of DEVICES) {
      for (const component of device.circuit.components) {
        expect(device.layout[component.id], `${device.id}/${component.id}`).toBeDefined();
        if (component.replaceable) {
          expect(component.partId).toBeDefined();
          expect(() => partById(component.partId!)).not.toThrow();
        }
      }
      for (const tp of device.circuit.testPoints) {
        expect(device.testPointLayout[tp.id], `${device.id}/${tp.id}`).toBeDefined();
      }
    }
  });

  it("les missions tirent télé et ordinateur une fois débloqués, mieux payés que les petits appareils", () => {
    const seen = new Set<string>();
    for (let i = 0; i < 300; i++) {
      seen.add(generateMission(100, () => (i * 0.6180339887) % 1).deviceId);
    }
    expect(seen.has("television")).toBe(true);
    expect(seen.has("ordinateur")).toBe(true);
    expect(deviceById("television").basePrice).toBeGreaterThan(deviceById("radio").basePrice);
    expect(deviceById("ordinateur").basePrice).toBeGreaterThan(deviceById("television").basePrice);
  });
});

describe("télévision « Vision » — quatre étages", () => {
  const tv = deviceById("television");

  it("saine : rail 12 V et chaque étage à sa tension de fiche", () => {
    const result = simulate(tv.circuit, statesFor("television"), ON);
    expect(isDeviceFunctional(tv.circuit, statesFor("television"))).toBe(true);
    expect(testPointVoltage(tv.circuit, result, "TP4")).toBeCloseTo(11.9, 0);
    expect(testPointVoltage(tv.circuit, result, "TP5")).toBeCloseTo(5.0, 0);
    expect(testPointVoltage(tv.circuit, result, "TP6")).toBeCloseTo(3.6, 0);
    expect(testPointVoltage(tv.circuit, result, "TP7")).toBeCloseTo(6.9, 0);
    expect(testPointVoltage(tv.circuit, result, "TP8")).toBeCloseTo(0.14, 1);
    expect(result.componentCurrents["D1"]).toBeGreaterThan(0.01);
  });

  it("chaque panne remplaçable rend la télé non fonctionnelle et se localise", () => {
    // Signature attendue : le TP de l'étage fautif s'écarte, les autres restent sains.
    const signature: Record<string, [string, number]> = {
      F1: ["TP4", 0], C1: ["TP4", 0.87], R1: ["TP5", 0], DZ1: ["TP5", 11.9],
      R2: ["TP6", 0], D1: ["TP6", 11.9], Q1: ["TP7", 0], R3: ["TP8", 0], HP1: ["TP8", 11.9],
    };
    for (const faultId of faultCandidates(tv)) {
      const states = statesFor("television", faultId);
      expect(isDeviceFunctional(tv.circuit, states), faultId).toBe(false);
      const [tp, expected] = signature[faultId];
      const result = simulate(tv.circuit, states, ON);
      expect(testPointVoltage(tv.circuit, result, tp), `${faultId} à ${tp}`).toBeCloseTo(expected, 0);
    }
  });

  it("C1 sec : rail effondré et ondulation énorme à l'oscilloscope", () => {
    const trace = scopeTrace(tv.circuit, tv.signal, statesFor("television", "C1"), ON, "TP4", 0.03);
    expect(trace.status).toBe("degraded");
    expect(trace.amplitude).toBeGreaterThan(0.4);
    const sain = scopeTrace(tv.circuit, tv.signal, statesFor("television"), ON, "TP4", 0.03);
    expect(sain.status).toBe("present");
    expect(sain.amplitude).toBeLessThan(0.1);
  });

  it("tests hors circuit : zener en diode, haut-parleur en Ω", () => {
    const dz = tv.circuit.components.find((c) => c.id === "DZ1")!;
    expect(measureComponent(dz, healthyState(), "diode", true).display).toBe("0,700 V");
    expect(measureComponent(dz, faultyState(), "diode", true).display).toBe("OL");
    const hp = tv.circuit.components.find((c) => c.id === "HP1")!;
    const mesure = measureComponent(hp, healthyState(), "resistance");
    expect(mesure.value).toBe(8);
    expect(mesure.beep).toBe(true);
    expect(measureComponent(hp, faultyState(), "resistance").display).toBe("OL");
  });

  it("réparation complète du haut-parleur, expédition acceptée", () => {
    const bench = repairFully("television", "HP1");
    expect(checkShip(bench).ok).toBe(true);
  });
});

describe("ordinateur « Nova » — rails 12 V / 5 V / 3,3 V", () => {
  const pc = deviceById("ordinateur");

  it("sain : les trois rails et le ventilateur alimentés", () => {
    const result = simulate(pc.circuit, statesFor("ordinateur"), ON);
    expect(isDeviceFunctional(pc.circuit, statesFor("ordinateur"))).toBe(true);
    expect(testPointVoltage(pc.circuit, result, "TP4")).toBeCloseTo(11.7, 0);
    expect(testPointVoltage(pc.circuit, result, "TP6")).toBeCloseTo(4.9, 0);
    expect(testPointVoltage(pc.circuit, result, "TP7")).toBeCloseTo(3.2, 0);
    expect(testPointVoltage(pc.circuit, result, "TP5")).toBeCloseTo(2.1, 0);
    expect(result.componentCurrents["FAN"]).toBeGreaterThan(0.05);
    expect(result.componentCurrents["D1"]).toBeGreaterThan(0.01);
  });

  it("chaque panne remplaçable rend l'ordinateur non fonctionnel et se localise", () => {
    const signature: Record<string, [string, number]> = {
      F1: ["TP4", 0], C1: ["TP4", 0.28], FAN: ["TP4", 11.8], R1: ["TP5", 0],
      D1: ["TP5", 11.7], REG1: ["TP6", 0], R2: ["TP7", 0],
    };
    for (const faultId of faultCandidates(pc)) {
      const states = statesFor("ordinateur", faultId);
      expect(isDeviceFunctional(pc.circuit, states), faultId).toBe(false);
      const [tp, expected] = signature[faultId];
      const result = simulate(pc.circuit, states, ON);
      expect(testPointVoltage(pc.circuit, result, tp), `${faultId} à ${tp}`).toBeCloseTo(expected, 0);
    }
  });

  it("rail 12 V mort (F1) : les rails 5 V et 3,3 V meurent avec lui", () => {
    const result = simulate(pc.circuit, statesFor("ordinateur", "F1"), ON);
    expect(testPointVoltage(pc.circuit, result, "TP6")).toBeCloseTo(0, 2);
    expect(testPointVoltage(pc.circuit, result, "TP7")).toBeCloseTo(0, 2);
  });

  it("C1 sec : continu effondré mais ondulation déformée visible", () => {
    const trace = scopeTrace(pc.circuit, pc.signal, statesFor("ordinateur", "C1"), ON, "TP4", 0.03);
    expect(trace.status).toBe("degraded");
    expect(trace.dcOffset).toBeLessThan(0.5);
    expect(trace.amplitude).toBeGreaterThan(0.4);
  });

  it("tests hors circuit : ventilateur en Ω, régulateur jugé en circuit (OL)", () => {
    const fan = pc.circuit.components.find((c) => c.id === "FAN")!;
    expect(measureComponent(fan, healthyState(), "resistance").value).toBe(120);
    expect(measureComponent(fan, faultyState(), "resistance").display).toBe("OL");
    const reg = pc.circuit.components.find((c) => c.id === "REG1")!;
    expect(measureComponent(reg, healthyState(), "resistance").display).toBe("OL");
  });

  it("régulateur monté à l'envers : rail 5 V absent, expédition bloquée", () => {
    const states = statesFor("ordinateur");
    states["REG1"] = { ...healthyState(), reversed: true };
    expect(isDeviceFunctional(pc.circuit, states)).toBe(false);
    const result = simulate(pc.circuit, states, ON);
    expect(testPointVoltage(pc.circuit, result, "TP6")).toBeCloseTo(0, 2);
  });

  it("réparation complète du régulateur, expédition acceptée", () => {
    const bench = repairFully("ordinateur", "REG1");
    expect(checkShip(bench).ok).toBe(true);
  });
});
