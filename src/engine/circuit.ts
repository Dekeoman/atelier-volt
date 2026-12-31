import type {
  Circuit,
  CircuitComponent,
  ComponentState,
  ComponentStates,
  Measurement,
  SimulationResult,
  SupplyState,
} from "./types";

/**
 * Moteur de simulation d'Atelier Volt.
 *
 * Analyse nodale modifiée (MNA) : on construit la matrice des conductances
 * des nœuds plus une inconnue de courant par source de tension, puis on
 * résout le système linéaire par élimination de Gauss. Les tensions aux
 * points de test sont donc calculées, jamais codées en dur par niveau.
 *
 * Modèles :
 * - résistance / fusible / interrupteur fermé : conductance 1/R
 * - LED : résistance équivalente au point de fonctionnement si elle est
 *   dans le bon sens et en état ; circuit ouvert si grillée ou inversée
 * - composant en panne, absent ou non soudé : circuit ouvert
 * - chaque nœud a une fuite de 10 MΩ vers la masse (impédance d'entrée
 *   d'un vrai multimètre) : les nœuds flottants retombent à ~0 V.
 */

const LEAKAGE_CONDUCTANCE = 1 / 10_000_000; // 10 MΩ

export function healthyState(): ComponentState {
  return { present: true, faulty: false, reversed: false, soldered: [true, true] };
}

export function faultyState(): ComponentState {
  return { present: true, faulty: true, reversed: false, soldered: [true, true] };
}

/** Le composant conduit-il électriquement dans son état actuel ? */
export function isConducting(
  component: CircuitComponent,
  state: ComponentState | undefined,
  supply: SupplyState,
): boolean {
  if (!state || !state.present) return false;
  // Condensateur « sec » : il conduit encore, mais avec une résistance série
  // énorme (voir conductanceOf) — le DC s'effondre et l'ondulation explose.
  if (state.faulty && component.kind !== "capacitor") return false;
  if (!state.soldered[0] || !state.soldered[1]) return false;
  if (component.kind === "switch") return supply.switchOn;
  // Composant polarisé monté à l'envers (LED, condensateur, transistor) :
  // il ne conduit pas dans ce modèle simplifié.
  if (component.polarized && state.reversed) return false;
  return true;
}

function conductanceOf(component: CircuitComponent, state?: ComponentState): number {
  if (component.kind === "capacitor" && state?.faulty) return 1 / 2000; // ESR d'un condensateur sec
  return 1 / Math.max(component.resistance ?? component.value, 1e-6);
}

/** Résolution d'un système linéaire dense par élimination de Gauss avec pivot partiel. */
function solveLinearSystem(matrix: number[][], rhs: number[]): number[] {
  const n = rhs.length;
  const a = matrix.map((row, i) => [...row, rhs[i]]);
  for (let col = 0; col < n; col++) {
    let pivot = col;
    for (let row = col + 1; row < n; row++) {
      if (Math.abs(a[row][col]) > Math.abs(a[pivot][col])) pivot = row;
    }
    if (Math.abs(a[pivot][col]) < 1e-15) continue;
    [a[col], a[pivot]] = [a[pivot], a[col]];
    const pivotValue = a[col][col];
    for (let row = 0; row < n; row++) {
      if (row === col) continue;
      const factor = a[row][col] / pivotValue;
      if (factor === 0) continue;
      for (let k = col; k <= n; k++) a[row][k] -= factor * a[col][k];
    }
  }
  return a.map((row, i) => (Math.abs(row[i]) < 1e-15 ? 0 : row[n] / row[i]));
}

