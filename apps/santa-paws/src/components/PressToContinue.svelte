<script lang="ts">
	import { OnPressFullScreen } from 'components-layout';
	import { OnHotkey } from 'components-shared';

	type Props = {
		onpress: () => void;
	};

	const props: Props = $props();
</script>

<!-- a press anywhere (or Space) continues; no "press anywhere to continue" text -->
<OnHotkey hotkey="Space" onpress={() => props.onpress()} />
<OnPressFullScreen onpress={() => props.onpress()} />
