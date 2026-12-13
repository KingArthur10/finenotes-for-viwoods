import { describe, expect, it } from "vitest";
import { type StatusFacts, statusText } from "../src/status";

const ALL_THERE: StatusFacts = {
  android: true,
  enabled: true,
  fineNotes: true,
  companion: "present",
  version: "0.2.2",
  drawing: true,
  failures: 0,
};

describe("statusText", () => {
  it("names the first thing missing", () => {
    expect(statusText({ ...ALL_THERE, android: false })).toMatch(/Android only/);
    expect(statusText({ ...ALL_THERE, enabled: false })).toMatch(/off in this plugin's settings/);
    expect(statusText({ ...ALL_THERE, fineNotes: false })).toMatch(/extension API/);
    expect(statusText({ ...ALL_THERE, companion: "absent" })).toMatch(/not found on this tablet/);
  });

  it("says the companion's version and whether it draws", () => {
    expect(statusText(ALL_THERE)).toBe(
      "FineNotes Viwoods Companion 0.2.2 found.\nPreview ink is on.",
    );
    expect(statusText({ ...ALL_THERE, drawing: false, version: "" })).toMatch(
      /version unknown[\s\S]*idle/,
    );
  });

  it("counts the times the companion was lost", () => {
    expect(statusText({ ...ALL_THERE, failures: 2 })).toMatch(/Lost the companion 2 time/);
  });
});
