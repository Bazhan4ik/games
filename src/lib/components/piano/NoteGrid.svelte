<script lang="ts">
	import type { SvelteSet } from 'svelte/reactivity';
	import { DEFAULT_VELOCITY, newId } from '#lib/piano/composition.ts';
	import { isBlackKey } from '#lib/piano/pitch.ts';
	import { TICKS_PER_BAR } from '#lib/piano/timing.ts';
	import { HIGHEST_PITCH, LOWEST_PITCH, PPQ, type Note } from '#lib/piano/types.ts';
	import {
		GRID_HEIGHT,
		PITCHES,
		ROW_HEIGHT,
		SNAP,
		pitchToY,
		snap,
		snapDown,
		tickToX,
		xToTick,
		yToPitch
	} from '#lib/piano/view.ts';

	/**
	 * Notes of one track.
	 * - Empty space: click adds a note, drag draws a selection box (Shift adds to the selection).
	 * - Note: click selects it (Shift toggles), drag moves it with the rest of the selection,
	 *   drag its left/right edge to resize, right-click deletes it.
	 */
	let {
		notes = $bindable(),
		selected,
		newLength,
		width,
		start,
		position,
		onpreview
	}: {
		notes: Note[];
		/** Ids of the selected notes; edited in place. */
		selected: SvelteSet<string>;
		/** Length of a note placed by clicking, in ticks. */
		newLength: number;
		width: number;
		/** The blue start mark. */
		start: number;
		/** The playhead. */
		position: number;
		onpreview: (pitch: number) => void;
	} = $props();

	interface Point {
		x: number;
		y: number;
	}
	interface Rect extends Point {
		w: number;
		h: number;
	}
	type Drag = { from: Point; moved: boolean; shift: boolean } & (
		| { kind: 'empty'; before: string[] }
		| { kind: 'move'; note: Note; wasSelected: boolean; group: { note: Note; pitch: number; start: number }[] }
		| { kind: 'resize'; edge: 'start' | 'end'; note: Note; start: number; duration: number }
	);

	/** Pixels the pointer must travel before a press counts as a drag rather than a click. */
	const DRAG_THRESHOLD = 3;

	let el: HTMLDivElement;
	let drag: Drag | null = null;
	/** Selection box while dragging on empty space. */
	let box = $state<Rect | null>(null);

	function local(e: PointerEvent): Point {
		const rect = el.getBoundingClientRect();
		return { x: e.clientX - rect.left, y: e.clientY - rect.top };
	}

	const noteAt = (target: EventTarget | null) => {
		const id = (target as HTMLElement).closest<HTMLElement>('[data-note]')?.dataset.note;
		return id === undefined ? undefined : notes.find((n) => n.id === id);
	};

	function remove(note: Note) {
		const i = notes.findIndex((n) => n.id === note.id);
		if (i !== -1) notes.splice(i, 1);
		selected.delete(note.id);
	}

	function down(e: PointerEvent) {
		if (e.button !== 0) return;
		e.preventDefault();
		el.setPointerCapture(e.pointerId);
		const from = local(e);
		const base = { from, moved: false, shift: e.shiftKey };
		const note = noteAt(e.target);

		if (!note) {
			drag = { ...base, kind: 'empty', before: e.shiftKey ? [...selected] : [] };
			return;
		}
		const edge = (e.target as HTMLElement).dataset.edge as 'start' | 'end' | undefined;
		if (edge) {
			drag = { ...base, kind: 'resize', edge, note, start: note.start, duration: note.duration };
			return;
		}
		const wasSelected = selected.has(note.id);
		if (!wasSelected) {
			if (!e.shiftKey) selected.clear();
			selected.add(note.id);
		}
		const group = notes.filter((n) => selected.has(n.id)).map((n) => ({ note: n, pitch: n.pitch, start: n.start }));
		drag = { ...base, kind: 'move', note, wasSelected, group };
	}

	function move(e: PointerEvent) {
		if (!drag) return;
		const { x, y } = local(e);
		const { from } = drag;
		if (!drag.moved && Math.hypot(x - from.x, y - from.y) < DRAG_THRESHOLD) return;
		drag.moved = true;

		if (drag.kind === 'empty') {
			const r = { x: Math.min(x, from.x), y: Math.min(y, from.y), w: Math.abs(x - from.x), h: Math.abs(y - from.y) };
			box = r;
			selected.clear();
			for (const id of drag.before) selected.add(id);
			for (const n of notes) if (overlaps(n, r)) selected.add(n.id);
		} else if (drag.kind === 'move') {
			const { group, note } = drag;
			// Move the whole selection by the same amount, stopping at the edges of the grid.
			const dt = Math.max(-Math.min(...group.map((g) => g.start)), snap(xToTick(x - from.x)));
			const pitches = group.map((g) => g.pitch);
			const dp = Math.min(
				HIGHEST_PITCH - Math.max(...pitches),
				Math.max(LOWEST_PITCH - Math.min(...pitches), -Math.round((y - from.y) / ROW_HEIGHT))
			);
			const before = note.pitch;
			for (const g of group) {
				g.note.start = g.start + dt;
				g.note.pitch = g.pitch + dp;
			}
			if (note.pitch !== before) onpreview(note.pitch);
		} else if (drag.edge === 'end') {
			drag.note.duration = Math.max(SNAP, snap(xToTick(x)) - drag.start);
		} else {
			const end = drag.start + drag.duration;
			drag.note.start = Math.min(end - SNAP, Math.max(0, snap(xToTick(x))));
			drag.note.duration = end - drag.note.start;
		}
	}

	function up() {
		if (drag && !drag.moved) click(drag);
		drag = null;
		box = null;
	}

	function click(d: Drag) {
		if (d.kind === 'empty') {
			const pitch = yToPitch(d.from.y);
			notes.push({ id: newId(), pitch, start: snapDown(xToTick(d.from.x)), duration: newLength, velocity: DEFAULT_VELOCITY });
			selected.clear();
			onpreview(pitch);
		} else if (d.kind === 'move') {
			if (!d.shift) {
				selected.clear();
				selected.add(d.note.id);
			} else if (d.wasSelected) selected.delete(d.note.id);
		}
	}

	function overlaps(n: Note, r: Rect) {
		const x = tickToX(n.start);
		const y = pitchToY(n.pitch);
		return x < r.x + r.w && x + tickToX(n.duration) > r.x && y < r.y + r.h && y + ROW_HEIGHT > r.y;
	}
