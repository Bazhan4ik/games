<script lang="ts">
	import { isBlackKey, noteName } from '#lib/piano/pitch.ts';
	import { PITCHES, ROW_HEIGHT } from '#lib/piano/view.ts';

	let { onpress }: { onpress: (pitch: number) => void } = $props();
</script>

<div class="keys" style:--row="{ROW_HEIGHT}px">
	{#each PITCHES as pitch (pitch)}
		<button
			class={['key', isBlackKey(pitch) ? 'black' : 'white', pitch % 12 === 0 && 'c']}
			onpointerdown={(e) => e.button === 0 && onpress(pitch)}
			tabindex="-1"
			aria-label={noteName(pitch)}
		>
			{#if pitch % 12 === 0}<span>{noteName(pitch)}</span>{/if}
		</button>
	{/each}
</div>

<style>
	.keys {
		display: flex;
		flex-direction: column;
		background: #fff;
		border-right: 1px solid var(--tile-border-filled);
	}
	.key {
		position: relative;
		display: flex;
		align-items: center;
		justify-content: flex-end;
		height: var(--row);
		padding: 0 6px 0 0;
		border: 0;
		background: #fff;
		font: inherit;
		cursor: pointer;
	}
	.white {
		border-bottom: 1px solid #e6e7e9;
	}
	.white:hover {
		background: #eef2ec;
	}
	.white:active {
		background: #dfe9dc;
	}
	/* Black keys: a shorter dark bar over the white keys, like a real keyboard on its side. */
	.black::before {
		content: '';
		position: absolute;
		inset: 1px 40% 1px 0;
		background: #222;
		border-radius: 0 3px 3px 0;
	}
	.black:hover::before {
		background: #444;
	}
	.black:active::before {
		background: #555;
	}
	.c {
		border-bottom-color: var(--tile-border-filled);
	}
	span {
		font-size: 0.65rem;
		color: var(--muted);
		pointer-events: none;
	}
</style>
