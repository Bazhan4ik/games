<script lang="ts">
	import Effort from './Effort.svelte';
	import Icon from './Icon.svelte';
	import InfoButton from './InfoButton.svelte';
	import Price from './Price.svelte';
	import Thumb from './Thumb.svelte';
	import { buildable, buildingDef, CATEGORIES, levelDef, sizeAt, type BuildingId, type Category } from '#lib/turf/buildings.ts';
	import { canBuild } from '#lib/turf/construction.ts';
	import { describe, purpose, tiles } from '#lib/turf/describe.ts';
	import type { Game } from '#lib/turf/game.svelte.ts';

	let { game, category = $bindable(), onpick, onclose }: { game: Game; category: Category; onpick: (type: BuildingId) => void; onclose: () => void } = $props();

	/** What can be built in this world, and what the next level brings. What's after that is a surprise. */
	const all = $derived(
		buildable(game.sim.state.type)
			.map((id) => ({ id, def: levelDef(id, 1)!, category: buildingDef(id).category }))
			.filter(({ def }) => def.from <= game.view.level + 1)
			.sort((a, b) => a.def.from - b.def.from)
	);
	const tabs = $derived((Object.keys(CATEGORIES) as Category[]).filter((c) => all.some((b) => b.category === c)));
	/** Not every world has something of every kind. */
	const tab = $derived(tabs.includes(category) ? category : tabs[0]);

	/** The building that's being explained, and where on the screen its card is. */
	let about = $state<{ id: BuildingId; middle: number } | null>(null);
	let width = $state(0);
	const ABOUT_WIDTH = 280;
	const left = $derived(about ? Math.max(12, Math.min(width - ABOUT_WIDTH - 12, about.middle - ABOUT_WIDTH / 2)) : 0);

	function explain(id: BuildingId, button: HTMLElement) {
		if (about?.id === id) about = null;
		else {
			const card = button.closest('li')!.getBoundingClientRect();
			about = { id, middle: card.left + card.width / 2 };
		}
	}

	const items = $derived.by(() => {
		const { purse, level } = game.view;
		const { sim } = game;
		return all
			.filter((b) => b.category === tab)
			.map(({ id, def }) => ({
				id,
				def,
				purse,
				locked: def.from > level,
				have: sim.state.buildings.filter((b) => b.type === id).length,
				can: !canBuild(sim, id)
			}));
	});
</script>

