#!/bin/sh
set -eu

{
  sed -n "1,/^\*\//p" opentyrian2000/src/mtrand.c
  head -n 19 opentyrian2000/src/opl.c
  cat node_modules/svelte/LICENSE.md node_modules/workbox-core/LICENSE
} > public/engine/NOTICES.txt
