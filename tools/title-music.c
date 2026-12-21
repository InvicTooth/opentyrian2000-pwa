// Render one pass of Tyrian 2000's title track as mono signed 16-bit PCM.
#include "file.h"
#include "lds_play.h"
#include "loudness.h"
#include "musmast.h"

int audioSampleRate = 44100;

int main(void)
{
    FILE *music = fopen("opentyrian2000/data/music.mus", "rb");
    if (!music) return 1;
    Uint32 offsets[2];
    fseek(music, 2 + SONG_TITLE * sizeof(Uint32), SEEK_SET);
    fread_u32_die(offsets, 2, music);
    opl_init();
    if (!lds_load(music, offsets[0], offsets[1] - offsets[0])) return 1;
    fclose(music);

    // Loudness advances at 69.5 Hz, as in loudness.c.
    FILE *pcm = fopen("local/title.pcm", "wb");
    if (!pcm) return 1;
    int remainder = 0;
    Sint16 samples[(2 * audioSampleRate + 138) / 139];
    while (lds_update()) {
        remainder += 2 * audioSampleRate;
        int count = remainder / 139;
        remainder %= 139;
        opl_update(samples, count);
        if (fwrite(samples, sizeof(*samples), count, pcm) != count) return 1;
    }
    lds_free();
    return fclose(pcm) != 0;
}
