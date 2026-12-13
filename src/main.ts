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

import { type Events, Notice, Platform, Plugin } from "obsidian";
import { ViwoodsCompanion } from "./companion";
import { API_READY_EVENT, type FineNotesApi, type Unsubscribe } from "./extension-api";
import { findFineNotes, type PluginHost, previewSource, usableApi } from "./finenotes";
import {
  DEFAULT_SETTINGS,
  displayFineNotesSection,
  type Settings,
  ViwoodsSettingTab,
} from "./settings";
import { statusText } from "./status";

export default class FineNotesForViwoods extends Plugin {
  override settings: Settings = { ...DEFAULT_SETTINGS };
  /** FineNotes' API as last found, and how to stop hearing from it. */
  private api: FineNotesApi | null = null;
  private readonly hearing: Unsubscribe[] = [];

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
    // FineNotes may load after this plugin: look for it once Obsidian is ready,
    // and connect again whenever FineNotes is ready anew (an update, a restart).
    this.app.workspace.onLayoutReady(() => {
      this.companion.install(this);
      this.lookForFineNotes();
    });
    this.registerEvent(
      (this.app.workspace as Events).on(API_READY_EVENT, (api: unknown) =>
        this.connect(usableApi(api)),
      ),
    );
    this.register(() => this.connect(null));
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

  private lookForFineNotes(): void {
    this.connect(findFineNotes(this.app as unknown as PluginHost));
  }

  /** Hear from `api` (FineNotes came, or came back updated), or from nothing (it went). */
  private connect(api: FineNotesApi | null): void {
    if (api === this.api) return;
    for (const stop of this.hearing.splice(0)) stop();
    this.api = api;
    if (api) {
      this.hearing.push(
        api.on("view-changed", () => this.companion.refresh()),
        api.on("stroke-saved", () => this.companion.strokePainted()),
        api.on("unload", () => this.connect(null)),
      );
      if (api.supports("settings")) {
        this.hearing.push(
          api.addSettings({
            name: "FineNotes for Viwoods",
            display: (el) => displayFineNotesSection(el, this),
          }),
        );
      }
    }
    this.companion.settingsChanged();
  }
}
