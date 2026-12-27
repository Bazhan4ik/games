<script lang="ts">
	import Effort from './Effort.svelte';
	import Icon from './Icon.svelte';
	import InfoButton from './InfoButton.svelte';
	import Price from './Price.svelte';
	import Stall from './Stall.svelte';
	import { describe, duration, tiles } from '#lib/turf/describe.ts';
	import type { Game } from '#lib/turf/game.svelte.ts';
	import { SEAMS } from '#lib/turf/land.ts';
	import { entries, RESOURCES } from '#lib/turf/resources.ts';

	let { game }: { game: Game } = $props();

	const it = $derived(game.view.selected);
	const now = $derived(it?.kind === 'building' ? describe(it.def, it.output) : {});
	const next = $derived(it?.kind === 'building' && it.next ? describe(it.next) : {});
	const lines = $derived(Object.keys({ ...now, ...next }));

	type Looked = { hands: number; needs: number; ahead: number; left: number; fast: boolean };

	/** The building whose description is open, by id; closed when something else is selected. */
	let about = $state<number | null>(null);

	/** Asked once more before something that can't be undone; forgotten when something else is selected. */
	let sure = $state<string | null>(null);
	const ask = (what: string, action: () => void) => {
		const key = `${what}:${it?.id}`;
		if (sure === key) {
			sure = null;
			action();
		} else sure = key;
	};
</script>

