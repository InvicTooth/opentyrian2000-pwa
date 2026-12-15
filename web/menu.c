#include "mainint.h"
#include "vga256d.h"
#include "font.h"
#include "fonthand.h"
#include "game_menu.h"
#include "mouse.h"
#include "sprite.h"
#include "palette.h"
#include "picload.h"
#include "video.h"
#include <emscripten.h>
#include <string.h>

// The menus copy whole VGA pages to restore a background or a selection.
// Mirror those operations on the text layer without changing the VGA pixels.
static int page(const void *pixels)
{
    if (VGAScreenSeg && pixels == VGAScreenSeg->pixels) return 0;
    if (VGAScreen2 && pixels == VGAScreen2->pixels) return 1;
    if (game_screen && pixels == game_screen->pixels) return 2;
    return -1;
}

EM_JS(void, copy_labels, (int dst, int src), {
    Module.menu.copy(dst, src);
});

extern void *__real_memcpy(void *, const void *, size_t);
void *__wrap_memcpy(void *dst, const void *src, size_t n)
{
    if (n == vga_width * vga_height && page(dst) >= 0)
        copy_labels(page(dst), page(src));
    return __real_memcpy(dst, src, n);
}

extern __typeof__(JE_loadPic) __real_JE_loadPic;
void __wrap_JE_loadPic(SDL_Surface *s, JE_byte number, JE_boolean store)
{
    copy_labels(page(s->pixels), -1);
    __real_JE_loadPic(s, number, store);
}

extern __typeof__(JE_clr256) __real_JE_clr256;
void __wrap_JE_clr256(SDL_Surface *s)
{
    copy_labels(page(s->pixels), -1);
    __real_JE_clr256(s);
}

extern void __real_fade_black(int);
void __wrap_fade_black(int steps)
{
    __real_fade_black(steps);
    copy_labels(0, -1);
}

// Ship specs overwrite the front buffer directly during the zoom.
extern __typeof__(JE_scaleInPicture) __real_JE_scaleInPicture;
void __wrap_JE_scaleInPicture(SDL_Surface *dst, const SDL_Surface *src)
{
    copy_labels(page(dst->pixels), -1);
    __real_JE_scaleInPicture(dst, src);
    if (EM_ASM_INT({ return Module.menu.localized; }))
    {
        copy_labels(page(dst->pixels), page(src->pixels));
        JE_showVGA();
    }
}

// Dialogs and the HUD message strip cover previously drawn labels.
extern __typeof__(blit_sprite) __real_blit_sprite;
void __wrap_blit_sprite(SDL_Surface *s, int x, int y, unsigned table, unsigned index)
{
    __real_blit_sprite(s, x, y, table, index);
    if (table == OPTION_SHAPES && (index == 35 || index == 36))
        EM_ASM({
            Module.menu.erase($0, $1, $2, $3, $4);
        }, page(s->pixels), x, y, get_sprite_width(table, index), get_sprite_height(table, index));
}

// The mouse is a 2x2 sprite drawn into VGA and restored after presentation.
// Keep its opaque pixels above the translated text without modifying saved pages.
static Uint8 cursor[24 * 28];
static int cursor_x, cursor_y;
static bool cursor_visible;

extern __typeof__(blit_sprite2x2_clip) __real_blit_sprite2x2_clip;
static void track_cursor(SDL_Surface *s, int x, int y, Sprite2_array sheet, unsigned index)
{
    if (sheet.data != shopSpriteSheet.data || !EM_ASM_INT({ return Module.menu.localized; }))
        return;
    SDL_Surface mask = *s;
    mask.pixels = cursor;
    mask.pitch = mask.w = 24;
    mask.h = 28;
    memset(cursor, 0, sizeof(cursor));
    __real_blit_sprite2x2_clip(&mask, 0, 0, sheet, index);
    cursor_x = x;
    cursor_y = y;
    cursor_visible = true;
}

void __wrap_blit_sprite2x2_clip(SDL_Surface *s, int x, int y, Sprite2_array sheet, unsigned index)
{
    __real_blit_sprite2x2_clip(s, x, y, sheet, index);
    track_cursor(s, x, y, sheet, index);
}

