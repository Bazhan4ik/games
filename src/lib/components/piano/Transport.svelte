<script lang="ts" module>
	export type SaveState = 'saved' | 'unsaved' | 'saving' | 'error';
</script>

<script lang="ts">
	import { MAX_TITLE } from '#lib/piano/composition.ts';
	import { MAX_BPM, MIN_BPM, formatPosition } from '#lib/piano/timing.ts';
	import { MAX_NOTE_COLUMNS } from '#lib/piano/view.ts';

	/** Controls pane: playback and tempo, then actions on the selected notes; title and save on the right. */
	let {
		title = $bindable(),
		bpm = $bindable(),
		noteLength = $bindable(),
		playing,
		position,
		selection,
		allSilenced,
		saveState,
		ontoggle,
		ondelete,
		onsilence,
		onsave
	}: {
		title: string;
		bpm: number;
		/** Length of newly placed notes, in grid columns. */
		noteLength: number;
		playing: boolean;
		/** Tick shown in the position readout. */
		position: number;
		/** Number of selected notes. */
		selection: number;
		/** Every selected note is silenced, so the button un-silences. */
		allSilenced: boolean;
		saveState: SaveState;
		ontoggle: () => void;
		ondelete: () => void;
		onsilence: () => void;
		onsave: () => void;
	} = $props();
</script>

<div class="transport">
	<div class="group">
		<button class="play" onclick={ontoggle} aria-label={playing ? 'Pause' : 'Play'} title="Play / pause (Space)">
			{#if playing}
				<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="3" y="2" width="3.5" height="12" /><rect x="9.5" y="2" width="3.5" height="12" /></svg>
			{:else}
				<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2l10 6-10 6z" /></svg>
			{/if}
		</button>
		<span class="position" aria-label="Position">{formatPosition(position)}</span>
		<label class="bpm">
			<input
				type="number"
				min={MIN_BPM}
				max={MAX_BPM}
				value={bpm}
				disabled={playing}
				onchange={(e) => {
					const v = Math.round(e.currentTarget.valueAsNumber);
					if (v >= MIN_BPM && v <= MAX_BPM) bpm = v;
					e.currentTarget.value = String(bpm);
				}}
			/>
			BPM
		</label>

		<span class="divider" aria-hidden="true"></span>

		<button class="tool" onclick={ondelete} disabled={!selection} title="Delete selected notes (Backspace)">Delete</button>
		<button class="tool" onclick={onsilence} disabled={!selection} title="Silence or unsilence selected notes">
			{allSilenced ? 'Unsilence' : 'Silence'}
		</button>

		<span class="divider" aria-hidden="true"></span>

		<label class="field" title="Length of new notes, in grid columns">
			Note length
			<input
				type="number"
				min="1"
				max={MAX_NOTE_COLUMNS}
				value={noteLength}
				onchange={(e) => {
					const v = Math.round(e.currentTarget.valueAsNumber);
					if (v >= 1 && v <= MAX_NOTE_COLUMNS) noteLength = v;
					e.currentTarget.value = String(noteLength);
				}}
			/>
		</label>
		{#if selection}<span class="count">{selection} selected</span>{/if}
	</div>

	<div class="group">
		{#if saveState === 'error'}<span class="error">Couldn’t save</span>{/if}
		<input class="title" bind:value={title} placeholder="Untitled" maxlength={MAX_TITLE} aria-label="Title" />
		<button class="save" onclick={onsave} disabled={saveState === 'saved' || saveState === 'saving'} title="Save (⌘S)">
			{saveState === 'saving' ? 'Saving…' : saveState === 'saved' ? 'Saved' : 'Save'}
		</button>
	</div>
</div>

<style>
	.transport {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 24px;
		height: 56px;
		padding: 0 16px;
		flex-shrink: 0;
		border-bottom: 1px solid var(--tile-border);
	}
	.group {
		display: flex;
		align-items: center;
		gap: 12px;
		min-width: 0;
	}

	.play {
		display: grid;
		place-items: center;
		width: 40px;
		height: 40px;
		padding: 0;
		border: 0;
		border-radius: 50%;
		background: var(--text);
		color: #fff;
		cursor: pointer;
	}
	.play:hover {
		background: #3a3a3c;
	}
	.play svg {
		width: 16px;
		height: 16px;
		fill: currentColor;
	}
	.position {
		min-width: 3.5em;
		font-size: 1.1rem;
		font-variant-numeric: tabular-nums;
	}
	.bpm,
	.field {
		display: flex;
		align-items: center;
		gap: 6px;
		font-size: 0.8rem;
		color: var(--muted);
	}
	.field {
		white-space: nowrap;
	}
	.bpm input,
	.field input {
		width: 4em;
		padding: 4px 6px;
		border: 1px solid var(--tile-border);
		border-radius: 4px;
		font: inherit;
		font-size: 0.95rem;
		color: var(--text);
		font-variant-numeric: tabular-nums;
	}

	.divider {
		width: 1px;
		height: 24px;
		margin: 0 4px;
		background: var(--tile-border);
	}
	.tool {
		padding: 6px 12px;
		border: 1px solid var(--tile-border-filled);
		border-radius: 4px;
		background: #fff;
		color: var(--text);
		font: inherit;
		font-size: 0.85rem;
		cursor: pointer;
	}
	.tool:hover:not(:disabled) {
		background: #f6f7f8;
	}
	.tool:disabled {
		border-color: var(--tile-border);
		color: var(--key-bg);
		cursor: default;
	}
	.count {
		font-size: 0.8rem;
		color: var(--muted);
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
	}

	.title {
		width: 240px;
		min-width: 0;
		padding: 6px 8px;
		border: 1px solid transparent;
		border-radius: 4px;
		font: inherit;
		font-family: Georgia, 'Times New Roman', serif;
		font-size: 1.15rem;
		font-weight: 700;
		text-align: right;
		color: inherit;
		background: none;
	}
	.title:hover,
	.title:focus {
		border-color: var(--tile-border);
		outline: none;
	}
	.error {
		font-size: 0.8rem;
		color: var(--lost);
		white-space: nowrap;
	}
	.save {
		min-width: 5.5em;
		padding: 8px 18px;
		border: 0;
		border-radius: 4px;
		background: var(--correct);
		color: #fff;
		font: inherit;
		font-weight: 700;
		cursor: pointer;
	}
	.save:hover:not(:disabled) {
		background: #5c9a56;
	}
	/* Nothing to save: the same green, washed out. */
	.save:disabled {
		background: #cfe3cc;
		color: #7fa67a;
		cursor: default;
	}
</style>
