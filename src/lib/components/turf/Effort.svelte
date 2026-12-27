<script lang="ts">
	import Icon from './Icon.svelte';
	import { duration } from '#lib/turf/describe.ts';

	/** How long a job takes, and how many workers it takes for that. */
	let { seconds, builders }: { seconds: number; builders: number } = $props();
</script>

<span class="effort">
	{duration(seconds)}
	<span><Icon id="workers" size={15} />{builders}<span class="hidden"> {builders === 1 ? 'worker' : 'workers'}</span></span>
</span>

<style>
	.effort,
	.effort > span {
		display: inline-flex;
		align-items: center;
	}
	.effort {
		gap: 10px;
		font-size: 0.82rem;
		font-weight: 400;
		color: #5f6365;
		font-variant-numeric: tabular-nums;
	}
	.effort > span {
		gap: 3px;
	}
	.hidden {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
	}
</style>