{#snippet progress(job: Looked)}
	<p class="status">
		{#if job.hands}
			<strong>Done in {duration(job.left)}</strong>
			{#if job.fast}<span><Icon id="rush" size={16} /><span class="hidden">Twice as fast</span></span>{/if}
			<span><Icon id="workers" size={16} />{job.hands}/{job.needs}</span>
		{:else}
			<strong>Waiting for a worker</strong>
		{/if}
	</p>
{/snippet}

{#snippet hurry(job: Looked)}
	{#if job.ahead > 0 && job.hands < job.needs}<button onclick={() => game.hurry()}>Do this first</button>{/if}
{/snippet}

{#if it}
	<section class="inspector" aria-label={it.def.name}>
		<header>
			<h2>
				{it.def.name}
				{#if it.kind === 'building'}<small>{it.ruined ? 'Wrecked' : `Level ${it.level}`}</small>{/if}
				{#if it.kind === 'nest'}<small>Rank {it.rank}</small>{/if}
			</h2>
			{#if it.kind === 'building'}
				{@const { id } = it}
				<InfoButton name={it.def.name} open={about === id} onclick={() => (about = about === id ? null : id)} />
			{/if}
			<button class="quiet close" onclick={() => game.select(null)}>Close</button>
		</header>
		{#if it.kind === 'building' && about === it.id}<p>{it.about}</p>{/if}

		{#if it.kind === 'land'}
			<dl>
				{#each it.props as { id, name, n } (id)}<div><dt>{name}</dt><dd>{n}</dd></div>{/each}
				{#if it.nests !== null}<div><dt>Nests</dt><dd>{it.nests}</dd></div>{/if}
				<div class="wide"><dt>In the ground</dt><dd class="ground">{#each it.seams as id, i (i)}<span><Icon {id} size={16} />{SEAMS[id].what}</span>{/each}</dd></div>
			</dl>
			<div class="actions">
				<button class="main" disabled={!it.can} onclick={() => game.openLand()}>
					{it.open} <Price bag={{ coins: it.price }} stores={game.view.stores} />
				</button>
			</div>
		{:else if it.kind === 'seam'}
			<div class="actions">
				<button class="main" disabled={!it.can} onclick={() => game.digHere()}>
					Build {'AEIOU'.includes(it.mine.name[0]) ? 'an' : 'a'} {it.mine.name.toLowerCase()}
					{#if it.locked}
						<span class="why">Level {it.level}</span>
					{:else}
						<Price bag={it.cost} stores={game.view.stores} /> <Effort seconds={it.mine.seconds} builders={it.mine.builders} />
					{/if}
				</button>
			</div>
		{:else if it.kind === 'nest'}
			<dl>
				<div><dt>Strength</dt><dd>{it.hp < it.full ? `${it.hp} of ${it.full}` : it.full}</dd></div>
				<div><dt>Inside</dt><dd><Price bag={it.inside} /></dd></div>
			</dl>
			{#if entries(it.stash).length}<p class="status">Stolen <Price bag={it.stash} /></p>{/if}
		{:else if it.kind === 'prop'}
			{#if it.job}{@render progress(it.job)}{/if}
			<div class="actions">
				{#if it.job}
					{@render hurry(it.job)}
					<button onclick={() => game.stopClearing()}>Stop</button>
				{:else}
					<button class="main" onclick={() => game.clearProp()}>
						{it.def.clear} <Effort seconds={it.seconds} builders={1} /> <Price bag={it.yields} plus />
					</button>
				{/if}
			</div>
		{:else if it.ruined}
			{#if it.job}{@render progress(it.job)}{/if}
			<div class="actions">
				{#if it.job}
					{@render hurry(it.job)}
				{:else}
					<button class="main" disabled={!it.canRebuild} onclick={game.rebuild}>
						Rebuild <Price bag={it.rebuildCost} stores={game.view.stores} /> <Effort seconds={it.rebuildTime} builders={it.def.builders} />
					</button>
				{/if}
				{#if it.canRemove}<button onclick={game.remove}>Clear away <Price bag={it.refund} plus /></button>{/if}
			</div>
		{:else}
			{#if it.job}{@render progress(it.job)}{/if}
			{#if it.idle}
				<p class={['status', 'idle', { none: it.idle === 'none' }]}><Icon id="workers" size={16} /> <strong>{it.idle === 'none' ? 'No worker' : 'Worker is away'}</strong>
					{#if it.canCall}<button class="quiet" onclick={() => game.callHere()}>Take from another building</button>{/if}
				</p>
			{/if}
			{#if it.trouble && !it.idle}<p class="status none"><strong>{it.trouble}</strong></p>{/if}
			{#if it.stall}<Stall {game} />{/if}
			{#if it.goods.length}
				<ul class="goods" aria-label="Inside">
					{#each it.goods as { id, n, room } (id)}
						<li><Icon {id} size={18} /><span class="hidden">{RESOURCES[id].name}</span><strong>{n}</strong>/{room}</li>
					{/each}
				</ul>
			{/if}

			{#if it.way}
				<div class="lift" role="group" aria-label="Send up">
					<span aria-hidden="true">Send up</span>
					{#each it.way.goods as { id, up } (id)}
						<button aria-pressed={up} onclick={() => game.letUp(id, !up)}><Icon {id} size={17} />{RESOURCES[id].name}</button>
					{/each}
				</div>
			{/if}

			{#if lines.length}
				<dl>
					{#each lines as line (line)}
						<div>
							<dt>{line}</dt>
							<dd>
								{line === 'Strength' && it.hp < Number(now[line]) ? `${it.hp} of ${now[line]}` : (now[line] ?? '–')}
								{#if next[line] && next[line] !== now[line]}<span class="next">→ {next[line]}</span>{/if}
							</dd>
						</div>
					{/each}
					{#if it.next && it.nextSize > it.size}<div><dt>Size</dt><dd>{tiles(it.size)} <span class="next">→ {tiles(it.nextSize)}</span></dd></div>{/if}
					{#if it.walk !== null}<div><dt>Walk to storage</dt><dd>{duration(it.walk)}</dd></div>{/if}
				</dl>
			{/if}

			<div class="actions">
				{#if it.way}
					{@const { world, label } = it.way}
					<button class="main" onclick={() => game.visit(world)}>{label}</button>
				{/if}
				{#if it.job}
					{@render hurry(it.job)}
					{#if it.rush}
						<button class="main" disabled={!it.rush.can} onclick={game.rush}>
							Twice as fast <Price bag={it.rush.cost} stores={game.view.stores} />
							<span class={['extra', { none: !it.rush.help }]}><Icon id="workers" size={15} />+1<span class="hidden"> worker</span></span>
						</button>
					{/if}
					{#if it.upgrading}<button onclick={game.cancelUpgrade}>Cancel upgrade</button>{/if}
				{:else if it.next}
					<button class="main" disabled={!it.canUpgrade} onclick={game.upgrade}>
						Upgrade to {it.next.name.toLowerCase()}
						{#if it.locked}
							<span class="why">Level {it.level + 1}</span>
						{:else}
							<Price bag={it.upgradeCost} stores={game.view.stores} /> <Effort seconds={it.next.seconds} builders={it.next.builders} />
							{#if it.cramped}<span class="why">No room around it</span>{/if}
						{/if}
					</button>
					{#if it.repeat && it.alike > 1}
						<button disabled={!it.canUpgrade} onclick={game.upgradeAll}>Upgrade all {it.alike}</button>
					{/if}
				{/if}
				{#if it.canMove}<button onclick={() => game.startMoving()}>Move{#if it.moveTime}<span class="why">{duration(it.moveTime)}</span>{/if}</button>{/if}
				{#if it.first}
					<button class="quiet" onclick={() => ask('over', () => game.startOver())}>
						{sure === `over:${it.id}` ? 'Lose this base and start over?' : 'Start over'}
					</button>
				{:else if it.canRemove}
					<button class="quiet" onclick={() => ask('remove', game.remove)}>
						{#if sure === `remove:${it.id}`}Really remove?{:else}Remove{/if}
						<Price bag={it.refund} plus />
					</button>
				{/if}
			</div>
		{/if}
	</section>
{/if}

<style>
	.inspector {
		width: min(430px, 100%);
		max-height: min(56dvh, 520px);
		overflow-y: auto;
		box-sizing: border-box;
		padding: 12px 16px 16px;
		display: grid;
		gap: 10px;
		background: var(--bg);
		border-radius: 8px;
		box-shadow: 0 1px 4px rgb(20 30 20 / 0.32);
	}
	header {
		display: flex;
		align-items: center;
	}
	.close {
		margin-left: auto;
	}
	h2 {
		margin: 0;
		font-family: Georgia, 'Times New Roman', serif;
		font-size: 1.25rem;
	}
	small {
		margin-left: 6px;
		font-family: 'Helvetica Neue', Arial, sans-serif;
		font-size: 0.82rem;
		font-weight: 400;
		color: #5f6365;
	}
	p {
		margin: 0;
		font-size: 0.88rem;
		line-height: 1.4;
	}
	.status,
	.status span {
		display: flex;
		align-items: center;
		gap: 4px;
	}
	.status {
		gap: 10px;
		font-variant-numeric: tabular-nums;
	}
	.idle {
		gap: 6px;
	}
	.extra {
		display: inline-flex;
		align-items: center;
		gap: 3px;
		font-size: 0.85rem;
	}
	.none {
		color: #c0392f;
	}
	.goods {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-wrap: wrap;
		gap: 4px 18px;
		font-size: 0.88rem;
		font-variant-numeric: tabular-nums;
	}
	.goods li,
	.ground span {
		display: flex;
		align-items: center;
		gap: 4px;
	}
	.ground {
		display: flex;
		flex-wrap: wrap;
		justify-content: flex-end;
		gap: 2px 12px;
	}
	/* One for every kind: what's let through is lit up. */
	.lift {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 6px;
		font-size: 0.84rem;
		color: #5f6365;
	}
	.lift > span {
		margin-right: 4px;
	}
	.lift button {
		gap: 5px;
		padding: 6px 10px;
		font-size: 0.84rem;
	}
	.lift button[aria-pressed='true'] {
		border-color: #4f8f48;
		background: #e4f0de;
		color: var(--text);
	}
	.lift button[aria-pressed='false'] :global(svg) {
		filter: grayscale(1);
		opacity: 0.5;
	}
	.hidden {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
	}
	dl {
		margin: 0;
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 0 20px;
		font-size: 0.84rem;
	}
	.wide {
		grid-column: 1 / -1;
	}
	dl div {
		display: flex;
		justify-content: space-between;
		gap: 8px;
		padding: 4px 0;
		border-bottom: 1px solid #eceef0;
	}
	dt {
		color: #5f6365;
	}
	dd {
		margin: 0;
		font-weight: 700;
		text-align: right;
		font-variant-numeric: tabular-nums;
	}
	.next {
		color: #2f7a35;
		white-space: nowrap;
	}
	.actions {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}
	button {
		min-height: 40px;
		display: inline-flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 4px 10px;
		padding: 8px 14px;
		border: 1px solid var(--tile-border-filled);
		border-radius: 6px;
		background: var(--bg);
		color: inherit;
		font: inherit;
		font-size: 0.88rem;
		font-weight: 700;
		cursor: pointer;
		touch-action: manipulation;
	}
	button:hover:not(:disabled) {
		background: #f1f3f4;
	}
	.main {
		border-color: #4f8f48;
		background: #e4f0de;
	}
	.main:hover:not(:disabled) {
		background: #d5e8cc;
	}
	button:disabled {
		border-color: var(--tile-border);
		background: #f6f7f8;
		color: #5f6365;
		cursor: default;
	}
	.quiet {
		border-color: transparent;
		color: #5f6365;
	}
	.why {
		font-weight: 400;
	}
	@media (max-width: 420px) {
		dl {
			grid-template-columns: 1fr;
		}
	}
</style>
