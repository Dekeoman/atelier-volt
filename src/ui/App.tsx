import { useEffect, useMemo, useState } from "react";
import { deviceById } from "../data/devices";
import { PARTS } from "../data/parts";
import { startBench, type BenchState } from "../game/bench";
import { playSound } from "../game/sound";
import {
  buyPart,
  generateMissions,
  loadGame,
  resetSave,
  rewardRepair,
  saveGame,
  type GameState,
  type Mission,
} from "../game/state";
import { TUTORIAL_LESSON_ID } from "../game/tutorial";
import Bench from "./Bench";

type Screen = "hub" | "school" | "demands" | "shop" | "bench";

export default function App() {
  const [game, setGame] = useState<GameState>(() => loadGame());
  const [screen, setScreen] = useState<Screen>("hub");
  const [bench, setBench] = useState<BenchState | null>(null);
  const [missions, setMissions] = useState<Mission[]>(() =>
    generateMissions(loadGame().reputation),
  );
  const [showSettings, setShowSettings] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    saveGame(game);
  }, [game]);

  const lessonDone = game.lessonsDone.includes(TUTORIAL_LESSON_ID);
  const sound = game.settings.sound;

  const startLesson = () => {
    // La leçon fournit une LED blanche si le stock est vide.
    setGame((g) =>
      (g.inventory["led-blanche"] ?? 0) > 0
        ? g
        : { ...g, inventory: { ...g.inventory, "led-blanche": 1 } },
    );
    setBench(
      startBench({
        deviceId: "lampe-poche",
        faultComponentId: "D1",
        kind: "lesson",
        lessonId: TUTORIAL_LESSON_ID,
      }),
    );
    setScreen("bench");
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
    if (bench.kind === "lesson") {
      if (!lessonDone) {
        setGame((g) => ({
          ...g,
          money: g.money + 10,
          reputation: Math.min(100, g.reputation + 2),
          lessonsDone: [...g.lessonsDone, TUTORIAL_LESSON_ID],
        }));
        setNotice("Leçon réussie : +10 € et +2 de réputation.");
      }
    } else if (bench.mission) {
      const price = bench.mission.price;
      setGame((g) => rewardRepair(g, price));
      setMissions((list) => [...list, ...generateMissions(game.reputation, 1)]);
      setNotice(`Réparation payée : +${price} €, réputation +5.`);
    }
  };

  const exitBench = () => {
    // Mission abandonnée : la demande revient dans la liste.
    if (bench?.kind === "mission" && bench.mission && !bench.shipped) {
      setMissions((list) => [bench.mission!, ...list]);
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
    <div className={`app ${game.settings.quality === "rapide" ? "fast-mode" : ""}`}>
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
          <span className="hud-item" title="Réputation">⭐ {game.reputation}/100</span>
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
            <div className="hub-grid">
              <button className="hub-card" onClick={() => setScreen("school")}>
                <span className="hub-icon">🎓</span>
                <strong>École</strong>
                <span>{lessonDone ? "Leçon réussie ✓ — tu peux la refaire" : "La leçon guidée « Les gestes de l'atelier »"}</span>
              </button>
              <button className="hub-card" onClick={() => setScreen("demands")}>
                <span className="hub-icon">📬</span>
                <strong>Demandes clients</strong>
                <span>{missions.length} appareil{missions.length > 1 ? "s" : ""} en attente de réparation</span>
              </button>
              <button className="hub-card" onClick={() => setScreen("shop")}>
                <span className="hub-icon">🛒</span>
                <strong>Boutique</strong>
                <span>Fusibles, LED et résistances pour ton inventaire</span>
              </button>
              <div className="hub-card static">
                <span className="hub-icon">🏆</span>
                <strong>Ta progression</strong>
                <span>
                  {game.missionsCompleted} réparation{game.missionsCompleted > 1 ? "s" : ""} expédiée{game.missionsCompleted > 1 ? "s" : ""} · réputation {game.reputation}/100
                </span>
              </div>
            </div>
          </section>
        )}

        {screen === "school" && (
          <section className="page">
            <h1>École</h1>
            <p className="lead">Apprends les gestes et les mesures, un chapitre à la fois.</p>
            <article className="panel lesson-card">
              <div>
                <h2>Chapitre 1 — Les gestes de l'atelier {lessonDone && <span className="badge">Réussi ✓</span>}</h2>
                <p>
                  Une lampe de poche qui ne s'allume plus. Tu vas ouvrir, mesurer aux points
                  de test, identifier la LED grillée, la dessouder, tester, remplacer et
                  vérifier — guidé pas à pas.
                </p>
                <p className="muted small">Récompense première réussite : +10 €, +2 de réputation, une LED blanche offerte si besoin.</p>
              </div>
              <button className="btn primary big" onClick={startLesson}>
                {lessonDone ? "Refaire la leçon" : "Commencer la leçon"}
              </button>
            </article>
            <article className="panel lesson-card locked">
              <div>
                <h2>Chapitre 2 — Diviseurs et choix de résistance</h2>
                <p>Calculer la bonne résistance avec la loi d'Ohm avant de souder. Bientôt disponible.</p>
              </div>
              <span className="badge muted-badge">v0.2</span>
            </article>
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
                      <p>« {mission.symptom} » — {mission.clientName}</p>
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
        Atelier Volt v0.1 — jeu original de De-keoma. Sauvegarde automatique locale.
      </footer>
    </div>
  );
}
