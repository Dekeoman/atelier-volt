import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { deviceById } from "../data/devices";
import { PARTS, partById } from "../data/parts";
import { ironHoldMs } from "../data/upgrades";
import {
  ledCurrent,
  measureComponent,
  measureVoltage,
} from "../engine/circuit";
import { scopeTrace } from "../engine/signal";
import type { MultimeterMode } from "../engine/types";
import {
  addJournalEntry,
  checkShip,
  flipComponent,
  meltLeg,
  placePart,
  pumpLeg,
  removeComponent,
  setPower,
  solderLeg,
  toggleCover,
  toggleScrew,
  toggleSwitch,
  type BenchState,
} from "../game/bench";
import { playSound } from "../game/sound";
import { consumePart, type GameState } from "../game/state";
import { currentStepIndex, lessonById } from "../game/tutorial";

type Tool = "screwdriver" | "hand" | "iron" | "pump" | "multimeter" | "oscilloscope";

const TOOLS: { id: Tool; label: string; icon: string; shortcut: string }[] = [
  { id: "screwdriver", label: "Tournevis", icon: "🪛", shortcut: "1" },
  { id: "hand", label: "Main", icon: "✋", shortcut: "2" },
  { id: "iron", label: "Fer à souder", icon: "🔥", shortcut: "3" },
  { id: "pump", label: "Pompe", icon: "💨", shortcut: "4" },
  { id: "multimeter", label: "Multimètre", icon: "📟", shortcut: "M" },
  { id: "oscilloscope", label: "Oscilloscope", icon: "〰️", shortcut: "O" },
];

const SCREW_POSITIONS = [
  { x: 90, y: 70 },
  { x: 670, y: 70 },
  { x: 90, y: 390 },
  { x: 670, y: 390 },
];

interface BenchProps {
  bench: BenchState;
  setBench: (bench: BenchState) => void;
  game: GameState;
  setGame: (game: GameState) => void;
  onShipped: () => void;
  onShipFailed?: () => void;
  onExit: () => void;
}

