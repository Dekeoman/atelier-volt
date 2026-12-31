import type { BenchState } from "./bench";

/**
 * Leçon guidée « Les gestes de l'atelier » (textes originaux).
 * Chaque étape a un prédicat sur l'état de l'établi : l'UI coche et avance
 * automatiquement quand le geste est accompli.
 */

export interface TutorialStep {
  id: string;
  title: string;
  instruction: string;
  done: (bench: BenchState) => boolean;
}

const measured = (bench: BenchState, red: string, black: string) =>
  bench.journal.some((e) => e.mode === "voltage" && e.red === red && e.black === black);

export const TUTORIAL_LESSON_ID = "les-gestes";

export const TUTORIAL_STEPS: TutorialStep[] = [
  {
    id: "devisser",
    title: "Dévisser la coque",
    instruction:
      "Choisis le tournevis (touche 1), puis clique sur les 4 vis de la coque pour les retirer.",
    done: (b) => b.screws.every((s) => !s),
  },
  {
    id: "ouvrir",
    title: "Ouvrir l'appareil",
    instruction: "Choisis la main (touche 2) et clique sur la coque pour la soulever.",
    done: (b) => !b.coverClosed,
  },
  {
    id: "alimenter",
    title: "Mettre sous tension",
    instruction:
      "Branche l'alimentation (bouton en haut de l'établi, ou Espace), puis clique l'interrupteur S1 à la main pour le mettre sur marche. La LED reste éteinte : il y a une panne.",
    done: (b) => b.powerOn && b.switchOn,
  },
  {
    id: "mesurer-source",
    title: "Première mesure",
    instruction:
      "Prends le multimètre (touche M), mode tension. Sonde rouge sur TP1, sonde noire sur TP5 (la masse). Tu dois lire environ 4,5 V : les piles sont bonnes.",
    done: (b) => measured(b, "TP1", "TP5"),
  },
  {
    id: "localiser",
    title: "Suivre la tension",
    instruction:
      "Mesure maintenant TP4 par rapport à TP5. La tension arrive jusqu'à l'anode de la LED… mais elle ne s'allume pas. Le suspect est D1, la LED elle-même.",
    done: (b) => measured(b, "TP4", "TP5"),
  },
  {
    id: "couper",
    title: "Couper l'alimentation",
    instruction: "Avant de souder, on coupe toujours l'alimentation (Espace).",
    done: (b) => !b.powerOn,
  },
  {
    id: "fondre",
    title: "Faire fondre les soudures",
    instruction:
      "Prends le fer à souder (touche 3) et maintiens le clic sur chaque patte de D1 jusqu'à ce que la soudure fonde.",
    done: (b) =>
      (b.melted["D1"]?.[0] || !b.components["D1"]?.soldered[0]) &&
      (b.melted["D1"]?.[1] || !b.components["D1"]?.soldered[1]) &&
      b.components["D1"]?.present === true,
  },
  {
    id: "aspirer",
    title: "Aspirer la soudure",
    instruction:
      "Avec la pompe à dessouder (touche 4), clique sur chaque patte fondue de D1 pour aspirer l'étain.",
    done: (b) =>
      b.components["D1"]?.present === true &&
      !b.components["D1"]?.soldered[0] &&
      !b.components["D1"]?.soldered[1],
  },
  {
    id: "retirer",
    title: "Retirer la LED",
    instruction: "À la main (touche 2), clique sur D1 pour le retirer et le poser dans le bac.",
    done: (b) => b.components["D1"]?.present === false,
  },
  {
    id: "tester",
    title: "Tester hors circuit",
    instruction:
      "Multimètre en mode diode : clique sur la LED retirée, dans le bac à droite. « OL » confirme qu'elle est grillée (circuit ouvert).",
    done: (b) =>
      b.journal.some((e) => e.mode === "diode" && e.targetComponentId === "D1"),
  },
  {
    id: "poser",
    title: "Poser la LED neuve",
    instruction:
      "Dans l'inventaire à droite, choisis la LED blanche, vérifie le sens (anode + vers le haut, côté R1), puis clique sur l'emplacement D1 vide.",
    done: (b) =>
      b.components["D1"]?.present === true && b.components["D1"]?.faulty === false,
  },
  {
    id: "souder",
    title: "Souder",
    instruction: "Avec le fer (touche 3), maintiens le clic sur chaque patte de la nouvelle LED.",
    done: (b) =>
      b.components["D1"]?.present === true &&
      b.components["D1"]?.soldered[0] === true &&
      b.components["D1"]?.soldered[1] === true &&
      b.components["D1"]?.faulty === false,
  },
  {
    id: "verifier",
    title: "Vérifier",
    instruction:
      "Rebranche l'alimentation et mets S1 sur marche : la LED doit s'allumer. Si elle reste éteinte, elle est peut-être à l'envers !",
    done: (b) => b.powerOn && b.switchOn && b.components["D1"]?.reversed === false,
  },
  {
    id: "refermer",
    title: "Refermer",
    instruction:
      "Coupe l'alimentation, remets la coque à la main, puis revisse les 4 vis au tournevis.",
    done: (b) => !b.powerOn && b.coverClosed && b.screws.every(Boolean),
  },
  {
    id: "expedier",
    title: "Expédier",
    instruction: "Clique sur « Expédier » : réparation terminée, bravo !",
    done: (b) => b.shipped,
  },
];

