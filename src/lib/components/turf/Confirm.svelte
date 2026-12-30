<script lang="ts">
	import type { Snippet } from 'svelte';
	import Card from './Card.svelte';

	/** Asks once more before something that can't be undone. Closing it any other way means no. */
	let { title, yes, no, disabled = false, onyes, onno, children }: {
		title: string;
		yes: string;
		no: string;
		disabled?: boolean;
		onyes: () => void;
		onno: () => void;
		children: Snippet;
	} = $props();

	/** The keys of the game itself do nothing meanwhile. */
	const onkeydown = (e: KeyboardEvent) => e.stopPropagation();
</script>

<dialog
	{@attach (d) => d.showModal()}
	aria-label={title}
	{onkeydown}
	oncancel={onno}
	onclick={(e) => e.target === e.currentTarget && onno()}
>
	<Card {title} button={no} onclose={onno} other={{ label: yes, onclick: onyes, disabled }}>{@render children()}</Card>
</dialog>

<style>
	dialog {
		width: min(360px, calc(100% - 32px));
		padding: 0;
		border: 0;
		background: none;
		color: inherit;
	}
	dialog::backdrop {
		background: rgb(20 30 20 / 0.4);
	}
</style>
