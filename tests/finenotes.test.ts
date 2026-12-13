import { describe, expect, it } from "vitest";
import { API_FEATURES, type FineNotesApi, type NotebookState } from "../src/extension-api";
import { boxOfRect, findFineNotes, previewSource, usableApi } from "../src/finenotes";

const NOTEBOOK: NotebookState = {
  path: "Notes/Ink.finenotes",
  pane: { left: 0, top: 80, width: 720, height: 880 },
  pages: [{ left: 60, top: 100, width: 600, height: 800 }],
  zoom: 0.75,
  pen: { tool: "pen", color: "#1971c2", width: 2.25 },
  readOnly: false,
};

function fakeApi(
  over: Partial<FineNotesApi> = {},
  features: readonly string[] = API_FEATURES,
): FineNotesApi {
  return {
    version: "1.0.0",
    supports: (f) => features.includes(f),
    on: () => () => {},
    activeNotebook: () => NOTEBOOK,
    addSettings: () => () => {},
    ...over,
  };
}

const appWith = (plugin: unknown) => ({
  plugins: { plugins: { finenotes: plugin as { api?: unknown } } },
});

describe("findFineNotes", () => {
  it("finds FineNotes' API of version 1", () => {
    const api = fakeApi();
    expect(findFineNotes(appWith({ api }))).toBe(api);
    const later = fakeApi({ version: "1.4.2" });
    expect(findFineNotes(appWith({ api: later }))).toBe(later);
  });

  it("finds nothing without FineNotes, without its API, or with another major version", () => {
    expect(findFineNotes({})).toBeNull();
    expect(findFineNotes({ plugins: { plugins: {} } })).toBeNull();
    expect(findFineNotes(appWith({}))).toBeNull();
    expect(findFineNotes(appWith({ api: fakeApi({ version: "2.0.0" }) }))).toBeNull();
    expect(findFineNotes(appWith({ api: fakeApi({ version: "x" }) }))).toBeNull();
  });
});

describe("usableApi", () => {
  it("takes an API offering what preview ink needs, settings or not", () => {
    const api = fakeApi(
      {},
      API_FEATURES.filter((f) => f !== "settings"),
    );
    expect(usableApi(api)).toBe(api);
  });

  it("refuses an API missing a feature preview ink needs", () => {
    expect(
      usableApi(
        fakeApi(
          {},
          API_FEATURES.filter((f) => f !== "stroke-saved"),
        ),
      ),
    ).toBeNull();
    // After FineNotes unloads, its API supports nothing.
    expect(usableApi(fakeApi({}, []))).toBeNull();
  });

  it("refuses what is not an API", () => {
    expect(usableApi(undefined)).toBeNull();
    expect(usableApi({ version: "1.0.0" })).toBeNull();
  });
});

describe("previewSource", () => {
  it("gives the pane, the pen and the pages as boxes", () => {
    expect(previewSource(fakeApi()).preview()).toEqual({
      pane: { left: 0, top: 80, right: 720, bottom: 960 },
      ink: {
        color: "#1971c2",
        width: 2.25,
        pages: [{ left: 60, top: 100, right: 660, bottom: 900 }],
      },
    });
  });

  it("gives nothing for the highlighter, another tool, or a pen of no width", () => {
    const withPen = (pen: NotebookState["pen"]) =>
      previewSource(fakeApi({ activeNotebook: () => ({ ...NOTEBOOK, pen }) })).preview();
    expect(withPen({ tool: "highlighter", color: "#ffd43b", width: 12 })).toBeNull();
    expect(withPen(null)).toBeNull();
    expect(withPen({ tool: "pen", color: "#000000", width: 0 })).toBeNull();
  });

  it("gives nothing without a notebook in front, or in one that cannot be written in", () => {
    expect(previewSource(fakeApi({ activeNotebook: () => null })).preview()).toBeNull();
    const readOnly = { ...NOTEBOOK, readOnly: true };
    expect(previewSource(fakeApi({ activeNotebook: () => readOnly })).preview()).toBeNull();
  });
});

describe("boxOfRect", () => {
  it("turns width and height into right and bottom", () => {
    expect(boxOfRect({ left: 5, top: 6, width: 10, height: 20 })).toEqual({
      left: 5,
      top: 6,
      right: 15,
      bottom: 26,
    });
  });
});
