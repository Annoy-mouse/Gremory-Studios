import type { BonusTier } from './typesBookEvent';

// Santa Paws scene events (SantaScene.svelte handles them)
export type EmitterEventSanta =
	| { type: 'santaScatterLand'; count: number } // a Scatter landed: 1 ears perk, 2 tail wags, 3+ barks
	| { type: 'santaRevealStart' } // a new board starts spinning in: the frame lights reset
	| { type: 'santaRevealDone'; scatters: number } // the board has landed: the frame lights settle
	| { type: 'santaFeatureIntro'; tier: BonusTier } // a bonus starts: bark + turn (Hidden: rips open the gift)
	| { type: 'santaRetrigger' } // +5 free spins: he barks
	| { type: 'santaPileCleanup' }; // a feature ended: he kicks snow over the ornament pile and it's gone
