<script lang="ts">
	import Confirm from './Confirm.svelte';
	import Effort from './Effort.svelte';
	import Icon from './Icon.svelte';
	import InfoButton from './InfoButton.svelte';
	import Price from './Price.svelte';
	import Stall from './Stall.svelte';
	import { count, describe, duration, tiles } from '#lib/turf/describe.ts';
	import type { Game, Work } from '#lib/turf/game.svelte.ts';
	import { SEAMS } from '#lib/turf/land.ts';
	import { entries, RESOURCES } from '#lib/turf/resources.ts';

	let { game }: { game: Game } = $props();

	const it = $derived(game.view.selected);
	const now = $derived(it?.kind === 'building' ? describe(it.def, it.speed) : {});
	const next = $derived(game.mine && it?.kind === 'building' && it.next ? describe(it.next, it.speed) : {});
	const lines = $derived(Object.keys({ ...now, ...next }));

	/** The building whose description is open, by id; closed when something else is selected. */
	let about = $state<number | null>(null);

	/** Everything that's asked once more before it's done. */
	const QUESTIONS = {
		build: { title: 'Cancel the build?', yes: 'Cancel build', no: 'Keep building' },
		upgrade: { title: 'Cancel the upgrade?', yes: 'Cancel upgrade', no: 'Keep upgrading' },
		move: { title: 'Cancel the move?', yes: 'Cancel move', no: 'Keep moving' },
		remove: { title: 'Remove this building?', yes: 'Remove', no: 'Keep it' },
		over: { title: 'Start over?', yes: 'Start over', no: 'Keep playing' }
	};
	type Question = keyof typeof QUESTIONS;
	let asking = $state<{ what: Question; id: number } | null>(null);
	/** Forgotten when something else is selected, and when the work it's about is done meanwhile. */
	const question = $derived.by(() => {
		if (!asking || (it?.kind !== 'building' && it?.kind !== 'row') || it.id !== asking.id) return null;
		const { what } = asking;
		if (what === 'over') return { what, back: {}, why: null };
		if (what === 'remove') return it.canRemove ? { what, back: it.refund, why: null } : null;
		return it.task?.is === what ? { what, back: it.task.back, why: it.task.why } : null;
	});
	const ask = (what: Question) => it && typeof it.id === 'number' && (asking = { what, id: it.id });
	function go(what: Question) {
		asking = null;
		if (what === 'over') game.startOver();
		else if (what === 'remove') game.remove();
		else game.callOff(what);
	}
</script>

