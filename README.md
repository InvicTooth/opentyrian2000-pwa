# OpenTyrian2000 PWA

A Svelte launcher and WebAssembly build of [OpenTyrian2000](https://github.com/KScl/opentyrian2000). The port adds offline caching, browser saves, touch controls, automatic pause and a localized text layer. The engine is pinned as a Git submodule.

This repository contains code only. Bring your own Tyrian 2000 game files and launcher artwork. The original text, game translations and compiled game are excluded.

## Local build

1. Clone with `git clone --recurse-submodules https://github.com/InvicTooth/opentyrian2000-pwa.git`. For an existing clone run `git submodule update --init --recursive`.
2. Install mise and patch. Run `mise install` and `mise exec -- bun install --frozen-lockfile`. Install and activate Emscripten 4.0.23 in `local/emsdk` with emsdk.
3. Put the game data described in `opentyrian2000/README` in `opentyrian2000/data` with lowercase filenames. Only put runtime data in this folder. The build packages its entire contents.
4. Supply `public/title.png` (640×400), `public/ship.png` (93×110), `public/web-edition.svg`, `public/favicon.png`, `public/icon-192.png` and `public/icon-512.png`. Put the licensed font and its notice in `public/fonts/D2KodingLigatureNerdFontPropo-Bold.woff2` and `public/fonts/D2Koding-OFL.txt`.
5. Run `mise run extract` to generate English JSON locally. To enable Korean game text, supply matching JSON in `locales/ko`. Without a game language pack, the engine uses native English.
6. Run `mise run check` to validate and build, then `mise exec -- bun run preview` to serve the PWA locally. Output goes to `dist`.

## Mobile UI gallery

Start `bun run dev` and open `/gallery.html` on the development server. Run `bun tools/gallery.ts "<Chrome for Testing executable>" http://127.0.0.1:5173` with the server's port to generate or refresh the game scenes in `local/gallery/`. The comparison grid renders the actual touch controls over fixed game frames. Switch between flight, combat settings, the game menu and the title screen, or select a resolution to inspect it. Safe areas are simulated in CSS pixels.

## Distribution

The web port is licensed under [GPL-2.0-or-later](LICENSE). See the engine's COPYING file and the notices in individual sources. The build applies `web/game_menu.patch` to a temporary copy of the original menu.

Before distributing a build, publish the matching source, including any changes to the engine or build scripts. Set `VITE_SOURCE_REVISION` to that public commit SHA when building so the launcher links to the exact revision. Keep that revision available for as long as the binaries are offered.

For Cloudflare Workers, use Node.js 22.18+ with the project's `cf` CLI. Select the intended account with `CLOUDFLARE_ACCOUNT_ID` and verify it with `cf auth whoami`. From a clean, published checkout, run `VITE_SOURCE_REVISION=$(git rev-parse HEAD) bun run build`, then `cf deploy dist --dry-run` and `cf deploy dist`. Only the contents of `dist` are served by the `tyrian2000` Worker.

Game data, extracted text, translations, artwork and fonts have separate rights. Check permissions before redistributing those materials.
