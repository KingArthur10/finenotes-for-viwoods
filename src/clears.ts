/**
 * When a stroke's preview is cleared: once FineNotes has painted the
 * stroke, so its own ink is on the panel before the preview goes and the
 * two never leave a gap between them.
 *
 * FineNotes tells of it with `stroke-saved`, delivered after the frame that
 * draws the stroke. Strokes are told in the order they were written, so
 * each one told is the oldest stroke still waiting. A stroke FineNotes
 * never tells of (it kept no ink: a tap, a stroke off the page) is cleared
 * after {@link UNTOLD_CLEAR_MS}.
 *
 * PURE: the timers are handed in.
 */

import type { ScreenRect } from "./fast-ink";

/**
 * How long after FineNotes tells of a painted stroke its preview is
 * cleared, ms: the e-ink panel shows FineNotes' ink first.
 */
export const CLEAR_AFTER_PAINT_MS = 30;

/** How long a stroke's preview stays when FineNotes never tells of it, ms. */
export const UNTOLD_CLEAR_MS = 500;

export interface Timers {
  set(run: () => void, ms: number): number;
  clear(id: number): void;
}

interface Waiting {
  readonly rect: ScreenRect;
  timer: number;
}

export class StrokeClears {
  private readonly waiting: Waiting[] = [];
  private readonly timers = new Set<number>();

  constructor(
    private readonly clock: Timers,
    private readonly clear: (rect: ScreenRect) => void,
  ) {}

  /** A pen stroke ended; its preview covers `rect`. */
  ended(rect: ScreenRect): void {
    const stroke: Waiting = { rect, timer: 0 };
    stroke.timer = this.after(UNTOLD_CLEAR_MS, () => this.finish(stroke, 0));
    this.waiting.push(stroke);
  }

  /** FineNotes painted a stroke: the oldest one waiting. */
  painted(): void {
    const stroke = this.waiting[0];
    if (stroke) this.finish(stroke, CLEAR_AFTER_PAINT_MS);
  }

  /** How many strokes wait for FineNotes. */
  get pending(): number {
    return this.waiting.length;
  }

  /** Forget every stroke and timer (stopping: the companion clears all of it). */
  drop(): void {
    for (const id of this.timers) this.clock.clear(id);
    this.timers.clear();
    this.waiting.length = 0;
  }

  private finish(stroke: Waiting, delay: number): void {
    const at = this.waiting.indexOf(stroke);
    if (at < 0) return;
    this.waiting.splice(at, 1);
    this.cancel(stroke.timer);
    if (delay === 0) this.clear(stroke.rect);
    else this.after(delay, () => this.clear(stroke.rect));
  }

  private after(ms: number, run: () => void): number {
    const id = this.clock.set(() => {
      this.timers.delete(id);
      run();
    }, ms);
    this.timers.add(id);
    return id;
  }

  private cancel(id: number): void {
    this.clock.clear(id);
    this.timers.delete(id);
  }
}
