import { describe, expect, it } from "vitest";
import { faultCandidates, deviceById } from "../data/devices";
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
} from "./bench";
import {
  buyPart,
  generateMission,
  initialGameState,
  rewardRepair,
} from "./state";
import { TUTORIAL_STEPS } from "./tutorial";

describe("missions et économie", () => {
  it("une mission générée a une panne remplaçable et un prix cohérent", () => {
    const rngValues = [0, 0.99, 0.5, 0.5];
    let i = 0;
    const rng = () => rngValues[i++ % rngValues.length];
    const mission = generateMission(20, rng);
    const device = deviceById(mission.deviceId);
    expect(faultCandidates(device)).toContain(mission.faultComponentId);
    expect(mission.price).toBeGreaterThanOrEqual(device.basePrice);
    expect(mission.price).toBeLessThanOrEqual(device.basePrice + 8);
    expect(mission.clientName.length).toBeGreaterThan(0);
  });

  it("acheter une pièce débite l'argent et remplit l'inventaire", () => {
    const state = initialGameState();
    const result = buyPart(state, "fusible-500ma");
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.state.money).toBe(state.money - 3);
      expect(result.state.inventory["fusible-500ma"]).toBe(2);
    }
  });

  it("achat refusé si le solde est insuffisant", () => {
    const state = { ...initialGameState(), money: 2 };
    const result = buyPart(state, "led-blanche");
    expect(result.ok).toBe(false);
  });

  it("récompense : paiement + réputation plafonnée à 100", () => {
    const state = { ...initialGameState(), reputation: 98 };
    const rewarded = rewardRepair(state, 14);
    expect(rewarded.money).toBe(state.money + 14);
    expect(rewarded.reputation).toBe(100);
    expect(rewarded.missionsCompleted).toBe(1);
  });
});

describe("établi : réparation complète de bout en bout", () => {
  it("fusible grillé : ouvrir, dessouder, remplacer, refermer, expédier", () => {
    let bench = startBench({
      deviceId: "lampe-poche",
      faultComponentId: "F1",
      kind: "mission",
    });

    // Expédition impossible coque fermée sur un appareil en panne.
    expect(checkShip(bench).ok).toBe(false);

    for (let i = 0; i < 4; i++) bench = toggleScrew(bench, i);
    bench = toggleCover(bench);
    expect(bench.coverClosed).toBe(false);

    bench = meltLeg(bench, "F1", 0);
    bench = meltLeg(bench, "F1", 1);
    bench = pumpLeg(bench, "F1", 0);
    bench = pumpLeg(bench, "F1", 1);
    bench = removeComponent(bench, "F1");
    expect(bench.components["F1"].present).toBe(false);
    expect(bench.removedParts).toEqual([{ componentId: "F1", faulty: true }]);

    bench = placePart(bench, "F1", false);
    bench = solderLeg(bench, "F1", 0);
    bench = solderLeg(bench, "F1", 1);

    // Toujours pas expédiable : coque ouverte.
    expect(checkShip(bench).ok).toBe(false);
    expect(checkShip(bench).reason).toContain("coque");

    bench = toggleCover(bench);
    for (let i = 0; i < 4; i++) bench = toggleScrew(bench, i);
    expect(checkShip(bench).ok).toBe(true);
  });

  it("souder sous tension est refusé", () => {
    let bench = startBench({
      deviceId: "lampe-poche",
      faultComponentId: "D1",
      kind: "lesson",
    });
    for (let i = 0; i < 4; i++) bench = toggleScrew(bench, i);
    bench = toggleCover(bench);
    bench = { ...bench, powerOn: true };
    const refused = meltLeg(bench, "D1", 0);
    expect(refused.melted["D1"][0]).toBe(false);
    expect(refused.message).toContain("Coupe l'alimentation");
  });

  it("LED neuve à l'envers : expédition bloquée car non fonctionnel", () => {
    let bench = startBench({
      deviceId: "lampe-poche",
      faultComponentId: "D1",
      kind: "mission",
    });
    for (let i = 0; i < 4; i++) bench = toggleScrew(bench, i);
    bench = toggleCover(bench);
    bench = meltLeg(bench, "D1", 0);
    bench = meltLeg(bench, "D1", 1);
    bench = pumpLeg(bench, "D1", 0);
    bench = pumpLeg(bench, "D1", 1);
    bench = removeComponent(bench, "D1");
    bench = placePart(bench, "D1", true); // à l'envers !
    bench = solderLeg(bench, "D1", 0);
    bench = solderLeg(bench, "D1", 1);
    bench = toggleCover(bench);
    for (let i = 0; i < 4; i++) bench = toggleScrew(bench, i);
    const check = checkShip(bench);
    expect(check.ok).toBe(false);
    expect(check.reason).toContain("ne fonctionne toujours pas");
  });
});

describe("tutoriel", () => {
  it("les étapes sont ordonnées et aucune n'est accomplie au départ (sauf mesures)", () => {
    const bench = startBench({
      deviceId: "lampe-poche",
      faultComponentId: "D1",
      kind: "lesson",
    });
    expect(TUTORIAL_STEPS.length).toBeGreaterThanOrEqual(12);
    expect(TUTORIAL_STEPS[0].done(bench)).toBe(false); // dévisser
    expect(TUTORIAL_STEPS[1].done(bench)).toBe(false); // ouvrir
    expect(TUTORIAL_STEPS[TUTORIAL_STEPS.length - 1].done(bench)).toBe(false); // expédier
  });
});
