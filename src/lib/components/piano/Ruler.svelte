<script lang="ts">
	import { TICKS_PER_BAR } from '#lib/piano/timing.ts';
	import { PPQ } from '#lib/piano/types.ts';
	import { snap, tickToX, xToTick } from '#lib/piano/view.ts';

	/**
	 * The trackline: bar numbers, the playhead (black) and the start mark (blue) that Play starts
	 * from. Pressing the trackline plays from there; double-clicking it, or dragging the start mark,
	 * moves the start mark.
	 */
	let {
		start = $bindable(),
		position,
		width,
		bars,
		onseek
	}: {
		start: number;
		position: number;
		width: number;
		bars: number;
		onseek: (tick: number) => void;
	} = $props();

	let el: HTMLDivElement;
	let dragging = false;

	const tickAt = (e: MouseEvent) => Math.max(0, snap(xToTick(e.clientX - el.getBoundingClientRect().left)));
</script>

<div
	class="ruler"
	bind:this={el}
	style:width="{width}px"
	style:--bar="{tickToX(TICKS_PER_BAR)}px"
	style:--beat="{tickToX(PPQ)}px"
	onpointerdown={(e) => e.button === 0 && onseek(tickAt(e))}
	ondblclick={(e) => (start = tickAt(e))}
	role="presentation"
>
	{#each { length: bars }, i (i)}
		<span class="bar" style:left="{tickToX(i * TICKS_PER_BAR)}px">{i + 1}</span>
	{/each}
	<div class="mark position" style:left="{tickToX(position)}px"></div>
	<div
		class="mark start"
		style:left="{tickToX(start)}px"
		onpointerdown={(e) => {
			if (e.button !== 0) return;
			// Grabbing the mark mustn't also seek.
			e.stopPropagation();
			dragging = true;
			e.currentTarget.setPointerCapture(e.pointerId);
		}}
		onpointermove={(e) => dragging && (start = tickAt(e))}
		onpointerup={() => (dragging = false)}
		onpointercancel={() => (dragging = false)}
		role="slider"
		aria-label="Play from"
		aria-valuenow={start}
		tabindex="-1"
		title="Play starts here — drag to move, or double-click the trackline"
	></div>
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
	/* A wide, full-height box (easy to grab) with the arrow drawn at its bottom. */
	.mark {
		position: absolute;
		top: 0;
		bottom: 0;
		width: 16px;
		margin-left: -8px;
	}
	.mark::after {
		content: '';
		position: absolute;
		bottom: 0;
		left: 2px;
		border: 6px solid transparent;
		border-top: 9px solid var(--mark-color);
		border-bottom: 0;
	}
	.position {
		--mark-color: var(--position-mark);
		pointer-events: none;
	}
	.start {
		--mark-color: var(--start-mark);
		cursor: ew-resize;
	}
</style>
