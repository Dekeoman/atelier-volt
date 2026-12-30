import { describe, expect, it } from "vitest";
import { deviceById } from "../data/devices";
import {
  faultyState,
  healthyState,
  isDeviceFunctional,
  measureComponent,
  measureVoltage,
  simulate,
  testPointVoltage,
} from "./circuit";
import type { ComponentStates } from "./types";

const lampe = deviceById("lampe-poche");
const veilleuse = deviceById("veilleuse");
const ON = { powerOn: true, switchOn: true };

function statesFor(deviceId: string, faultId?: string): ComponentStates {
  const device = deviceById(deviceId);
  const states: ComponentStates = {};
  for (const c of device.circuit.components) {
    states[c.id] = c.id === faultId ? faultyState() : healthyState();
  }
  return states;
}

describe("moteur de circuit — lampe de poche saine", () => {
  it("calcule les tensions attendues aux points de test", () => {
    const result = simulate(lampe.circuit, statesFor("lampe-poche"), ON);
    expect(testPointVoltage(lampe.circuit, result, "TP1")).toBeCloseTo(4.5, 2);
    expect(testPointVoltage(lampe.circuit, result, "TP2")).toBeCloseTo(4.5, 1);
    expect(testPointVoltage(lampe.circuit, result, "TP3")).toBeCloseTo(4.5, 1);
    // LED : R_eq 200 Ω sur 300 Ω au total → 3,0 V à l'anode.
    expect(testPointVoltage(lampe.circuit, result, "TP4")).toBeCloseTo(3.0, 1);
    expect(testPointVoltage(lampe.circuit, result, "TP5")).toBe(0);
  });

  it("le courant LED vaut environ 15 mA (loi d'Ohm)", () => {
    const result = simulate(lampe.circuit, statesFor("lampe-poche"), ON);
    expect(result.componentCurrents["D1"]).toBeCloseTo(0.015, 3);
  });

  it("l'appareil sain est fonctionnel, alimentation coupée tout retombe à 0", () => {
    expect(isDeviceFunctional(lampe.circuit, statesFor("lampe-poche"))).toBe(true);
    const off = simulate(lampe.circuit, statesFor("lampe-poche"), {
      powerOn: false,
      switchOn: true,
    });
    expect(testPointVoltage(lampe.circuit, off, "TP1")).toBeCloseTo(0, 6);
    expect(testPointVoltage(lampe.circuit, off, "TP4")).toBeCloseTo(0, 6);
  });

  it("interrupteur ouvert : TP1 alimenté, aval à ~0 V", () => {
    const result = simulate(lampe.circuit, statesFor("lampe-poche"), {
      powerOn: true,
      switchOn: false,
    });
    expect(testPointVoltage(lampe.circuit, result, "TP1")).toBeCloseTo(4.5, 2);
    expect(testPointVoltage(lampe.circuit, result, "TP2")).toBeCloseTo(0, 3);
    expect(testPointVoltage(lampe.circuit, result, "TP4")).toBeCloseTo(0, 3);
  });
});

