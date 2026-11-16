<script lang="ts">
    import { Sprite } from 'pixi-svelte';

    import { getSymbolInfo } from '../game/utils';
    import { SYMBOL_SIZE } from '../game/constants';
    import type { SymbolState } from '../game/types';
    import { onMount } from 'svelte';

    type Props = {
        x?: number;
        y?: number;
        state?: SymbolState;
        symbolInfo: ReturnType<typeof getSymbolInfo>;
        oncomplete?: () => void;
    };

    const props: Props = $props();

    // 1 = normal size. While the symbol is winning it breathes between 0.94 and 1.14.
    let pulse = $state(1);

    onMount(() => {
        props.oncomplete?.();
    });

    $effect(() => {
        props.symbolInfo;
        props.oncomplete?.();
    });

    $effect(() => {
        if (props.state !== 'win') {
            pulse = 1;
            return;
        }
        const start = performance.now();
        let frame = 0;
        const tick = (now: number) => {
            const seconds = (now - start) / 1000;
            pulse = 1.04 + 0.1 * Math.sin(seconds * Math.PI * 2 * 1.5); // 1.5 pulses per second
            frame = requestAnimationFrame(tick);
        };
        frame = requestAnimationFrame(tick);
        return () => cancelAnimationFrame(frame);
    });
</script>

<Sprite
    x={props.x}
    y={props.y}
    anchor={0.5}
    key={props.symbolInfo.assetKey}
    width={SYMBOL_SIZE * props.symbolInfo.sizeRatios.width * pulse}
    height={SYMBOL_SIZE * props.symbolInfo.sizeRatios.height * pulse}
/>