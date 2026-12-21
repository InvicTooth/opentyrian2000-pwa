#!/bin/sh
set -eu

mkdir -p local public
src=opentyrian2000/src
local/emsdk/upstream/emscripten/emcc -O2 -I"$src" --use-port=sdl2 -DTYRIAN_DIR='"/data"' \
  -sNODERAWFS -sENVIRONMENT=node tools/title-music.c "$src/lds_play.c" "$src/opl.c" "$src/file.c" \
  -o local/title-music.cjs
node local/title-music.cjs
ffmpeg -v error -y -f s16le -ar 44100 -ac 1 -i local/title.pcm -c:a libopus -b:a 64k public/title.ogg
