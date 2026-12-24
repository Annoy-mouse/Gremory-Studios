// GSAP helpers for the HUD. Every animation respects prefers-reduced-motion and is cleaned up by its owner.
import { gsap } from 'gsap';

export { gsap };

export const prefersReducedMotion = () =>
	typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** duration helper: 0 when the player asked for reduced motion */
export const dur = (seconds: number) => (prefersReducedMotion() ? 0 : seconds);

/**
 * Svelte attachment-style action: animates a panel in when it mounts. Use with `use:panelIn`.
 * `from`: 'bottom' (sheets rising from the bar) or 'scale' (centred dialogs).
 */
export const panelIn = (node: HTMLElement, from: 'bottom' | 'scale' = 'bottom') => {
	const tween =
		from === 'bottom'
			? gsap.fromTo(node, { y: 24, opacity: 0 }, { y: 0, opacity: 1, duration: dur(0.28), ease: 'power3.out', clearProps: 'transform' })
			: gsap.fromTo(
					node,
					{ scale: 0.94, opacity: 0 },
					{ scale: 1, opacity: 1, duration: dur(0.3), ease: 'back.out(1.6)', clearProps: 'transform' },
				);
	const kids = node.querySelectorAll('[data-stagger]');
	const stagger = kids.length
		? gsap.fromTo(
				kids,
				{ y: 14, opacity: 0 },
				{ y: 0, opacity: 1, duration: dur(0.32), ease: 'power2.out', stagger: dur(0.045), delay: dur(0.08), clearProps: 'transform' },
			)
		: undefined;
	return {
		destroy() {
			tween.kill();
			stagger?.kill();
		},
	};
};

/** quick squash on press */
export const pressPop = (node: Element, scale = 0.92) => {
	gsap.fromTo(node, { scale }, { scale: 1, duration: dur(0.35), ease: 'back.out(3)', overwrite: true, clearProps: 'transform' });
};

/** count a number up/down, calling `onUpdate` with the current value; returns the tween for cleanup */
export const countTo = (from: number, to: number, onUpdate: (v: number) => void, seconds = 0.6) => {
	const o = { v: from };
	return gsap.to(o, {
		v: to,
		duration: dur(seconds),
		ease: 'power2.out',
		onUpdate: () => onUpdate(o.v),
		onComplete: () => onUpdate(to),
	});
};

/**
 * Svelte action: shrinks a single-line value's font until it fits its box (never below `min` px), so long amounts
 * like $98,765,432.10 stay whole instead of wrapping or being cut off. Re-fits on resize and text change.
 */
export const fitText = (node: HTMLElement, min = 10) => {
	let raf = 0;
	const fit = () => {
		cancelAnimationFrame(raf);
		raf = requestAnimationFrame(() => {
			node.style.fontSize = '';
			let size = parseFloat(getComputedStyle(node).fontSize);
			let guard = 20;
			while (node.scrollWidth > node.clientWidth + 0.5 && size > min && guard--) {
				size -= 1;
				node.style.fontSize = `${size}px`;
			}
		});
	};
	const ro = new ResizeObserver(fit);
	ro.observe(node);
	const mo = new MutationObserver(fit);
	mo.observe(node, { characterData: true, childList: true, subtree: true });
	fit();
	return {
		destroy() {
			cancelAnimationFrame(raf);
			ro.disconnect();
			mo.disconnect();
		},
	};
};
