import React, { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import { Check, Gauge, HelpCircle, RotateCcw, Scale, Settings, Sparkles, Timer, Trophy, X, Zap } from "lucide-react";
import { useTranslation } from "react-i18next";
import { AIHintButton } from "./components/AIHintButton.jsx";
import { AISettingsModal } from "./components/AISettingsModal.jsx";
import { LanguageSelector } from "./components/LanguageSelector.jsx";
import "./i18n/index.js";
import "./styles.css";
import { listAiProviders, requestAiAssistance } from "./services/aiClient.js";

const DIFFICULTIES = {
  easy: {
    icon: Sparkles,
    levelIndexes: [0, 1, 2, 8, 9],
    timeMultiplier: 1.35,
    hintPenalty: 5,
    bonusMultiplier: 1
  },
  medium: {
    icon: Gauge,
    levelIndexes: [3, 4, 5, 9, 10, 11],
    timeMultiplier: 1,
    hintPenalty: 10,
    bonusMultiplier: 1.25
  },
  hard: {
    icon: Zap,
    levelIndexes: [6, 7, 11, 12, 13, 14],
    timeMultiplier: 0.75,
    hintPenalty: 15,
    bonusMultiplier: 1.6
  }
};

export function evaluateRule(rule, assignments) {
  if (rule.type === "role") {
    const role = assignments[rule.suspect];
    return role ? role === rule.role : null;
  }

  if (rule.type === "atLeastOne") {
    const roles = rule.suspects.map((id) => assignments[id]);
    if (roles.some((role) => !role)) return null;
    return roles.some((role) => role === rule.role);
  }

  return null;
}

export function evaluateStatement(statement, assignments) {
  const speakerRole = assignments[statement.speaker];
  const ruleResult = evaluateRule(statement.rule, assignments);

  if (!speakerRole || ruleResult === null) {
    return { evaluated: false, consistent: null };
  }

  return {
    evaluated: true,
    consistent: speakerRole === "truth" ? ruleResult : !ruleResult
  };
}

export function formatTime(seconds) {
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  return `${minutes}:${String(rest).padStart(2, "0")}`;
}

function highlight(text) {
  const parts = text.split(/(truth-teller|liar)/gi);
  return parts.map((part, index) => {
    if (/truth-teller/i.test(part))
      return (
        <span className="keyword truth-word" key={index}>
          {part}
        </span>
      );
    if (/liar/i.test(part))
      return (
        <span className="keyword liar-word" key={index}>
          {part}
        </span>
      );
    return part;
  });
}

export function App() {
  const { t } = useTranslation();
  const [levels, setLevels] = useState([]);
  const [screen, setScreen] = useState("home");
  const [currentLevel, setCurrentLevel] = useState(0);
  const [assignments, setAssignments] = useState({});
  const [timeLeft, setTimeLeft] = useState(0);
  const [score, setScore] = useState(0);
  const [totalTime, setTotalTime] = useState(0);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [feedback, setFeedback] = useState(null);
  const [solved, setSolved] = useState(false);
  const [checking, setChecking] = useState(false);
  const [shake, setShake] = useState(false);
  const [difficulty, setDifficulty] = useState("easy");
  const [aiProviders, setAiProviders] = useState([]);
  const [aiSettingsOpen, setAiSettingsOpen] = useState(false);
  const [aiLoadingMode, setAiLoadingMode] = useState(null);
  const [aiFeedback, setAiFeedback] = useState(null);
  const [aiSettings, setAiSettings] = useState({
    provider: "ollama",
    model: "llama3.1",
    localOnly: false,
    apiKeys: {}
  });

  const selectedLevels = useMemo(() => {
    const mode = DIFFICULTIES[difficulty];
    return mode.levelIndexes
      .filter((sourceIndex) => levels[sourceIndex])
      .map((sourceIndex) => ({ ...levels[sourceIndex], sourceIndex }));
  }, [levels, difficulty]);

  const difficultyConfig = DIFFICULTIES[difficulty];
  const level = selectedLevels[currentLevel];
  const difficultyLabel = t(`difficulty.${difficulty}.label`);

  function puzzleText(field, fallback, index) {
    const key = index === undefined ? `puzzles.${level.id}.${field}` : `puzzles.${level.id}.${field}.${index}`;
    return t(key, { defaultValue: fallback });
  }

  useEffect(() => {
    fetch("/api/levels")
      .then((res) => res.json())
      .then((data) => setLevels(data.levels))
      .catch(() =>
        setFeedback({
          type: "fail",
          title: t("feedback.api_unavailable_title"),
          body: t("feedback.api_unavailable_body")
        })
      );
  }, [t]);

  useEffect(() => {
    listAiProviders()
      .then((providers) => {
        setAiProviders(providers);
        setAiSettings((current) => {
          const preferredProvider = providers.find((provider) => provider.id === current.provider) || providers[0];
          if (!preferredProvider) return current;

          return {
            ...current,
            provider: preferredProvider.id,
            model: preferredProvider.models.includes(current.model) ? current.model : preferredProvider.defaultModel
          };
        });
      })
      .catch(() => setAiProviders([]));
  }, []);

  useEffect(() => {
    if (screen !== "game" || solved || !level) return undefined;
    const timerId = window.setInterval(() => {
      setTimeLeft((value) => {
        if (value <= 1) {
          window.clearInterval(timerId);
          setFeedback({
            type: "fail",
            title: t("feedback.time_up_title"),
            body: t("feedback.time_up_body")
          });
          return 0;
        }
        return value - 1;
      });
    }, 1000);
    return () => window.clearInterval(timerId);
  }, [screen, solved, level, difficulty, t]);

  const evaluations = useMemo(() => {
    if (!level) return [];
    return level.statements.map((statement) => evaluateStatement(statement, assignments));
  }, [level, assignments]);

  const evaluatedCount = evaluations.filter((item) => item.evaluated).length;
  const validCount = evaluations.filter((item) => item.consistent).length;
  const consistencyPct = evaluatedCount ? Math.round((validCount / evaluatedCount) * 100) : 0;

  function loadLevel(index) {
    const nextLevel = selectedLevels[index];
    const nextAssignments = Object.fromEntries(nextLevel.suspects.map((suspect) => [suspect.id, null]));
    setCurrentLevel(index);
    setAssignments(nextAssignments);
    setTimeLeft(Math.ceil(nextLevel.timeLimit * difficultyConfig.timeMultiplier));
    setSolved(false);
    setFeedback(null);
    setAiFeedback(null);
    setShake(false);
    setScreen("game");
  }

  function startGame(nextDifficulty = difficulty) {
    setDifficulty(nextDifficulty);
    setScore(0);
    setTotalTime(0);
    setHintsUsed(0);
    const mode = DIFFICULTIES[nextDifficulty];
    const firstLevel = { ...levels[mode.levelIndexes[0]], sourceIndex: mode.levelIndexes[0] };
    const nextAssignments = Object.fromEntries(firstLevel.suspects.map((suspect) => [suspect.id, null]));
    setCurrentLevel(0);
    setAssignments(nextAssignments);
    setTimeLeft(Math.ceil(firstLevel.timeLimit * mode.timeMultiplier));
    setSolved(false);
    setFeedback(null);
    setAiFeedback(null);
    setShake(false);
    setScreen("game");
  }

  function setRole(id, role) {
    if (solved) return;
    setAssignments((current) => ({ ...current, [id]: current[id] === role ? null : role }));
    setFeedback(null);
    setAiFeedback(null);
  }

  function showHint() {
    setHintsUsed((value) => value + 1);
    setScore((value) => Math.max(0, value - difficultyConfig.hintPenalty));
    setFeedback({
      type: "hint",
      title: t("feedback.hint_title", { points: difficultyConfig.hintPenalty }),
      body: puzzleText("hint", level.hint)
    });
  }

  async function checkSolution() {
    if (!level.suspects.every((suspect) => assignments[suspect.id])) {
      setShake(true);
      window.setTimeout(() => setShake(false), 400);
      setFeedback({
        type: "fail",
        title: t("feedback.incomplete_title"),
        body: t("feedback.incomplete_body")
      });
      return;
    }

    setChecking(true);
    try {
      const response = await fetch(`/api/levels/${level.sourceIndex}/check`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ assignments })
      });
      const result = await response.json();

      if (result.correct && result.consistent) {
        const levelScore = Math.round((100 + Math.max(0, timeLeft) * 2) * difficultyConfig.bonusMultiplier);
        setSolved(true);
        setScore((value) => value + levelScore);
        setTotalTime((value) => value + Math.ceil(level.timeLimit * difficultyConfig.timeMultiplier) - timeLeft);
        setFeedback({
          type: "win",
          title: t("feedback.solved_title", { points: levelScore }),
          body: puzzleText("explanation", result.explanation)
        });
      } else {
        setShake(true);
        window.setTimeout(() => setShake(false), 400);
        setFeedback({
          type: "fail",
          title: t("feedback.not_quite_title"),
          body: t("feedback.not_quite_body")
        });
      }
    } catch {
      setFeedback({
        type: "fail",
        title: t("feedback.check_failed_title"),
        body: t("feedback.check_failed_body")
      });
    } finally {
      setChecking(false);
    }
  }

  async function askAi(mode) {
    const provider = aiProviders.find((item) => item.id === aiSettings.provider);
    const apiKey = provider?.requiresKey ? aiSettings.apiKeys[provider.id] : undefined;

    setAiLoadingMode(mode);
    setAiFeedback(null);
    try {
      const result = await requestAiAssistance(mode, {
        provider: aiSettings.provider,
        model: aiSettings.model,
        apiKey,
        localOnly: aiSettings.localOnly,
        puzzleIndex: level.sourceIndex,
        assignments
      });

      setAiFeedback({
        type: "hint",
        title: mode === "explain" ? t("ai.explanation_title") : t("ai.hint_title"),
        body: result.text
      });
    } catch (error) {
      setAiFeedback({
        type: "fail",
        title: t("ai.unavailable_title"),
        body: error.message
      });
    } finally {
      setAiLoadingMode(null);
    }
  }

  function nextLevel() {
    if (currentLevel < selectedLevels.length - 1) {
      loadLevel(currentLevel + 1);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } else {
      setScreen("win");
    }
  }

  if (!levels.length) {
    return <main className="loading">{t("app.loading")}</main>;
  }

  return (
    <>
      <nav className="topbar">
        <div className="brand">
          <Scale size={18} /> {t("app.brand")}
        </div>
        <div className="nav-meta">
          <LanguageSelector />
          <span className="score-pill">{t("app.score", { score })}</span>
          <span className={`timer-pill ${timeLeft <= 20 && screen === "game" ? "urgent" : ""}`}>
            {screen === "game" ? formatTime(timeLeft) : t("app.timer_empty")}
          </span>
        </div>
      </nav>

      {screen === "home" && (
        <main className="screen home-screen">
          <div className="home-badge">{t("home.badge")}</div>
          <h1>{t("home.title")}</h1>
          <p>{t("home.intro")}</p>
          <div className="difficulty-grid" aria-label={t("home.choose_difficulty")}>
            {Object.entries(DIFFICULTIES).map(([key, mode]) => {
              const Icon = mode.icon;
              return (
                <button
                  className={`difficulty-card ${difficulty === key ? "active" : ""}`}
                  key={key}
                  onClick={() => setDifficulty(key)}
                >
                  <Icon size={24} />
                  <strong>{t(`difficulty.${key}.label`)}</strong>
                  <span>{t(`difficulty.${key}.summary`)}</span>
                  <em>{t("home.levels", { count: mode.levelIndexes.length })}</em>
                </button>
              );
            })}
          </div>
          <div className="feature-grid">
            <div>
              <Sparkles size={28} />
              <strong>{t("home.levels", { count: selectedLevels.length })}</strong>
            </div>
            <div>
              <Timer size={28} />
              <strong>{t("home.timed")}</strong>
            </div>
            <div>
              <Trophy size={28} />
              <strong>{t("home.scoring")}</strong>
            </div>
          </div>
          <button className="primary big" onClick={() => startGame(difficulty)}>
            {t("home.start")}
          </button>
        </main>
      )}

      {screen === "game" && level && (
        <main className="screen game-screen">
          <section className="game-layout">
            <div className="game-main">
              <div className="level-tag">
                {t("game.level_progress", {
                  difficulty: difficultyLabel,
                  current: currentLevel + 1,
                  total: selectedLevels.length
                })}
                <span className="dots">
                  {selectedLevels.map((item, index) => (
                    <span
                      className={`dot ${index < currentLevel ? "done" : ""} ${index === currentLevel ? "active" : ""}`}
                      key={item.id}
                    />
                  ))}
                </span>
              </div>
              <h2>{puzzleText("title", level.title)}</h2>
              <p className="level-desc">{puzzleText("desc", level.desc)}</p>

              <div className="label">{t("game.suspects")}</div>
              <div className={`suspects-grid ${shake ? "shake" : ""}`}>
                {level.suspects.map((suspect) => {
                  const role = assignments[suspect.id];
                  return (
                    <article className={`suspect-card ${role || ""}`} key={suspect.id}>
                      <div className="suspect-top">
                        <span className={`avatar ${suspect.av}`}>{suspect.initials}</span>
                        <span>
                          <strong>{suspect.name}</strong>
                          <em>{role ? t(`game.${role}`).toUpperCase() : t("game.unassigned")}</em>
                        </span>
                      </div>
                      <div className="toggle-row">
                        <button
                          className={role === "truth" ? "selected truth-btn" : ""}
                          onClick={() => setRole(suspect.id, "truth")}
                        >
                          <Check size={15} /> {t("game.truth")}
                        </button>
                        <button
                          className={role === "liar" ? "selected liar-btn" : ""}
                          onClick={() => setRole(suspect.id, "liar")}
                        >
                          <X size={15} /> {t("game.liar")}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>

              <div className="statements-panel">
                <header>
                  <span>{t("game.statements")}</span>
                  <span>
                    {evaluatedCount
                      ? t("game.consistent_count", { valid: validCount, evaluated: evaluatedCount })
                      : t("game.empty_consistency")}
                  </span>
                </header>
                {level.statements.map((statement, index) => (
                  <div
                    className={`stmt ${evaluations[index]?.consistent === true ? "valid" : ""} ${evaluations[index]?.consistent === false ? "invalid" : ""}`}
                    key={`${statement.speaker}-${index}`}
                  >
                    <span className="stmt-dot" />
                    <span>
                      <em>{statement.speaker.toUpperCase()}</em>
                      <strong>{highlight(puzzleText("statements", statement.text, index))}</strong>
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <aside className="sidebar">
              <div className="panel rules">
                <h3>{t("game.rules_title")}</h3>
                <p>
                  <Check size={16} />{" "}
                  <span>
                    <strong>{t("game.truth_rule_label")}</strong> {t("game.truth_rule_body")}
                  </span>
                </p>
                <p>
                  <X size={16} />{" "}
                  <span>
                    <strong>{t("game.liar_rule_label")}</strong> {t("game.liar_rule_body")}
                  </span>
                </p>
                {level.constraints?.truthCount && (
                  <p>
                    <Trophy size={16} />{" "}
                    <span>
                      <strong>{t("game.level_clue_label")}</strong>{" "}
                      {t("game.level_clue_body", { count: level.constraints.truthCount })}
                    </span>
                  </p>
                )}
                <p>
                  <Gauge size={16} />{" "}
                  <span>
                    <strong>{t("game.difficulty_label")}</strong>{" "}
                    {t("game.difficulty_body", { difficulty: difficultyLabel })}
                  </span>
                </p>
                <p>
                  <Scale size={16} /> <span>{t("game.valid_assignment_rule")}</span>
                </p>
              </div>

              <div className="panel">
                <h3>{t("game.consistency")}</h3>
                <div className="bar">
                  <span style={{ width: `${consistencyPct}%` }} />
                </div>
                <p className="mono">
                  {evaluatedCount
                    ? t("game.consistency_percent", { percent: consistencyPct })
                    : t("game.assign_to_begin")}
                </p>
              </div>

              <div className="actions">
                {!solved && (
                  <button className="primary" onClick={checkSolution} disabled={checking}>
                    {checking ? t("game.checking") : t("game.check_solution")}
                  </button>
                )}
                {!solved && (
                  <button className="secondary" onClick={showHint}>
                    <HelpCircle size={16} /> {t("game.get_hint")}
                  </button>
                )}
                {!solved && (
                  <>
                    <button className="secondary" onClick={() => setAiSettingsOpen(true)}>
                      <Settings size={16} /> {t("ai.settings_button")}
                    </button>
                    <AIHintButton
                      mode="hint"
                      loading={aiLoadingMode === "hint"}
                      disabled={!aiProviders.length}
                      onClick={() => askAi("hint")}
                    />
                    <AIHintButton
                      mode="explain"
                      loading={aiLoadingMode === "explain"}
                      disabled={!aiProviders.length}
                      onClick={() => askAi("explain")}
                    />
                  </>
                )}
                {solved && (
                  <button className="next" onClick={nextLevel}>
                    {currentLevel < selectedLevels.length - 1 ? t("game.next_level") : t("game.finish_game")}
                  </button>
                )}
              </div>

              {feedback && (
                <div className={`feedback ${feedback.type}`}>
                  <strong>{feedback.title}</strong>
                  <p>{feedback.body}</p>
                </div>
              )}
              {aiFeedback && (
                <div className={`feedback ${aiFeedback.type}`}>
                  <strong>{aiFeedback.title}</strong>
                  <p>{aiFeedback.body}</p>
                </div>
              )}
            </aside>
          </section>
        </main>
      )}

      {screen === "win" && (
        <main className="screen win-screen">
          <Trophy size={70} />
          <h2>{t("win.title")}</h2>
          <p>{t("win.cleared", { difficulty: difficultyLabel })}</p>
          <div className="stats">
            <span>
              <strong>{score}</strong>
              {t("win.total_score")}
            </span>
            <span>
              <strong>{totalTime}s</strong>
              {t("win.time_used")}
            </span>
            <span>
              <strong>{hintsUsed}</strong>
              {t("win.hints_used")}
            </span>
          </div>
          <button className="primary big" onClick={() => startGame(difficulty)}>
            <RotateCcw size={17} /> {t("win.play_again")}
          </button>
        </main>
      )}

      {aiSettingsOpen && (
        <AISettingsModal
          providers={aiProviders}
          settings={aiSettings}
          onChange={setAiSettings}
          onClose={() => setAiSettingsOpen(false)}
        />
      )}
    </>
  );
}

const rootElement = document.getElementById("root");

if (rootElement) {
  createRoot(rootElement).render(<App />);
}
