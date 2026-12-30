<script lang="ts">
	import Icon from './Icon.svelte';
	import { count } from '#lib/turf/describe.ts';
	import { entries, RESOURCES, type Bag, type Stores } from '#lib/turf/resources.ts';

	/** With `stores`, what can't be paid for is shown in red. */
	let { bag, stores, plus = false }: { bag: Bag; stores?: Stores; plus?: boolean } = $props();
</script>

<span class="price">
	{#each entries(bag) as [id, n] (id)}
		<span class={{ short: stores && stores[id] < n }}>
			<Icon {id} size={16} />
			<span class="hidden">{RESOURCES[id].name}</span>
			{plus ? '+' : ''}{count(n)}
		</span>
	{:else}
		<span>Free</span>
	{/each}
</span>

<style>
	.price {
		display: inline-flex;
		flex-wrap: wrap;
		gap: 2px 10px;
		font-size: 0.85rem;
		font-weight: 700;
		font-variant-numeric: tabular-nums;
	}
	.price > span {
		display: inline-flex;
		align-items: center;
		gap: 3px;
	}
	.short {
		color: #c0392f;
	}
	.hidden {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
	}
</style>
