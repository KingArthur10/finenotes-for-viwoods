/**
 * Preview ink through FineNotes Viwoods Companion, on Android
 * (`fast-ink.ts` says what it is; `viwoods-link.ts` speaks to it). This is
 * the part with the DOM, the timers and the network:
 *
 * - it finds the companion when the plugin starts and whenever Obsidian
 *   comes back to the front, once FineNotes is there to draw with;
 * - while the notebook in front has the pen in hand, it keeps the
 *   companion told where the pages are on screen, less whatever is
 *   layered over them, in the pen's colour and width;
 * - once a pen stroke ends and FineNotes tells it has painted it, it has
 *   the stroke's preview cleared (`clears.ts`). A stroke FineNotes did
 *   not keep as ink (a tap, a stroke off the page) is cleared just the same.
 *
 * Without the companion, it costs one refused connection to 127.0.0.1 per
 * look. Nothing about the notes is ever sent: only rectangles and a pen.
 */

import { Platform, type Plugin, requestUrl } from "obsidian";
import {
  type Box,
  PREVIEW_OFF,
  type PreviewState,
  previewRegions,
  previewWidth,
  sameBox,
  strokeClearRect,
} from "./fast-ink";
import { StrokeClears } from "./clears";
import { STATE_REFRESH_MS, ViwoodsLink, type ViwoodsTransport } from "./viwoods-link";

/** Where the companion listens: the loopback address only. */
const COMPANION_URL = "http://127.0.0.1:47811";

/** How long a request may take before the companion counts as gone, ms. */
const REQUEST_TIMEOUT_MS = 2000;

/** The pen and the pages, for preview ink, as the notebook in front has them. */
export interface PreviewInk {
  /** `#rrggbb`. */
  color: string;
  /** The pen's width on screen, CSS px. */
  width: number;
  /** The pages, client px: a board's whole pane. */
  pages: Box[];
}

/** The notebook in front, as preview ink sees it. */
export interface PreviewSource {
  /** The drawing area (client px) and the pen; null while the pen draws nothing here. */
  preview(): { pane: Box; ink: PreviewInk } | null;
}

export interface ViwoodsCompanionHost {
  /** Whether preview ink may be drawn: the setting allows it, and FineNotes is there to draw with. */
  enabled(): boolean;
  /** The notebook in front, if it is one. */
  source(): PreviewSource | null;
}

export class ViwoodsCompanion {
  private readonly link = new ViwoodsLink(transport(), () => performance.now());
  /** The document listened to while running; null when stopped. */
  private doc: Document | null = null;
  private timer = 0;
  private frame = 0;
  private observer: MutationObserver | null = null;
  /** The pen stroke under way: its samples' bounds, client px. */
  private stroke: Box | null = null;
  /** The width the preview is drawn at, screen px, for clearing it. */
  private width = 1;
  /** Ended strokes whose preview waits for FineNotes' ink. */
  private readonly clears = new StrokeClears(
    {
      set: (run, ms) => window.setTimeout(run, ms),
      clear: (id) => window.clearTimeout(id),
    },
    (rect) => this.link.clear(rect),
  );

  constructor(private readonly host: ViwoodsCompanionHost) {}

  /**
   * Run for as long as `plugin` is loaded, on Android only: the companion
   * is an Android app, so nowhere else is there one to find.
   */
  install(plugin: Plugin): void {
    if (Platform.isAndroidApp !== true) return;
    this.start();
    plugin.register(() => this.stop());
    const workspace = plugin.app.workspace;
    plugin.registerEvent(workspace.on("active-leaf-change", () => this.refresh()));
    plugin.registerEvent(workspace.on("layout-change", () => this.refresh()));
  }

  /** Start looking for the companion and keeping it told. */
  private start(): void {
    if (this.doc) return;
    const doc = activeDocument;
    this.doc = doc;
    doc.addEventListener("visibilitychange", this.onVisibility);
    doc.addEventListener("pointerdown", this.onPointerDown, { capture: true, passive: true });
    doc.addEventListener("pointermove", this.onPointerMove, { capture: true, passive: true });
    doc.addEventListener("pointerup", this.onPointerUp, { capture: true, passive: true });
    doc.addEventListener("pointercancel", this.onPointerUp, { capture: true, passive: true });
    // A menu, a modal or a popover opening over the page.
    this.observer = new MutationObserver(() => this.refresh());
    this.observer.observe(doc.body, { childList: true });
    this.timer = window.setInterval(() => this.refresh(), STATE_REFRESH_MS);
    if (this.host.enabled()) void this.find();
  }

