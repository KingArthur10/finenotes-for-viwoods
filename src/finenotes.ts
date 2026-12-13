/**
 * FineNotes, as this plugin sees it: its extension API, and the notebook in
 * front turned into what preview ink needs (`companion.ts`).
 *
 * PROVISIONAL. FineNotes' extension API is not merged yet (see
 * Joost-8/FineNotes#509): its maintainer listed what version 1 will hold,
 * pen down and up, stroke saved (with its rectangle), the pages on screen
 * changed; the current tool, colour and width, and where the pages are on
 * screen; a command and a settings section. The names and shapes below are
 * this plugin's guess at it, kept to this one file, so that the real API
 * replaces only this file. Until FineNotes has an API of a version this
 * plugin knows, {@link findFineNotes} finds none and preview ink stays off:
 * nothing is sent to the companion.
 *
 * No DOM is touched here: the pane element is only passed along.
 */

import type { Box } from "./fast-ink";
import type { PreviewInk, PreviewSource } from "./companion";

/** FineNotes' plugin id. */
export const FINENOTES_ID = "finenotes";

/** The API version this plugin speaks. */
export const API_VERSION = 1;

/** The pen in hand, as FineNotes reads it. */
export interface FineNotesPen {
  /** The tool in hand: preview ink is drawn for `"pen"` only. */
  tool: string;
  /** `#rrggbb`. */
  color: string;
  /** The line's width, page px. */
  width: number;
}

/** Where the pages of the notebook in front are on screen. */
export interface FineNotesPages {
  /** The drawing surface: what the pages are drawn in. */
  pane: HTMLElement;
  /** Each page on screen, client px: a board's is the whole pane. */
  pages: Box[];
  /** CSS px per page px. */
  scale: number;
}

/** What FineNotes tells of, as it happens. */
export type FineNotesEvent = "pen-down" | "pen-up" | "stroke-saved" | "pages-changed";

/** FineNotes' extension API, as this plugin expects it (provisional). */
export interface FineNotesApi {
  readonly version: number;
  /** The pen in hand in the notebook in front; null when no notebook is, or the pen draws nothing there. */
  pen(): FineNotesPen | null;
  /** Where the pages are; null when no notebook is in front. */
  pages(): FineNotesPages | null;
  /** Hear of `event`; the returned function stops it. */
  on(event: FineNotesEvent, handler: () => void): () => void;
}

/** Enough of Obsidian's `App` to find another plugin by its id. */
export interface PluginHost {
  plugins?: { getPlugin?(id: string): unknown };
}

/** FineNotes' API, when FineNotes is loaded and speaks {@link API_VERSION}. */
export function findFineNotes(app: PluginHost): FineNotesApi | null {
  const plugin = app.plugins?.getPlugin?.(FINENOTES_ID);
  if (typeof plugin !== "object" || plugin === null) return null;
  const api = (plugin as { api?: unknown }).api;
  if (typeof api !== "object" || api === null) return null;
  const a = api as Partial<FineNotesApi>;
  if (a.version !== API_VERSION) return null;
  if (typeof a.pen !== "function" || typeof a.pages !== "function" || typeof a.on !== "function") {
    return null;
  }
  return api as FineNotesApi;
}

/** The notebook in front, through FineNotes' API, as preview ink reads it. */
export function previewSource(api: FineNotesApi): PreviewSource {
  return {
    get previewPane() {
      return api.pages()?.pane ?? null;
    },
    previewInk(): PreviewInk | null {
      const pen = api.pen();
      if (!pen || pen.tool !== "pen") return null;
      const where = api.pages();
      if (!where || !(where.scale > 0)) return null;
      return { color: pen.color, size: pen.width, scale: where.scale, pages: where.pages };
    },
  };
}
