import { describe, expect, it } from "vitest";
import {
  API_VERSION,
  type FineNotesApi,
  type FineNotesPages,
  type FineNotesPen,
  findFineNotes,
  previewSource,
} from "../src/finenotes";

const PANE = { id: "pane" } as unknown as HTMLElement;
const PAGES: FineNotesPages = {
  pane: PANE,
  pages: [{ left: 60, top: 100, right: 660, bottom: 900 }],
  scale: 0.75,
};
const PEN: FineNotesPen = { tool: "pen", color: "#1971c2", width: 3 };

function fakeApi(over: Partial<FineNotesApi> = {}): FineNotesApi {
  return {
    version: API_VERSION,
    pen: () => PEN,
    pages: () => PAGES,
    on: () => () => {},
    ...over,
  };
}

const appWith = (plugin: unknown) => ({
  plugins: { getPlugin: (id: string) => (id === "finenotes" ? plugin : null) },
});

describe("findFineNotes", () => {
  it("finds FineNotes' API of the version this plugin speaks", () => {
    const api = fakeApi();
    expect(findFineNotes(appWith({ api }))).toBe(api);
  });

  it("finds nothing without FineNotes, without its API, or with another version", () => {
    expect(findFineNotes({})).toBeNull();
    expect(findFineNotes(appWith(null))).toBeNull();
    expect(findFineNotes(appWith({}))).toBeNull();
    expect(findFineNotes(appWith({ api: fakeApi({ version: 2 }) }))).toBeNull();
  });

  it("finds nothing when the API lacks what preview ink needs", () => {
    const { pen: _pen, ...partial } = fakeApi();
    expect(findFineNotes(appWith({ api: partial }))).toBeNull();
  });
});

describe("previewSource", () => {
  const pane = { left: 0, top: 0, right: 720, bottom: 960 };

  it("gives the pen and the pages", () => {
    const source = previewSource(fakeApi());
    expect(source.previewPane).toBe(PANE);
    expect(source.previewInk(pane)).toEqual({
      color: "#1971c2",
      size: 3,
      scale: 0.75,
      pages: PAGES.pages,
    });
  });

  it("gives no ink for any tool but the pen, or where the pen draws nothing", () => {
    expect(
      previewSource(fakeApi({ pen: () => ({ ...PEN, tool: "eraser" }) })).previewInk(pane),
    ).toBeNull();
    expect(previewSource(fakeApi({ pen: () => null })).previewInk(pane)).toBeNull();
  });

  it("gives nothing without a notebook in front", () => {
    const source = previewSource(fakeApi({ pages: () => null }));
    expect(source.previewPane).toBeNull();
    expect(source.previewInk(pane)).toBeNull();
  });

  it("gives no ink at a scale that makes no sense", () => {
    expect(
      previewSource(fakeApi({ pages: () => ({ ...PAGES, scale: 0 }) })).previewInk(pane),
    ).toBeNull();
  });
});
