<script lang="ts">
	import type { Snippet } from 'svelte';

	/** Something to read before going on. */
	let { title, button, onclose, children }: { title: string; button: string; onclose: () => void; children: Snippet } = $props();
</script>

<section class="card" aria-live="polite">
	<h2>{title}</h2>
	{@render children()}
	<button onclick={onclose}>{button}</button>
</section>

<style>
	.card {
		width: min(360px, 100%);
		box-sizing: border-box;
		display: grid;
		gap: 12px;
		padding: 18px 20px 20px;
		background: var(--bg);
		border-radius: 8px;
		box-shadow: 0 2px 10px rgb(20 30 20 / 0.35);
	}
	.card :global(.price) {
		vertical-align: middle;
	}
	h2 {
		margin: 0;
		font-family: Georgia, 'Times New Roman', serif;
		font-size: 1.4rem;
	}
	.card :global(p) {
		margin: 0;
		font-size: 0.92rem;
		line-height: 1.5;
	}
	button {
		justify-self: start;
		min-height: 42px;
		padding: 0 18px;
		border: 0;
		border-radius: 6px;
		background: #35713a;
		color: #fff;
		font: inherit;
		font-weight: 700;
		cursor: pointer;
	}
	button:hover {
		background: #2b5f30;
	}
</style>
