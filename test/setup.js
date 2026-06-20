import "@testing-library/jest-dom/vitest";
import { afterEach, vi } from "vitest";
import { cleanup } from "@testing-library/react";

// Ensure every test unmounts and mocks are reset/ restored to avoid leaks and warnings
afterEach(() => {
  cleanup();
  try {
    // reset mocks and restore implementations
    vi.resetAllMocks();
    vi.restoreAllMocks();
  } catch (e) {
    // ignore when vi not present in certain environments
  }
  if (typeof window !== "undefined" && window.localStorage) {
    window.localStorage.clear();
  }
});
