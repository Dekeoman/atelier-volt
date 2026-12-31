/**
 * Types du moteur de circuit d'Atelier Volt.
 * TypeScript pur : aucune dépendance à l'interface.
 */

export type ComponentKind =
  | "source"
  | "switch"
  | "fuse"
  | "resistor"
  | "led"
  | "capacitor"
  | "transistor"
  | "oscillator"
  | "diode"
  | "motor"
  | "speaker"
  | "module";

/** Un composant à deux bornes reliant deux nœuds du circuit. */
export interface CircuitComponent {
  /** Identifiant unique dans l'appareil, ex. "F1", "R1", "D1". */
  id: string;
  kind: ComponentKind;
  /** Libellé affiché, ex. "Fusible 500 mA". */
  label: string;
  /** Nœuds reliés par les deux pattes (patte 0 = nodeA, patte 1 = nodeB). */
  nodeA: string;
  nodeB: string;
  /**
   * Valeur selon le type :
   * - source : tension en volts
   * - resistor : résistance en ohms
   * - led : résistance équivalente en ohms au point de fonctionnement
   *         (modèle linéarisé : Vf ≈ R_eq × I_nominal)
   * - fuse / switch fermé : résistance de contact en ohms
   * - capacitor : capacité en µF (modèle DC simplifié : voir `resistance`)
   * - transistor : résistance équivalente en ohms (modèle simplifié, saturé)
   * - oscillator : fréquence du signal généré en Hz (voir `resistance`)
   * - diode : résistance équivalente en ohms (zener simplifiée, comme la LED)
   * - motor : résistance du bobinage en ohms (ventilateur, modèle simplifié :
   *   pas de force contre-électromotrice, juste le bobinage)
   * - speaker : impédance du haut-parleur en ohms (modèle simplifié résistif)
   * - module : résistance équivalente en ohms d'une carte non remplaçable
   *   (carte principale, carte mère, processeur : charge simplifiée)
   */
  value: number;
  /** Le joueur peut-il dessouder et remplacer ce composant ? */
  replaceable: boolean;
  /** Identifiant de la pièce de rechange compatible (voir src/data/parts.ts). */
  partId?: string;
  /** Composant polarisé (LED, diode, condensateur) : la patte 0 est l'anode/+ . */
  polarized?: boolean;
  /** Tension directe nominale d'une LED/diode, pour le test diode (volts). */
  forwardVoltage?: number;
  /**
   * Résistance DC équivalente quand `value` porte une autre grandeur :
   * - capacitor : résistance série équivalente (ESR) en ohms. Modèle
   *   simplifié assumé : un condensateur de liaison/filtrage sain laisse
   *   passer le courant avec sa seule ESR ; sec/grillé, il est ouvert.
   * - oscillator : résistance DC équivalente du module en ohms.
   */
  resistance?: number;
}

export interface TestPoint {
  id: string; // ex. "TP1"
  label: string;
  node: string;
}

export interface Circuit {
  components: CircuitComponent[];
  groundNode: string;
  testPoints: TestPoint[];
}

/** État physique d'un composant sur la carte. */
export interface ComponentState {
  present: boolean;
  /** Panne « circuit ouvert » : le composant ne conduit plus. */
  faulty: boolean;
  /** LED montée à l'envers (anode/cathode inversées) : ne conduit pas. */
  reversed: boolean;
  /** Pattes soudées à la carte [patte0, patte1]. Non soudée = pas de contact. */
  soldered: [boolean, boolean];
}

export type ComponentStates = Record<string, ComponentState>;

/** Conditions d'alimentation pendant une simulation. */
export interface SupplyState {
  /** Alimentation de l'établi branchée (pile/connecteur de l'appareil). */
  powerOn: boolean;
  /** Interrupteur de l'appareil en position marche. */
  switchOn: boolean;
}

export interface SimulationResult {
  /** Tension de chaque nœud par rapport à la masse (volts). */
  nodeVoltages: Record<string, number>;
  /** Courant traversant chaque composant (ampères, sens nodeA → nodeB). */
  componentCurrents: Record<string, number>;
}

export type MultimeterMode = "voltage" | "resistance" | "diode";

export interface Measurement {
  mode: MultimeterMode;
  /** Valeur mesurée, ou null si « OL » (dépassement / circuit ouvert). */
  value: number | null;
  unit: "V" | "Ω";
  /** Bip de continuité (mode résistance, faible valeur). */
  beep: boolean;
  /** Texte formaté pour l'affichage, ex. "4,50 V", "OL", "99 Ω". */
  display: string;
}