</script>

<div
	class="grid"
	bind:this={el}
	style:width="{width}px"
	style:height="{GRID_HEIGHT}px"
	style:--row="{ROW_HEIGHT}px"
	style:--step="{tickToX(SNAP)}px"
	style:--beat="{tickToX(PPQ)}px"
	style:--bar="{tickToX(TICKS_PER_BAR)}px"
	onpointerdown={down}
	onpointermove={move}
	onpointerup={up}
	onpointercancel={() => {
		drag = null;
		box = null;
	}}
	role="application"
	aria-label="Composition"
>
	<div class="rows">
		{#each PITCHES as pitch (pitch)}
			<div class={['row', isBlackKey(pitch) && 'black', pitch % 12 === 0 && 'c']}></div>
		{/each}
	</div>
	<div class="lines"></div>

	{#each notes as note (note.id)}
		<div
			class={['note', selected.has(note.id) && 'selected', note.muted && 'muted']}
			data-note={note.id}
			style:left="{tickToX(note.start)}px"
			style:top="{pitchToY(note.pitch)}px"
			style:width="{tickToX(note.duration)}px"
			oncontextmenu={(e) => {
				e.preventDefault();
				remove(note);
			}}
			role="presentation"
		>
			<div class="edge left" data-edge="start"></div>
			<div class="edge right" data-edge="end"></div>
		</div>
	{/each}

	{#if box}
		<div class="box" style:left="{box.x}px" style:top="{box.y}px" style:width="{box.w}px" style:height="{box.h}px"></div>
	{/if}

	<div class="line start" style:left="{tickToX(start)}px"></div>
	<div class="line position" style:left="{tickToX(position)}px"></div>
</div>

<style>
	.grid {
		position: relative;
		background: #fff;
		user-select: none;
		cursor: cell;
	}
	.rows,
	.lines {
		position: absolute;
		inset: 0;
		pointer-events: none;
	}
	.row {
		height: var(--row);
		box-sizing: border-box;
		border-bottom: 1px solid #eeeff1;
	}
	.black {
		background: #f3f4f6;
	}
	/* Octave boundary, under each C. */
	.c {
		border-bottom-color: var(--tile-border);
	}
	.lines {
		background-image:
			linear-gradient(to right, var(--tile-border-filled) 1px, transparent 1px),
			linear-gradient(to right, var(--tile-border) 1px, transparent 1px),
			linear-gradient(to right, #eeeff1 1px, transparent 1px);
		background-size:
			var(--bar) 100%,
			var(--beat) 100%,
			var(--step) 100%;
	}

	.note {
		position: absolute;
		height: var(--row);
		box-sizing: border-box;
		background: var(--correct);
		border: 1px solid #4e8a49;
		border-radius: 3px;
		cursor: grab;
	}
	.note:active {
		cursor: grabbing;
	}
	.note.selected {
		background: #2f6b2b;
		border-color: #1a1a1b;
	}
	/* Silenced notes stay visible but read as off. */
	.note.muted {
		background: repeating-linear-gradient(-45deg, #e4e6e8 0 4px, #d3d6da 4px 8px);
		border-color: #a7aaad;
	}
	.note.muted.selected {
		background: repeating-linear-gradient(-45deg, #a7aaad 0 4px, #8e9194 4px 8px);
		border-color: #1a1a1b;
	}
	.edge {
		position: absolute;
		top: 0;
		bottom: 0;
		width: 5px;
		cursor: ew-resize;
	}
	.left {
		left: -1px;
	}
	.right {
		right: -1px;
	}

	.box {
		position: absolute;
		background: rgb(106 170 100 / 0.12);
		border: 1px solid var(--correct);
		pointer-events: none;
	}

	.line {
		position: absolute;
		top: 0;
		bottom: 0;
		width: 0;
		pointer-events: none;
	}
	.start {
		border-left: 1px dashed var(--start-mark);
	}
	.position {
		border-left: 2px solid var(--position-mark);
		margin-left: -1px;
	}
</style>
