import { render, screen, waitFor, cleanup } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import i18n from "../client/src/i18n";
import en from "../client/src/i18n/en.json";
import hi from "../client/src/i18n/hi.json";
import te from "../client/src/i18n/te.json";
import { App, evaluateRule, evaluateStatement, formatTime } from "../client/src/main.jsx";
import { listAiProviders, requestAiAssistance } from "../client/src/services/aiClient.js";

const levels = [
  {
    id: "first-suspects",
    title: "The First Suspects",
    desc: "Two strangers make claims about each other.",
    timeLimit: 90,
    suspects: [
      { id: "alice", name: "Alice", initials: "AL", av: "av-purple" },
      { id: "bob", name: "Bob", initials: "BO", av: "av-teal" }
    ],
    statements: [{ speaker: "alice", text: "Bob is a liar.", rule: { type: "role", suspect: "bob", role: "liar" } }],
    hint: "Start with Alice.",
    explanation: "Alice truthfully identifies Bob as a liar."
  },
  {
    id: "three-witnesses",
    title: "The Three Witnesses",
    desc: "Three people saw something.",
    timeLimit: 100,
    suspects: [],
    statements: []
  },
  {
    id: "courtroom",
    title: "The Courtroom",
    desc: "Four defendants.",
    timeLimit: 120,
    suspects: [],
    statements: []
  }
];

const aiProviders = [
  {
    id: "ollama",
    label: "Ollama",
    defaultModel: "llama3.1",
    models: ["llama3.1", "mistral"],
    requiresKey: false,
    isLocal: true,
    available: true
  },
  {
    id: "openai",
    label: "OpenAI",
    defaultModel: "gpt-4o-mini",
    models: ["gpt-4o-mini"],
    requiresKey: true,
    isLocal: false,
    available: true
  }
];

function mockFetch(nextLevels = levels, nextProviders = aiProviders) {
  vi.stubGlobal(
    "fetch",
    vi.fn((url, options = {}) => {
      if (url === "/api/ai/providers") {
        return Promise.resolve({
          ok: true,
          json: vi.fn().mockResolvedValue({ providers: nextProviders })
        });
      }

      if (url === "/api/ai/hint" || url === "/api/ai/explain") {
        return Promise.resolve({
          ok: true,
          json: vi.fn().mockResolvedValue({
            provider: "ollama",
            model: "llama3.1",
            mode: url.endsWith("explain") ? "explain" : "hint",
            text: "AI says to test Alice first."
          })
        });
      }

      if (options.method === "POST") {
        return Promise.resolve({
          ok: true,
          json: vi.fn().mockResolvedValue({ correct: false, consistent: false })
        });
      }

      return Promise.resolve({
        ok: true,
        json: vi.fn().mockResolvedValue({ levels: nextLevels })
      });
    })
  );
}

function flattenKeys(value, prefix = "") {
  if (Array.isArray(value)) {
    return value.flatMap((item, index) => flattenKeys(item, `${prefix}.${index}`));
  }

  if (value && typeof value === "object") {
    return Object.entries(value).flatMap(([key, item]) => flattenKeys(item, prefix ? `${prefix}.${key}` : key));
  }

  return [prefix];
}

beforeEach(async () => {
  window.localStorage.clear();
  await i18n.changeLanguage("en");
});

afterEach(async () => {
  // Unmount any mounted components before resetting globals or i18n state
  cleanup();
  vi.unstubAllGlobals();
  window.localStorage.clear();
  await i18n.changeLanguage("en");
});

describe("client app", () => {
  it("renders the home screen after loading levels", async () => {
    mockFetch();

    render(<App />);

    expect(screen.getByText("Loading puzzles...")).toBeInTheDocument();
    expect(await screen.findByRole("heading", { name: /uncover the/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /start playing/i })).toBeInTheDocument();
  });

  it("allows difficulty selection", async () => {
    mockFetch();
    const user = userEvent.setup();

    render(<App />);

    const medium = await screen.findByRole("button", { name: /medium/i });
    await user.click(medium);

    await waitFor(() => expect(medium).toHaveClass("active"));
  });

  it("switches language instantly and persists the selection", async () => {
    mockFetch();
    const user = userEvent.setup();

    render(<App />);

    const selector = await screen.findByLabelText("Language");
    await user.selectOptions(selector, "hi");

    expect(window.localStorage.getItem("i18nextLng")).toBe("hi");
    expect(await screen.findByRole("button", { name: /खेल शुरू करें/i })).toBeInTheDocument();
  });

  it("falls back to API puzzle text when a puzzle translation key is missing", async () => {
    mockFetch([
      {
        ...levels[0],
        id: "untranslated-case",
        title: "Fallback Case",
        desc: "This description comes from the API.",
        statements: [
          {
            speaker: "alice",
            text: "Fallback statement from API.",
            rule: { type: "role", suspect: "bob", role: "liar" }
          }
        ]
      }
    ]);
    const user = userEvent.setup();

    render(<App />);

    await user.click(await screen.findByRole("button", { name: /start playing/i }));

    expect(await screen.findByRole("heading", { name: "Fallback Case" })).toBeInTheDocument();
    expect(screen.getByText("Fallback statement from API.")).toBeInTheDocument();
  });

  it("renders AI settings with provider, model, and local-only controls", async () => {
    mockFetch();
    const user = userEvent.setup();

    render(<App />);

    await user.click(await screen.findByRole("button", { name: /start playing/i }));
    await user.click(await screen.findByRole("button", { name: /ai settings/i }));

    expect(screen.getByRole("dialog", { name: /provider settings/i })).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText("Provider"), "openai");
    expect(screen.getByLabelText("BYOK token")).toBeInTheDocument();

    await user.click(screen.getByLabelText("Local-only privacy mode"));
    expect(screen.getByLabelText("Provider")).toHaveValue("ollama");
    expect(screen.queryByLabelText("BYOK token")).not.toBeInTheDocument();
  });

  it("requests an AI hint without storing BYOK values", async () => {
    mockFetch();
    const user = userEvent.setup();

    render(<App />);

    await user.click(await screen.findByRole("button", { name: /start playing/i }));
    await user.click(await screen.findByRole("button", { name: /^ai hint$/i }));

    expect(await screen.findByText("AI says to test Alice first.")).toBeInTheDocument();
    expect(window.localStorage.getItem("openai")).toBeNull();
  });

  it("normalizes AI client success and error responses", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce({
          ok: true,
          json: vi.fn().mockResolvedValue({})
        })
        .mockResolvedValueOnce({
          ok: false,
          json: vi.fn().mockResolvedValue({ message: "Provider failed" })
        })
    );

    await expect(listAiProviders()).resolves.toEqual([]);
    await expect(requestAiAssistance("hint", {})).rejects.toThrow("Provider failed");
  });

  it("keeps identical translation keys across supported languages", () => {
    const englishKeys = flattenKeys(en).sort();

    expect(flattenKeys(hi).sort()).toEqual(englishKeys);
    expect(flattenKeys(te).sort()).toEqual(englishKeys);
  });

  it("formats time and evaluates helper logic", () => {
    const assignments = { alice: "truth", bob: "liar" };
    const rule = { type: "role", suspect: "bob", role: "liar" };

    expect(formatTime(65)).toBe("1:05");
    expect(evaluateRule(rule, assignments)).toBe(true);
    expect(evaluateStatement({ speaker: "alice", rule }, assignments)).toEqual({
      evaluated: true,
      consistent: true
    });
  });
});