export function simulate(
  circuit: Circuit,
  states: ComponentStates,
  supply: SupplyState,
): SimulationResult {
  const nodes = new Set<string>();
  for (const c of circuit.components) {
    nodes.add(c.nodeA);
    nodes.add(c.nodeB);
  }
  nodes.delete(circuit.groundNode);
  const nodeList = [...nodes];
  const nodeIndex = new Map(nodeList.map((node, i) => [node, i]));

  const sources = circuit.components.filter((c) => c.kind === "source");
  const size = nodeList.length + sources.length;
  const matrix: number[][] = Array.from({ length: size }, () => new Array(size).fill(0));
  const rhs: number[] = new Array(size).fill(0);

  // Fuite du multimètre vers la masse sur chaque nœud.
  for (let i = 0; i < nodeList.length; i++) matrix[i][i] += LEAKAGE_CONDUCTANCE;

  const stampConductance = (nodeA: string, nodeB: string, g: number) => {
    const ia = nodeIndex.get(nodeA);
    const ib = nodeIndex.get(nodeB);
    if (ia !== undefined) matrix[ia][ia] += g;
    if (ib !== undefined) matrix[ib][ib] += g;
    if (ia !== undefined && ib !== undefined) {
      matrix[ia][ib] -= g;
      matrix[ib][ia] -= g;
    }
  };

  for (const component of circuit.components) {
    if (component.kind === "source") continue;
    if (!isConducting(component, states[component.id], supply)) continue;
    stampConductance(component.nodeA, component.nodeB, conductanceOf(component, states[component.id]));
  }

  sources.forEach((source, s) => {
    const row = nodeList.length + s;
    const ia = nodeIndex.get(source.nodeA);
    const ib = nodeIndex.get(source.nodeB);
    if (ia !== undefined) {
      matrix[ia][row] += 1;
      matrix[row][ia] += 1;
    }
    if (ib !== undefined) {
      matrix[ib][row] -= 1;
      matrix[row][ib] -= 1;
    }
    // Alimentation coupée : la source impose 0 V (tout retombe à la masse).
    rhs[row] = supply.powerOn ? source.value : 0;
  });

  const solution = size > 0 ? solveLinearSystem(matrix, rhs) : [];

  const nodeVoltages: Record<string, number> = { [circuit.groundNode]: 0 };
  nodeList.forEach((node, i) => {
    nodeVoltages[node] = solution[i] ?? 0;
  });

  const componentCurrents: Record<string, number> = {};
  for (const component of circuit.components) {
    if (component.kind === "source") {
      const s = sources.indexOf(component);
      componentCurrents[component.id] = -(solution[nodeList.length + s] ?? 0);
    } else if (isConducting(component, states[component.id], supply)) {
      const va = nodeVoltages[component.nodeA] ?? 0;
      const vb = nodeVoltages[component.nodeB] ?? 0;
      componentCurrents[component.id] = (va - vb) * conductanceOf(component, states[component.id]);
    } else {
      componentCurrents[component.id] = 0;
    }
  }

  return { nodeVoltages, componentCurrents };
}

/** Tension d'un point de test par rapport à la masse. */
export function testPointVoltage(
  circuit: Circuit,
  result: SimulationResult,
  testPointId: string,
): number {
  const tp = circuit.testPoints.find((t) => t.id === testPointId);
  if (!tp) throw new Error(`Point de test inconnu : ${testPointId}`);
  return result.nodeVoltages[tp.node] ?? 0;
}

/**
 * L'appareil fonctionne-t-il ? On simule alimentation branchée et
 * interrupteur en marche, puis on vérifie que chaque LED (ou, à défaut,
 * chaque charge) reçoit un courant suffisant.
 */
export function isDeviceFunctional(
  circuit: Circuit,
  states: ComponentStates,
  minLedCurrent = 0.004,
): boolean {
  const result = simulate(circuit, states, { powerOn: true, switchOn: true });
  // On n'expédie qu'un appareil complet : chaque pièce remplaçable doit être
  // présente, soudée des deux pattes, saine et dans le bon sens.
  const incomplete = circuit.components.some((c) => {
    if (!c.replaceable) return false;
    const s = states[c.id];
    return !s || !s.present || s.faulty || s.reversed || !s.soldered[0] || !s.soldered[1];
  });
  if (incomplete) return false;
  const leds = circuit.components.filter((c) => c.kind === "led");
  if (leds.length > 0) {
    return leds.every((led) => (result.componentCurrents[led.id] ?? 0) >= minLedCurrent);
  }
  const loads = circuit.components.filter((c) => c.kind === "resistor");
  return loads.every((load) => Math.abs(result.componentCurrents[load.id] ?? 0) > 1e-6);
}

