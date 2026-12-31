<script lang="ts">
	import Icon from './Icon.svelte';
	import { duration } from '#lib/turf/describe.ts';
	import type { Game } from '#lib/turf/game.svelte.ts';
	import type { Building, Prop } from '#lib/turf/types.ts';
	import { RESOURCES } from '#lib/turf/resources.ts';
	import { opponentOf, type Player } from '#lib/players.ts';
	import type { WorldId } from '#lib/turf/worlds/index.ts';

	/** `player` is whose base it is. `busy`: a panel is open, so small screens need the room. */
	let { game, player, busy = false, onshow, onvisit }: { game: Game; player: Player; busy?: boolean; onshow: (thing: Building | Prop) => void; onvisit: (world: WorldId) => void } = $props();

	/** The rest of the jobs is only counted. */
	const LISTED = 5;

	const view = $derived(game.view);
	const more = $derived(view.waiting + Math.max(0, view.jobs.length - LISTED));
	const compact = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 });
	const show = (n: number) => (n >= 10000 ? compact.format(n) : String(Math.floor(n)));
</script>

<div class="hud">
	<ul class="stores" aria-label="Stores">
		{#each view.known as id (id)}
			{@const room = view.room[id]}
			{@const share = Number.isFinite(room) ? Math.min(1, view.stores[id] / room) : null}
			<li title="{RESOURCES[id].name}{share === null ? '' : `: room for ${room}`}">
				<Icon {id} size={20} />
				<span class="hidden">{RESOURCES[id].name}</span>
				<span class="amount">{show(view.stores[id])}</span>
				{#if share !== null}
					<span class={['room', { full: share >= 1 }]} style:--share={share}></span>
				{/if}
			</li>
		{/each}
		<li title="Workers">
			<Icon id="workers" size={20} />
			<span class="hidden">Workers busy</span>
			<span class={['amount', { short: view.workers.short }]}>{view.workers.busy}/{view.workers.total}</span>
		</li>
		<li title="Day {view.clock.day}: {view.clock.night ? 'light' : 'dark'} in {duration(view.clock.left)}">
			<Icon id={view.clock.night ? 'dark' : 'sun'} size={20} />
			<span class="hidden">{view.clock.night ? 'Night' : 'Day'}, for another</span>
			<span class="amount">{duration(view.clock.left)}</span>
			<span class="room time" style:--share={view.clock.gone}></span>
		</li>
	</ul>

	{#if view.worlds.length}
		<nav class="worlds" aria-label="Worlds">
			{#each view.worlds as { id, name, here, danger } (id)}
				<button aria-pressed={here} onclick={() => onvisit(id)}>
					{name}
					{#if danger && !here}<span class="danger"><span class="hidden">Under attack</span></span>{/if}
				</button>
			{/each}
		</nav>
	{/if}

	<div class="corner">
		<!-- Not loaded ahead of the click: by then it may have changed. -->
		<a class="square whose" href={game.mine ? `/turf/${opponentOf(player)}` : '/turf'} data-sveltekit-preload-data="false">
			{game.mine ? `${opponentOf(player)}’s base` : 'Your base'}
		</a>
		<a class="square" href="/" aria-label="All games" title="All games">
			<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
				<path d="M4 11.500L12 4.500l8 7M6.500 10v9.500h11V10" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round" />
			</svg>
		</a>
		<button class={['square', { on: game.rowsOnly }]} onclick={() => game.showRows(!game.rowsOnly)} aria-pressed={game.rowsOnly} aria-label="Only roads and fences" title="Only roads and fences">
			<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
				<path d="M8.500 4L4 20M15.500 4L20 20" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" />
				<path d="M12 4v3M12 10.500v3M12 17v3" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" />
			</svg>
		</button>
		<button class="square" onclick={() => game.setMuted(!game.muted)} aria-pressed={!game.muted} aria-label="Sound">
			<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
				<path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor" />
				{#if game.muted}
					<path d="M16 9.500l5 5m0-5l-5 5" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
				{:else}
					<path d="M16 9c1.500 1.700 1.500 4.300 0 6m2.500-8.500c3 3 3 8 0 11" stroke="currentColor" stroke-width="2" stroke-linecap="round" fill="none" />
				{/if}
			</svg>
		</button>
	</div>

	{#if view.jobs.length || view.waiting}
		<section class={['jobs', { busy }]} aria-label="Work">
			<h3>Work</h3>
			<ul>
				{#each view.jobs.slice(0, LISTED) as job (job.id)}
					<li>
						<button onclick={() => onshow(job.thing)}>
							<span class="name">{job.name}</span>
							<span class="left">{#if job.fast}<Icon id="rush" size={14} /><span class="hidden">Twice as fast</span>{/if}{duration(job.left)}</span>
							<span class="bar" style:--share={job.share}></span>
						</button>
					</li>
				{/each}
			</ul>
			{#if more}<p>{more} more</p>{/if}
			<p class="brief">{view.jobs.length} on the go{view.waiting ? `, ${view.waiting} waiting` : ''}</p>
		</section>
	{/if}
</div>

<style>
	.hud {
		position: absolute;
		inset: 0;
		padding: 12px;
		display: grid;
		grid-template-columns: 1fr auto;
		grid-template-rows: auto auto 1fr;
		gap: 10px 12px;
		align-items: start;
		pointer-events: none;
	}
	.hud > :global(*) {
		pointer-events: auto;
	}
	h3,
	p {
		margin: 0;
	}

	.stores {
		grid-column: 1;
		justify-self: start;
		list-style: none;
		margin: 0;
		padding: 6px 4px;
		display: flex;
		flex-wrap: wrap;
		background: var(--bg);
		border-radius: 8px;
		box-shadow: 0 1px 3px rgb(20 30 20 / 0.28);
	}
	.stores li {
		position: relative;
		display: flex;
		align-items: center;
		gap: 5px;
		padding: 3px 8px 6px;
	}
	.amount {
		font-weight: 700;
		font-size: 0.95rem;
		font-variant-numeric: tabular-nums;
	}
	.short {
		color: #c0392f;
	}
	/* How full the stores are. */
	.room {
		position: absolute;
		left: 8px;
		right: 8px;
		bottom: 0;
		height: 3px;
		border-radius: 2px;
		background: linear-gradient(to right, #6aaa64 calc(var(--share) * 100%), var(--key-bg) 0);
	}
	.room.time {
		background: linear-gradient(to right, #8b9094 calc(var(--share) * 100%), var(--key-bg) 0);
	}
	.room.full {
		background: #d08a2a;
	}

	.square:hover {
		background: #f1f3f4;
	}
	h3 {
		font-family: Georgia, 'Times New Roman', serif;
		font-size: 1rem;
	}

	.worlds {
		grid-column: 1;
		grid-row: 2;
		justify-self: start;
		display: flex;
		gap: 2px;
		padding: 4px;
		background: var(--bg);
		border-radius: 8px;
		box-shadow: 0 1px 3px rgb(20 30 20 / 0.28);
	}
	.worlds button {
		min-height: 36px;
		display: flex;
		align-items: center;
		gap: 6px;
		padding: 0 14px;
		border: 0;
		border-radius: 6px;
		background: none;
		color: #5f6365;
		font: inherit;
		font-size: 0.9rem;
		font-weight: 700;
		cursor: pointer;
		touch-action: manipulation;
	}
	.worlds button:hover {
		background: #f1f3f4;
	}
	.worlds button[aria-pressed='true'] {
		background: #e4f0de;
		color: #28562b;
	}
	.danger {
		width: 9px;
		height: 9px;
		border-radius: 50%;
		background: #c0392f;
	}

	.corner {
		grid-column: 2;
		grid-row: 1;
		justify-self: end;
		display: flex;
		gap: 8px;
	}
	.jobs {
		grid-column: 2;
		grid-row: 2 / 4;
		justify-self: end;
		width: 220px;
		box-sizing: border-box;
		display: grid;
		gap: 6px;
		padding: 10px 14px 12px;
		background: var(--bg);
		border-radius: 8px;
		box-shadow: 0 1px 3px rgb(20 30 20 / 0.28);
	}
	.jobs p {
		font-size: 0.78rem;
		color: #5f6365;
	}
	.jobs ul {
		list-style: none;
		margin: 0;
		padding: 0;
	}
	.jobs li button {
		width: 100%;
		display: grid;
		grid-template-columns: 1fr auto;
		gap: 3px 8px;
		padding: 5px 0;
		border: 0;
		background: none;
		color: inherit;
		font: inherit;
		font-size: 0.84rem;
		text-align: left;
		cursor: pointer;
	}
	.jobs li button:hover .name {
		text-decoration: underline;
	}
	.left {
		display: inline-flex;
		align-items: center;
		gap: 4px;
		font-weight: 700;
		font-variant-numeric: tabular-nums;
	}
	.bar {
		grid-column: 1 / -1;
		height: 3px;
		border-radius: 2px;
		background: linear-gradient(to right, #d99a1f calc(var(--share) * 100%), var(--key-bg) 0);
	}
	.brief {
		display: none;
	}

	.square {
		display: grid;
		place-items: center;
		width: 40px;
		height: 40px;
		padding: 0;
		border: 0;
		border-radius: 8px;
		background: var(--bg);
		color: var(--text);
		cursor: pointer;
		box-shadow: 0 1px 3px rgb(20 30 20 / 0.28);
	}
	.square.on {
		background: #35713a;
		color: #fff;
	}
	.whose {
		width: auto;
		padding: 0 14px;
		font-size: 0.9rem;
		font-weight: 700;
		text-decoration: none;
		white-space: nowrap;
	}
	.hidden {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
	}

	@media (max-width: 560px) {
		.hud {
			padding: 8px;
			gap: 8px;
		}
		/* Next to the worlds there's no room for all of it in one line. */
		.corner {
			grid-row: 2 / 4;
			flex-wrap: wrap;
			justify-content: flex-end;
		}
		.stores {
			grid-column: 1 / -1;
			justify-self: stretch;
			padding: 6px 2px;
		}
		.stores li {
			min-width: 50px;
			box-sizing: border-box;
			padding: 2px 4px 6px;
			gap: 3px;
		}
		.stores :global(svg) {
			width: 17px;
			height: 17px;
		}
		.amount {
			font-size: 0.82rem;
		}
		.room {
			left: 4px;
			right: 4px;
		}
		.jobs.busy {
			display: none;
		}
		/* Only the count: the map shows the rest. */
		.jobs {
			grid-column: 1;
			grid-row: 3;
			justify-self: start;
			width: auto;
			max-width: 104px;
			padding: 8px 10px;
		}
		.jobs > :not(.brief) {
			display: none;
		}
		.jobs .brief {
			display: block;
			color: var(--text);
		}
	}
</style>
