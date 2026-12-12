<script lang="ts">
	import type { SvelteSet } from 'svelte/reactivity';
	import Keyboard from './Keyboard.svelte';
	import NoteGrid from './NoteGrid.svelte';
	import Ruler from './Ruler.svelte';
	import { TICKS_PER_BAR } from '#lib/piano/timing.ts';
	import type { Note } from '#lib/piano/types.ts';
	import { GRID_HEIGHT, KEYS_WIDTH, MIN_BARS, RULER_HEIGHT, TRAILING_BARS, pitchToY, tickToX } from '#lib/piano/view.ts';

	/**
	 * One scroll area: the trackline sticks to the top, the keyboard to the left, so both stay
	 * aligned with the grid however it's scrolled.
	 */
	let {
		notes = $bindable(),
		start = $bindable(),
		position,
		playing,
		selected,
		newLength,
		onseek,
		onpreview
	}: {
		notes: Note[];
		/** The blue start mark: where Play starts. */
		start: number;
		/** The playhead. */
		position: number;
		playing: boolean;
		selected: SvelteSet<string>;
		/** Length of a note placed by clicking, in ticks. */
		newLength: number;
		/** The trackline was pressed: play from there. */
		onseek: (tick: number) => void;
		onpreview: (pitch: number) => void;
	} = $props();

	/** Room to keep writing past the last note (or the marks). */
	const bars = $derived(
		Math.max(
			MIN_BARS,
			Math.ceil(Math.max(start, position, ...notes.map((n) => n.start + n.duration)) / TICKS_PER_BAR) + TRAILING_BARS
		)
	);
	const width = $derived(tickToX(bars * TICKS_PER_BAR));

	let scroller: HTMLDivElement;

	/** Start with the middle of the keyboard (around C4) in view. */
	function centre(el: HTMLDivElement) {
		el.scrollTop = pitchToY(66) + RULER_HEIGHT - el.clientHeight / 2;
	}

	// Keep the playhead in view while playing.
	$effect(() => {
		if (!playing) return;
		const x = tickToX(position);
		const visible = scroller.clientWidth - KEYS_WIDTH;
		if (x < scroller.scrollLeft || x > scroller.scrollLeft + visible - 40) scroller.scrollLeft = x - 40;
	});
</script>

<div class="scroller" bind:this={scroller} {@attach centre}>
	<div
		class="roll"
		style:grid-template-columns="{KEYS_WIDTH}px {width}px"
		style:grid-template-rows="{RULER_HEIGHT}px {GRID_HEIGHT}px"
	>
		<div class="corner"></div>
		<div class="ruler"><Ruler bind:start {position} {width} {bars} {onseek} /></div>
		<div class="keyboard"><Keyboard onpress={onpreview} /></div>
		<NoteGrid bind:notes {selected} {newLength} {width} {start} {position} {onpreview} />
	</div>
</div>

<style>
	.scroller {
		flex: 1;
		min-height: 0;
		overflow: auto;
		overscroll-behavior: contain;
	}
	.roll {
		--start-mark: #2f7de1;
		--position-mark: var(--text);
		display: grid;
		width: max-content;
	}
	.corner,
	.ruler,
	.keyboard {
		position: sticky;
		z-index: 2;
	}
	.corner {
		top: 0;
		left: 0;
		z-index: 3;
		background: #f6f7f8;
		border-right: 1px solid var(--tile-border-filled);
		border-bottom: 1px solid var(--tile-border-filled);
	}
	.ruler {
		top: 0;
	}
	.keyboard {
		left: 0;
	}
</style>
