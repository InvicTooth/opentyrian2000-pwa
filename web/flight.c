#include <emscripten.h>
#include "keyboard.h"

// Only the level boundaries in tyrian2.c use relative mode outside overlays.
extern __typeof__(mouseSetRelative) __real_mouseSetRelative;
void __wrap_mouseSetRelative(bool enabled)
{
    __real_mouseSetRelative(enabled);
    EM_ASM({ Module.pad.mode($0 ? "flight" : "menu"); }, enabled);
}

static void web_overlay(bool open)
{
    __real_mouseSetRelative(!open);
    EM_ASM({
        // Mirror the HUD backup on entry, restoring it after Escape or Resume.
        Module.menu.copy($0 ? 1 : 0, $0 ? 0 : 1);
        Module.pad.mode($0 ? "overlay" : "flight");
    }, open);
}

#include "../local/mainint_web.c"