extern __typeof__(blit_sprite2x2_filter_clip) __real_blit_sprite2x2_filter_clip;
void __wrap_blit_sprite2x2_filter_clip(SDL_Surface *s, int x, int y, Sprite2_array sheet, unsigned index, Uint8 filter)
{
    __real_blit_sprite2x2_filter_clip(s, x, y, sheet, index, filter);
    track_cursor(s, x, y, sheet, index);
}

extern __typeof__(JE_mouseReplace) __real_JE_mouseReplace;
void __wrap_JE_mouseReplace(void)
{
    cursor_visible = false;
    __real_JE_mouseReplace();
}

extern __typeof__(SDL_RenderCopy) __real_SDL_RenderCopy;
int __wrap_SDL_RenderCopy(SDL_Renderer *renderer, SDL_Texture *tex,
                          const SDL_Rect *src, const SDL_Rect *dst)
{
    int result = __real_SDL_RenderCopy(renderer, tex, src, dst);
    if (dst)
        EM_ASM({
            Module.menu.present(HEAPU32.subarray($0 >> 2, ($0 >> 2) + 256), $1, $2, $3, $4, $5,
                $6, $7, $8 ? HEAPU8.subarray($8, $8 + 24 * 28) : null);
        }, rgb_palette, page(VGAScreen->pixels), dst->x, dst->y, dst->w, dst->h,
           cursor_x, cursor_y, cursor_visible ? cursor : NULL);
    return result;
}

EM_JS(int, label, (const char *text, int font, int x, int y, int alignment,
                   int hue, int value, int shadow, int target), {
    if (font > 2) return 0;
    return Module.menu.label(UTF8ToString(text), font, x, y, alignment,
                             hue, value, shadow, target);
});

extern int __real_JE_textWidth(const char *, unsigned);
int __wrap_JE_textWidth(const char *text, unsigned font)
{
    int width = label(text, font, 0, 0, 0, 0, 0, 0, -1);
    return width ? width : __real_JE_textWidth(text, font);
}

static int draw(SDL_Surface *s, int x, int y, const char *text, Font font,
                FontAlignment align, Uint8 hue, Sint8 value, int shadow)
{
    int target = page(s->pixels);
    return target < 0 ? 0 : label(text, font, x, y, align, hue, value, shadow, target);
}

extern __typeof__(draw_font_hv) __real_draw_font_hv;
void __wrap_draw_font_hv(SDL_Surface *s, int x, int y, const char *text, Font font,
                         FontAlignment align, Uint8 hue, Sint8 value)
{
    if (!draw(s, x, y, text, font, align, hue, value, 0))
        __real_draw_font_hv(s, x, y, text, font, align, hue, value);
}

extern __typeof__(draw_font_hv_shadow) __real_draw_font_hv_shadow;
void __wrap_draw_font_hv_shadow(SDL_Surface *s, int x, int y, const char *text, Font font,
                                FontAlignment align, Uint8 hue, Sint8 value, bool black, int dist)
{
    if (!draw(s, x, y, text, font, align, hue, value, dist))
        __real_draw_font_hv_shadow(s, x, y, text, font, align, hue, value, black, dist);
}

extern __typeof__(draw_font_hv_full_shadow) __real_draw_font_hv_full_shadow;
void __wrap_draw_font_hv_full_shadow(SDL_Surface *s, int x, int y, const char *text, Font font,
                                     FontAlignment align, Uint8 hue, Sint8 value, bool black, int dist)
{
    if (!draw(s, x, y, text, font, align, hue, value, -dist))
        __real_draw_font_hv_full_shadow(s, x, y, text, font, align, hue, value, black, dist);
}

extern void __real_JE_dString(SDL_Surface *, int, int, const char *, unsigned);
void __wrap_JE_dString(SDL_Surface *s, int x, int y, const char *text, unsigned font)
{
    bool selected = text[0] == '~';
    if (!draw(s, x, y, text + selected, font, left_aligned, 15, selected ? -1 : -3, 2))
        __real_JE_dString(s, x, y, text, font);
}

