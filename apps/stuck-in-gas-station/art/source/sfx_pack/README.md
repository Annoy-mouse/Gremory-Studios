# ZOMBEES Slot-Game SFX Pack (36 Sounds)

All 36 WAV files are synthesized in Python (NumPy/SciPy), peak-normalized (no clipping), 44.1 kHz / 16-bit PCM mono or stereo. Short cosine fade-in/out is applied to all one-shots; `priority_3/rain_loop.wav` uses a 3.0 s equal-power overlap-add crossfade for a seamless loop.

## Folder Layout
- `priority_1/` — 16 sounds (big win, 4 escalating tier stingers, bloom land, 10 symbol wins)
- `priority_2/` — 12 sounds (bonus transitions, warnings, glass/door foley, swarm overrun, helicopter)
- `priority_3/` — 8 sounds (Zombee character reactions, power flicker, seamless `rain_loop.wav`)
- `manifest.json` — durations, channel counts, peak/RMS dBFS, descriptions, and production notes

## Seamless `rain_loop.wav` Verification
- Loop duration: `26.0 s` (crossfade: `3.0 s`)
- Boundary delta L/R: `0.00389` / `0.00234`
- Head 1 s RMS vs. Tail 1 s RMS: `0.13704` vs. `0.13324`
- Seamless verified: `True`

## Web Audio / Howler.js Snippet for `rain_loop.wav`

```ts
// Web Audio API (zero dependencies) — clean seamless loop + fade in/out
export class RainLoopController {
  private ctx: AudioContext;
  private buffer: AudioBuffer | null = null;
  private source: AudioBufferSourceNode | null = null;
  private gain: GainNode;

  constructor(ctx: AudioContext) {
    this.ctx = ctx;
    this.gain = ctx.createGain();
    this.gain.gain.value = 0;
    this.gain.connect(ctx.destination);
  }

  async load(url = '/sfx/priority_3/rain_loop.wav') {
    const res = await fetch(url);
    this.buffer = await this.ctx.decodeAudioData(await res.arrayBuffer());
  }

  start(volume = 0.45, fadeSec = 1.2) {
    if (!this.buffer || this.source) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.buffer;
    src.loop = true;
    src.connect(this.gain);
    this.gain.gain.cancelScheduledValues(now);
    this.gain.gain.setValueAtTime(0, now);
    this.gain.gain.linearRampToValueAtTime(volume, now + fadeSec);
    src.start(now);
    this.source = src;
  }

  stop(fadeSec = 1.2) {
    if (!this.source) return;
    const now = this.ctx.currentTime;
    const src = this.source;
    this.source = null;
    this.gain.gain.cancelScheduledValues(now);
    this.gain.gain.setValueAtTime(this.gain.gain.value, now);
    this.gain.gain.linearRampToValueAtTime(0, now + fadeSec);
    src.stop(now + fadeSec + 0.05);
  }
}

// Howler.js equivalent:
// const rain = new Howl({ src: ['/sfx/priority_3/rain_loop.wav'], loop: true, volume: 0 });
// rain.play(); rain.fade(0, 0.45, 1200);          // start
// rain.fade(rain.volume(), 0, 1200); rain.once('fade', () => rain.stop()); // stop
```

## Honest Synth vs. Foley/TTS Notes
- **Strongest as pure synth:** `big_win`, `tier_*`, `win_flashlight`, `win_radio`, `win_batteries`, `win_bloom`, `day_start`, `day_survived`, `multiplier_up`, `swarm_meter`, `zombee_tell`, `shield_zap`, `power_flicker`, `rain_loop`.
- **Good stylized synth, optional foley swap for realism:** `bloom_land`, `win_fuel_can`, `win_crowbar`, `win_canned_food`, `win_snacks`, `win_keys` (the growl), `win_beeswax_wild`, `door_slam`, `door_knock`, `door_creak`, `overrun`, `helicopter`, `zombee_poke`, `zombee_snore`, `zombee_frenzy`.
- **Best candidates to replace with recorded foley/voice/TTS later:** `zombee_cheer`, `zombee_whimper`, `zombee_zapped` (vocal expression), and `glass_break` (real multi-transient glass shatter).
