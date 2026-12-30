import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { deviceById } from "../data/devices";
import { PARTS, partById } from "../data/parts";
import {
  ledCurrent,
  measureComponent,
  measureVoltage,
} from "../engine/circuit";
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
import { TUTORIAL_STEPS, currentStepIndex } from "../game/tutorial";

type Tool = "screwdriver" | "hand" | "iron" | "pump" | "multimeter";

const TOOLS: { id: Tool; label: string; icon: string; shortcut: string }[] = [
  { id: "screwdriver", label: "Tournevis", icon: "🪛", shortcut: "1" },
  { id: "hand", label: "Main", icon: "✋", shortcut: "2" },
  { id: "iron", label: "Fer à souder", icon: "🔥", shortcut: "3" },
  { id: "pump", label: "Pompe", icon: "💨", shortcut: "4" },
  { id: "multimeter", label: "Multimètre", icon: "📟", shortcut: "M" },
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
  onExit: () => void;
}

export default function Bench({ bench, setBench, game, setGame, onShipped, onExit }: BenchProps) {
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
  const holdTimer = useRef<number | null>(null);
  const sound = game.settings.sound;

  const supply = { powerOn: bench.powerOn, switchOn: bench.switchOn };
  const glow = ledCurrent(device.circuit, bench.components, supply, "D1");
  const isLesson = bench.kind === "lesson";

  useEffect(() => {
    if (isLesson) setStepIndex((i) => currentStepIndex(bench, i));
  }, [bench, isLesson]);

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
    if (tool !== "multimeter") {
      say("Prends le multimètre (touche M) pour mesurer aux points de test.");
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
      update(
        addJournalEntry(bench, {
          text: `Tension ${next.red} − ${next.black} : ${measurement.display}`,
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
      const progress = Math.min(1, (Date.now() - startedAt) / 900);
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
    return { top, ground };
  }, [device]);

  const renderComponent = (componentId: string) => {
    const component = device.circuit.components.find((c) => c.id === componentId)!;
    const layout = device.layout[componentId];
    const state = bench.components[componentId];
    const { x, y } = layout;

    if (!state.present) {
      return (
        <g key={componentId} className="slot-empty" onClick={() => clickComponent(componentId)}>
          <rect x={x - 42} y={y - 30} width={84} height={60} rx={10} />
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
            <text x={x} y={y + 40} className="comp-value">{bench.switchOn ? "marche" : "arrêt"}</text>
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
      case "led": {
        const lit = glow > 0.004;
        body = (
          <>
            {lit && <circle cx={x} cy={y} r={52} className="led-halo" />}
            <circle cx={x} cy={y} r={30} className={lit ? "led-body lit" : "led-body"} />
            <text x={x} y={y + 7} className="comp-symbol">{state.reversed ? "−" : "+"}</text>
            <text x={x + 40} y={y - 34} className="comp-value">{state.reversed ? "anode ↓" : "anode ↑"}</text>
          </>
        );
        break;
      }
    }

    return (
      <g key={componentId}>
        <g className="component" onClick={() => clickComponent(componentId)}>
          {body}
          <text x={x} y={y - 62} className="comp-label">{componentId}</text>
          <text x={x} y={y + 78} className="comp-name">{component.label}</text>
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

  const currentStep = isLesson ? TUTORIAL_STEPS[stepIndex] : undefined;

  return (
    <div className="bench-layout">
      {isLesson && (
        <aside className="panel guide">
          <h2>Leçon — Les gestes de l'atelier</h2>
          <ol>
            {TUTORIAL_STEPS.map((step, i) => (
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
                : `Client : ${bench.mission?.clientName} — « ${bench.mission?.symptom} » (${bench.mission?.price} €)`}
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
            <polyline points={traces.top} className="trace" />
            <polyline points={traces.ground} className="trace ground" />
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
                <rect x={560} y={368} width={150} height={44} rx={12} fill={device.shellColor} />
                <text x={635} y={395} className="cover-aside-label">Remettre la coque</text>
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
                    ? "Tu maîtrises les gestes de l'atelier. À toi les demandes clients !"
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
                Anode ↑ (vers R1)
              </button>
              <button
                className={placeReversed ? "chip active" : "chip"}
                onClick={() => setPlaceReversed(true)}
              >
                Anode ↓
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