  /** Whether preview ink may be drawn changed: the setting, or FineNotes came or went. */
  settingsChanged(): void {
    if (this.doc && this.host.enabled()) void this.find();
    this.refresh();
  }

  /** Stop, and take any preview off the panel. */
  private stop(): void {
    const doc = this.doc;
    if (!doc) return;
    this.doc = null;
    doc.removeEventListener("visibilitychange", this.onVisibility);
    doc.removeEventListener("pointerdown", this.onPointerDown, { capture: true });
    doc.removeEventListener("pointermove", this.onPointerMove, { capture: true });
    doc.removeEventListener("pointerup", this.onPointerUp, { capture: true });
    doc.removeEventListener("pointercancel", this.onPointerUp, { capture: true });
    this.observer?.disconnect();
    this.observer = null;
    window.clearInterval(this.timer);
    window.cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.stroke = null;
    this.clears.drop();
    this.link.off();
  }

  /** FineNotes painted a stroke (its `stroke-saved`): the oldest ended stroke's preview can go. */
  strokePainted(): void {
    this.clears.painted();
  }

  /** Look again whether the companion is there (the setting was turned on, FineNotes arrived). */
  find(): Promise<boolean> {
    if (this.link.present) return Promise.resolve(true);
    return this.link.probe().then((found) => {
      if (found) this.refresh();
      return found;
    });
  }

  /** Tell the companion what is on screen, at the next frame (the page moved, a notebook opened). */
  refresh(): void {
    if (!this.doc || this.frame !== 0 || !this.link.present) return;
    this.frame = window.requestAnimationFrame(() => {
      this.frame = 0;
      this.link.update(this.state());
    });
  }

  /** For the diagnostics export. */
  report(): ReturnType<ViwoodsLink["report"]> & { running: boolean } {
    return { running: this.doc !== null, ...this.link.report() };
  }

  /** What the companion should draw now. Read in a frame, when the layout is fresh anyway. */
  private state(): PreviewState {
    const doc = this.doc;
    if (!this.host.enabled() || doc?.visibilityState !== "visible") return PREVIEW_OFF;
    const preview = this.host.source()?.preview();
    if (!preview) return PREVIEW_OFF;
    const { pane, ink } = preview;
    // FineNotes gives the pane as a rectangle; what lies over it is read from its element.
    const paneEl = paneElementAt(doc, pane);
    if (!paneEl) return PREVIEW_OFF;
    const dpr = window.devicePixelRatio || 1;
    const regions = previewRegions(ink.pages, pane, layersOver(paneEl, pane), dpr);
    if (regions.length === 0) return PREVIEW_OFF;
    this.width = previewWidth(ink.width, dpr);
    return { regions, color: ink.color, width: this.width };
  }

  private readonly onVisibility = (): void => {
    if (this.doc?.visibilityState !== "visible") {
      this.link.off();
      return;
    }
    // Back in front: the companion may have been installed, started or stopped meanwhile.
    if (this.host.enabled()) void this.find().then(() => this.refresh());
  };

  private readonly onPointerDown = (e: PointerEvent): void => {
    if (e.pointerType !== "pen" || !this.link.present) return;
    this.stroke = { left: e.clientX, top: e.clientY, right: e.clientX, bottom: e.clientY };
  };

  private readonly onPointerMove = (e: PointerEvent): void => {
    const s = this.stroke;
    if (!s || e.pointerType !== "pen") return;
    for (const c of e.getCoalescedEvents?.() ?? [e]) {
      s.left = Math.min(s.left, c.clientX);
      s.top = Math.min(s.top, c.clientY);
      s.right = Math.max(s.right, c.clientX);
      s.bottom = Math.max(s.bottom, c.clientY);
    }
  };