describe("pannes localisables par mesures", () => {
  it("LED grillée (ouverte) : tension présente jusqu'à TP4, aucun courant", () => {
    const states = statesFor("lampe-poche", "D1");
    const result = simulate(lampe.circuit, states, ON);
    expect(testPointVoltage(lampe.circuit, result, "TP3")).toBeCloseTo(4.5, 1);
    // Sans courant, pas de chute dans R1 : TP4 monte à la pleine tension.
    expect(testPointVoltage(lampe.circuit, result, "TP4")).toBeCloseTo(4.5, 1);
    expect(result.componentCurrents["D1"]).toBe(0);
    expect(isDeviceFunctional(lampe.circuit, states)).toBe(false);
  });

  it("fusible ouvert : tension présente à TP2, absente dès TP3", () => {
    const states = statesFor("lampe-poche", "F1");
    const result = simulate(lampe.circuit, states, ON);
    expect(testPointVoltage(lampe.circuit, result, "TP2")).toBeCloseTo(4.5, 1);
    expect(testPointVoltage(lampe.circuit, result, "TP3")).toBeCloseTo(0, 3);
    expect(testPointVoltage(lampe.circuit, result, "TP4")).toBeCloseTo(0, 3);
    expect(isDeviceFunctional(lampe.circuit, states)).toBe(false);
  });

  it("résistance coupée : tension à TP3, absente à TP4", () => {
    const states = statesFor("lampe-poche", "R1");
    const result = simulate(lampe.circuit, states, ON);
    expect(testPointVoltage(lampe.circuit, result, "TP3")).toBeCloseTo(4.5, 1);
    expect(testPointVoltage(lampe.circuit, result, "TP4")).toBeCloseTo(0, 3);
    expect(isDeviceFunctional(lampe.circuit, states)).toBe(false);
  });

  it("LED montée à l'envers : ne conduit pas, appareil non fonctionnel", () => {
    const states = statesFor("lampe-poche");
    states["D1"] = { ...healthyState(), reversed: true };
    expect(isDeviceFunctional(lampe.circuit, states)).toBe(false);
  });

  it("composant non soudé : pas de contact, pas de fonctionnement", () => {
    const states = statesFor("lampe-poche");
    states["D1"] = { ...healthyState(), soldered: [true, false] };
    expect(isDeviceFunctional(lampe.circuit, states)).toBe(false);
  });

  it("réparation réussie : remplacer le fusible fautif rend l'appareil fonctionnel", () => {
    const states = statesFor("lampe-poche", "F1");
    expect(isDeviceFunctional(lampe.circuit, states)).toBe(false);
    states["F1"] = healthyState();
    expect(isDeviceFunctional(lampe.circuit, states)).toBe(true);
  });
});

describe("veilleuse (2e appareil)", () => {
  it("tensions saines : 5 V en entrée, ≈ 2,0 V à l'anode", () => {
    const result = simulate(veilleuse.circuit, statesFor("veilleuse"), ON);
    expect(testPointVoltage(veilleuse.circuit, result, "TP1")).toBeCloseTo(5, 2);
    expect(testPointVoltage(veilleuse.circuit, result, "TP4")).toBeCloseTo(2.03, 1);
    expect(isDeviceFunctional(veilleuse.circuit, statesFor("veilleuse"))).toBe(true);
  });
});

describe("multimètre", () => {
  it("mesure de tension entre deux points, signe selon les sondes", () => {
    const states = statesFor("lampe-poche");
    const direct = measureVoltage(lampe.circuit, states, ON, "TP1", "TP5");
    expect(direct.value).toBeCloseTo(4.5, 2);
    expect(direct.display).toBe("4,500 V");
    const inverse = measureVoltage(lampe.circuit, states, ON, "TP5", "TP1");
    expect(inverse.value).toBeCloseTo(-4.5, 2);
  });

  it("continuité : fusible sain ≈ 0 Ω avec bip, fusible grillé = OL", () => {
    const fuse = lampe.circuit.components.find((c) => c.id === "F1")!;
    const sain = measureComponent(fuse, healthyState(), "resistance");
    expect(sain.beep).toBe(true);
    expect(sain.value).toBeCloseTo(0.1);
    const grille = measureComponent(fuse, faultyState(), "resistance");
    expect(grille.value).toBeNull();
    expect(grille.display).toBe("OL");
  });

  it("résistance : valeur nominale si saine, OL si coupée", () => {
    const resistor = lampe.circuit.components.find((c) => c.id === "R1")!;
    expect(measureComponent(resistor, healthyState(), "resistance").display).toBe("100 Ω");
    expect(measureComponent(resistor, faultyState(), "resistance").display).toBe("OL");
  });

  it("test diode : LED saine dans le sens direct, OL à l'envers ou grillée", () => {
    const led = lampe.circuit.components.find((c) => c.id === "D1")!;
    expect(measureComponent(led, healthyState(), "diode", true).display).toBe("3,000 V");
    expect(measureComponent(led, healthyState(), "diode", false).display).toBe("OL");
    expect(measureComponent(led, faultyState(), "diode", true).display).toBe("OL");
  });
});
