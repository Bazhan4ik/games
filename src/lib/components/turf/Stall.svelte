<script lang="ts">
	import Icon from './Icon.svelte';
	import { count, duration, nameOf } from '#lib/turf/describe.ts';
	import type { Game } from '#lib/turf/game.svelte.ts';
	import { RESOURCES, type GoodId } from '#lib/turf/resources.ts';

	/** The market that's selected: what it sells, how much of that stays in storage, and what can be bought there. */
	let { game }: { game: Game } = $props();

	const it = $derived(game.view.selected?.kind === 'building' ? game.view.selected : null);
	const stall = $derived(it?.stall);
	const chosen = $derived(stall?.offers.find((o) => o.id === stall.sells));

	/** How much a press of the plus or minus changes. No use for thousands when there's only room for forty. */
	const STEPS = [1, 10, 100, 1000];
	const steps = $derived(chosen ? STEPS.filter((n) => n === 1 || n < game.view.room[chosen.id]) : []);
	let picked = $state(1);
	const step = $derived(steps.includes(picked) ? picked : 1);

	let wanted = $state<GoodId | null>(null);
	const buying = $derived(stall?.buys.find((b) => b.id === wanted) ?? stall?.buys[0]);

	const coins = (n: number) => `${n} ${n === 1 ? 'coin' : 'coins'}`;
</script>

{#snippet kinds(label: string, ids: GoodId[], picked: GoodId | null | undefined, pick: (id: GoodId) => void)}
	<div class="row" role="group" aria-label={label}>
		<span class="label" aria-hidden="true">{label}</span>
		<span class="kinds">
			{#each ids as id (id)}
				<button aria-pressed={picked === id} aria-label={RESOURCES[id].name} title={RESOURCES[id].name} onclick={() => pick(id)}><Icon {id} size={20} /></button>
			{/each}
		</span>
	</div>
{/snippet}

{#if stall && !game.mine}
	{#if chosen}<p><strong>Sells {chosen.amount} {nameOf(chosen.id)} for {coins(chosen.coins)}</strong></p>{/if}
{:else if stall}
	{@render kinds('Sell', stall.offers.map((o) => o.id), stall.sells, (id) => game.putOut(id === stall.sells ? null : id))}
	{#if chosen}
		<p class="under"><strong>{chosen.amount} {nameOf(chosen.id)} for {coins(chosen.coins)}</strong>{#if !it?.trouble}<span>Next customer in {duration(stall.wait)}</span>{/if}</p>
		<div class="row under">
			<label for="keep">Keep in storage</label>
			<span class="amount">
				<button aria-label="Keep {step} less" disabled={!stall.keep} onclick={() => game.keepBack(stall.keep - step)}>−</button>
				<input id="keep" type="number" min="0" inputmode="numeric" value={stall.keep} onchange={(e) => game.keepBack(e.currentTarget.valueAsNumber || 0)} />
				<button aria-label="Keep {step} more" onclick={() => game.keepBack(stall.keep + step)}>+</button>
			</span>
			{#if steps.length > 1}
				<span class="steps" role="group" aria-label="Change by">
					{#each steps as n (n)}<button aria-pressed={step === n} onclick={() => (picked = n)}>{n}</button>{/each}
				</span>
			{/if}
		</div>
	{/if}
	{#if buying && stall.portions.length}
		{@render kinds('Buy', stall.buys.map((b) => b.id), buying.id, (id) => (wanted = id))}
		<div class="portions under">
			{#each stall.portions as n (n)}
				<button disabled={buying.room < n || game.view.purse.coins < buying.price * n} onclick={() => game.buy(buying.id, n)}>
					{count(n)} {nameOf(buying.id)}
					<small><Icon id="coins" size={14} />{count(buying.price * n)}</small>
				</button>
			{/each}
		</div>
	{/if}
{/if}

<style>
	p {
		display: flex;
		flex-wrap: wrap;
		gap: 0 14px;
		margin: 0;
		font-size: 0.88rem;
		line-height: 1.45;
		font-variant-numeric: tabular-nums;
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
	button[aria-pressed='true'],
	button[aria-pressed='true']:hover {
		border-color: #4f8f48;
		background: #e4f0de;
	}
	small {
		font-size: 0.76rem;
		font-weight: 400;
		color: #5f6365;
	}
	.row {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px 12px;
		font-size: 0.88rem;
	}
	/* Both kinds of icons start at the same spot, and what's chosen is explained below that. */
	.row:has(.kinds) {
		flex-wrap: nowrap;
		align-items: baseline;
	}
	.label {
		flex: 0 0 2.4em;
		font-weight: 700;
	}
	.under {
		margin-left: calc(2.4em + 12px);
	}
	.portions {
		font-size: 0.88rem;
	}
	.amount,
	.steps {
		display: flex;
	}
	.amount {
		gap: 6px;
	}
	.amount button {
		width: 36px;
		height: 36px;
		font-size: 1.05rem;
	}
	input {
		width: 5.2em;
		box-sizing: border-box;
		border: 1px solid var(--tile-border-filled);
		border-radius: 6px;
		background: var(--bg);
		color: inherit;
		/* Any smaller and an iPhone zooms in on it. */
		font: inherit;
		font-size: 1rem;
		font-weight: 700;
		text-align: center;
		appearance: textfield;
	}
	input::-webkit-inner-spin-button {
		appearance: none;
	}
	/* One strip of choices. */
	.steps button {
		min-width: 38px;
		height: 36px;
		padding: 0 8px;
		border-radius: 0;
		font-size: 0.8rem;
	}
	.steps button + button {
		margin-left: -1px;
	}
	.steps button:first-child {
		border-radius: 6px 0 0 6px;
	}
	.steps button:last-child {
		border-radius: 0 6px 6px 0;
	}
	.steps button[aria-pressed='true'] {
		position: relative;
	}
	.kinds,
	.portions {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
	}
	.kinds button {
		display: grid;
		place-items: center;
		width: 36px;
		height: 36px;
		padding: 0;
	}
	.portions button {
		min-height: 38px;
		display: inline-flex;
		align-items: center;
		gap: 8px;
		padding: 0 12px;
		font-size: 0.84rem;
	}
	.portions small {
		display: inline-flex;
		align-items: center;
		gap: 3px;
	}
</style>
