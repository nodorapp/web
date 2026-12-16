import { describe, expect, it } from "vitest";
import Home, { meta } from "./home";

// Phase 0 smoke test — proves the test runner is wired into CI.
// Real route coverage (auth redirects, data loading) lands with the
// features themselves in later phases.
describe("home route", () => {
  it("exports a component and page meta", () => {
    expect(typeof Home).toBe("function");
    expect(meta({} as never)).toEqual([{ title: "Nodora Console" }]);
  });
});