/** Index de l'étape courante : première étape non accomplie. */
export function currentStepIndex(
  bench: BenchState,
  fromIndex: number,
  steps: TutorialStep[] = TUTORIAL_STEPS,
): number {
  let index = fromIndex;
  while (index < steps.length && steps[index].done(bench)) {
    index += 1;
  }
  return index;
}

// ---------------------------------------------------------------------------
// Chapitre 2 — Signaux et oscilloscope (radio « Ondine », transistor grillé)
// ---------------------------------------------------------------------------

export const LESSON2_ID = "signaux-oscilloscope";

const scopeSeen = (bench: BenchState, status?: string) =>
  bench.journal.some(
    (e) => e.mode === "scope" && (status === undefined || e.text.includes(status)),
  );

export const LESSON2_STEPS: TutorialStep[] = [
  {
    id: "devisser",
    title: "Dévisser la coque",
    instruction: "Tournevis (touche 1) : retire les 4 vis de la radio.",
    done: (b) => b.screws.every((s) => !s),
  },
  {
    id: "ouvrir",
    title: "Ouvrir l'appareil",
    instruction: "Main (touche 2) : soulève la coque. Tu vois un transistor Q1 et un module oscillateur OSC.",
    done: (b) => !b.coverClosed,
  },
  {
    id: "alimenter",
    title: "Mettre sous tension",
    instruction: "Branche l'alimentation (Espace), puis S1 sur marche à la main. Le voyant rouge reste éteint.",
    done: (b) => b.powerOn && b.switchOn,
  },
  {
    id: "mesurer-amont",
    title: "Le continu arrive",
    instruction:
      "Multimètre (M), tension : TP4 par rapport à TP7 (masse). Tu dois lire ≈ 6 V : le courant arrive jusqu'au transistor.",
    done: (b) => measured(b, "TP4", "TP7"),
  },
  {
    id: "oscilloscope-plat",
    title: "L'oscilloscope voit le silence",
    instruction:
      "Prends l'oscilloscope (touche O) et clique sur TP6, le point « Signal audio ». La fiche technique promet un sinus de 1 000 Hz : tu verras une trace plate. Enregistre l'observation dans le journal.",
    done: (b) => scopeSeen(b, "absent"),
  },
  {
    id: "deduire",
    title: "Raisonner",
    instruction:
      "Continu présent avant Q1, signal absent après : le transistor ne laisse plus passer le courant. Coupe l'alimentation (Espace) avant de dessouder.",
    done: (b) => !b.powerOn,
  },
  {
    id: "fondre",
    title: "Faire fondre les soudures de Q1",
    instruction: "Fer à souder (touche 3) : maintiens le clic sur chaque patte de Q1.",
    done: (b) =>
      (b.melted["Q1"]?.[0] || !b.components["Q1"]?.soldered[0]) &&
      (b.melted["Q1"]?.[1] || !b.components["Q1"]?.soldered[1]) &&
      b.components["Q1"]?.present === true,
  },
  {
    id: "aspirer",
    title: "Aspirer la soudure",
    instruction: "Pompe (touche 4) : clique sur chaque patte fondue de Q1.",
    done: (b) =>
      b.components["Q1"]?.present === true &&
      !b.components["Q1"]?.soldered[0] &&
      !b.components["Q1"]?.soldered[1],
  },
  {
    id: "retirer",
    title: "Retirer le transistor",
    instruction: "Main (touche 2) : clique Q1 pour le poser dans le bac.",
    done: (b) => b.components["Q1"]?.present === false,
  },
  {
    id: "tester",
    title: "Tester la jonction",
    instruction:
      "Multimètre en mode diode : clique le transistor retiré dans le bac. Un NPN sain affiche ≈ 0,70 V ; « OL » confirme qu'il est grillé.",
    done: (b) => b.journal.some((e) => e.mode === "diode" && e.targetComponentId === "Q1"),
  },
  {
    id: "poser",
    title: "Poser le transistor neuf",
    instruction:
      "Dans l'inventaire, choisis le transistor NPN (offert par l'école si besoin), vérifie le sens, puis clique l'emplacement Q1 vide.",
    done: (b) => b.components["Q1"]?.present === true && b.components["Q1"]?.faulty === false,
  },
  {
    id: "souder",
    title: "Souder",
    instruction: "Fer (touche 3) : maintiens le clic sur chaque patte du nouveau Q1.",
    done: (b) =>
      b.components["Q1"]?.present === true &&
      b.components["Q1"]?.soldered[0] === true &&
      b.components["Q1"]?.soldered[1] === true &&
      b.components["Q1"]?.faulty === false,
  },
  {
    id: "verifier-signal",
    title: "Le signal revient",
    instruction:
      "Rebranche l'alimentation, S1 sur marche, puis oscilloscope (O) sur TP6 : le sinus de 1 000 Hz doit danser à l'écran. Enregistre-le dans le journal.",
    done: (b) => scopeSeen(b, "présent"),
  },
  {
    id: "refermer",
    title: "Refermer",
    instruction: "Coupe l'alimentation, remets la coque, revisse les 4 vis.",
    done: (b) => !b.powerOn && b.coverClosed && b.screws.every(Boolean),
  },
  {
    id: "expedier",
    title: "Expédier",
    instruction: "Clique « Expédier » : la radio rechante, bravo !",
    done: (b) => b.shipped,
  },
];

