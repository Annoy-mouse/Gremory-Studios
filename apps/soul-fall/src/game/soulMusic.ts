// Soul Fall's music: Jessica's loop (assets/music/soul_fall_loop.mp3), playing under the whole game.
// The sample's music in the audio sprite stays off (sound.ts MUSIC_ENABLED). It follows the music
// volume slider and Howler's global mute; browsers hold it until the player's first tap or click.
import { Howl } from 'howler';
import { stateSoundDerived } from 'state-shared';

const SRC = new URL('../assets/music/soul_fall_loop.mp3', import.meta.url).href;

let howl: Howl | undefined;

/** start the loop (fades in) */
export const startSoulMusic = () => {
	try {
		howl ??= new Howl({ src: [SRC], loop: true, html5: true, preload: true });
		if (howl.playing()) return;
		howl.volume(0);
		howl.play();
		howl.fade(0, stateSoundDerived.volumeMusic(), 2500);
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
