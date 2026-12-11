<script lang="ts">
	import { DEFAULT_VELOCITY, newId } from '#lib/piano/composition.ts';
	import { isBlackKey } from '#lib/piano/pitch.ts';
	import { TICKS_PER_BAR } from '#lib/piano/timing.ts';
	import { PPQ, type Note } from '#lib/piano/types.ts';
	import {
		DEFAULT_LENGTH,
		GRID_HEIGHT,
		PITCHES,
		ROW_HEIGHT,
		SNAP,
		clampPitch,
		pitchToY,
		snap,
		snapDown,
		tickToX,
		xToTick,
		yToPitch
	} from '#lib/piano/view.ts';

	/**
	 * Notes of one track. Click an empty cell to add a note (drag to set its length), drag a note
	 * to move it, drag its left/right edge to resize, click or right-click it to delete it.
	 */
	let {
		notes = $bindable(),
		width,
		cursor,
		playTick,
		onpreview
	}: {
		notes: Note[];
		width: number;
		cursor: number;
		/** Playhead while playing, else null. */
		playTick: number | null;
		onpreview: (pitch: number) => void;
	} = $props();

	type Mode = 'move' | 'start' | 'end';
	interface Drag {
		note: Note;
		mode: Mode;
		/** Pointer and note when the drag began. */
		x0: number;
		y0: number;
		orig: Pick<Note, 'pitch' | 'start' | 'duration'>;
		moved: boolean;
		/** The note was placed by this press (so releasing it doesn't delete it). */
		created: boolean;
	}

	/** Pixels the pointer must travel before a press counts as a drag rather than a click. */
	const DRAG_THRESHOLD = 3;

	let el: HTMLDivElement;
	let drag: Drag | null = null;

	function local(e: PointerEvent) {
		const rect = el.getBoundingClientRect();
		return { x: e.clientX - rect.left, y: e.clientY - rect.top };
	}

	function remove(note: Note) {
		const i = notes.findIndex((n) => n.id === note.id);
		if (i !== -1) notes.splice(i, 1);
	}

	function down(e: PointerEvent) {
		if (e.button !== 0) return;
		const { x, y } = local(e);
		const target = (e.target as HTMLElement).closest<HTMLElement>('[data-note]');
		let note: Note | undefined;
		let mode: Mode = 'move';
		let created = false;

		if (target) {
			note = notes.find((n) => n.id === target.dataset.note);
			mode = ((e.target as HTMLElement).dataset.edge as Mode | undefined) ?? 'move';
		} else {
			const pitch = yToPitch(y);
			notes.push({ id: newId(), pitch, start: snapDown(xToTick(x)), duration: DEFAULT_LENGTH, velocity: DEFAULT_VELOCITY });
			// The array is deeply reactive: edit the stored (proxied) note, not the literal above.
			note = notes[notes.length - 1];
			mode = 'end';
			created = true;
			onpreview(pitch);
		}
		if (!note) return;

		e.preventDefault();
		el.setPointerCapture(e.pointerId);
		drag = { note, mode, x0: x, y0: y, orig: { pitch: note.pitch, start: note.start, duration: note.duration }, moved: false, created };
	}

	function move(e: PointerEvent) {
		if (!drag) return;
		const { x, y } = local(e);
		if (!drag.moved && Math.hypot(x - drag.x0, y - drag.y0) < DRAG_THRESHOLD) return;
		drag.moved = true;

		const { note, orig } = drag;
		const end = orig.start + orig.duration;
		if (drag.mode === 'move') {
			note.start = Math.max(0, orig.start + snap(xToTick(x - drag.x0)));
			const pitch = clampPitch(orig.pitch - Math.round((y - drag.y0) / ROW_HEIGHT));
			if (pitch !== note.pitch) onpreview(pitch);
			note.pitch = pitch;
		} else if (drag.mode === 'end') {
			note.duration = Math.max(SNAP, snap(xToTick(x)) - orig.start);
		} else {
			note.start = Math.min(end - SNAP, Math.max(0, snap(xToTick(x))));
			note.duration = end - note.start;
		}
	}

	function up() {
		if (drag && !drag.moved && !drag.created && drag.mode === 'move') remove(drag.note);
		drag = null;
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
	onpointercancel={() => (drag = null)}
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
			class="note"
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

	<div class="line cursor" style:left="{tickToX(cursor)}px"></div>
	{#if playTick !== null}
		<div class="line playhead" style:left="{tickToX(playTick)}px"></div>
	{/if}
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

	.line {
		position: absolute;
		top: 0;
		bottom: 0;
		width: 0;
		pointer-events: none;
	}
	.cursor {
		border-left: 1px dashed var(--text);
	}
	.playhead {
		border-left: 2px solid var(--lost);
		margin-left: -1px;
	}
</style>