extern __typeof__(JE_textShade) __real_JE_textShade;
void __wrap_JE_textShade(SDL_Surface *s, int x, int y, const char *text,
                         unsigned hue, int value, unsigned shade)
{
    if (!draw(s, x, y, text, TINY_FONT, left_aligned, hue, value, shade == FULL_SHADE ? -1 : 1))
        __real_JE_textShade(s, x, y, text, hue, value, shade);
}

extern __typeof__(JE_outText) __real_JE_outText;
void __wrap_JE_outText(SDL_Surface *s, int x, int y, const char *text, unsigned hue, int value)
{
    if (!draw(s, x, y, text, TINY_FONT, left_aligned, hue, value, 0))
        __real_JE_outText(s, x, y, text, hue, value);
}

extern __typeof__(JE_outTextAdjust) __real_JE_outTextAdjust;
void __wrap_JE_outTextAdjust(SDL_Surface *s, int x, int y, const char *text,
                            unsigned hue, int value, unsigned font, bool shadow)
{
    if (!draw(s, x, y, text, font, left_aligned, hue, value, shadow ? 2 : 0))
        __real_JE_outTextAdjust(s, x, y, text, hue, value, font, shadow);
}

extern __typeof__(JE_outTextAndDarken) __real_JE_outTextAndDarken;
void __wrap_JE_outTextAndDarken(SDL_Surface *s, int x, int y, const char *text,
                               unsigned hue, unsigned value, unsigned font)
{
    if (!draw(s, x, y, text, font, left_aligned, hue, value, 1))
        __real_JE_outTextAndDarken(s, x, y, text, hue, value, font);
}

// Wrap translated paragraphs before the DOS engine splits them at byte offsets.
extern __typeof__(JE_helpBox) __real_JE_helpBox;
void __wrap_JE_helpBox(SDL_Surface *s, int x, int y, const char *text, unsigned columns)
{
    int target = page(s->pixels);
    if (target >= 0 && EM_ASM_INT({
        // The online help uses the CP437 square (0xfe), not UTF-8.
        const text = String.fromCharCode(...HEAPU8.subarray($0, HEAPU8.indexOf(0, $0))).replaceAll(String.fromCharCode(254), String.fromCharCode(9632));
        return Module.menu.paragraph(text, $1, $2, $3, $4, $5, $6, $7);
    }, text, target, x, y, columns, verticalHeight, helpBoxColor, helpBoxBrightness))
    {
        helpBoxColor = 12;
        helpBoxShadeType = FULL_SHADE;
        return;
    }
    __real_JE_helpBox(s, x, y, text, columns);
}

extern __typeof__(JE_outCharGlow) __real_JE_outCharGlow;
void __wrap_JE_outCharGlow(JE_word x, JE_word y, const char *text)
{
    if (!draw(VGAScreen, x, y, text, TINY_FONT, left_aligned,
              warningRed ? 7 : (useLastBank ? 15 : 14), 0, 1))
        __real_JE_outCharGlow(x, y, text);
    else
    {
        // Preserve the original cutscene delays, input polling and skip behavior.
        char blank[61];
        size_t n = MIN(strlen(text), sizeof(blank) - 1);
        memset(blank, ' ', n);
        blank[n] = 0;
        __real_JE_outCharGlow(x, y, blank);
    }
}

// Match both rectangle helpers, including popup lists and scrolling text.
extern __typeof__(SDL_FillRect) __real_SDL_FillRect;
int __wrap_SDL_FillRect(SDL_Surface *s, const SDL_Rect *rect, Uint32 color)
{
    int result = __real_SDL_FillRect(s, rect, color);
    if (result == 0 && s && page(s->pixels) >= 0)
    {
        if (!rect)
            copy_labels(page(s->pixels), -1);
        else if (rect->w > 0 && rect->h > 0)
            EM_ASM({ Module.menu.erase($0, $1, $2, $3, $4); },
                   page(s->pixels), rect->x, rect->y, rect->w, rect->h);
    }
    return result;
}
