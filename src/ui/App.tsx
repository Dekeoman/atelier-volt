import { useEffect, useMemo, useState } from "react";
import { deviceById } from "../data/devices";
import { PARTS } from "../data/parts";
import { UPGRADES } from "../data/upgrades";
import { DEVICES } from "../data/devices";
import { startBench, type BenchState } from "../game/bench";
import { playSound } from "../game/sound";
import {
  ACHIEVEMENTS,
  buyPart,
  buyUpgrade,
  evaluateAchievements,
  nextRank,
  nextUnlock,
  rankFor,
  recordRepair,
  shipSuccessRate,
  clearBenchSave,
  generateMissions,
  loadBench,
  loadGame,
  resetSave,
  saveBench,
  saveGame,
  type GameState,
  type Mission,
} from "../game/state";
import { LESSONS, lessonById, type Lesson } from "../game/tutorial";
import Bench from "./Bench";

type Screen = "hub" | "school" | "demands" | "shop" | "bench";

/** Décor d'atelier dessiné en SVG original : fenêtre, étagères, établi, lampe. */
function AtelierScene() {
  return (
    <svg className="atelier-scene" viewBox="0 0 1200 300" role="img" aria-label="L'atelier : établi, étagères d'appareils et lampe allumée">
      <defs>
        <linearGradient id="wall" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fde8c8" />
          <stop offset="100%" stopColor="#f3d9ae" />
        </linearGradient>
        <radialGradient id="lampGlow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#fde68a" stopOpacity="0.85" />
          <stop offset="100%" stopColor="#fde68a" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="1200" height="300" fill="url(#wall)" />
      {/* Fenêtre et lumière du jour */}
      <g>
        <rect x="60" y="36" width="210" height="150" rx="14" fill="#bae6fd" />
        <circle cx="225" cy="78" r="24" fill="#fde047" />
        <rect x="60" y="36" width="210" height="150" rx="14" fill="none" stroke="#92400e" strokeWidth="10" />
        <line x1="165" y1="36" x2="165" y2="186" stroke="#92400e" strokeWidth="8" />
        <line x1="60" y1="111" x2="270" y2="111" stroke="#92400e" strokeWidth="8" />
        <polygon points="270,186 520,300 300,300 90,186" fill="#fef3c7" opacity="0.45" />
      </g>
      {/* Panneau d'outils */}
      <g>
        <rect x="330" y="44" width="240" height="132" rx="12" fill="#b45309" opacity="0.85" />
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <g key={i} transform={`translate(${368 + i * 38}, 66)`}>
            <rect x="-4" y="0" width="8" height="34" rx="4" fill={["#ef4444", "#f59e0b", "#22c55e", "#38bdf8", "#a855f7", "#f97316"][i]} />
            <rect x="-2" y="34" width="4" height="26" fill="#d6d3d1" />
          </g>
        ))}
        <text x="450" y="160" textAnchor="middle" fontSize="15" fontWeight="700" fill="#fff7ed">outils</text>
      </g>
      {/* Étagères d'appareils en attente */}
      <g>
        {[0, 1].map((row) => (
          <g key={row}>
            <rect x="640" y={96 + row * 74} width="500" height="12" rx="6" fill="#92400e" />
            {[0, 1, 2, 3, 4, 5, 6].map((i) => (
              <g key={i} transform={`translate(${678 + i * 70}, ${58 + row * 74})`}>
                <rect x="-24" y="0" width="48" height="38" rx="9" fill={["#f59e0b", "#38bdf8", "#22c55e", "#a855f7", "#ef4444", "#14b8a6", "#f97316"][(i + row * 3) % 7]} />
                <circle cx="0" cy="19" r="8" fill="#fff7ed" opacity="0.9" />
              </g>
            ))}
          </g>
        ))}
        <text x="890" y="196" textAnchor="middle" fontSize="15" fontWeight="700" fill="#92400e">appareils des clients</text>
      </g>
      {/* Établi en bois, lampe, multimètre, oscilloscope */}
      <g>
        <rect x="40" y="238" width="1120" height="26" rx="8" fill="#a16207" />
        <rect x="40" y="238" width="1120" height="8" rx="4" fill="#ca8a04" />
        <rect x="90" y="264" width="26" height="36" fill="#854d0e" />
        <rect x="1084" y="264" width="26" height="36" fill="#854d0e" />
        <circle cx="470" cy="205" r="80" fill="url(#lampGlow)" />
        <line x1="405" y1="238" x2="450" y2="185" stroke="#44403c" strokeWidth="9" strokeLinecap="round" />
        <polygon points="436,168 488,180 466,208" fill="#f59e0b" />
        <rect x="540" y="196" width="74" height="42" rx="9" fill="#1f2937" />
        <rect x="550" y="205" width="54" height="16" rx="4" fill="#a7f3d0" />
        <text x="577" y="218" textAnchor="middle" fontSize="12" fontWeight="800" fill="#065f46">4,500 V</text>
        <rect x="640" y="188" width="104" height="50" rx="10" fill="#111827" />
        <rect x="650" y="196" width="84" height="34" rx="6" fill="#0a1f14" />
        <polyline points="654,213 668,200 682,226 696,200 710,226 724,206 732,213" fill="none" stroke="#4ade80" strokeWidth="3" />
        <rect x="790" y="206" width="120" height="32" rx="8" fill="#14532d" />
        <circle cx="820" cy="222" r="7" fill="#fef08a" />
        <circle cx="852" cy="222" r="7" fill="#e5e7eb" />
        <circle cx="884" cy="222" r="7" fill="#e5e7eb" />
        <text x="1000" y="228" fontSize="30">⚡</text>
      </g>
    </svg>
  );
}


