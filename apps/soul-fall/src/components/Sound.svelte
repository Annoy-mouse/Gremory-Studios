<script lang="ts" module>
	import {
		sound,
		MUSIC_ENABLED,
		type MusicName,
		type SoundEffectName,
		type SoundName,
	} from '../game/sound';

	export type EmitterEventSound =
		| { type: 'soundMusic'; name: MusicName }
		| { type: 'soundOnce'; name: SoundEffectName; forcePlay?: boolean }
		| { type: 'soundLoop'; name: SoundEffectName }
		| { type: 'soundStop'; name: SoundName }
		| { type: 'soundFade'; name: SoundName; from: number; to: number; duration: number }
		| { type: 'soundScatterCounterIncrease' }
		| { type: 'soundScatterCounterClear' };
</script>

<script lang="ts">
	import { onMount } from 'svelte';

	import { waitForTimeout } from 'utils-shared/wait';
	import { SECOND } from 'constants-shared/time';
	import { stateBet, stateSoundDerived } from 'state-shared';

	import { getContext } from '../game/context';
	import { pauseSoulMusic, resumeSoulMusic, startSoulMusic, setSoulMusicVolume } from '../game/soulMusic';
	import { SFX_ENABLED, soulSfx } from '../game/soulSfx';

	const context = getContext();

	context.eventEmitter.subscribeOnMount({
		// ui
		soundBetMode: async ({ betModeKey }) => {
			if (!MUSIC_ENABLED) return;
			if (betModeKey === 'SUPERSPIN') {
				// check if SUPERSPIN, when changing the bet mode.
				sound.players.once.play({ name: 'sfx_winlevel_end' });
				await waitForTimeout(SECOND);
				sound.players.music.play({ name: 'bgm_freespin' });
			} else {
				sound.players.music.play({ name: 'bgm_main' });
			}
		},
		// sound effects are off (soulSfx.ts SFX_ENABLED): only the music loop plays
		soundPressGeneral: () => soulSfx('btn_spin', 0.45),
		soundPressBet: () => soulSfx('btn_spin'),
		// scatterCounter
		soundScatterCounterIncrease: () => (context.stateGame.scatterCounter = context.stateGame.scatterCounter + 1), // prettier-ignore
		soundScatterCounterClear: () => (context.stateGame.scatterCounter = 0),
		// game
		soundMusic: ({ name }) => MUSIC_ENABLED && sound.players.music.play({ name }),
		soundLoop: ({ name }) => SFX_ENABLED && sound.players.loop.play({ name }),
		soundOnce: ({ name, forcePlay }) => SFX_ENABLED && sound.players.once.play({ name, forcePlay }),
		soundStop: ({ name }) => sound.stop({ name }),
		soundFade: async ({ name, duration, from, to }) => await sound.fade({ name, duration, from, to }), // prettier-ignore
		// the music pauses while a big win counts up, and picks up again when its plaque goes (Jessica, 2026-12-10)
		winUpdate: (e) => {
			if (e.winLevelData.type === 'big') pauseSoulMusic();
		},
		winHide: () => resumeSoulMusic(),
	});

	// Jessica's music loop (soulMusic.ts) plays under everything, at the music volume
	onMount(() => startSoulMusic());
	$effect(() => setSoulMusicVolume(stateSoundDerived.volumeMusic()));

	onMount(() => {
		if (!MUSIC_ENABLED) return;
		if (stateBet.activeBetModeKey === 'SUPERSPIN') {
			// check if SUPERSPIN, when resume bet and the bet is a super spin.
			sound.players.music.play({ name: 'bgm_freespin' });
		} else {
			sound.players.music.play({ name: 'bgm_main' });

			//How to control volume per soundfile(use fade)
			// sound.players.music.fade({ name: 'bgm_main', from: 0, to: 1, duration: 3000 });

			//How to control rate per soundfile
			// sound.players.music.rate({ rate: 2, name: 'bgm_main'}); // change play back rate(1: default, 0: slow, 1+ fasterm and higher pitch )
		}
	});
</script>
