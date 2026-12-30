<script lang="ts">
	import TurfGame from '#lib/components/turf/TurfGame.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head>
	<title>Turf · B vs S</title>
</svelte:head>

<TurfGame player={data.player} base={data.base} />
