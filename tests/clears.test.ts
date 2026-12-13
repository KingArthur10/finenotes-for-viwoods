import { describe, expect, it } from "vitest";
import { CLEAR_AFTER_PAINT_MS, StrokeClears, type Timers, UNTOLD_CLEAR_MS } from "../src/clears";
import type { ScreenRect } from "../src/fast-ink";

/** Timers run by hand: `advance(ms)` runs what falls due, in order. */
function fakeClock(): Timers & { advance(ms: number): void } {
  let now = 0;
  let next = 1;
  const due = new Map<number, { at: number; run: () => void }>();
  return {
    set(run, ms) {
      due.set(next, { at: now + ms, run });
      return next++;
    },
    clear(id) {
      due.delete(id);
    },
    advance(ms) {
      const end = now + ms;
      for (;;) {
        const first = [...due.entries()]
          .filter(([, t]) => t.at <= end)
          .sort((a, b) => a[1].at - b[1].at)[0];
        if (!first) break;
        due.delete(first[0]);
        now = first[1].at;
        first[1].run();
      }
      now = end;
    },
  };
}

const A: ScreenRect = [0, 0, 10, 10];
const B: ScreenRect = [20, 20, 30, 30];

function setup() {
  const clock = fakeClock();
  const cleared: ScreenRect[] = [];
  const clears = new StrokeClears(clock, (r) => cleared.push(r));
  return { clock, cleared, clears };
}

describe("StrokeClears", () => {
  it("clears a stroke a moment after FineNotes painted it", () => {
    const { clock, cleared, clears } = setup();
    clears.ended(A);
    clock.advance(100);
    expect(cleared).toEqual([]);
    clears.painted();
    clock.advance(CLEAR_AFTER_PAINT_MS - 1);
    expect(cleared).toEqual([]);
    clock.advance(1);
    expect(cleared).toEqual([A]);
    clock.advance(UNTOLD_CLEAR_MS);
    expect(cleared).toEqual([A]);
  });

  it("clears a stroke FineNotes never tells of", () => {
    const { clock, cleared, clears } = setup();
    clears.ended(A);
    clock.advance(UNTOLD_CLEAR_MS);
    expect(cleared).toEqual([A]);
    expect(clears.pending).toBe(0);
  });

  it("takes each painted stroke as the oldest waiting", () => {
    const { clock, cleared, clears } = setup();
    clears.ended(A);
    clears.ended(B);
    clears.painted();
    clock.advance(CLEAR_AFTER_PAINT_MS);
    expect(cleared).toEqual([A]);
    clears.painted();
    clock.advance(CLEAR_AFTER_PAINT_MS);
    expect(cleared).toEqual([A, B]);
  });

  it("ignores a painted stroke with none waiting (a finger's, a mouse's)", () => {
    const { clock, cleared, clears } = setup();
    clears.painted();
    clears.ended(A);
    clock.advance(CLEAR_AFTER_PAINT_MS);
    expect(cleared).toEqual([]);
    clock.advance(UNTOLD_CLEAR_MS);
    expect(cleared).toEqual([A]);
  });

  it("forgets everything when dropped", () => {
    const { clock, cleared, clears } = setup();
    clears.ended(A);
    clears.ended(B);
    clears.painted();
    clears.drop();
    clock.advance(UNTOLD_CLEAR_MS * 2);
    expect(cleared).toEqual([]);
    expect(clears.pending).toBe(0);
  });
});
