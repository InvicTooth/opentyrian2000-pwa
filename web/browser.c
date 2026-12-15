#include <SDL.h>
#include <emscripten.h>

static int paused;

EMSCRIPTEN_KEEPALIVE void set_paused(int value)
{
    paused = value;
    EM_ASM({
        const audio = Module["SDL2"] && Module["SDL2"].audioContext;
        if (audio) $0 ? audio.suspend() : audio.resume();
    }, value);
}

// Yield to browser events while the original synchronous game loops wait.
void __wrap_SDL_Delay(Uint32 ms)
{
    emscripten_sleep(ms);
    while (paused)
        emscripten_sleep(50);
}
