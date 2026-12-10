// Soul Fall's music: Jessica's loop (assets/music/soul_fall_loop.mp3), playing under the whole game,
// on a seamless loop that never stops. The sample's music in the audio sprite stays off (sound.ts
// MUSIC_ENABLED). It follows the music volume slider and Howler's global mute; browsers hold it until
// the player's first tap or click, and it starts then.
import { Howl } from 'howler';
import { stateSoundDerived } from 'state-shared';

const SRC = new URL('../assets/music/soul_fall_loop.mp3', import.meta.url).href;

let howl: Howl | undefined;
// held by a big-win count-up (pauseSoulMusic)
let held = false;

const fadeIn = () => {
	if (!howl || howl.playing() || held) return;
	howl.volume(0);
	howl.play();
	howl.fade(0, stateSoundDerived.volumeMusic(), 2500);
};

/** start the loop (fades in) */
export const startSoulMusic = () => {
	try {
		// Web Audio (not html5), so the loop is gapless and Howler can loop it itself
		howl ??= new Howl({
			src: [SRC],
			loop: true,
			preload: true,
			// if the loop ever ends anyway, start it again
			onend: () => {
				if (howl && !howl.playing()) howl.play();
			},
			// the browser held it back (no tap yet): play once the audio is unlocked
			onplayerror: () => howl?.once('unlock', fadeIn),
		});
		fadeIn();
	} catch {
		// music is never worth breaking the game over
	}
};

/** follow the music volume slider */
export const setSoulMusicVolume = (volume: number) => {
	try {
		if (howl?.playing()) howl.volume(volume);
	} catch {
		// see above
	}
};

/** a big win is counting up: the music fades out and pauses where it is (Jessica, 2026-12-10) */
export const pauseSoulMusic = () => {
	held = true;
	try {
		if (!howl?.playing()) return;
		howl.fade(howl.volume(), 0, 300);
		howl.once('fade', () => {
			if (held) howl?.pause();
		});
	} catch {
		// see above
	}
};

/** the count-up is over: the music picks up where it paused */
export const resumeSoulMusic = () => {
	if (!held) return;
	held = false;
	try {
		fadeIn();
	} catch {
		// see above
	}
};
