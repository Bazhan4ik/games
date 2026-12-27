<script lang="ts">
	import Icon from './Icon.svelte';
	import { duration } from '#lib/turf/describe.ts';
	import type { Game } from '#lib/turf/game.svelte.ts';
	import { RESOURCES, type ResourceId } from '#lib/turf/resources.ts';

	/** The stall that's selected: what it sells, and what can be bought there. */
	let { game }: { game: Game } = $props();

	const it = $derived(game.view.selected?.kind === 'building' ? game.view.selected : null);
	const stall = $derived(it?.stall);
	const chosen = $derived(stall?.offers.find((o) => o.id === stall.sells));

	const name = (id: ResourceId) => RESOURCES[id].name.toLowerCase();
	const coins = (n: number) => `${n} ${n === 1 ? 'coin' : 'coins'}`;
	/** How much is held back with every press. */
	const STEP = 2;

	const status = $derived.by(() => {
		if (!stall || !it || !chosen || it.idle) return '';
		if (it.stock + chosen.coins > (it.def.trade?.holds ?? 0)) return 'Full';
		if (chosen.have - stall.keep < chosen.amount) return `Not enough ${name(chosen.id)}`;
		return `Next customer in ${duration(stall.wait)}`;
	});
</script>

{#if stall}
	<div class="offers" role="group" aria-label="For sale">
		{#each stall.offers as offer (offer.id)}
			<button aria-pressed={offer.id === stall.sells} onclick={() => game.putOut(offer.id === stall.sells ? null : offer.id)}>
				<Icon id={offer.id} size={20} />
				<span>
					{RESOURCES[offer.id].name}
					<small>{offer.amount} for {coins(offer.coins)}</small>
				</span>
			</button>
		{/each}
	</div>
	{#if status}<p>{status}</p>{/if}
	{#if chosen}
		<p class="keep">
			Keep
			<button aria-label="Keep less" disabled={!stall.keep} onclick={() => game.keepBack(stall.keep - STEP)}>−</button>
			<strong>{stall.keep}</strong>
			<button aria-label="Keep more" onclick={() => game.keepBack(stall.keep + STEP)}>+</button>
			{name(chosen.id)}
		</p>
	{/if}
	{#if stall.buys.length}
		<p class="buys">
			Buy
			{#each stall.buys as { id, price, room, enough } (id)}
				<button disabled={!room || !enough} onclick={() => game.buy(id, 1)}>1 {name(id)} for {coins(price)}</button>
			{/each}
		</p>
	{/if}
{/if}

<style>
	p {
		margin: 0;
		font-size: 0.88rem;
		line-height: 1.45;
	}
	.offers {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 6px;
	}
	button {
		border: 1px solid var(--tile-border-filled);
		border-radius: 6px;
		background: var(--bg);
		color: inherit;
		font: inherit;
		font-weight: 700;
		font-variant-numeric: tabular-nums;
		cursor: pointer;
		touch-action: manipulation;
	}
	button:hover:not(:disabled) {
		background: #f1f3f4;
	}
	button:disabled {
		border-color: var(--tile-border);
		color: #75797c;
		cursor: default;
	}
	.offers button {
		display: flex;
		align-items: center;
		gap: 9px;
		min-height: 48px;
		padding: 6px 10px;
		font-size: 0.88rem;
		line-height: 1.25;
		text-align: left;
	}
	.offers button[aria-pressed='true'] {
		border-color: #4f8f48;
		background: #e4f0de;
	}
	small {
		display: block;
		font-size: 0.76rem;
		font-weight: 400;
		color: #5f6365;
	}
	.keep,
	.buys {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 6px;
	}
	.keep button {
		width: 34px;
		height: 34px;
		font-size: 1.05rem;
	}
	.keep strong {
		min-width: 1.6em;
		text-align: center;
		font-variant-numeric: tabular-nums;
	}
	.buys button {
		min-height: 34px;
		padding: 0 10px;
		font-size: 0.8rem;
	}
</style>
