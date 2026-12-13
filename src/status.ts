/**
 * The status the command shows: whether FineNotes and the companion were
 * found, and whether preview ink is drawn.
 *
 * PURE: no DOM, no Obsidian.
 */

import type { ViwoodsPresence } from "./viwoods-link";

/** What the status is made from. */
export interface StatusFacts {
  android: boolean;
  enabled: boolean;
  fineNotes: boolean;
  companion: ViwoodsPresence;
  version: string | null;
  drawing: boolean;
  failures: number;
}

/** The status as one short line for each fact that matters now. */
export function statusText(f: StatusFacts): string {
  if (!f.android) return "Preview ink runs on Android only: the companion is an Android app.";
  if (!f.enabled) return "Preview ink is off in this plugin's settings.";
  if (!f.fineNotes) {
    return "FineNotes with its extension API (version 1) was not found. Preview ink starts once it is.";
  }
  if (f.companion !== "present") {
    return "FineNotes Viwoods Companion was not found on this tablet. Install it, open it once, and come back to Obsidian.";
  }
  const lines = [`FineNotes Viwoods Companion ${f.version || "(version unknown)"} found.`];
  lines.push(
    f.drawing ? "Preview ink is on." : "Preview ink is idle: open a notebook with the pen.",
  );
  if (f.failures > 0)
    lines.push(`Lost the companion ${f.failures} time(s) since Obsidian started.`);
  return lines.join("\n");
}