export default function App() {
  const [game, setGame] = useState<GameState>(() => loadGame());
  const [screen, setScreen] = useState<Screen>("hub");
  const [bench, setBench] = useState<BenchState | null>(null);
  const [missions, setMissions] = useState<Mission[]>(() =>
    generateMissions(loadGame().reputation),
  );
  const [showSettings, setShowSettings] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [savedBench, setSavedBench] = useState<BenchState | null>(() => loadBench());

  useEffect(() => {
    saveGame(game);
  }, [game]);

  // Sauvegarde automatique de la réparation en cours : quitter ou fermer le
  // jeu ne perd plus le travail, on reprend exactement où on s'est arrêté.
  useEffect(() => {
    if (bench && !bench.shipped) {
      saveBench(bench);
      setSavedBench(bench);
    }
  }, [bench]);

  const lessonDone = game.lessonsDone.includes(LESSONS[0].id);
  const sound = game.settings.sound;

  const startLesson = (lesson: Lesson) => {
    // La leçon offre la pièce nécessaire si le stock est vide.
    setGame((g) =>
      (g.inventory[lesson.grantPartId] ?? 0) > 0
        ? g
        : { ...g, inventory: { ...g.inventory, [lesson.grantPartId]: 1 } },
    );
    setBench(
      startBench({
        deviceId: lesson.deviceId,
        faultComponentId: lesson.faultComponentId,
        kind: "lesson",
        lessonId: lesson.id,
      }),
    );
    setScreen("bench");
  };

  const resumeBench = () => {
    if (!savedBench) return;
    setBench(savedBench);
    setScreen("bench");
  };

  const abandonSaved = () => {
    if (savedBench?.kind === "mission" && savedBench.mission) {
      setMissions((list) =>
        list.some((m) => m.id === savedBench.mission!.id)
          ? list
          : [savedBench.mission!, ...list],
      );
    }
    clearBenchSave();
    setSavedBench(null);
    setNotice("Réparation abandonnée : l'appareil est reparti chez le client, la demande revient dans la liste.");
  };

  const startMission = (mission: Mission) => {
    setMissions((list) => list.filter((m) => m.id !== mission.id));
    setBench(
      startBench({
        deviceId: mission.deviceId,
        faultComponentId: mission.faultComponentId,
        kind: "mission",
        mission,
      }),
    );
    setScreen("bench");
  };

  const handleShipped = () => {
    if (!bench) return;
    clearBenchSave();
    setSavedBench(null);
    if (bench.kind === "lesson") {
      const lesson = lessonById(bench.lessonId);
      if (!game.lessonsDone.includes(lesson.id)) {
        setGame((g) =>
          evaluateAchievements({
            ...g,
            money: g.money + lesson.rewardMoney,
            reputation: Math.min(100, g.reputation + lesson.rewardReputation),
            lessonsDone: [...g.lessonsDone, lesson.id],
            stats: {
              ...g.stats,
              totalEarned: g.stats.totalEarned + lesson.rewardMoney,
              scopeUses:
                g.stats.scopeUses + bench.journal.filter((j) => j.mode === "scope").length,
            },
          }).state,
        );
        setNotice(
          `Leçon réussie : +${lesson.rewardMoney} € et +${lesson.rewardReputation} de réputation.`,
        );
      }
    } else if (bench.mission) {
      const price = bench.mission.price;
      const { state: next, unlocked } = recordRepair(game, price, {
        journalModes: bench.journal.map((j) => j.mode),
        removedParts: bench.removedParts,
        deviceId: bench.deviceId,
      });
      setGame(next);
      setMissions((list) => [...list, ...generateMissions(next.reputation, 1)]);
      const thanks = bench.mission.clientThanks ? ` ${bench.mission.clientName} : « ${bench.mission.clientThanks} »` : "";
      const badges = unlocked.length
        ? ` Succès débloqué : ${unlocked.map((a) => `${a.icon} ${a.name}`).join(", ")} !`
        : "";
      setNotice(`Réparation payée : +${price} €, réputation +5.${thanks}${badges}`);
    }
  };

  const exitBench = () => {
    // On met la réparation en pause : elle est sauvegardée et reprenable
    // depuis l'atelier, exactement où on l'a laissée.
    if (bench && !bench.shipped) {
      saveBench(bench);
      setSavedBench(bench);
      setNotice("Réparation mise en pause et sauvegardée : reprends-la quand tu veux depuis l'atelier.");
    }
    setBench(null);
    setScreen("hub");
  };

  const buy = (partId: string) => {
    const result = buyPart(game, partId);
    if (result.ok) {
      setGame(result.state);
      playSound("click", sound);
      setNotice(null);
    } else {
      playSound("error", sound);
      setNotice(result.reason);
    }
  };

  const buyUp = (upgradeId: string) => {
    const result = buyUpgrade(game, upgradeId);
    if (result.ok) {
      setGame(result.state);
      playSound("success", sound);
      setNotice("Amélioration installée à l'atelier. Effet immédiat !");
    } else {
      playSound("error", sound);
      setNotice(result.reason);
    }
  };

  const navItems = useMemo(
    () =>
      [
        ["hub", "Atelier", "🏠"],
        ["school", "École", "🎓"],
        ["demands", "Demandes", "📬"],
        ["shop", "Boutique", "🛒"],
      ] as [Screen, string, string][],
    [],
  );

  return (
    <div className={`app ${game.settings.quality === "rapide" ? "fast-mode" : ""} ${game.upgrades.includes("lampe-etabli") ? "lamp-upgrade" : ""}`}>
      <header className="topbar">
        <div className="brand">
          <span className="brand-icon">⚡</span>
          <div>
            <strong>Atelier Volt</strong>
            <span>Répare, mesure, comprends.</span>
          </div>
        </div>
        <nav className="main-nav" aria-label="Navigation principale">
          {navItems.map(([id, label, icon]) => (
            <button
              key={id}
              className={screen === id || (id === "hub" && screen === "bench") ? "active" : ""}
              onClick={() => {
                if (screen !== "bench") setScreen(id);
              }}
              disabled={screen === "bench"}
            >
              {icon} {label}
            </button>
          ))}
        </nav>
        <div className="hud">
          <span className="hud-item" title="Argent">💶 {game.money} €</span>
          <span className="hud-item" title="Réputation et titre">⭐ {game.reputation}/100 · {rankFor(game.reputation).title}</span>
          <button className="btn ghost" onClick={() => setShowSettings(true)}>
            ⚙️ Réglages
          </button>
        </div>
      </header>

      {notice && screen !== "bench" && (
        <p className="notice" role="status">
          {notice}
          <button className="btn ghost small" onClick={() => setNotice(null)}>OK</button>
        </p>
      )}

      <main>
        {screen === "hub" && (
          <section className="hub">
            <h1>Bonjour, bienvenue à l'atelier</h1>
            <p className="lead">
              Ici, on répare de vrais circuits : on mesure, on raisonne avec la loi d'Ohm,
              on dessoude, on remplace, on vérifie. {lessonDone
                ? "La leçon est terminée : les clients t'attendent dans les Demandes."
                : "Commence par la leçon guidée de l'École, elle prend cinq minutes."}
            </p>
            <AtelierScene />
            {savedBench && (
              <div className="panel resume-card">
                <div>
                  <strong>🔧 Réparation en cours : {deviceById(savedBench.deviceId).name}</strong>
                  <span>
                    {savedBench.kind === "lesson"
                      ? `${lessonById(savedBench.lessonId).chapter} — ${lessonById(savedBench.lessonId).title}, en pause`
                      : `Client ${savedBench.mission?.clientName} — ${savedBench.mission?.price} €, en pause`}
                    {" · "}{savedBench.journal.length} mesure{savedBench.journal.length > 1 ? "s" : ""} au journal
                  </span>
                </div>
                <div className="resume-actions">
                  <button className="btn primary" onClick={resumeBench}>Reprendre la réparation</button>
                  <button className="btn ghost" onClick={abandonSaved}>Abandonner</button>
                </div>
              </div>
            )}
            <div className="panel progression-card">
              <div className="progression-head">
                <strong>⭐ {rankFor(game.reputation).title}</strong>
                <span className="muted">
                  Réputation {game.reputation}/100
                  {nextRank(game.reputation)
                    ? ` · prochain titre « ${nextRank(game.reputation)!.title} » à ${nextRank(game.reputation)!.minReputation}`
                    : " · titre maximal atteint"}
                </span>
              </div>
              <div className="progress-bar" role="progressbar" aria-valuenow={game.reputation} aria-valuemin={0} aria-valuemax={100}>
                <div style={{ width: `${game.reputation}%` }} />
              </div>
              <p className="muted small">
                Appareils débloqués : {DEVICES.filter((d) => game.reputation >= d.unlockReputation).map((d) => d.name).join(" · ")}
                {nextUnlock(game.reputation)
                  ? ` — prochain : ${nextUnlock(game.reputation)!.name} à ${nextUnlock(game.reputation)!.unlockReputation} de réputation.`
                  : " — tous les appareils sont débloqués !"}
              </p>
              <div className="stats-row">
                <span>🔧 {game.stats.repairs} réparation{game.stats.repairs > 1 ? "s" : ""}</span>
                <span>💶 {game.stats.totalEarned} € gagnés au total</span>
                <span>🎯 {game.stats.perfectDiagnoses} diagnostic{game.stats.perfectDiagnoses > 1 ? "s" : ""} parfait{game.stats.perfectDiagnoses > 1 ? "s" : ""}</span>
                <span>📦 {shipSuccessRate(game) === null ? "aucune expédition tentée" : `${Math.round(shipSuccessRate(game)! * 100)} % d'expéditions réussies`}</span>
              </div>
              <div className="badges-row">
                {ACHIEVEMENTS.map((a) => {
                  const done = game.achievements.includes(a.id);
                  return (
                    <span key={a.id} className={done ? "achievement done" : "achievement"} title={a.description}>
                      {a.icon} {a.name}{done ? " ✓" : ""}
                    </span>
                  );
                })}
              </div>
            </div>
            <div className="hub-grid">
              <button className="hub-card" onClick={() => setScreen("school")}>
                <span className="hub-icon">🎓</span>
                <strong>École</strong>
                <span>
                  {game.lessonsDone.length}/{LESSONS.length} chapitres réussis — gestes de l'atelier, signaux et oscilloscope
                </span>
              </button>
              <button className="hub-card" onClick={() => setScreen("demands")}>
                <span className="hub-icon">📬</span>
                <strong>Demandes clients</strong>
                <span>{missions.length} appareil{missions.length > 1 ? "s" : ""} en attente de réparation</span>
              </button>
              <button className="hub-card" onClick={() => setScreen("shop")}>
                <span className="hub-icon">🛒</span>
                <strong>Boutique</strong>
                <span>Fusibles, LED, condensateurs, transistors…</span>
              </button>
              <div className="hub-card static">
                <span className="hub-icon">🏆</span>
                <strong>Ta progression</strong>
                <span>
                  {game.achievements.length}/{ACHIEVEMENTS.length} succès · {game.upgrades.length}/{UPGRADES.length} améliorations d'atelier
                </span>
              </div>
            </div>
          </section>
        )}

        {screen === "school" && (
          <section className="page">
            <h1>École</h1>
            <p className="lead">Apprends les gestes et les mesures, un chapitre à la fois.</p>
            {LESSONS.map((lesson) => {
              const done = game.lessonsDone.includes(lesson.id);
              return (
                <article key={lesson.id} className="panel lesson-card">
                  <div>
                    <h2>
                      {lesson.chapter} — {lesson.title} {done && <span className="badge">Réussi ✓</span>}
                    </h2>
                    <p>{lesson.description}</p>
                    <p className="muted small">
                      {lesson.steps.length} étapes guidées · récompense première réussite : +
                      {lesson.rewardMoney} €, +{lesson.rewardReputation} de réputation, pièce offerte si besoin.
                    </p>
                  </div>
                  <button className="btn primary big" onClick={() => startLesson(lesson)}>
                    {done ? "Refaire la leçon" : "Commencer la leçon"}
                  </button>
                </article>
              );
            })}
          </section>
        )}

        {screen === "demands" && (
          <section className="page">
            <h1>Demandes clients</h1>
            <p className="lead">
              Chaque appareil a une panne cachée, tirée au hasard. Mesure, localise, répare,
              expédie : le client paie et ta réputation monte.
            </p>
            <div className="mission-list">
              {missions.map((mission) => {
                const device = deviceById(mission.deviceId);
                return (
                  <article key={mission.id} className="panel mission-card">
                    <div className="mission-swatch" style={{ background: device.shellColor }} />
                    <div className="mission-body">
                      <h2>{device.name}</h2>
                      <p className="muted">{device.tagline}</p>
                      <p className="client-line">
                        <span className="client-avatar" aria-hidden>{mission.clientAvatar ?? "🧑"}</span>
                        <strong>{mission.clientName}</strong>
                        {mission.clientJob && <span className="muted"> · {mission.clientJob}</span>}
                      </p>
                      <p>« {mission.symptom} »</p>
                      {mission.clientRequest && <p className="muted small">« {mission.clientRequest} »</p>}
                    </div>
                    <div className="mission-side">
                      <strong className="price">{mission.price} €</strong>
                      <button className="btn primary" onClick={() => startMission(mission)}>
                        Accepter
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        )}

        {screen === "shop" && (
          <section className="page">
            <h1>Boutique de pièces</h1>
            <p className="lead">Ton solde : {game.money} €. Les pièces achetées rejoignent ton inventaire à l'établi.</p>
            <h2 className="shop-subtitle">Améliorations de l'atelier</h2>
            <div className="shop-grid">
              {UPGRADES.map((upgrade) => {
                const owned = game.upgrades.includes(upgrade.id);
                return (
                  <article key={upgrade.id} className="panel part-card upgrade-card">
                    <h2>{upgrade.icon} {upgrade.name} {owned && <span className="badge">Installée ✓</span>}</h2>
                    <p className="muted">{upgrade.description}</p>
                    <div className="part-footer">
                      <strong className="price">{upgrade.price} €</strong>
                      <button
                        className="btn primary"
                        disabled={owned || game.money < upgrade.price}
                        onClick={() => buyUp(upgrade.id)}
                      >
                        {owned ? "Installée" : "Acheter"}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
            <h2 className="shop-subtitle">Pièces de rechange</h2>
            <div className="shop-grid">
              {PARTS.map((part) => (
                <article key={part.id} className="panel part-card">
                  <h2>{part.name}</h2>
                  <p className="muted">{part.description}</p>
                  <p className="muted small">En stock : {game.inventory[part.id] ?? 0}</p>
                  <div className="part-footer">
                    <strong className="price">{part.price} €</strong>
                    <button
                      className="btn primary"
                      disabled={game.money < part.price}
                      onClick={() => buy(part.id)}
                    >
                      Acheter
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}

        {screen === "bench" && bench && (
          <Bench
            bench={bench}
            setBench={setBench}
            game={game}
            setGame={setGame}
            onShipped={handleShipped}
            onShipFailed={() =>
              setGame((g) => ({ ...g, stats: { ...g.stats, shipAttempts: g.stats.shipAttempts + 1 } }))
            }
            onExit={exitBench}
          />
        )}
      </main>

      {showSettings && (
        <div className="modal-backdrop" onClick={() => setShowSettings(false)}>
          <article className="modal" onClick={(e) => e.stopPropagation()}>
            <header>
              <h2>Réglages</h2>
              <button className="btn ghost" onClick={() => setShowSettings(false)}>Fermer</button>
            </header>
            <div className="settings-list">
              <label className="setting-row">
                <span>
                  <strong>Son</strong>
                  <small>Bips du multimètre et retours sonores</small>
                </span>
                <input
                  type="checkbox"
                  checked={game.settings.sound}
                  onChange={(e) =>
                    setGame({ ...game, settings: { ...game.settings, sound: e.target.checked } })
                  }
                />
              </label>
              <div className="setting-row">
                <span>
                  <strong>Qualité</strong>
                  <small>« Rapide » coupe les animations sur les petites machines</small>
                </span>
                <div className="segmented">
                  {(["haute", "rapide"] as const).map((quality) => (
                    <button
                      key={quality}
                      className={game.settings.quality === quality ? "active" : ""}
                      onClick={() =>
                        setGame({ ...game, settings: { ...game.settings, quality } })
                      }
                    >
                      {quality === "haute" ? "Haute" : "Rapide"}
                    </button>
                  ))}
                </div>
              </div>
              <div className="setting-row danger">
                <span>
                  <strong>Réinitialiser la sauvegarde</strong>
                  <small>Argent, réputation, inventaire et leçons repartent de zéro</small>
                </span>
                <button
                  className="btn danger"
                  onClick={() => {
                    if (window.confirm("Tout effacer et recommencer ?")) {
                      setGame(resetSave());
                      setSavedBench(null);
                      setMissions(generateMissions(20));
                      setShowSettings(false);
                      setScreen("hub");
                    }
                  }}
                >
                  Réinitialiser
                </button>
              </div>
            </div>
          </article>
        </div>
      )}

      <footer className="footer">
        Atelier Volt v0.2 — jeu original de De-keoma. Sauvegarde automatique locale, réparation en cours comprise.
      </footer>
    </div>
  );
}
