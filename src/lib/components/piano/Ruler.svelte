<script lang="ts">
	import { TICKS_PER_BAR } from '#lib/piano/timing.ts';
	import { PPQ } from '#lib/piano/types.ts';
	import { snap, tickToX, xToTick } from '#lib/piano/view.ts';

	/** The trackline: bar numbers, and the cursor playback starts from. Click or drag to move it. */
	let { cursor = $bindable(), width, bars }: { cursor: number; width: number; bars: number } = $props();

	let el: HTMLDivElement;
	let dragging = false;

	function seek(e: PointerEvent) {
		cursor = Math.max(0, snap(xToTick(e.clientX - el.getBoundingClientRect().left)));
	}
</script>

<div
	class="ruler"
	bind:this={el}
	style:width="{width}px"
	style:--bar="{tickToX(TICKS_PER_BAR)}px"
	style:--beat="{tickToX(PPQ)}px"
	onpointerdown={(e) => {
		if (e.button !== 0) return;
		dragging = true;
		el.setPointerCapture(e.pointerId);
		seek(e);
	}}
	onpointermove={(e) => dragging && seek(e)}
	onpointerup={() => (dragging = false)}
	onpointercancel={() => (dragging = false)}
	role="slider"
	aria-label="Playback start"
	aria-valuenow={cursor}
	tabindex="-1"
>
	{#each { length: bars }, i (i)}
		<span class="bar" style:left="{tickToX(i * TICKS_PER_BAR)}px">{i + 1}</span>
	{/each}
	<div class="cursor" style:left="{tickToX(cursor)}px"></div>
</div>

<style>
	.ruler {
		position: relative;
		height: 100%;
		background-color: #f6f7f8;
		/* Tall ticks on bars, short ones on beats. */
		background-image:
			linear-gradient(to right, var(--tile-border-filled) 1px, transparent 1px),
			linear-gradient(to right, var(--tile-border) 1px, transparent 1px);
		background-size:
			var(--bar) 100%,
			var(--beat) 30%;
		background-position: 0 0, 0 100%;
		background-repeat: repeat-x;
		border-bottom: 1px solid var(--tile-border-filled);
		cursor: pointer;
		user-select: none;
	}
	.bar {
		position: absolute;
		top: 3px;
		padding-left: 4px;
		font-size: 0.7rem;
		font-variant-numeric: tabular-nums;
		color: var(--muted);
		pointer-events: none;
	}
	.cursor {
		position: absolute;
		bottom: 0;
		width: 0;
		height: 0;
		margin-left: -6px;
		border: 6px solid transparent;
		border-top: 9px solid var(--text);
		border-bottom: 0;
		pointer-events: none;
	}
</style>
