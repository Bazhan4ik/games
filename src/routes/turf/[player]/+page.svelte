<script lang="ts">
	import { goto } from '$app/navigation';
	import Card from '#lib/components/turf/Card.svelte';
	import TurfGame from '#lib/components/turf/TurfGame.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head>
	<title>{data.player}’s base · Turf · B vs S</title>
</svelte:head>

{#if data.base}
	<TurfGame player={data.player} base={data.base} visiting />
{:else}
	<div class="empty fill wide">
		<Card title="{data.player} has no base yet" button="Back to yours" onclose={() => goto('/turf')}>
			<p>It shows up here once {data.player} has played.</p>
		</Card>
	</div>
{/if}

<style>
	.empty {
		flex: 1;
		display: grid;
		place-items: center;
		padding: 16px;
		background: #3c7a4c;
	}
</style>
