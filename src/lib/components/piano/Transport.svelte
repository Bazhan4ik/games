<script lang="ts" module>
	export type SaveState = 'saved' | 'unsaved' | 'saving' | 'error';
</script>

<script lang="ts">
	import { MAX_TITLE } from '#lib/piano/composition.ts';
	import { MAX_BPM, MIN_BPM, formatPosition } from '#lib/piano/timing.ts';

	/** Controls pane: back link, title, play/pause, position, tempo, save. */
	let {
		title = $bindable(),
		bpm = $bindable(),
		playing,
		position,
		saveState,
		ontoggle,
		onsave
	}: {
		title: string;
		bpm: number;
		playing: boolean;
		/** Tick shown in the position readout. */
		position: number;
		saveState: SaveState;
		ontoggle: () => void;
		onsave: () => void;
	} = $props();

	const SAVE_LABEL: Record<SaveState, string> = {
		saved: 'Saved',
		unsaved: 'Unsaved changes',
		saving: 'Saving…',
		error: 'Couldn’t save'
	};
</script>

<div class="transport">
	<a class="back" href="/piano" aria-label="All compositions">←</a>
	<input class="title" bind:value={title} placeholder="Untitled" maxlength={MAX_TITLE} aria-label="Title" />

	<div class="playback">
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
	</div>

	<div class="save">
		<span class={['status', saveState]}>{SAVE_LABEL[saveState]}</span>
		<button onclick={onsave} disabled={saveState === 'saving' || saveState === 'saved'} title="Save (⌘S)">Save</button>
	</div>
</div>

<style>
	.transport {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr) auto minmax(0, 1fr);
		align-items: center;
		gap: 16px;
		height: 56px;
		padding: 0 16px;
		flex-shrink: 0;
		border-bottom: 1px solid var(--tile-border);
	}
	.back {
		font-size: 1.25rem;
		color: var(--muted);
		text-decoration: none;
	}
	.back:hover {
		color: var(--text);
	}
	.title {
		min-width: 0;
		max-width: 320px;
		padding: 6px 8px;
		border: 1px solid transparent;
		border-radius: 4px;
		font: inherit;
		font-family: Georgia, 'Times New Roman', serif;
		font-size: 1.15rem;
		font-weight: 700;
		color: inherit;
		background: none;
	}
	.title:hover,
	.title:focus {
		border-color: var(--tile-border);
		outline: none;
	}

	.playback {
		display: flex;
		align-items: center;
		gap: 16px;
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
	.bpm {
		display: flex;
		align-items: center;
		gap: 6px;
		font-size: 0.8rem;
		color: var(--muted);
	}
	.bpm input {
		width: 4em;
		padding: 4px 6px;
		border: 1px solid var(--tile-border);
		border-radius: 4px;
		font: inherit;
		font-size: 0.95rem;
		color: var(--text);
		font-variant-numeric: tabular-nums;
	}

	.save {
		display: flex;
		align-items: center;
		justify-content: flex-end;
		gap: 12px;
	}
	.status {
		font-size: 0.8rem;
		color: var(--muted);
	}
	.status.error {
		color: var(--lost);
	}
	.save button {
		padding: 8px 18px;
		border: 0;
		border-radius: 4px;
		background: var(--correct);
		color: #fff;
		font: inherit;
		font-weight: 700;
		cursor: pointer;
	}
	.save button:disabled {
		background: var(--key-bg);
		color: var(--muted);
		cursor: default;
	}
</style>