{#snippet progress(job: Work)}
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

{#snippet hurry(job: Work)}
	{#if job.ahead > 0 && job.hands < job.needs}<button onclick={game.hurry}>Do this first</button>{/if}
{/snippet}

{#if it}
	<section class="inspector" aria-label={it.def.name}>
		<header>
			<h2>
				{it.def.name}
				{#if it.kind === 'building'}<small>{it.ruined ? 'Wrecked' : `Level ${it.level}`}</small>{/if}
				{#if it.kind === 'nest'}<small>Rank {it.rank}</small>{/if}
				{#if it.kind === 'row'}<small>Row of {it.n}</small>{/if}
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
			{#if game.mine}
				<div class="actions">
					<button class="main" disabled={!it.can} onclick={() => game.openLand()}>
						{it.open} <Price bag={{ coins: it.price }} stores={game.view.purse} />
					</button>
				</div>
			{/if}
		{:else if it.kind === 'seam'}
			{#if game.mine}
				<div class="actions">
					<button class="main" disabled={!it.can} onclick={() => game.digHere()}>
						Build {'AEIOU'.includes(it.mine.name[0]) ? 'an' : 'a'} {it.mine.name.toLowerCase()}
						{#if it.locked}
							<span class="why">Level {it.mine.from}</span>
						{:else}
							<Price bag={it.mine.cost} stores={game.view.purse} /> <Effort seconds={it.mine.seconds} builders={it.mine.builders} />
						{/if}
					</button>
				</div>
			{/if}
		{:else if it.kind === 'nest'}
			<dl>
				<div><dt>Strength</dt><dd>{it.hp < it.full ? `${count(it.hp)} of ${count(it.full)}` : count(it.full)}</dd></div>
				<div><dt>Inside</dt><dd><Price bag={it.inside} /></dd></div>
			</dl>
			{#if entries(it.stash).length}<p class="status">Stolen <Price bag={it.stash} /></p>{/if}
		{:else if it.kind === 'prop'}
			{#if it.job}{@render progress(it.job)}{/if}
			{#if game.mine}
				<div class="actions">
					{#if it.job}
						{@render hurry(it.job)}
						<button onclick={game.stopClearing}>Stop</button>
					{:else}
						<button class="main" onclick={game.clearProp}>
							{it.def.clear} <Effort seconds={it.seconds} builders={1} /> <Price bag={it.yields} plus />
						</button>
					{/if}
				</div>
			{/if}
		{:else if it.kind === 'row'}
			{#if it.kinds.length}<p class="status">{#each it.kinds as { name, n } (name)}<span>{name} <strong>{n}</strong></span>{/each}</p>{/if}
			{#if game.mine}
				<div class="actions">
					{#if it.next}
						{@const { def, n, cost, locked, can } = it.next}
						<button class="main" disabled={!can} onclick={game.upgradeAll}>
							Upgrade {n < it.n ? n : ''} to {def.name.toLowerCase()}
							{#if locked}<span class="why">Level {def.from}</span>{:else}<Price bag={cost} stores={game.view.purse} />{/if}
						</button>
					{/if}
					{#if it.crossing}<button onclick={game.selectRow}>Other row</button>{/if}
					{#if it.task}{@const { is } = it.task}<button onclick={() => ask(is)}>{QUESTIONS[is].yes}</button>{/if}
					{#if it.task?.is !== 'build'}
						<button class="quiet" onclick={() => ask('remove')}>Remove row {#if entries(it.refund).length}<Price bag={it.refund} plus />{/if}</button>
					{/if}
				</div>
			{/if}
		{:else if it.ruined}
			{#if it.job}{@render progress(it.job)}{/if}
			{#if game.mine}
				<div class="actions">
					{#if it.job}
						{@render hurry(it.job)}
					{:else}
						<button class="main" disabled={!it.canRebuild} onclick={game.rebuild}>
							Rebuild <Price bag={it.rebuildCost} stores={game.view.purse} /> <Effort seconds={it.rebuildTime} builders={it.def.builders} />
						</button>
					{/if}
					{#if it.canRemove}<button onclick={() => ask('remove')}>Clear away {#if entries(it.refund).length}<Price bag={it.refund} plus />{/if}</button>{/if}
				</div>
			{/if}
		{:else}
			{#if it.job}{@render progress(it.job)}{/if}
			{#if it.trouble}
				<p class={['status', { none: !it.trouble.away }]}>
					{#if it.trouble.crew}<Icon id="workers" size={16} />{/if}<strong>{it.trouble.text}</strong>
					{#if it.canCall}<button class="quiet" onclick={() => game.callHere()}>Take from another building</button>{/if}
				</p>
			{/if}
			{#if it.stall}<Stall {game} />{/if}
			{#if it.goods.length}
				<ul class="goods" aria-label="Inside">
					{#each it.goods as { id, n, room } (id)}
						<li><Icon {id} size={18} /><span class="hidden">{RESOURCES[id].name}</span><strong>{count(n)}</strong>/{count(room)}</li>
					{/each}
				</ul>
			{/if}

			{#if it.lift}
				<div class="choice" role="group" aria-label="Send up">
					<span aria-hidden="true">Send up</span>
					{#each it.lift.goods as { id, up } (id)}
						<button aria-pressed={up} disabled={!game.mine} onclick={() => game.letUp(id, !up)}><Icon {id} size={17} />{RESOURCES[id].name}</button>
					{/each}
				</div>
			{/if}
			{#if it.station}
				{@const { sends, linked } = it.station}
				<div class="choice" role="group" aria-label="Trains">
					<button aria-pressed={!sends} disabled={!game.mine} onclick={() => game.send(false)}>Receives</button>
					<button aria-pressed={sends} disabled={!game.mine} onclick={() => game.send(true)}>Sends</button>
					{#if !linked}<span class="none">No rails to another station</span>{/if}
				</div>
			{/if}
			{#if it.grid}<p class="status"><Icon id="power" size={16} /> <span>Makes <strong>{count(it.grid.makes)}</strong></span> <span>Needs <strong>{count(it.grid.draws)}</strong></span></p>{/if}

			{#if lines.length}
				<dl>
					{#each lines as line (line)}
						<div>
							<dt>{line}</dt>
							<dd>
								{line === 'Strength' && it.hp < it.def.hp ? `${count(it.hp)} of ${now[line]}` : (now[line] ?? '–')}
								{#if next[line] && next[line] !== now[line]}<span class="next">→ {next[line]}</span>{/if}
							</dd>
						</div>
					{/each}
					{#if game.mine && it.next && it.nextSize > it.size}<div><dt>Size</dt><dd>{tiles(it.size)} <span class="next">→ {tiles(it.nextSize)}</span></dd></div>{/if}
					{#if it.walk !== null}<div><dt>Walk to storage</dt><dd>{duration(it.walk)}</dd></div>{/if}
				</dl>
			{/if}

			{#if game.mine || it.lift}
				<div class="actions">
					{#if it.lift}
						{@const { world, label } = it.lift}
						<button class="main" onclick={() => game.visit(world)}>{label}</button>
					{/if}
					{#if game.mine}
						{#if it.job}
							{@render hurry(it.job)}
							{#if it.rush}
								<button class="main" disabled={!it.rush.can} onclick={game.rush}>
									Twice as fast <Price bag={it.rush.cost} stores={game.view.purse} />
									<span class={['extra', { none: !it.rush.help }]}><Icon id="workers" size={15} />+1<span class="hidden"> worker</span></span>
								</button>
							{/if}
							{#if it.task}{@const { is } = it.task}<button onclick={() => ask(is)}>{QUESTIONS[is].yes}</button>{/if}
						{:else if it.next}
							<button class="main" disabled={!it.canUpgrade} onclick={game.upgrade}>
								Upgrade to {it.next.name.toLowerCase()}
								{#if it.locked}
									<span class="why">Level {it.next.from}</span>
								{:else}
									<Price bag={it.next.cost} stores={game.view.purse} /> <Effort seconds={it.next.seconds} builders={it.next.builders} />
									{#if it.cramped}<span class="why">No room around it</span>{/if}
								{/if}
							</button>
							{#if it.alike > 1 && !it.locked}
								<button disabled={!it.canUpgrade} onclick={game.upgradeAll}>Upgrade all {count(it.alike)}</button>
							{/if}
						{/if}
						{#if it.row > 1}<button onclick={game.selectRow}>Select row of {count(it.row)}</button>{/if}
						{#if it.canMove}<button onclick={() => game.startMoving()}>Move{#if it.moveTime}<span class="why">{duration(it.moveTime)}</span>{/if}</button>{/if}
						{#if it.first}
							<button class="quiet" onclick={() => ask('over')}>Start over</button>
						{:else if it.canRemove && it.task?.is !== 'build'}
							<button class="quiet" onclick={() => ask('remove')}>Remove {#if entries(it.refund).length}<Price bag={it.refund} plus />{/if}</button>
						{/if}
					{/if}
				</div>
			{/if}
		{/if}
	</section>
{/if}

{#if question}
	{@const { what, back, why } = question}
	<Confirm {...QUESTIONS[what]} {...it?.kind === 'row' && what === 'remove' ? { title: `Remove all ${count(it.n)}?`, no: 'Keep them' } : {}} disabled={!!why} onyes={() => go(what)} onno={() => (asking = null)}>
		{#if what === 'over'}
			<p>You lose this base and everything in it.</p>
		{:else if what === 'move'}
			<p>{why ?? 'It goes back to where it was.'}</p>
		{:else if entries(back).length}
			<p>You get back <Price bag={back} plus /></p>
		{:else}
			<p>You get nothing back.</p>
		{/if}
	</Confirm>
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
	/* What's chosen is lit up. */
	.choice {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 6px;
		font-size: 0.84rem;
		color: #5f6365;
	}
	.choice > span {
		margin-right: 4px;
	}
	.choice button {
		gap: 5px;
		padding: 6px 10px;
		font-size: 0.84rem;
	}
	.choice button[aria-pressed='true'] {
		border-color: #4f8f48;
		background: #e4f0de;
		color: var(--text);
	}
	.choice button[aria-pressed='false'] :global(svg) {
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
