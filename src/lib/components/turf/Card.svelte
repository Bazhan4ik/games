<script lang="ts">
	import type { Snippet } from 'svelte';

	/** Something to read before going on. `other` is a second way on, for when there's something to choose. */
	let { title, button, onclose, other, children }: {
		title: string;
		button: string;
		onclose: () => void;
		other?: { label: string; onclick: () => void; disabled?: boolean };
		children: Snippet;
	} = $props();
</script>

<section class="card" aria-live="polite">
	<h2>{title}</h2>
	{@render children()}
	<div class="buttons">
		<button onclick={onclose}>{button}</button>
		{#if other}<button class="other" disabled={other.disabled} onclick={other.onclick}>{other.label}</button>{/if}
	</div>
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
	.buttons {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}
	button {
		min-height: 42px;
		padding: 0 16px;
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
	.other {
		background: #f1f3f4;
		color: #a3261b;
	}
	.other:hover:not(:disabled) {
		background: #e4e7e9;
	}
	.other:disabled {
		color: #8b8f92;
		cursor: default;
	}
</style>
