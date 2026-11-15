<script lang="ts">
	// Santa Paws pay table and game rules, shown inside the engine's Pay Table / Game Rules popups
	// (Game.svelte passes this through the Modals "version" slot). Pays come from config.ts; text matches
	// README-MATH.md. Symbol pictures: src/assets/paytable/<ID>.png (replace with the final art; bundled by Vite).
	import { stateModal } from 'state-shared';
	import config from '../game/config';

	const pictures = import.meta.glob('../assets/paytable/*.png', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
	const img = (id: string) => pictures[`../assets/paytable/${id}.png`];

	const NAMES: Record<string, string> = {
		H1: 'Santa Dog', H2: 'Teddy Bear', H3: 'Bell', H4: 'Star', H5: 'Snow Globe', H6: 'Bone', H7: 'Gift',
		L1: 'A', L2: 'K', L3: 'Q', L4: 'J',
	};
	const paying = Object.entries(config.symbols)
		.filter(([, s]) => 'paytable' in s && s.paytable)
		.map(([id, s]) => ({
			id,
			name: NAMES[id] ?? id,
			pays: [...(s as { paytable: Record<string, number>[] }).paytable]
				.map((p) => Object.entries(p)[0])
				.sort((a, b) => Number(b[0]) - Number(a[0])),
		}));

	const MODES = [
		{ name: 'Base game', cost: 1, note: 'Normal spin' },
		{ name: 'Bonus Enhancer', cost: 3, note: 'Any bonus 5× as likely (1 in 50 spins instead of 1 in 250)' },
		{ name: 'Bonus (Normal)', cost: 100, note: 'Starts the Normal bonus' },
		{ name: 'Super Bonus', cost: 200, note: 'Starts the Super bonus' },
		{ name: 'Legendary Bonus', cost: 1000, note: 'Starts the Legendary bonus' },
		{ name: 'Multiplier Drop', cost: 75, note: 'Two Multiplier Wilds (2×–1,000×) on every opening grid' },
		{ name: 'Degen Spin', cost: 1000, note: 'Two 50×–1,000× Multiplier Wilds, premium symbols only' },
	];
	const RTP = '96.70%';
	const MAX_WIN = '91,500×';
	const mode = $derived(stateModal.modal?.name);
</script>

{#if mode === 'payTable' || mode === 'gameRules'}
	<div class="sp-info">
		{#if mode === 'payTable'}
			<h2>PAY TABLE</h2>
			<div class="grid specials">
				<div class="card">
					<img src={img('W')} alt="Wild" />
					<p class="title">WILD</p>
					<p>Substitutes for every paying symbol. Lands on reels 2–6.</p>
				</div>
				<div class="card">
					<img src={img('M')} alt="Multiplier Wild" />
					<p class="title">MULTIPLIER WILD</p>
					<p>A Wild worth 2×, 3×, 4×, 5×, 10×, 25×, 50×, 100×, 200×, 500× or 1,000×. Values on the same way add up.</p>
				</div>
				<div class="card">
					<img src={img('S')} alt="Scatter" />
					<p class="title">SCATTER</p>
					<p>3 / 4 / 5 / 6 Scatters start the Normal / Super / Legendary / Hidden bonus.</p>
				</div>
			</div>
			<div class="grid">
				{#each paying as s}
					<div class="card">
						<img src={img(s.id)} alt={s.name} />
						<p class="title">{s.name.toUpperCase()}</p>
						<table>
							<tbody>
								{#each s.pays as [kind, pay]}
									<tr><td class="kind">{kind}</td><td>{pay}×</td></tr>
								{/each}
							</tbody>
						</table>
					</div>
				{/each}
			</div>
			<p class="note">Pays are × the bet for each winning way.</p>
		{:else}
			<h2>GAME RULES</h2>

			<h3>PAY WAYS</h3>
			<p>
				6 reels × 4 rows, 4,096 ways. Symbols pay from left to right, starting on the leftmost reel, on 3 to 6
				adjacent reels. Each winning way pays the symbol's value × the bet; several symbols on one reel make several
				ways. Wilds substitute for every paying symbol and land on reels 2–6.
			</p>

			<h3>TUMBLES</h3>
			<p>
				After every win, the winning symbols (and the Wilds in the win) are removed, the remaining symbols drop, and
				new symbols fill the reels from the top. Tumbles continue until there is no new win.
			</p>

			<h3>MULTIPLIER WILDS</h3>
			<p>
				A Multiplier Wild acts as a Wild with a value of 2×, 3×, 4×, 5×, 10×, 25×, 50×, 100×, 200×, 500× or 1,000×. A
				way through Multiplier Wilds pays × the sum of their values. A used Multiplier Wild is removed with its win;
				an unused one stays and can still join a later win in the same spin. A reel never shows more than one
				Multiplier Wild.
			</p>

			<h3>FREE SPINS</h3>
			<p>Scatters land only on the opening grid of a spin. Every bonus starts with 10 free spins.</p>
			<ul>
				<li><b>3 Scatters — Normal Bonus:</b> more Multiplier Wilds than the base game.</li>
				<li><b>4 Scatters — Super Bonus:</b> every refill after a win drops at least one new Multiplier Wild.</li>
				<li><b>5 Scatters — Legendary Bonus:</b> as Super, with no A, K, Q or J.</li>
				<li><b>6 Scatters — Hidden Bonus:</b> only Santa Dog, Teddy Bear and Bell, Wilds and 50×–1,000× Multiplier Wilds. The Hidden Bonus always pays the maximum win of {MAX_WIN}.</li>
			</ul>
			<p>During free spins at most 3 Scatters show; exactly 3 Scatters award 5 more free spins in the same bonus. One or two Scatters award nothing.</p>

			<h3>FEATURES AND BUYS</h3>
			<table class="modes">
				<thead><tr><th>Mode</th><th>Cost</th><th>RTP</th><th>Max win</th><th></th></tr></thead>
				<tbody>
					{#each MODES as m}
						<tr><td>{m.name}</td><td>{m.cost.toLocaleString('en-US')}× bet</td><td>{RTP}</td><td>{MAX_WIN}</td><td class="muted">{m.note}</td></tr>
					{/each}
				</tbody>
			</table>
			<p>Multiplier Drop and Degen Spin cannot trigger a bonus. Bonus Enhancer, Multiplier Drop and Degen Spin stay active until switched off.</p>

			<h3>MAXIMUM WIN</h3>
			<p>The maximum win is {MAX_WIN} the bet per round, including all tumbles and free spins. When it is reached, the round ends.</p>

			<h3>GENERAL</h3>
			<p>
				The theoretical return to player is {RTP} in every mode. Malfunction voids all pays and plays. Wins are shown in
				the player's currency.
			</p>
		{/if}
	</div>
{/if}

<style>
	/* hide the engine's "ADD YOUR PAY TABLE / GAME RULES" placeholder line that sits just before this content */
	:global(span:has(+ .sp-info)) {
		display: none;
	}
	.sp-info {
		/* the engine popup grows with its content and centres it, cutting off the top: scroll inside instead */
		max-height: 78vh;
		overflow-y: auto;
		box-sizing: border-box;
		color: #fff;
		font-family: proxima-nova, Arial, sans-serif;
		max-width: 1100px;
		margin: 0 auto;
		padding: 8px 16px 24px;
		text-align: left;
	}
	h2 {
		text-align: center;
		letter-spacing: 1px;
		border-bottom: 1px solid rgba(255, 255, 255, 0.25);
		padding-bottom: 10px;
	}
	h3 {
		color: #d9a53b;
		margin: 22px 0 6px;
	}
	.grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
		gap: 16px;
		margin: 16px 0;
	}
	.grid.specials {
		grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
	}
	.card {
		background: rgba(13, 42, 34, 0.85);
		border: 2px solid #d9a53b;
		border-radius: 14px;
		padding: 10px;
		text-align: center;
	}
	.card img {
		width: 96px;
		height: 96px;
		object-fit: contain;
	}
	.title {
		font-weight: 800;
		margin: 6px 0;
	}
	table {
		margin: 0 auto;
		border-collapse: collapse;
	}
	td {
		padding: 1px 8px;
	}
	td.kind {
		color: #d9a53b;
		font-weight: 800;
	}
	.modes {
		width: 100%;
		margin: 8px 0;
	}
	.modes th,
	.modes td {
		border-bottom: 1px solid rgba(255, 255, 255, 0.15);
		padding: 6px 8px;
		text-align: left;
	}
	.muted,
	.note {
		color: rgba(255, 255, 255, 0.7);
	}
	ul {
		padding-left: 20px;
	}
	li {
		margin: 4px 0;
	}
</style>
