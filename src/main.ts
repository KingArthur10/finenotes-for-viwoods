/**
 * FineNotes for Viwoods: on a Viwoods tablet with FineNotes Viwoods
 * Companion installed, the pen's stroke in a FineNotes notebook shows on
 * the e-ink panel at once, drawn by Viwoods' own fast-ink engine, and
 * FineNotes' ink takes its place a moment later (`companion.ts`).
 *
 * It works through FineNotes' extension API (`finenotes.ts`). Without
 * FineNotes, without the API, off Android or without the companion, it
 * does nothing.
 */

import { Notice, Platform, Plugin } from "obsidian";
import { ViwoodsCompanion } from "./companion";
import { type FineNotesApi, findFineNotes, type PluginHost, previewSource } from "./finenotes";
import { DEFAULT_SETTINGS, type Settings, ViwoodsSettingTab } from "./settings";
import { statusText } from "./status";

export default class FineNotesForViwoods extends Plugin {
  override settings: Settings = { ...DEFAULT_SETTINGS };
  /** FineNotes' API as last found, and how to stop hearing from it. */
  private api: FineNotesApi | null = null;
  private stopHearing: (() => void) | null = null;

  readonly companion = new ViwoodsCompanion({
    enabled: () => this.settings.previewInk && this.api !== null,
    source: () => (this.api ? previewSource(this.api) : null),
  });

  override async onload(): Promise<void> {
    this.settings = { ...DEFAULT_SETTINGS, ...((await this.loadData()) as Partial<Settings>) };
    this.addSettingTab(new ViwoodsSettingTab(this.app, this));
    this.addCommand({
      id: "show-status",
      name: "Show companion status",
      callback: async () => new Notice(await this.checkNow(), 10_000),
    });
    this.app.workspace.onLayoutReady(() => {
      this.companion.install(this);
      // FineNotes may load, update or be switched off after this plugin.
      this.registerEvent(
        this.app.workspace.on("active-leaf-change", () => this.lookForFineNotes()),
      );
      this.registerEvent(this.app.workspace.on("layout-change", () => this.lookForFineNotes()));
      this.lookForFineNotes();
    });
    this.register(() => this.hear(null));
  }

  async saveSettings(): Promise<void> {
    await this.saveData(this.settings);
    this.companion.settingsChanged();
  }

  /** Look for FineNotes and the companion again, then give the status. */
  async checkNow(): Promise<string> {
    this.lookForFineNotes();
    if (Platform.isAndroidApp === true && this.settings.previewInk && this.api) {
      await this.companion.find();
    }
    return this.status();
  }

  /** The status, for the command and the settings. */
  status(): string {
    this.lookForFineNotes();
    const report = this.companion.report();
    return statusText({
      android: Platform.isAndroidApp === true,
      enabled: this.settings.previewInk,
      fineNotes: this.api !== null,
      companion: report.companion,
      version: report.version,
      drawing: report.drawing,
      failures: report.failures,
    });
  }

  /** Find FineNotes' API again; when it came, went or changed, start over with it. */
  private lookForFineNotes(): void {
    const api = findFineNotes(this.app as unknown as PluginHost);
    if (api === this.api) return;
    this.hear(api);
    this.companion.settingsChanged();
  }

  private hear(api: FineNotesApi | null): void {
    this.stopHearing?.();
    this.stopHearing = null;
    this.api = api;
    if (api) this.stopHearing = api.on("pages-changed", () => this.companion.refresh());
  }
}
