<script lang="ts">
	import { ICONS, type IconId } from '#lib/turf/icons.ts';

	let { id, size = 18 }: { id: IconId; size?: number } = $props();
</script>

<svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
	{#each ICONS[id] as { d, fill } (d)}
		<path {d} {fill} />
	{/each}
</svg>

<style>
	svg {
		flex-shrink: 0;
		display: block;
	}
</style>
