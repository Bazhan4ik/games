<script lang="ts">
	import PianoEditor from '#lib/components/piano/PianoEditor.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head>
	<title>{data.composition.title || 'Untitled'} · Piano · B vs S</title>
</svelte:head>

{#key data.id}
	<PianoEditor id={data.id} initial={data.composition} />
{/key}
