/**
 * FineNotes, as this plugin sees it: its extension API
 * (`extension-api.ts`, copied from FineNotes), and the notebook in front
 * turned into what preview ink needs (`companion.ts`).
 *
 * PURE: no DOM, no Obsidian.
 */

import type { Box } from "./fast-ink";
import type { PreviewInk, PreviewSource } from "./companion";
import type { ApiFeature, FineNotesApi, ScreenRect } from "./extension-api";

/** FineNotes' plugin id. */
export const FINENOTES_ID = "finenotes";

/** The major version of FineNotes' API this plugin speaks. */
export const API_MAJOR = 1;

/** What preview ink cannot do without. `settings` is used when it is there. */
export const NEEDED_FEATURES: readonly ApiFeature[] = [
  "active-notebook",
  "view-changed",
  "stroke-saved",
  "unload",
];

/** Enough of Obsidian's `App` to find another plugin's API. */
export interface PluginHost {
  plugins?: { plugins?: Record<string, { api?: unknown } | undefined> };
}

/** FineNotes' API, when FineNotes is loaded and offers what preview ink needs. */
export function findFineNotes(app: PluginHost): FineNotesApi | null {
  return usableApi(app.plugins?.plugins?.[FINENOTES_ID]?.api);
}

/**
 * `api` (found, or handed over with FineNotes' ready event), when it is an
 * API of {@link API_MAJOR} that offers {@link NEEDED_FEATURES}; else null.
 */
export function usableApi(api: unknown): FineNotesApi | null {
  if (typeof api !== "object" || api === null) return null;
  const a = api as Partial<FineNotesApi>;
  if (typeof a.version !== "string" || majorOf(a.version) !== API_MAJOR) return null;
  if (typeof a.supports !== "function" || typeof a.on !== "function") return null;
  if (typeof a.activeNotebook !== "function") return null;
  const full = api as FineNotesApi;
  return NEEDED_FEATURES.every((f) => full.supports(f)) ? full : null;
}

function majorOf(version: string): number {
  const major = Number(version.split(".")[0]);
  return Number.isInteger(major) ? major : Number.NaN;
}

/** FineNotes' rectangle (left, top, width, height) as a {@link Box}. */
export function boxOfRect(r: ScreenRect): Box {
  return { left: r.left, top: r.top, right: r.left + r.width, bottom: r.top + r.height };
}

/** The notebook in front, through FineNotes' API, as preview ink reads it. */
export function previewSource(api: FineNotesApi): PreviewSource {
  return {
    preview(): { pane: Box; ink: PreviewInk } | null {
      const notebook = api.activeNotebook();
      if (!notebook || notebook.readOnly) return null;
      const pen = notebook.pen;
      // A highlighter's preview would be a solid line over the text: none is drawn.
      if (!pen || pen.tool !== "pen" || !(pen.width > 0)) return null;
      return {
        pane: boxOfRect(notebook.pane),
        ink: { color: pen.color, width: pen.width, pages: notebook.pages.map(boxOfRect) },
      };
    },
  };
}
