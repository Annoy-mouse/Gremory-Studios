# Zombee: audio

**Status (Dec 23):** the 36-sound pack is in the game (`art/source/sfx_pack`, levelled into `web/assets/audio/sfx`
by `art/tools/make_sfx.py art/source/sfx_pack web/assets/audio/sfx pack`). Two adjustments:
- The knock plays one knock per door shake: `door_knock_one` is the first knock cut from `door_knock.wav`.
- `rain_loop` is kept as a 22 kHz WAV (1.1 MB) so its loop stays seamless; it plays under the base game only.

**Still needed:** one file, `win_bug_spray` for the fourth high symbol (Bug Spray): an aerosol hiss with a rattle
of the can, about 0.6 s. Until then that symbol plays its code hiss. (The first version of this list wrongly
named the fourth high symbol the Radio; the pack's `win_radio` plays when the Emergency Broadcast pays, just after its landing sound.)

The briefs below are kept for reference.

## Priority 1: heard every session

| File name | Moment | Length | Brief |
|---|---|---|---|
| `big_win.mp3` | Big win plaque appears | 2-3 s | A punchy comic brass hit with a crowd-of-bees buzz swelling underneath. Replaces the code fanfare. |
| `tier_big.mp3` | Win counter reaches BIG | ~1 s | Rising stinger, first step of four. |
| `tier_mega.mp3` | Reaches MEGA | ~1 s | Same stinger a step higher, more layers. |
| `tier_super.mp3` | Reaches SUPER | ~1 s | Higher again, add a cymbal. |
| `tier_hidden.mp3` | Reaches HIDDEN BONUS | ~1.5 s | Top step: everything plus a shimmering honey "drip" tail. |
| `bloom_land.mp3` | Blighted Bloom lands on a reel | ~0.5 s | A wet, slightly sinister petal "thwup", like a flower snapping shut. |
| `win_H1.mp3` ... `win_L4.mp3`, `win_W.mp3`, `win_F.mp3` | A symbol's win animation plays | 0.4-0.8 s each | One per symbol, matched to its animation. **Fuel can:** liquid glug and a metal clank. **Crowbar:** heavy metal swing and clang. **Flashlight:** click and an electric hum. **Radio:** a burst of static. **Canned food:** can pop and squelch. **Snacks:** bag crinkle and tear. **Batteries:** electric zap crackle. **Keys:** keyring jingle and a little growl from the furry fob. **Beeswax Wild:** a thick wax "plop". **Bloom:** a petal pop with a magical shimmer. |

## Priority 2: the bonus

| File name | Moment | Length | Brief |
|---|---|---|---|
| `day_start.mp3` | "DAY n" banner at the start of each day | 1-1.5 s | A deep drum hit and a dark chord, like a TV episode card. |
| `day_survived.mp3` | A day is survived | 1.5 s | Relief: a warm rising chord and a rooster-style "dawn" sting, comic not real. |
| `multiplier_up.mp3` | Day multiplier goes up | ~0.6 s | Bright rising "power-up" swoosh with a coin ting. |
| `swarm_meter.mp3` | A Swarm hit fills the meter | ~0.5 s | A low warning pulse, like a heartbeat crossed with an alarm blip. |
| `zombee_tell.mp3` | The zombee winds up before slamming the glass | ~1 s | An angry buzz that rises in pitch. |
| `door_slam.mp3` | He slams into the glass | ~0.4 s | A heavy thud on thick glass, a rattle after. |
| `glass_break.mp3` | Swarm Breach: glass cracks and wilds burst in | ~0.8 s | Glass cracking then shattering, cartoon-crunchy. |
| `shield_zap.mp3` | A Shield blocks an Overrun | ~0.8 s | An electric bug-zapper "BZZT" with a force-field hum. |
| `overrun.mp3` | Overrun: the swarm breaks in, the run ends | 2-3 s | The swarm roars in: glass smashing, a huge buzz, a final crash. Dramatic but comic. |
| `door_knock.mp3` | Day 4 knock (three knocks) | ~1.5 s | Three slow heavy knocks on a metal door, with a pause between each. |
| `door_creak.mp3` | The door opens | ~1 s | A long rusty creak. |
| `helicopter.mp3` | Rescue / max win | 3-4 s | Rotor blades growing louder, like a flyover. |

## Priority 3: the zombee and the lot (silent now)

| File name | Moment | Length | Brief |
|---|---|---|---|
| `zombee_poke.mp3` | Every time the player taps him | ~0.3 s | A short grumpy buzz-grunt. The game varies its pitch, so one is enough. |
| `zombee_snore.mp3` | He dozes after 16 s idle; plays every 3.6 s | ~2 s | One breath of a snore: a buzzy inhale and a whistling exhale. |
| `zombee_cheer.mp3` | Big win, he cheers and loops | 1-1.5 s | A gleeful, gargly zombie "WOO!" with wing buzz. |
| `zombee_zapped.mp3` | The Shield knocks him spinning | ~1 s | A yelp and a cartoon spin-off "wheeew". |
| `zombee_whimper.mp3` | He cowers during the knock and the rescue | ~1 s | A nervous whimper with a shaky buzz. |
| `zombee_frenzy.mp3` | One Swarm hit from an Overrun: he bangs on the glass | ~2 s | Frantic buzzing and fists drumming on glass. |
| `power_flicker.mp3` | The lot's lights stutter (every 14-28 s, base game) | ~1 s | Fluorescent tubes buzzing, a pop, a flicker. Keep it quiet; it plays under the music. |
| `rain_loop.mp3` | Rain over the base game | 20-40 s loop | Steady night rain on asphalt and a tin canopy, no thunder. Must loop cleanly. Needs a few lines of code to start and stop it, which I'll add when the file arrives. |

**Total:** 36 files (10 for the symbol wins). Priority 1 alone makes the biggest difference: those sounds play on nearly every win.
