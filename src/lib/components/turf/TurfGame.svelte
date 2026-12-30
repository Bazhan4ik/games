<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import Card from './Card.svelte';
	import Catalogue from './Catalogue.svelte';
	import Fallen from './Fallen.svelte';
	import Hud from './Hud.svelte';
	import Inspector from './Inspector.svelte';
	import MapCanvas from './MapCanvas.svelte';
	import Price from './Price.svelte';
	import { buildingDef, levelDef, type BuildingId, type Category } from '#lib/turf/buildings.ts';
	import { Game } from '#lib/turf/game.svelte.ts';
	import { centerOf } from '#lib/turf/grid.ts';
	import { isBuilding, type Building, type Prop } from '#lib/turf/types.ts';
	import type { WorldId } from '#lib/turf/worlds/index.ts';
	import type { Stored } from '#lib/turf/store.ts';
	import type { Player } from '#lib/players.ts';

	/** Browser only. `player` is whose base it is, and `base` how it was last saved, wherever that was. `visiting`: it's not yours. */
	let { player, base, visiting = false }: { player: Player; base: Stored; visiting?: boolean } = $props();

	const game = new Game(untrack(() => player), untrack(() => base), untrack(() => !visiting));
	onMount(() => () => game.destroy());

	let map: MapCanvas;
	let browsing = $state(false);
	/** The tab of the build menu that was open last. */
	let category = $state<Category>('resources');

	const view = $derived(game.view);
	const notice = $derived(game.unsaved ? 'No connection. Saved on this device only.' : game.notice);

	function pick(type: BuildingId) {
		browsing = false;
		game.startBuilding(type, map.middle());
		// Its place may be far from what's on screen.
		const spot = game.placing?.spots[0];
		if (buildingDef(type).on && spot) map.show(spot.x + 1, spot.y + 1);
	}

	function show(thing: Building | Prop) {
		browsing = false;
		game.select(thing);
		const at = isBuilding(thing) ? centerOf(thing) : { x: thing.x + 0.5, y: thing.y + 0.5 };
		map.show(at.x, at.y);
	}

	function visit(world: WorldId) {
		browsing = false;
		game.visit(world);
	}

	function browse() {
		if (!game.mine) return;
		game.placing = null;
		game.select(null);
		browsing = !browsing;
	}

	function onkeydown(e: KeyboardEvent) {
		if (e.target instanceof HTMLInputElement || e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
		if (e.key === 'Escape') {
			if (browsing) browsing = false;
			else game.cancel();
		}
		if (e.key === 'b') browse();
	}
</script>

<svelte:window {onkeydown} onpagehide={() => (game.keep(), game.save())} onpointerdown={() => game.sound.unlock()} />
<svelte:document onvisibilitychange={() => document.hidden && game.save()} />

<div class="turf fill wide">
	<MapCanvas bind:this={map} {game} ontap={() => (browsing = false)} />
	<Hud {game} {player} busy={browsing || !!view.selected} onshow={show} onvisit={visit} />

	{#if game.elsewhere}
		<div class="center">
			<Card title="You’re playing somewhere else" button="Play here" onclose={() => location.reload()}>
				<p>Your base is open on another device or in another tab.</p>
			</Card>
		</div>
	{:else if game.fall}
		<div class="center">
			<Fallen fall={game.fall} onclose={() => (game.fall = null)} />
		</div>
	{:else if game.made}
		<div class="center">
			<Card title="While you were away" button="Carry on" onclose={() => (game.made = null)}>
				<p><Price bag={game.made} plus /></p>
			</Card>
		</div>
	{/if}

	<div class="bottom">
		{#if notice}<p class="notice" role="status">{notice}</p>{/if}
		{#if game.placing}
			{@const { name } = levelDef(game.placing.type, game.placing.level)!}
			{@const row = buildingDef(game.placing.type).repeat && !game.placing.moving}
			<div class="bar">
				<p><strong>{name}</strong>{#if !game.placing.moving}<Price bag={game.price} stores={view.purse} />{/if}</p>
				<button onclick={() => game.cancel()}>{row ? 'Done' : 'Cancel'}</button>
			</div>
		{:else if view.calling}
			{@const { here, needs } = view.calling}
			<div class="bar">
				<p><strong>{needs > 1 ? `Take workers from where? ${here}/${needs}` : 'Take a worker from where?'}</strong></p>
				<button onclick={() => game.cancel()}>Cancel</button>
			</div>
		{:else if browsing}
			<Catalogue {game} bind:category onpick={pick} onclose={() => (browsing = false)} />
		{:else if view.selected}
			<div class="panel"><Inspector {game} /></div>
		{:else if !game.mine}
			<div class="bar"><p><strong>{player}’s base</strong></p></div>
		{:else}
			<div class="bar">
				<button class="main" onclick={browse}>Build</button>
				{#if view.ruins}
					<button disabled={!view.canRebuild} onclick={game.rebuildAll}>Rebuild {view.ruins} <Price bag={view.ruinCost} stores={view.purse} /></button>
				{/if}
			</div>
		{/if}
	</div>
</div>

<style>
	.turf {
		position: relative;
		flex: 1;
		min-height: 0;
		overflow: hidden;
		background: #3c7a4c;
	}
	.center {
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
		padding: 16px;
		pointer-events: none;
	}
	.center > :global(*) {
		pointer-events: auto;
	}
	.bottom {
		position: absolute;
		inset: auto 0 0;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 10px;
		pointer-events: none;
	}
	.bottom > :global(*) {
		pointer-events: auto;
	}
	.notice {
		margin: 0 8px;
		padding: 10px 16px;
		border-radius: 8px;
		background: var(--text);
		color: var(--bg);
		font-size: 0.9rem;
		font-weight: 700;
	}
	.panel {
		width: 100%;
		box-sizing: border-box;
		display: flex;
		justify-content: center;
		padding: 0 8px max(8px, env(safe-area-inset-bottom));
		pointer-events: none;
	}
	.panel > :global(*) {
		pointer-events: auto;
	}
	.bar {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-items: center;
		gap: 8px;
		margin: 0 8px max(14px, env(safe-area-inset-bottom));
	}
	.bar p {
		display: flex;
		align-items: center;
		gap: 12px;
		margin: 0;
		padding: 10px 14px;
		border-radius: 8px;
		background: var(--bg);
		font-size: 0.88rem;
		box-shadow: 0 1px 3px rgb(20 30 20 / 0.28);
	}
	.bar button {
		min-height: 48px;
		display: inline-flex;
		align-items: center;
		gap: 8px;
		padding: 0 20px;
		border: 0;
		border-radius: 8px;
		background: var(--bg);
		color: var(--text);
		font: inherit;
		font-weight: 700;
		cursor: pointer;
		box-shadow: 0 1px 3px rgb(20 30 20 / 0.28);
		touch-action: manipulation;
		-webkit-tap-highlight-color: transparent;
	}
	.bar button:hover:not(:disabled) {
		background: #f1f3f4;
	}
	.bar button:disabled {
		color: #8b8f92;
		cursor: default;
	}
	.bar .main {
		padding: 0 30px;
		background: #35713a;
		color: #fff;
		font-family: Georgia, 'Times New Roman', serif;
		font-size: 1.15rem;
	}
	.bar .main:hover:not(:disabled) {
		background: #2b5f30;
	}
</style>