export interface Lesson {
  id: string;
  chapter: string;
  title: string;
  description: string;
  deviceId: string;
  faultComponentId: string;
  /** Pièce offerte si le stock est vide. */
  grantPartId: string;
  rewardMoney: number;
  rewardReputation: number;
  steps: TutorialStep[];
}

export const LESSONS: Lesson[] = [
  {
    id: TUTORIAL_LESSON_ID,
    chapter: "Chapitre 1",
    title: "Les gestes de l'atelier",
    description:
      "Une lampe de poche qui ne s'allume plus. Tu vas ouvrir, mesurer aux points de test, identifier la LED grillée, la dessouder, tester, remplacer et vérifier — guidé pas à pas.",
    deviceId: "lampe-poche",
    faultComponentId: "D1",
    grantPartId: "led-blanche",
    rewardMoney: 10,
    rewardReputation: 2,
    steps: TUTORIAL_STEPS,
  },
  {
    id: LESSON2_ID,
    chapter: "Chapitre 2",
    title: "Signaux et oscilloscope",
    description:
      "Une radio muette : le multimètre voit le continu arriver, mais seul l'oscilloscope révèle le signal absent. Tu vas traquer un transistor grillé et faire revenir le sinus de 1 000 Hz.",
    deviceId: "radio",
    faultComponentId: "Q1",
    grantPartId: "transistor-npn",
    rewardMoney: 15,
    rewardReputation: 3,
    steps: LESSON2_STEPS,
  },
];

export function lessonById(id: string | undefined): Lesson {
  return LESSONS.find((l) => l.id === id) ?? LESSONS[0];
}
