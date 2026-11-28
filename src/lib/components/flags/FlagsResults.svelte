<script lang="ts">
	import { REGIONS } from '#lib/flags/countries.ts';
	import { formatTime, type FlagsResult } from '#lib/flags/types.ts';

	let { results }: { results: FlagsResult[] } = $props();
</script>

<section>
	<h3>Results</h3>
	{#if results.length === 0}
		<p class="empty">No games yet.</p>
	{:else}
		<ol>
			{#each results as r (r.id)}
				<li>
					<span class="player">{r.player}</span>
					<span class="region">{REGIONS[r.region]}</span>
					<span class="score" class:full={!r.gaveUp}>{r.correct}/{r.total}</span>
					<span class="time">{formatTime(r.timeMs)}</span>
				</li>
			{/each}
		</ol>
	{/if}
</section>

<style>
	section {
		padding: 0 16px;
	}
	h3 {
		margin: 0 0 8px;
		font-size: 0.8rem;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--muted);
	}
	.empty {
		color: var(--muted);
	}
	ol {
		list-style: none;
		margin: 0;
		padding: 0;
	}
	li {
		display: grid;
		grid-template-columns: 2.5rem 1fr auto 4.5rem;
		gap: 8px;
		align-items: center;
		padding: 10px 4px;
		border-bottom: 1px solid var(--tile-border);
		font-variant-numeric: tabular-nums;
	}
	.player,
	.score {
		font-weight: 700;
	}
	.full {
		color: var(--correct);
	}
	.region {
		color: var(--muted);
	}
	.time {
		text-align: right;
	}
</style>