  private readonly onPointerUp = (e: PointerEvent): void => {
    if (e.pointerType !== "pen") {
      // A finger lifted: the page may have moved under it.
      this.refresh();
      return;
    }
    const s = this.stroke;
    this.stroke = null;
    if (!s) return;
    this.clears.ended(strokeClearRect(s, this.width, window.devicePixelRatio || 1));
  };
}

/** The companion over HTTP on the loopback address, through Obsidian's `requestUrl`. */
function transport(): ViwoodsTransport {
  const ask = (path: string, init: { method?: string; body?: unknown }): Promise<unknown> =>
    withTimeout(
      requestUrl({
        url: COMPANION_URL + path,
        method: init.method ?? "GET",
        // Plain text, not JSON: the companion reads it the same, with no preflight.
        ...(init.body !== undefined
          ? { contentType: "text/plain", body: JSON.stringify(init.body) }
          : {}),
      }).then((r) => r.json as unknown),
    );
  return {
    get: (path) => ask(path, {}),
    post: (path, body) => ask(path, { method: "POST", body }),
  };
}

function withTimeout<T>(p: Promise<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = window.setTimeout(() => reject(new Error("timeout")), REQUEST_TIMEOUT_MS);
    p.then(
      (v) => {
        window.clearTimeout(timer);
        resolve(v);
      },
      (e: unknown) => {
        window.clearTimeout(timer);
        reject(e instanceof Error ? e : new Error(String(e)));
      },
    );
  });
}

function boxOf(r: DOMRect): Box {
  return { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
}

/**
 * The element FineNotes draws the pages in, found from its rectangle
 * `pane`: among the elements at the pane's middle (topmost first, so
 * through a menu over it) and their ancestors, those that fill exactly
 * `pane`. Of those, the one holding a canvas as big as the pane (FineNotes'
 * surface, whose own layers, its canvases and scroller, are no cover);
 * else the outermost. Not a wrapper round the surface that happens to be
 * as big: a page sidebar laid over the page in a narrow pane is in it.
 * Null when none is found: no preview is drawn then.
 */
function paneElementAt(doc: Document, pane: Box): Element | null {
  const x = (pane.left + pane.right) / 2;
  const y = (pane.top + pane.bottom) / 2;
  const fills = (el: Element): boolean => sameBox(boxOf(el.getBoundingClientRect()), pane);
  for (const hit of doc.elementsFromPoint(x, y)) {
    let outermost: Element | null = null;
    for (let el: Element | null = hit; el; el = el.parentElement) {
      if (!fills(el)) {
        if (outermost) break;
        continue;
      }
      outermost = el;
      const canvas = Array.from(el.children).some((c) => c.tagName === "CANVAS" && fills(c));
      if (canvas) return el;
    }
    if (outermost) return outermost;
  }
  return null;
}

/**
 * What is layered over the pane, client px: anything a pen pressed there
 * would land on instead of the page. The pane's siblings at every level up
 * to the body (a floating toolbar, a sidebar, Obsidian's drawers, a menu
 * or a popover on the body) that show, take the pen, overlap the pane and
 * are on top of it where they overlap.
 */
function layersOver(pane: Element, paneBox: Box): Box[] {
  const doc = pane.ownerDocument;
  const out: Box[] = [];
  for (let child: Element = pane; child.parentElement; child = child.parentElement) {
    for (const sibling of Array.from(child.parentElement.children)) {
      // Any element, HTML or SVG: each has a box and a style.
      if (sibling === child) continue;
      const r = sibling.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      const over = {
        left: Math.max(r.left, paneBox.left),
        top: Math.max(r.top, paneBox.top),
        right: Math.min(r.right, paneBox.right),
        bottom: Math.min(r.bottom, paneBox.bottom),
      };
      if (over.right <= over.left || over.bottom <= over.top) continue;
      const style = getComputedStyle(sibling);
      if (style.visibility === "hidden" || style.pointerEvents === "none") continue;
      // Behind the page (a backdrop) is no cover: what is hit in its middle tells.
      const hit = doc.elementFromPoint((over.left + over.right) / 2, (over.top + over.bottom) / 2);
      if (hit && sibling.contains(hit)) out.push(boxOf(r));
    }
  }
  return out;
}
