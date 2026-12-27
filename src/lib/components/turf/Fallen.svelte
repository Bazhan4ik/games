<script lang="ts">
	import Card from './Card.svelte';
	import Price from './Price.svelte';
	import { entries } from '#lib/turf/resources.ts';
	import type { Fall } from '#lib/turf/types.ts';

	/** The House was destroyed: what that cost. */
	let { fall, onclose }: { fall: Fall; onclose: () => void } = $props();
</script>

<Card title="Your house fell" button="Back to work" {onclose}>
	{#if entries(fall.lost).length}
		<p>Carried off: <Price bag={fall.lost} /></p>
	{/if}
</Card>
