<script lang="ts">
	import type { BuildingId } from '#lib/turf/buildings.ts';
	import { drawThumbnail } from '#lib/turf/render/buildings.ts';

	let { type, level = 1, size = 84 }: { type: BuildingId; level?: number; size?: number } = $props();
</script>

<canvas style:width="{size}px" style:height="{size}px" aria-hidden="true" {@attach (canvas) => drawThumbnail(canvas, type, level, size)}></canvas>

<style>
	canvas {
		display: block;
		flex-shrink: 0;
	}
</style>