/** Courant dans une LED donnée (pour l'éclat visuel), 0 si éteinte. */
export function ledCurrent(
  circuit: Circuit,
  states: ComponentStates,
  supply: SupplyState,
  ledId: string,
): number {
  const result = simulate(circuit, states, supply);
  return Math.max(0, result.componentCurrents[ledId] ?? 0);
}

// ---------------------------------------------------------------------------
// Multimètre
// ---------------------------------------------------------------------------

export function formatVolts(v: number): string {
  const rounded = Math.abs(v) < 0.0005 ? 0 : v;
  return `${rounded.toFixed(3).replace(".", ",")} V`;
}

export function formatOhms(r: number): string {
  if (r < 10) return `${r.toFixed(1).replace(".", ",")} Ω`;
  if (r < 1000) return `${Math.round(r)} Ω`;
  return `${(r / 1000).toFixed(2).replace(".", ",")} kΩ`;
}

/** Mesure de tension entre deux points de test (sonde rouge − sonde noire). */
export function measureVoltage(
  circuit: Circuit,
  states: ComponentStates,
  supply: SupplyState,
  redTestPointId: string,
  blackTestPointId: string,
): Measurement {
  const result = simulate(circuit, states, supply);
  const value =
    testPointVoltage(circuit, result, redTestPointId) -
    testPointVoltage(circuit, result, blackTestPointId);
  return { mode: "voltage", value, unit: "V", beep: false, display: formatVolts(value) };
}

/**
 * Mesure hors circuit d'un composant retiré (ou d'une pièce neuve).
 * - résistance/continuité : fusible sain ≈ 0 Ω + bip, résistance = sa valeur,
 *   composant en panne = OL ; une LED ne se mesure pas en Ω (OL).
 * - diode : LED saine dans le sens direct = tension directe, sinon OL.
 * `redOnAnode` indique si la sonde rouge est sur la patte 0 (anode).
 */
export function measureComponent(
  component: CircuitComponent,
  state: ComponentState,
  mode: "resistance" | "diode",
  redOnAnode = true,
): Measurement {
  const open: Measurement = {
    mode,
    value: null,
    unit: mode === "diode" ? "V" : "Ω",
    beep: false,
    display: "OL",
  };
  if (state.faulty || !state.present) return open;

  if (mode === "diode") {
    if (!redOnAnode) return open;
    if (component.kind === "led") {
      const vf = component.forwardVoltage ?? 2.9;
      return { mode, value: vf, unit: "V", beep: false, display: formatVolts(vf) };
    }
    if (component.kind === "diode") {
      const vf = component.forwardVoltage ?? 0.7;
      return { mode, value: vf, unit: "V", beep: false, display: formatVolts(vf) };
    }
    if (component.kind === "transistor") {
      // Jonction base-émetteur d'un NPN sain : ≈ 0,70 V dans le sens direct.
      return { mode, value: 0.7, unit: "V", beep: false, display: formatVolts(0.7) };
    }
    return open;
  }

  switch (component.kind) {
    case "fuse":
    case "switch": {
      const r = component.value;
      return { mode, value: r, unit: "Ω", beep: r < 50, display: formatOhms(r) };
    }
    case "resistor":
    case "motor":
    case "speaker": {
      // Bobinage de ventilateur / haut-parleur : le multimètre lit la
      // résistance du bobinage (modèle simplifié, sans inductance).
      const r = component.value;
      return { mode, value: r, unit: "Ω", beep: r < 50, display: formatOhms(r) };
    }
    case "capacitor":
      // Sain, un condensateur se charge sous le multimètre puis bloque le
      // continu : l'affichage finit en OL (modèle simplifié, sans capacimètre).
      return open;
    default:
      return open;
  }
}