export default function Bench({ bench, setBench, game, setGame, onShipped, onShipFailed, onExit }: BenchProps) {
  const device = deviceById(bench.deviceId);
  const [tool, setTool] = useState<Tool>("screwdriver");
  const [meterMode, setMeterMode] = useState<MultimeterMode>("voltage");
  const [activeProbe, setActiveProbe] = useState<"red" | "black">("red");
  const [probes, setProbes] = useState<{ red: string | null; black: string | null }>({
    red: null,
    black: null,
  });
  const [diodeRedOnAnode, setDiodeRedOnAnode] = useState(true);
  const [selectedPart, setSelectedPart] = useState<string | null>(null);
  const [placeReversed, setPlaceReversed] = useState(false);
  const [showDatasheet, setShowDatasheet] = useState(false);
  const [hold, setHold] = useState<{ componentId: string; leg: 0 | 1; progress: number } | null>(null);
  const [stepIndex, setStepIndex] = useState(0);
  const [scopePoint, setScopePoint] = useState<string | null>(null);
  const [scopeTimebase, setScopeTimebase] = useState(0); // 0 = auto (ms/div)
  const [scopeVolts, setScopeVolts] = useState(0); // 0 = auto (V/div)
  const scopeCanvas = useRef<HTMLCanvasElement | null>(null);
  const holdTimer = useRef<number | null>(null);
  const sound = game.settings.sound;

  const supply = { powerOn: bench.powerOn, switchOn: bench.switchOn };
  const glow = ledCurrent(device.circuit, bench.components, supply, "D1");
  const isLesson = bench.kind === "lesson";
  const lesson = lessonById(bench.lessonId);

  useEffect(() => {
    if (isLesson) setStepIndex((i) => currentStepIndex(bench, i, lesson.steps));
  }, [bench, isLesson, lesson.steps]);

  const update = useCallback(
    (next: BenchState) => setBench(next),
    [setBench],
  );

  const say = useCallback(
    (message: string) => setBench({ ...bench, message }),
    [bench, setBench],
  );

  // --- Multimètre -----------------------------------------------------------
  const clickTestPoint = (testPointId: string) => {
    if (tool === "oscilloscope") {
      setScopePoint(testPointId);
      playSound("click", sound);
      say(`Sonde de l'oscilloscope sur ${testPointId}. Regarde la trace sous l'établi.`);
      return;
    }
    if (tool !== "multimeter") {
      say("Prends le multimètre (touche M) ou l'oscilloscope (touche O) pour mesurer aux points de test.");
      return;
    }
    if (meterMode !== "voltage") {
      say("En mode Ω / diode, teste le composant retiré dans le bac, hors circuit.");
      return;
    }
    const next = { ...probes, [activeProbe]: testPointId };
    setProbes(next);
    playSound("click", sound);
    if (next.red && next.black) {
      const measurement = measureVoltage(
        device.circuit,
        bench.components,
        supply,
        next.red,
        next.black,
      );
      const expected = game.upgrades.includes("multimetre-pro")
        ? device.datasheet.expected.find((row) => row.testPoint === next.red)
        : undefined;
      const blackIsGround =
        device.circuit.testPoints.find((tp) => tp.id === next.black)?.node ===
        device.circuit.groundNode;
      update(
        addJournalEntry(bench, {
          text: `Tension ${next.red} − ${next.black} : ${measurement.display}${expected && blackIsGround ? ` (fiche : ${expected.range})` : ""}`,
          display: measurement.display,
          mode: "voltage",
          red: next.red,
          black: next.black,
          value: measurement.value,
        }),
      );
    } else {
      setActiveProbe(activeProbe === "red" ? "black" : "red");
      say(
        activeProbe === "red"
          ? `Sonde rouge sur ${testPointId}. Place maintenant la sonde noire (souvent TP5, la masse).`
          : `Sonde noire sur ${testPointId}. Place maintenant la sonde rouge.`,
      );
    }
  };

  const testRemovedPart = (componentId: string, faulty: boolean) => {
    if (tool !== "multimeter") {
      say("Prends le multimètre (touche M) pour tester la pièce retirée.");
      return;
    }
    if (meterMode === "voltage") {
      say("Hors circuit, on teste en mode Ω (continuité) ou diode.");
      return;
    }
    const component = device.circuit.components.find((c) => c.id === componentId);
    if (!component) return;
    const measurement = measureComponent(
      component,
      { present: true, faulty, reversed: false, soldered: [false, false] },
      meterMode,
      diodeRedOnAnode,
    );
    if (measurement.beep) playSound("beep", sound);
    update(
      addJournalEntry(bench, {
        text: `${meterMode === "diode" ? "Test diode" : "Résistance"} ${componentId} : ${measurement.display}${measurement.beep ? " (bip de continuité)" : ""}`,
        display: measurement.display,
        mode: meterMode,
        targetComponentId: componentId,
        value: measurement.value,
      }),
    );
  };

  // --- Fer à souder : maintien ---------------------------------------------
  const startHold = (componentId: string, leg: 0 | 1) => {
    if (tool !== "iron") return;
    const state = bench.components[componentId];
    if (!state?.present) return;
    const startedAt = Date.now();
    const tick = () => {
      const progress = Math.min(1, (Date.now() - startedAt) / ironHoldMs(game.upgrades));
      setHold({ componentId, leg, progress });
      if (progress >= 1) {
        stopHold();
        playSound("solder", sound);
        update(
          state.soldered[leg]
            ? meltLeg(bench, componentId, leg)
            : solderLeg(bench, componentId, leg),
        );
      }
    };
    holdTimer.current = window.setInterval(tick, 40);
    tick();
  };

  const stopHold = () => {
    if (holdTimer.current !== null) window.clearInterval(holdTimer.current);
    holdTimer.current = null;
    setHold(null);
  };

  useEffect(() => stopHold, []);

  // --- Clics sur les composants --------------------------------------------
  const clickLeg = (componentId: string, leg: 0 | 1) => {
    if (tool === "pump") {
      playSound("click", sound);
      update(pumpLeg(bench, componentId, leg));
    } else if (tool === "iron") {
      say("Maintiens le clic sur la patte pour faire fondre ou souder.");
    }
  };

  const clickComponent = (componentId: string) => {
    const component = device.circuit.components.find((c) => c.id === componentId);
    if (!component) return;
    if (component.kind === "switch") {
      if (tool === "hand") update(toggleSwitch(bench));
      else say("Utilise la main (touche 2) pour actionner l'interrupteur S1.");
      return;
    }
    if (!component.replaceable) return;
    const state = bench.components[componentId];
    if (!state.present) {
      // Emplacement vide : poser la pièce sélectionnée.
      if (!selectedPart) {
        say(`Emplacement ${componentId} vide : choisis une pièce dans l'inventaire à droite.`);
        return;
      }
      if (component.partId !== selectedPart) {
        playSound("error", sound);
        say(`Cette pièce ne va pas en ${componentId} : il faut « ${partById(component.partId!).name} ».`);
        return;
      }
      if ((game.inventory[selectedPart] ?? 0) <= 0) {
        say("Tu n'as plus cette pièce en stock. Passe à la boutique.");
        return;
      }
      setGame(consumePart(game, selectedPart));
      setSelectedPart(null);
      playSound("click", sound);
      update(placePart(bench, componentId, component.polarized ? placeReversed : false));
      return;
    }
    if (tool === "hand") {
      update(removeComponent(bench, componentId));
    } else if (tool === "multimeter") {
      say("Pour tester un composant, retire-le d'abord de la carte (hors circuit).");
    }
  };

  const clickScrew = (index: number) => {
    if (tool !== "screwdriver") {
      say("Prends le tournevis (touche 1) pour les vis.");
      return;
    }
    playSound("click", sound);
    update(toggleScrew(bench, index));
  };

  const clickCover = () => {
    if (tool !== "hand") {
      say("Utilise la main (touche 2) pour soulever ou remettre la coque.");
      return;
    }
    update(toggleCover(bench));
  };

  const ship = () => {
    const check = checkShip(bench);
    if (!check.ok) {
      playSound("error", sound);
      onShipFailed?.();
      say(check.reason);
      return;
    }
    playSound("success", sound);
    update({ ...bench, shipped: true, message: check.reason });
    onShipped();
  };

  // --- Raccourcis clavier ----------------------------------------------------
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.repeat) return;
      switch (event.key.toLowerCase()) {
        case "1": setTool("screwdriver"); break;
        case "2": setTool("hand"); break;
        case "3": setTool("iron"); break;
        case "4": setTool("pump"); break;
        case "m": setTool("multimeter"); break;
        case "o": setTool("oscilloscope"); break;
        case "f": setShowDatasheet((v) => !v); break;
        case " ":
          event.preventDefault();
          update(setPower(bench, !bench.powerOn));
          break;
        case "escape": setShowDatasheet(false); break;
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [bench, update]);

  const traces = useMemo(() => {
    if (device.wires) return device.wires;
    const l = device.layout;
    const ids = device.circuit.components.map((c) => c.id);
    const chain = ids
      .filter((id) => device.circuit.components.find((c) => c.id === id)?.kind !== "source")
      .map((id) => l[id]);
    const source = l[ids[0]];
    const led = chain[chain.length - 1];
    const top = [
      `${source.legs[0].x},${source.legs[0].y}`,
      `${source.legs[0].x},150`,
      ...chain.slice(0, -1).flatMap((c) => [`${c.legs[0].x},150`, `${c.legs[1].x},150`]),
      `${led.legs[0].x},150`,
      `${led.legs[0].x},${led.legs[0].y}`,
    ].join(" ");
    const ground = `${led.legs[1].x},${led.legs[1].y} ${led.legs[1].x},330 ${source.legs[1].x},330 ${source.legs[1].x},${source.legs[1].y}`;
    return [
      { points: top, ground: false },
      { points: ground, ground: true },
    ];
  }, [device]);

  const renderComponent = (componentId: string) => {
    const component = device.circuit.components.find((c) => c.id === componentId)!;
    const layout = device.layout[componentId];
    const state = bench.components[componentId];
    const { x, y } = layout;

    if (!state.present) {
      return (
        <g key={componentId} className="slot-empty" onClick={() => clickComponent(componentId)}>
          <rect
            x={layout.vertical ? x - 30 : x - 42}
            y={layout.vertical ? y - 42 : y - 30}
            width={layout.vertical ? 60 : 84}
            height={layout.vertical ? 84 : 60}
            rx={10}
          />
          <text x={x} y={y - 4} className="slot-label">{componentId}</text>
          <text x={x} y={y + 16} className="slot-hint">emplacement vide</text>
        </g>
      );
    }

    let body: React.ReactNode = null;
    switch (component.kind) {
      case "source":
        body = (
          <>
            <rect x={x - 34} y={y - 52} width={68} height={104} rx={10} className="battery" />
            <text x={x} y={y - 8} className="comp-symbol">⚡</text>
            <text x={x} y={y + 22} className="comp-value">{component.value.toFixed(1).replace(".", ",")} V</text>
          </>
        );
        break;
      case "switch":
        body = (
          <>
            <rect x={x - 38} y={y - 24} width={76} height={48} rx={10} className="switch-body" />
            <line
              x1={x - 22} y1={y + 8}
              x2={x + 22} y2={bench.switchOn ? y + 8 : y - 12}
              className="switch-lever"
            />
            <text x={x} y={y + 19} className="comp-value switch-state">{bench.switchOn ? "marche" : "arrêt"}</text>
          </>
        );
        break;
      case "fuse":
        body = (
          <>
            <rect x={x - 36} y={y - 14} width={72} height={28} rx={14} className="fuse-body" />
            <line x1={x - 24} y1={y} x2={x + 24} y2={y} className="fuse-wire" />
          </>
        );
        break;
      case "resistor":
        body = (
          <>
            <rect x={x - 36} y={y - 15} width={72} height={30} rx={15} className="resistor-body" />
            <rect x={x - 18} y={y - 15} width={7} height={30} className="band band-a" />
            <rect x={x - 4} y={y - 15} width={7} height={30} className="band band-b" />
            <rect x={x + 10} y={y - 15} width={7} height={30} className="band band-c" />
          </>
        );
        break;
      case "capacitor":
        body = (
          <>
            <rect x={x - 24} y={y - 30} width={48} height={60} rx={10} className="capacitor-body" />
            <rect x={x - 24} y={y - 30} width={48} height={12} rx={6} className="capacitor-top" />
            <text x={x} y={y + 8} className="comp-symbol">{state.reversed ? "−" : "+"}</text>
            {!layout.hideValue && <text x={x} y={y + 52} className="comp-value">{component.value} µF</text>}
          </>
        );
        break;
      case "transistor":
        body = (
          <>
            <circle cx={x} cy={y} r={28} className="transistor-body" />
            <line x1={x} y1={y - 16} x2={x} y2={y + 16} className="transistor-bar" />
            <line x1={x} y1={y - 8} x2={x + 16} y2={y - 18} className="transistor-leg" />
            <line x1={x} y1={y + 8} x2={x + 16} y2={y + 18} className="transistor-leg" />
            <text x={x - 13} y={y + 5} className="comp-value">B</text>
          </>
        );
        break;
      case "oscillator":
        body = (
          <>
            <rect x={x - 34} y={y - 26} width={68} height={52} rx={10} className="oscillator-body" />
            <polyline
              points={`${x - 22},${y + 6} ${x - 12},${y - 10} ${x - 2},${y + 6} ${x + 8},${y - 10} ${x + 18},${y + 6}`}
              className="oscillator-wave"
            />
            {!layout.vertical && <text x={x} y={y + 44} className="comp-value">{component.value} Hz</text>}
          </>
        );
        break;
      case "diode":
        body = (
          <>
            <polygon points={`${x - 20},${y - 18} ${x - 20},${y + 18} ${x + 14},${y}`} className="diode-body" />
            <line x1={x + 16} y1={y - 20} x2={x + 16} y2={y + 20} className="diode-bar" />
            {!layout.vertical && <text x={x} y={y + 44} className="comp-value">{state.reversed ? "anode →" : "← anode"}</text>}
          </>
        );
        break;
      case "motor":
        body = (
          <>
            <circle cx={x} cy={y} r={34} className="motor-body" />
            {[0, 72, 144, 216, 288].map((angle) => (
              <ellipse
                key={angle}
                cx={x} cy={y - 17} rx={8} ry={16}
                className="motor-blade"
                transform={`rotate(${angle} ${x} ${y})`}
              />
            ))}
            <circle cx={x} cy={y} r={7} className="motor-hub" />
          </>
        );
        break;
      case "speaker":
        body = (
          <>
            <polygon
              points={`${x - 30},${y - 12} ${x - 8},${y - 12} ${x + 22},${y - 30} ${x + 22},${y + 30} ${x - 8},${y + 12} ${x - 30},${y + 12}`}
              className="speaker-body"
            />
            <path d={`M ${x + 30} ${y - 14} Q ${x + 42} ${y} ${x + 30} ${y + 14}`} className="speaker-wave" />
          </>
        );
        break;
      case "module":
        body = (
          <>
            <rect x={x - 36} y={y - 26} width={72} height={52} rx={8} className="module-body" />
            {[-24, -8, 8, 24].map((dx) => (
              <line key={dx} x1={x + dx} y1={y - 26} x2={x + dx} y2={y - 34} className="module-pin" />
            ))}
            {[-24, -8, 8, 24].map((dx) => (
              <line key={dx} x1={x + dx} y1={y + 26} x2={x + dx} y2={y + 34} className="module-pin" />
            ))}
            <text x={x} y={y + 6} className="module-chip">▦</text>
          </>
        );
        break;
      case "led": {
        const lit = glow > 0.004;
        body = (
          <>
            {lit && <circle cx={x} cy={y} r={52} className="led-halo" />}
            <circle cx={x} cy={y} r={30} className={lit ? "led-body lit" : "led-body"} />
            <text x={x} y={y + 7} className="comp-symbol">{state.reversed ? "−" : "+"}</text>
            {!layout.vertical && (
              <text x={x > 620 ? x - 48 : x + 40} y={y - 34} className="comp-value">{state.reversed ? "anode ↓" : "anode ↑"}</text>
            )}
          </>
        );
        break;
      }
    }

    return (
      <g key={componentId}>
        <g className="component" onClick={() => clickComponent(componentId)}>
          {layout.vertical ? (
            <g transform={`rotate(90 ${x} ${y})`}>{body}</g>
          ) : (
            body
          )}
          <text x={x + (layout.labelDx ?? 0)} y={y + (layout.labelDy ?? -62)} textAnchor={layout.labelAnchorEnd ? "end" : undefined} className="comp-label">{componentId}</text>
          {!layout.hideName && (
            <text x={x + (layout.nameDx ?? 0)} y={y + (layout.nameDy ?? 78)} textAnchor={layout.labelAnchorEnd ? "end" : undefined} className="comp-name">{component.label}</text>
          )}
        </g>
        {component.replaceable &&
          layout.legs.map((leg, legIndex) => {
            const soldered = state.soldered[legIndex];
            const melted = bench.melted[componentId]?.[legIndex];
            const holding =
              hold?.componentId === componentId && hold.leg === legIndex ? hold.progress : 0;
            return (
              <g key={legIndex}>
                <circle
                  cx={leg.x} cy={leg.y} r={13}
                  className={`leg ${soldered ? "soldered" : "free"} ${melted ? "melted" : ""}`}
                  onClick={() => clickLeg(componentId, legIndex as 0 | 1)}
                  onPointerDown={() => startHold(componentId, legIndex as 0 | 1)}
                  onPointerUp={stopHold}
                  onPointerLeave={stopHold}
                />
                {holding > 0 && (
                  <circle
                    cx={leg.x} cy={leg.y} r={18} className="hold-ring"
                    strokeDasharray={`${holding * 113} 113`}
                  />
                )}
              </g>
            );
          })}
      </g>
    );
  };


  // --- Oscilloscope ---------------------------------------------------------
  const scopeWindowSeconds = (() => {
    if (scopeTimebase > 0) return (scopeTimebase * 10) / 1000;
    const freq = device.signal?.frequencyHz ?? 0;
    return freq > 0 ? 3 / freq : 0.01;
  })();
  const trace = scopePoint
    ? scopeTrace(device.circuit, device.signal, bench.components, supply, scopePoint, scopeWindowSeconds)
    : null;
  const scopeVoltsPerDiv =
    scopeVolts > 0
      ? scopeVolts
      : Math.max(0.5, Math.ceil(((Math.abs(trace?.dcOffset ?? 0) + (trace?.amplitude ?? 0)) / 3.5) * 2) / 2);

  useEffect(() => {
    if (tool !== "oscilloscope" || !trace) return;
    const canvas = scopeCanvas.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let raf = 0;
    const draw = (now: number) => {
      const w = canvas.width;
      const h = canvas.height;
      ctx.fillStyle = "#0a1f14";
      ctx.fillRect(0, 0, w, h);
      // Graticule 10 × 8 divisions.
      ctx.strokeStyle = "rgba(74, 222, 128, 0.25)";
      ctx.lineWidth = 1;
      for (let i = 1; i < 10; i++) {
        ctx.beginPath(); ctx.moveTo((w / 10) * i, 0); ctx.lineTo((w / 10) * i, h); ctx.stroke();
      }
      for (let i = 1; i < 8; i++) {
        ctx.beginPath(); ctx.moveTo(0, (h / 8) * i); ctx.lineTo(w, (h / 8) * i); ctx.stroke();
      }
      // Trace : défilement léger sauf en qualité rapide.
      const shift = game.settings.quality === "rapide" ? 0 : (now / 900) % 1;
      ctx.strokeStyle = trace.status === "degraded" ? "#fbbf24" : "#4ade80";
      ctx.lineWidth = 2.5;
      ctx.shadowColor = ctx.strokeStyle;
      ctx.shadowBlur = 6;
      ctx.beginPath();
      trace.points.forEach((point, i) => {
        const x = (((i / (trace.points.length - 1)) + shift) % 1) * w;
        const y = h / 2 - (point.v / scopeVoltsPerDiv) * (h / 8);
        if (i === 0 || x < 2) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();
      ctx.shadowBlur = 0;
      if (game.settings.quality !== "rapide") raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tool, scopePoint, bench, scopeTimebase, scopeVolts, game.settings.quality]);

  const recordScope = () => {
    if (!trace || !scopePoint) return;
    playSound("click", sound);
    update(
      addJournalEntry(bench, {
        text: `Oscilloscope ${scopePoint} : ${trace.summary.split(" : ")[1] ?? trace.summary}`,
        display: trace.status,
        mode: "scope",
        red: scopePoint,
        value: trace.amplitude,
      }),
    );
  };

  const currentStep = isLesson ? lesson.steps[stepIndex] : undefined;

  return (
    <div className="bench-layout">
      {isLesson && (
        <aside className="panel guide">
          <h2>{lesson.chapter} — {lesson.title}</h2>
          <ol>
            {lesson.steps.map((step, i) => (
              <li key={step.id} className={i < stepIndex ? "done" : i === stepIndex ? "current" : ""}>
                <span className="step-check">{i < stepIndex ? "✓" : i + 1}</span>
                <div>
                  <strong>{step.title}</strong>
                  {i === stepIndex && <p>{step.instruction}</p>}
                </div>
              </li>
            ))}
          </ol>
        </aside>
      )}

      <section className="bench-main">
        <header className="bench-header panel">
          <div>
            <h1>{device.name}</h1>
            <p className="muted">
              {isLesson
                ? "Leçon guidée"
                : `${bench.mission?.clientAvatar ?? "🧑"} ${bench.mission?.clientName}${bench.mission?.clientJob ? ` (${bench.mission.clientJob})` : ""} — « ${bench.mission?.symptom} » (${bench.mission?.price} €)`}
            </p>
          </div>
          <div className="bench-actions">
            <button
              className={bench.powerOn ? "btn power on" : "btn power"}
              onClick={() => update(setPower(bench, !bench.powerOn))}
              title="Espace"
            >
              ⏻ Alimentation {bench.powerOn ? "branchée" : "coupée"}
            </button>
            <button className="btn" onClick={() => setShowDatasheet((v) => !v)} title="F">
              📄 Fiche technique
            </button>
            <button className="btn primary" onClick={ship} disabled={bench.shipped}>
              📦 Expédier
            </button>
            <button className="btn ghost" onClick={onExit}>
              Quitter l'établi
            </button>
          </div>
        </header>

        <div className="board-wrap panel">
          <svg viewBox="0 0 760 460" className="board" role="img" aria-label={`Circuit de ${device.name}`}>
            <rect x={30} y={40} width={700} height={380} rx={24} className="pcb" />
            {device.stages?.map((stage) => (
              <g key={stage.label} className="stage-zone">
                <rect x={stage.x} y={stage.y} width={stage.w} height={stage.h} rx={14} />
                <text x={stage.x + stage.w / 2} y={stage.y + stage.h - 8} textAnchor="middle">{stage.label}</text>
              </g>
            ))}
            {traces.map((wire, i) => (
              <polyline
                key={i}
                points={wire.points}
                className={wire.ground ? "trace ground" : "trace"}
              />
            ))}
            {device.circuit.components.map((c) => renderComponent(c.id))}
            {device.circuit.testPoints.map((tp) => {
              const pos = device.testPointLayout[tp.id];
              const probe = probes.red === tp.id ? "red" : probes.black === tp.id ? "black" : null;
              return (
                <g key={tp.id} className="test-point" onClick={() => clickTestPoint(tp.id)}>
                  <circle cx={pos.x} cy={pos.y} r={15} className={`tp ${probe ?? ""}`} />
                  <text x={pos.x} y={pos.y + 4} className="tp-label">{tp.id}</text>
                </g>
              );
            })}
            {bench.coverClosed && (
              <g className="cover" onClick={clickCover}>
                <rect x={30} y={40} width={700} height={380} rx={24} fill={device.shellColor} className="cover-body" />
                {device.coverArt === "tv" && (
                  <g className="cover-art">
                    <rect x={180} y={80} width={400} height={220} rx={14} />
                    <line x1={380} y1={300} x2={380} y2={336} />
                    <line x1={310} y1={340} x2={450} y2={340} />
                  </g>
                )}
                {device.coverArt === "pc" && (
                  <g className="cover-art">
                    <rect x={290} y={66} width={180} height={300} rx={16} />
                    <circle cx={380} cy={150} r={44} />
                    <circle cx={380} cy={150} r={10} />
                    <line x1={320} y1={252} x2={440} y2={252} />
                    <line x1={320} y1={282} x2={440} y2={282} />
                    <circle cx={380} cy={326} r={9} />
                  </g>
                )}
                {device.coverArt === "console" && (
                  <g className="cover-art">
                    <rect x={170} y={130} width={420} height={150} rx={70} />
                    <line x1={245} y1={205} x2={305} y2={205} />
                    <line x1={275} y1={175} x2={275} y2={235} />
                    <circle cx={490} cy={185} r={17} />
                    <circle cx={535} cy={222} r={17} />
                    <circle cx={380} cy={205} r={10} />
                  </g>
                )}
                {device.coverArt === "printer" && (
                  <g className="cover-art">
                    <rect x={250} y={78} width={260} height={120} rx={8} />
                    <rect x={170} y={188} width={420} height={110} rx={18} />
                    <rect x={255} y={292} width={250} height={74} rx={8} />
                    <line x1={290} y1={322} x2={470} y2={322} />
                    <line x1={290} y1={344} x2={430} y2={344} />
                    <circle cx={540} cy={222} r={9} />
                  </g>
                )}
                <text x={380} y={215} className="cover-title">{device.name}</text>
                <text x={380} y={248} className="cover-hint">
                  {bench.screws.some(Boolean)
                    ? "Dévisse les 4 vis au tournevis, puis soulève la coque à la main."
                    : "Vis retirées : clique la coque à la main pour l'ouvrir."}
                </text>
              </g>
            )}
            {bench.coverClosed &&
              SCREW_POSITIONS.map((pos, i) =>
                bench.screws[i] ? (
                  <g key={i} className="screw" onClick={() => clickScrew(i)}>
                    <circle cx={pos.x} cy={pos.y} r={16} />
                    <line x1={pos.x - 9} y1={pos.y} x2={pos.x + 9} y2={pos.y} />
                    <line x1={pos.x} y1={pos.y - 9} x2={pos.x} y2={pos.y + 9} />
                  </g>
                ) : (
                  <circle key={i} cx={pos.x} cy={pos.y} r={7} className="screw-hole" onClick={() => clickScrew(i)} />
                ),
              )}
            {!bench.coverClosed && (
              <g className="cover-aside" onClick={clickCover}>
                <rect x={560} y={device.stages ? 48 : 368} width={150} height={44} rx={12} fill={device.shellColor} />
                <text x={635} y={device.stages ? 75 : 395} className="cover-aside-label">Remettre la coque</text>
              </g>
            )}
          </svg>

          {bench.shipped && (
            <div className="success-overlay">
              <div className="success-card">
                <div className="success-icon">✓</div>
                <h2>Réparation expédiée !</h2>
                <p>
                  {isLesson
                    ? "Leçon réussie. À toi les demandes clients !"
                    : `${bench.mission?.clientName} récupère un appareil qui fonctionne. +${bench.mission?.price} €, réputation en hausse.`}
                </p>
                <button className="btn primary big" onClick={onExit}>
                  Retour à l'atelier
                </button>
              </div>
            </div>
          )}
        </div>

        <p className="message-bar" aria-live="polite">{bench.message}</p>

        <nav className="toolbar panel" aria-label="Outils">
          {TOOLS.map((t) => (
            <button
              key={t.id}
              className={tool === t.id ? "tool active" : "tool"}
              onClick={() => setTool(t.id)}
              title={`Raccourci : ${t.shortcut}`}
            >
              <span className="tool-icon">{t.icon}</span>
              {t.label}
              <kbd>{t.shortcut}</kbd>
            </button>
          ))}
        </nav>

        {tool === "multimeter" && (
          <div className="panel meter-panel">
            <div className="segmented" role="tablist" aria-label="Mode du multimètre">
              {(
                [
                  ["voltage", "Tension V"],
                  ["resistance", "Résistance Ω"],
                  ["diode", "Diode"],
                ] as [MultimeterMode, string][]
              ).map(([mode, label]) => (
                <button
                  key={mode}
                  className={meterMode === mode ? "active" : ""}
                  onClick={() => setMeterMode(mode)}
                >
                  {label}
                </button>
              ))}
            </div>
            {meterMode === "voltage" && (
              <div className="probe-picker">
                <span>Sonde à placer :</span>
                <button
                  className={activeProbe === "red" ? "probe red active" : "probe red"}
                  onClick={() => setActiveProbe("red")}
                >
                  ● Rouge {probes.red ? `(${probes.red})` : ""}
                </button>
                <button
                  className={activeProbe === "black" ? "probe black active" : "probe black"}
                  onClick={() => setActiveProbe("black")}
                >
                  ● Noire {probes.black ? `(${probes.black})` : ""}
                </button>
              </div>
            )}
            {meterMode === "diode" && (
              <div className="probe-picker">
                <span>Sonde rouge sur :</span>
                <button
                  className={diodeRedOnAnode ? "probe red active" : "probe red"}
                  onClick={() => setDiodeRedOnAnode(true)}
                >
                  l'anode (+)
                </button>
                <button
                  className={!diodeRedOnAnode ? "probe red active" : "probe red"}
                  onClick={() => setDiodeRedOnAnode(false)}
                >
                  la cathode (−)
                </button>
              </div>
            )}
          </div>
        )}

        {tool === "oscilloscope" && (
          <div className="panel scope-panel">
            <div className="scope-head">
              <strong>〰️ Oscilloscope</strong>
              <span className="muted">
                {scopePoint
                  ? `Sonde sur ${scopePoint} — ${trace?.summary}`
                  : "Clique un point de test (TP) sur la carte pour y poser la sonde."}
              </span>
            </div>
            <canvas ref={scopeCanvas} width={720} height={260} className="scope-screen" />
            <div className="scope-controls">
              <label>
                Base de temps
                <select value={scopeTimebase} onChange={(e) => setScopeTimebase(Number(e.target.value))}>
                  <option value={0}>Auto</option>
                  <option value={0.1}>0,1 ms/div</option>
                  <option value={0.5}>0,5 ms/div</option>
                  <option value={1}>1 ms/div</option>
                  <option value={5}>5 ms/div</option>
                </select>
              </label>
              <label>
                Calibre vertical
                <select value={scopeVolts} onChange={(e) => setScopeVolts(Number(e.target.value))}>
                  <option value={0}>Auto ({scopeVoltsPerDiv.toString().replace(".", ",")} V/div)</option>
                  <option value={0.5}>0,5 V/div</option>
                  <option value={1}>1 V/div</option>
                  <option value={2}>2 V/div</option>
                  <option value={5}>5 V/div</option>
                </select>
              </label>
              <button className="btn primary" disabled={!trace} onClick={recordScope}>
                Enregistrer dans le journal
              </button>
            </div>
          </div>
        )}
      </section>

      <aside className="bench-side">
        <section className="panel">
          <h2>Inventaire</h2>
          <ul className="inventory">
            {PARTS.map((part) => {
              const count = game.inventory[part.id] ?? 0;
              return (
                <li key={part.id}>
                  <button
                    className={selectedPart === part.id ? "part selected" : "part"}
                    disabled={count === 0}
                    onClick={() => {
                      setSelectedPart(selectedPart === part.id ? null : part.id);
                      setPlaceReversed(false);
                    }}
                  >
                    <span>{part.name}</span>
                    <span className="count">× {count}</span>
                  </button>
                </li>
              );
            })}
          </ul>
          {selectedPart && partById(selectedPart).polarized && (
            <div className="polarity">
              <span>Sens de pose :</span>
              <button
                className={!placeReversed ? "chip active" : "chip"}
                onClick={() => setPlaceReversed(false)}
              >
                Patte + ↑
              </button>
              <button
                className={placeReversed ? "chip active" : "chip"}
                onClick={() => setPlaceReversed(true)}
              >
                Patte + ↓
              </button>
            </div>
          )}
          {selectedPart && (
            <p className="muted small">Clique maintenant sur l'emplacement vide de la carte.</p>
          )}
          {device.circuit.components
            .filter((c) => c.polarized && bench.components[c.id]?.present && !bench.components[c.id]?.soldered.some(Boolean))
            .map((c) => (
              <button key={c.id} className="btn small" onClick={() => update(flipComponent(bench, c.id))}>
                Retourner {c.id} (avant soudure)
              </button>
            ))}
        </section>

        <section className="panel">
          <h2>Bac des pièces retirées</h2>
          {bench.removedParts.length === 0 ? (
            <p className="muted small">Aucune pièce retirée pour l'instant.</p>
          ) : (
            <ul className="tray">
              {bench.removedParts.map((removed, i) => (
                <li key={i}>
                  <button
                    className="part"
                    onClick={() => testRemovedPart(removed.componentId, removed.faulty)}
                  >
                    <span>
                      {removed.componentId} —{" "}
                      {device.circuit.components.find((c) => c.id === removed.componentId)?.label}
                    </span>
                    <span className="count">tester</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="panel journal">
          <h2>Journal de mesures</h2>
          {bench.journal.length === 0 ? (
            <p className="muted small">Tes mesures s'inscriront ici.</p>
          ) : (
            <ol>
              {[...bench.journal].reverse().map((entry, i) => (
                <li key={bench.journal.length - i}>{entry.text}</li>
              ))}
            </ol>
          )}
        </section>
      </aside>

      {showDatasheet && (
        <div className="modal-backdrop" onClick={() => setShowDatasheet(false)}>
          <article className="modal datasheet" onClick={(e) => e.stopPropagation()}>
            <header>
              <h2>Fiche technique — {device.name}</h2>
              <button className="btn ghost" onClick={() => setShowDatasheet(false)}>Fermer</button>
            </header>
            <p>{device.datasheet.summary}</p>
            <h3>Formules</h3>
            <ul>
              {device.datasheet.formulas.map((f) => (
                <li key={f}>{f}</li>
              ))}
            </ul>
            <h3>Tensions attendues (appareil sain, sous tension)</h3>
            <table>
              <tbody>
                {device.datasheet.expected.map((row) => (
                  <tr key={row.testPoint}>
                    <th>{row.testPoint}</th>
                    <td>{row.range}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {device.signal && (
              <>
                <h3>Signal à l'oscilloscope (touche O)</h3>
                <p>{device.signal.description}</p>
              </>
            )}
            <h3>Conseils</h3>
            <ul>
              {device.datasheet.tips.map((tip) => (
                <li key={tip}>{tip}</li>
              ))}
            </ul>
          </article>
        </div>
      )}
      {currentStep && <span className="visually-hidden">Étape : {currentStep.title}</span>}
    </div>
  );
}
