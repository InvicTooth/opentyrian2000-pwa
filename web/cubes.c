#include <emscripten.h>

// The original pulse crosses the unselected brightness (-5). Keep the
// localized selection visible through the whole cycle, including its minimum.
static int dialog_brightness(int col)
{
    return EM_ASM_INT({ return Module.menu.localized; }) ? -2 + col / 5 : col - 12;
}

// Compile the menu here to access its private cube buffers. Keep UTF-8 in JS.
#include "../local/game_menu_web.c"

extern bool __real_load_cube(int slot, int index);
bool __wrap_load_cube(int slot, int index)
{
    if (!__real_load_cube(slot, index)) return false;
    struct cube_struct *entry = &cube[slot];
    int count = EM_ASM_INT({
        return Module.menu.cube($0, $1, $2, $3);
    }, episodeNum, index, slot, COUNTOF(entry->text));
    if (count < 0) return true;
    snprintf(entry->title, sizeof(entry->title), "@c%d.t", slot);
    snprintf(entry->header, sizeof(entry->header), "@c%d.h", slot);
    for (int line = 0; line < count; line++)
        snprintf(entry->text[line], sizeof(entry->text[line]), "@c%d.%d", slot, line);
    entry->last_line = count;
    return true;
}
