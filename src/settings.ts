/**
 * This plugin's settings: in its own tab, and as a section in FineNotes'
 * settings (Settings › FineNotes › General) when FineNotes offers one.
 */

import { type App, PluginSettingTab, Setting, type SettingDefinitionItem } from "obsidian";
import type FineNotesForViwoods from "./main";

export interface Settings {
  /** Draw each pen stroke at once through FineNotes Viwoods Companion. */
  previewInk: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  previewInk: true,
};

const COMPANION_RELEASES = "https://github.com/KingArthur10/finenotes-viwoods-companion/releases";

const FAST_INK = {
  name: "Viwoods fast ink",
  desc: "With FineNotes Viwoods Companion installed, ink keeps up with the pen in FineNotes notebooks.",
};
const GET_COMPANION = {
  name: "Get the companion app",
  desc: "Install it on the tablet from its APK file, then open it once.",
};
const STATUS = { name: "Status", desc: "Whether FineNotes and the companion were found." };

/** The status row: what was found, and a button to look again. */
function statusRow(setting: Setting, plugin: FineNotesForViwoods): void {
  setting.setDesc(plugin.status());
  setting.addButton((button) =>
    button.setButtonText("Check").onClick(async () => {
      button.setDisabled(true);
      setting.setDesc(await plugin.checkNow());
      button.setDisabled(false);
    }),
  );
}

/** The section in FineNotes' own settings. */
export function displayFineNotesSection(el: HTMLElement, plugin: FineNotesForViwoods): void {
  new Setting(el)
    .setName(FAST_INK.name)
    .setDesc(FAST_INK.desc)
    .addToggle((toggle) =>
      toggle.setValue(plugin.settings.previewInk).onChange(async (on) => {
        plugin.settings.previewInk = on;
        await plugin.saveSettings();
      }),
    );
  new Setting(el)
    .setName(GET_COMPANION.name)
    .setDesc(GET_COMPANION.desc)
    .addButton((button) =>
      button.setButtonText("Releases").onClick(() => window.open(COMPANION_RELEASES)),
    );
  statusRow(new Setting(el).setName(STATUS.name), plugin);
}

export class ViwoodsSettingTab extends PluginSettingTab {
  constructor(
    app: App,
    private readonly plugin: FineNotesForViwoods,
  ) {
    super(app, plugin);
  }

  override getSettingDefinitions(): SettingDefinitionItem[] {
    return [
      {
        ...FAST_INK,
        aliases: ["preview ink", "latency", "lag", "e-ink", "AiPaper"],
        control: { type: "toggle", key: "previewInk", defaultValue: DEFAULT_SETTINGS.previewInk },
      },
      { ...GET_COMPANION, action: () => window.open(COMPANION_RELEASES) },
      { ...STATUS, render: (setting) => statusRow(setting, this.plugin) },
    ];
  }

  override async setControlValue(key: string, value: unknown): Promise<void> {
    if (key === "previewInk") this.plugin.settings.previewInk = value === true;
    await this.plugin.saveSettings();
  }
}
