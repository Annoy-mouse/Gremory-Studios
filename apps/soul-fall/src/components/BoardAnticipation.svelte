<script lang="ts" module>
	// boardFlash: sent on a Scatter landing and on the late Scatter drop. Nothing is drawn for it now.
	export type EmitterEventBoardAnticipation = { type: 'boardFlash'; strength: number };
</script>

<!-- No board flash on a Scatter landing, and no gold border while Scatters are down
     (Jessica, 2026-12-09 and 2026-12-10): no yellow flashes over the grid. -->
