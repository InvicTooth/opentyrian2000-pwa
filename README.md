# OpenTyrian2000 PWA

**English** · [한국어](README.ko.md)

[Play Tyrian 2000 in your browser](https://tyrian2000.voideir.workers.dev/)

A Svelte launcher and WebAssembly build of [OpenTyrian2000](https://github.com/KScl/opentyrian2000). The port adds offline caching, browser saves, touch controls, automatic pause and a localized text layer. The engine is pinned as a Git submodule.

You need a copy of the Tyrian 2000 game data to build locally. The repository includes the launcher illustration, Web Edition logo and font. Game data, extracted text, game translations and compiled binaries are excluded.

## Local build

### Install the tools and dependencies

Use a macOS or Linux shell with Git, Bun, Node.js 22.19 or later, Python 3, `patch` and FFmpeg with the `libopus` encoder installed.

```sh
git clone --recurse-submodules https://github.com/InvicTooth/opentyrian2000-pwa.git
cd opentyrian2000-pwa
bun install --frozen-lockfile
git clone https://github.com/emscripten-core/emsdk.git local/emsdk
local/emsdk/emsdk install 4.0.23
local/emsdk/emsdk activate 4.0.23
```

For an existing checkout, replace the first two lines with `git submodule update --init --recursive` from the repository root. Emscripten installation and activation are one-time steps.

### Prepare game data

Put the game data described in `opentyrian2000/README` in `opentyrian2000/data` with lowercase filenames. Only put runtime data in this folder. The build packages its entire contents.

The engine build generates the title screen, favicon and PWA icons from the local game data. It also renders the title track from `music.mus` to `public/title.ogg` (Opus) for the launcher. To regenerate just the music, run `sh tools/title-music.sh`. The bundled D2Koding font is distributed under the [SIL Open Font License 1.1](public/fonts/D2Koding-OFL.txt).

### Build the engine and web app

From the repository root, extract the English text, compile the engine to WebAssembly and generate the license notices.

```sh
bun tools/extract.ts
sh tools/build-wasm.sh
sh tools/notices.sh
```

Each `locales/<language-tag>/app.json` adds a launcher language at build time. Follow the English schema and set `name` to the language's native name. Add `interface.json` and matching game files to translate gameplay. The launcher uses a saved choice first, then the browser's preferred languages, then English.

Validate the text files, run the Svelte type checker and build the web app into `dist`. The last command serves the build locally.

```sh
bun tools/extract.ts --check
bun run check
bun run build
bun run preview
```

Run `bun run dev` for the development server. After changing engine sources, patches or game data, rerun `sh tools/build-wasm.sh` before starting or building the web app.

## Mobile UI gallery

Open `/gallery.html` on the development server. In another terminal, run the following command with your Chrome for Testing executable and server port to generate or refresh the game scenes in `local/gallery/`.

```sh
bun tools/gallery.ts "<Chrome for Testing executable>" http://127.0.0.1:5173
```

The comparison grid renders the actual touch controls over fixed game frames. Switch between flight, combat settings, the game menu and the title screen, or select a resolution to inspect it. Safe areas are simulated in CSS pixels. Rebuild the web app after capturing new scenes to include them in the deployed gallery.

## Distribution

The web port is licensed under [GPL-2.0-or-later](LICENSE). See the engine's COPYING file and the notices in individual sources. The build applies `web/game_menu.patch` and `web/mainint.patch` to temporary copies of the engine source files.

Before distributing a build, publish the matching source, including any changes to the engine or build scripts. Keep that revision available for as long as the binaries are offered.

### Cloudflare Workers

After building the engine, start from a clean checkout of the published commit. Sign in with the project's `cf` CLI on first use and verify the deployment account. To select an account explicitly, set `CLOUDFLARE_ACCOUNT_ID` in your shell. Setting `VITE_SOURCE_REVISION` at build time links the launcher to the published commit.

```sh
bun run cf auth login
bun run cf auth whoami
VITE_SOURCE_REVISION=$(git rev-parse HEAD) bun run build
bun run cf deploy dist --dry-run
```

Review the target Worker and file list, then publish the build.

```sh
bun run cf deploy dist
```

Game data, extracted text, translations, artwork and fonts have separate rights. Check permissions before redistributing those materials.
