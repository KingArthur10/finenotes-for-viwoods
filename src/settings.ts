/**
 * This plugin's settings. Once FineNotes' extension API offers a section in
 * FineNotes' own settings, they move there.
 */

import { type App, PluginSettingTab, type SettingDefinitionItem } from "obsidian";
import type FineNotesForViwoods from "./main";

export interface Settings {
  /** Draw each pen stroke at once through FineNotes Viwoods Companion. */
  previewInk: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  previewInk: true,
};

const COMPANION_RELEASES = "https://github.com/KingArthur10/finenotes-viwoods-companion/releases";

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
        name: "Viwoods fast ink",
        desc: "With FineNotes Viwoods Companion installed, ink keeps up with the pen in FineNotes notebooks.",
        aliases: ["preview ink", "latency", "lag", "e-ink", "AiPaper"],
        control: { type: "toggle", key: "previewInk", defaultValue: DEFAULT_SETTINGS.previewInk },
      },
      {
        name: "Get the companion app",
        desc: "Install it on the tablet from its APK file, then open it once.",
        action: () => window.open(COMPANION_RELEASES),
      },
      {
        name: "Status",
        desc: "Whether FineNotes and the companion were found.",
        render: (setting) => {
          setting.setDesc(this.plugin.status());
          setting.addButton((button) =>
            button.setButtonText("Check").onClick(async () => {
              button.setDisabled(true);
              setting.setDesc(await this.plugin.checkNow());
              button.setDisabled(false);
            }),
          );
        },
      },
    ];
  }

  override async setControlValue(key: string, value: unknown): Promise<void> {
    if (key === "previewInk") this.plugin.settings.previewInk = value === true;
    await this.plugin.saveSettings();
  }
}
