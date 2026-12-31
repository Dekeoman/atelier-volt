import { simulate, testPointVoltage } from "./circuit";
import type { Circuit, ComponentStates, SupplyState } from "./types";

/**
 * Modèle de signal pour l'oscilloscope d'Atelier Volt.
 *
 * Fonction pure et honnête : la forme d'onde affichée dépend de l'état réel
 * du circuit simulé (alimentation, interrupteur, tension DC au point de
 * test, composant fautif désigné par la fiche de l'appareil).
 *
 * - Pas d'alimentation, interrupteur ouvert ou tension DC quasi nulle au
 *   point de test : trace plate (« signal absent »).
 * - Appareil sain : onde nominale (sinus audio de la radio, ondulation
 *   résiduelle du chargeur).
 * - Composant de filtrage fautif/absent (ex. condensateur sec) : ondulation
 *   fortement amplifiée (« signal déformé »), si le DC subsiste.
 */

export interface SignalConfig {
  /** Point de test où le signal est attendu. */
  testPointId: string;
  waveform: "sine" | "ripple";
  frequencyHz: number;
  /** Amplitude crête nominale en volts. */
  amplitude: number;
  /** Amplitude crête quand le composant de filtrage est fautif. */
  degradedAmplitude?: number;
  /** Composant dont la panne déforme le signal (ex. "C1"). */
  degradedWhenFaulty?: string;
  /** Description pédagogique pour la fiche technique. */
  description: string;
}

export type SignalStatus = "absent" | "present" | "degraded" | "dc";

export interface ScopeTrace {
  status: SignalStatus;
  /** Tension continue au point de test (volts). */
  dcOffset: number;
  /** Amplitude crête de l'onde (volts), 0 si absente. */
  amplitude: number;
  frequencyHz: number;
  /** Échantillons (t en secondes depuis le début de la fenêtre, v en volts). */
  points: { t: number; v: number }[];
  /** Résumé lisible pour le journal de mesures. */
  summary: string;
}

const DC_PRESENT_THRESHOLD = 0.5;

export function scopeTrace(
  circuit: Circuit,
  config: SignalConfig | undefined,
  states: ComponentStates,
  supply: SupplyState,
  testPointId: string,
  windowSeconds: number,
  sampleCount = 240,
): ScopeTrace {
  const result = simulate(circuit, states, supply);
  const dc = testPointVoltage(circuit, result, testPointId);
  const powered = supply.powerOn && supply.switchOn;

  let status: SignalStatus;
  let amplitude = 0;
  let frequencyHz = 0;

  if (!config || config.testPointId !== testPointId) {
    // Point de test sans signal attendu : l'oscilloscope montre le continu.
    status = "dc";
  } else if (
    powered &&
    config.degradedWhenFaulty !== undefined &&
    Math.abs(dc) > 0.05 &&
    (() => {
      const filter = states[config.degradedWhenFaulty];
      return !filter || !filter.present || filter.faulty || !filter.soldered[0] || !filter.soldered[1];
    })()
  ) {
    // Filtrage mort : même si le continu s'est effondré sous le seuil,
    // l'ondulation énorme reste visible — c'est elle le symptôme.
    status = "degraded";
    amplitude = config.degradedAmplitude ?? config.amplitude * 8;
    frequencyHz = config.frequencyHz;
  } else if (!powered || Math.abs(dc) < DC_PRESENT_THRESHOLD) {
    status = "absent";
    frequencyHz = config.frequencyHz;
  } else {
    const filter = config.degradedWhenFaulty
      ? states[config.degradedWhenFaulty]
      : undefined;
    const degraded =
      config.degradedWhenFaulty !== undefined &&
      (!filter || !filter.present || filter.faulty || !filter.soldered[0] || !filter.soldered[1]);
    status = degraded ? "degraded" : "present";
    amplitude = degraded ? (config.degradedAmplitude ?? config.amplitude * 8) : config.amplitude;
    frequencyHz = config.frequencyHz;
  }

  const points: { t: number; v: number }[] = [];
  for (let i = 0; i < sampleCount; i++) {
    const t = (i / (sampleCount - 1)) * windowSeconds;
    let v = dc;
    if (amplitude > 0 && config) {
      const phase = 2 * Math.PI * frequencyHz * t;
      v =
        config.waveform === "sine"
          ? dc + amplitude * Math.sin(phase)
          : // Ondulation redressée : bosses positives, jamais sous le continu.
            dc + amplitude * Math.sin(phase) ** 2 - amplitude / 2;
    }
    points.push({ t, v });
  }

  const fmt = (n: number) => n.toFixed(2).replace(".", ",");
  const summary =
    status === "present"
      ? `Signal présent à ${testPointId} : ${config!.waveform === "sine" ? "sinus" : "ondulation"} ${frequencyHz} Hz, amplitude ≈ ${fmt(amplitude)} V autour de ${fmt(dc)} V`
      : status === "degraded"
        ? `Signal déformé à ${testPointId} : ondulation ≈ ${fmt(amplitude)} V (trop forte) autour de ${fmt(dc)} V — filtrage en cause`
        : status === "absent"
          ? `Signal absent à ${testPointId} : trace plate à ${fmt(dc)} V`
          : `Continu à ${testPointId} : trace plate à ${fmt(dc)} V (pas de signal attendu ici)`;

  return { status, dcOffset: dc, amplitude, frequencyHz, points, summary };
}