<section class="catalogue" aria-label="Build" bind:clientWidth={width}>
	{#if about}
		{@const def = levelDef(about.id, 1)!}
		<div class="about" style:left="{left}px" style:width="{ABOUT_WIDTH}px" role="status">
			<strong>{def.name}</strong>
			<p>{buildingDef(about.id).about}</p>
			<dl>
				{#each Object.entries(describe(def)) as [label, value] (label)}
					<div><dt>{label}</dt><dd>{value}</dd></div>
				{/each}
				<div><dt>Size</dt><dd>{tiles(sizeAt(about.id, 1))}</dd></div>
			</dl>
		</div>
	{/if}
	<header>
		<div class="tabs">
			{#each tabs as id (id)}
				<button aria-pressed={tab === id} onclick={() => ((category = id), (about = null))}>{CATEGORIES[id]}</button>
			{/each}
		</div>
		<button class="close" onclick={onclose}>Close</button>
	</header>
	<ul onscroll={() => (about = null)}>
		{#each items as { id, def, purse, locked, have, can } (id)}
			<li>
				<button class={['item', { locked }]} disabled={!can} onclick={() => onpick(id)}>
					<strong>{def.name}</strong>
					<span class="picture">
						<Thumb type={id} size={80} />
						<span class="purpose">{#each purpose(id, 1) as icon (icon)}<Icon id={icon} size={18} />{/each}</span>
						{#if have}<span class="count"><span class="hidden">You have </span>{have}</span>{/if}
					</span>
					{#if locked}
						<span class="level">Level {def.from}</span>
					{:else}
						<Price bag={def.cost} stores={purse} />
						<Effort seconds={def.seconds} builders={def.builders} />
					{/if}
				</button>
				<div class="info"><InfoButton name={def.name} open={about?.id === id} onclick={(e) => explain(id, e.currentTarget)} /></div>
			</li>
		{/each}
	</ul>
</section>

<style>
	.catalogue {
		position: relative;
		width: 100%;
		background: var(--bg);
		box-shadow: 0 -1px 4px rgb(20 30 20 / 0.28);
	}
	.about {
		position: absolute;
		bottom: calc(100% + 8px);
		box-sizing: border-box;
		display: grid;
		gap: 8px;
		padding: 12px 16px 14px;
		background: var(--bg);
		border-radius: 8px;
		box-shadow: 0 1px 4px rgb(20 30 20 / 0.32);
		font-size: 0.88rem;
		line-height: 1.4;
	}
	.about p,
	dl,
	dd {
		margin: 0;
	}
	dl {
		font-size: 0.84rem;
	}
	dl div {
		display: flex;
		justify-content: space-between;
		gap: 8px;
		padding: 3px 0;
		border-top: 1px solid #eceef0;
	}
	dt {
		color: #5f6365;
	}
	dd {
		font-weight: 700;
		font-variant-numeric: tabular-nums;
	}
	header {
		display: flex;
		justify-content: space-between;
		padding: 8px 12px 0;
	}
	.tabs {
		display: flex;
		gap: 4px;
	}
	header button {
		min-height: 40px;
		padding: 0 14px;
		border: 0;
		border-radius: 6px;
		background: none;
		color: #5f6365;
		font: inherit;
		font-weight: 700;
		cursor: pointer;
		touch-action: manipulation;
	}
	header button:hover {
		background: #f1f3f4;
	}
	.tabs {
		overflow-x: auto;
	}
	.tabs button {
		flex-shrink: 0;
	}
	.tabs button[aria-pressed='true'] {
		background: #e4f0de;
		color: #28562b;
	}
	ul {
		list-style: none;
		margin: 0;
		padding: 10px 12px 14px;
		display: flex;
		gap: 10px;
		overflow-x: auto;
		overscroll-behavior: contain;
	}
	li {
		position: relative;
		flex: 0 0 158px;
	}
	.info {
		position: absolute;
		top: 1px;
		right: 1px;
	}
	.item {
		width: 100%;
		height: 100%;
		display: flex;
		flex-direction: column;
		gap: 6px;
		padding: 10px 12px;
		border: 1px solid var(--tile-border);
		border-radius: 8px;
		background: var(--bg);
		color: var(--text);
		font: inherit;
		text-align: left;
		cursor: pointer;
		touch-action: manipulation;
	}
	.item:hover:not(:disabled) {
		border-color: #5b9a54;
		background: #f7fbf5;
	}
	.item:disabled {
		cursor: default;
		color: #5f6365;
	}
	.locked :global(canvas) {
		filter: grayscale(1);
		opacity: 0.45;
	}
	/* Above the name, though it's read out after it. */
	.picture {
		order: -1;
		position: relative;
		display: grid;
		place-items: center;
	}
	strong {
		font-family: Georgia, 'Times New Roman', serif;
		font-size: 1rem;
	}
	.purpose {
		position: absolute;
		top: 0;
		left: 0;
		display: flex;
	}
	.count {
		position: absolute;
		bottom: 0;
		right: 0;
		min-width: 1.5em;
		padding: 2px 5px;
		border-radius: 999px;
		background: #eceef0;
		font-size: 0.78rem;
		font-weight: 700;
		line-height: 1.4;
		text-align: center;
		font-variant-numeric: tabular-nums;
	}
	.level {
		font-size: 0.85rem;
	}
	.item > :global(.price) {
		margin-bottom: auto;
	}
	.hidden {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
	}
</style>
