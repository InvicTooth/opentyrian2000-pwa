#!/bin/sh
set -eu

mkdir -p local public/engine
bun tools/artwork.ts
sh tools/title-music.sh
cp opentyrian2000/COPYING public/engine/LICENSE.txt
patch -s -o local/game_menu_web.c opentyrian2000/src/game_menu.c < web/game_menu.patch
patch -s -o local/mainint_web.c opentyrian2000/src/mainint.c < web/mainint.patch
local/emsdk/upstream/emscripten/emcc $(find opentyrian2000/src -name "*.c" ! -name game_menu.c ! -name mainint.c | sort) web/*.c -Iopentyrian2000/src \
  -O2 -DOPENTYRIAN_VERSION="\"$(git -C opentyrian2000 describe --tags 2>/dev/null || echo v2000.20250408-3-gaad5aca)\"" -DNDEBUG -DTARGET_UNIX -DTYRIAN_DIR='"/data"' --use-port=sdl2 \
  -fno-builtin-memcpy -Wl,--wrap=memcpy,--wrap=JE_loadPic,--wrap=JE_clr256,--wrap=fade_black,--wrap=SDL_RenderCopy,--wrap=blit_sprite2x2_clip,--wrap=blit_sprite2x2_filter_clip,--wrap=JE_mouseReplace \
  -Wl,--wrap=JE_scaleInPicture,--wrap=blit_sprite,--wrap=load_cube,--wrap=SDL_FillRect,--wrap=JE_helpBox,--wrap=JE_outCharGlow,--wrap=JE_outText,--wrap=JE_outTextAndDarken,--wrap=JE_outTextAdjust \
  -Wl,--wrap=mouseSetRelative,--wrap=SDL_Delay,--wrap=JE_dString,--wrap=JE_textShade,--wrap=JE_textWidth,--wrap=draw_font_hv,--wrap=draw_font_hv_shadow,--wrap=draw_font_hv_full_shadow -sASYNCIFY -sASYNCIFY_STACK_SIZE=131072 -sSTACK_SIZE=2097152 \
  -sALLOW_MEMORY_GROWTH -sMODULARIZE -sEXPORT_ES6 -sENVIRONMENT=web -sEXIT_RUNTIME \
  -sEXPORTED_FUNCTIONS=_main -sEXPORTED_RUNTIME_METHODS=FS \
  -lidbfs.js --pre-js web/storage.js --preload-file opentyrian2000/data@/data \
  -o public/engine/game.js
