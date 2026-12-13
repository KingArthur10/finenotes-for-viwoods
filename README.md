# FineNotes for Viwoods

Instant ink for [FineNotes](https://github.com/Joost-8/FineNotes) on Viwoods
e-ink tablets. Without it, ink drawn through Obsidian trails the pen, because
an e-ink panel is slow to redraw. Viwoods' own note app avoids that with a
fast-ink engine built into the tablet. With this plugin and the
[FineNotes Viwoods Companion](https://github.com/KingArthur10/finenotes-viwoods-companion)
app, FineNotes notebooks use that engine too. The stroke shows the moment
the pen touches the page, and FineNotes' own ink takes its place a moment
later.

> **Status: waiting on a FineNotes release.** This plugin works through
> FineNotes' extension API, version 1
> ([Joost-8/FineNotes#513](https://github.com/Joost-8/FineNotes/pull/513)),
> which is merged but not yet in a release. With a FineNotes that lacks it,
> the plugin stays off and contacts nothing.

## What you need

- A Viwoods tablet (tested on the AiPaper Mini with its EMR pen).
- Obsidian with FineNotes, in a version that has the extension API (1.x).
- FineNotes Viwoods Companion, installed from its APK file from
  [its releases](https://github.com/KingArthur10/finenotes-viwoods-companion/releases)
  and opened once. After that it starts with the tablet.

## Install

The plugin is not in Obsidian's community list yet. Either:

- with [BRAT](https://github.com/TfTHacker/obsidian42-brat): **Add beta
  plugin** and enter `KingArthur10/finenotes-for-viwoods`; or
- by hand: download `main.js` and `manifest.json` from the
  [latest release](https://github.com/KingArthur10/finenotes-for-viwoods/releases/latest)
  into `<your vault>/.obsidian/plugins/finenotes-for-viwoods/`, restart
  Obsidian, and turn the plugin on under Settings → Community plugins.

## How it works

The companion draws only a temporary preview, and only where it is told:
the parts of the pages on screen, minus anything layered over them (a menu,
a popover, a floating toolbar). It draws only while the pen tool is in hand,
in the pen's colour and width. Once FineNotes tells that it has painted
the stroke, the plugin asks the companion to clear that stroke's preview. FineNotes still
draws and saves every stroke itself, so your notebooks are the same with or
without this plugin.

## Privacy and network use

The plugin runs on Android only. It talks to the companion at
`127.0.0.1:47811`, which is the tablet talking to itself, so nothing leaves
the device. It looks for the companion when FineNotes is found and when
Obsidian comes back to the front. Without the companion, each look is one
refused connection. It sends only rectangles on the screen and the pen's
colour and width, never anything from your notes.

## Settings and commands

- **Viwoods fast ink**: on by default. It is in FineNotes' own settings
  (Settings → FineNotes → General → FineNotes for Viwoods), and in this
  plugin's settings tab.
- **Show companion status** (command): whether FineNotes and the companion
  were found, and whether preview ink is on.

## Development

```sh
npm install
npm run dev     # watch build to main.js
npm run gates   # format, lint, typecheck, tests, production build
```

- `src/fast-ink.ts`: where and how to draw the preview (pure).
- `src/viwoods-link.ts`: the companion's protocol 1 over HTTP (pure).
- `src/clears.ts`: when a stroke's preview is cleared (pure).
- `src/companion.ts`: the DOM, timers and requests.
- `src/finenotes.ts`: what this plugin reads from FineNotes' extension API.
- `src/extension-api.ts`: the API's types, copied unchanged from FineNotes
  (`src/api/extension-api.ts`). Copy it again when FineNotes adds to it;
  never edit it here.

## License

GPL-3.0-or-later, like FineNotes and the companion. See [LICENSE](LICENSE).
