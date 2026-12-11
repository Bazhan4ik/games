<script lang="ts">
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const formatDate = (iso: string) =>
		new Date(iso).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
</script>

<svelte:head>
	<title>Piano · B vs S</title>
</svelte:head>

<div class="home">
	<a class="new" href="/piano/new">New composition</a>

	<section>
		<h3>Compositions</h3>
		{#if data.compositions.length === 0}
			<p class="empty">Nothing saved yet.</p>
		{:else}
			<ol>
				{#each data.compositions as c (c.id)}
					<li>
						<a href="/piano/{c.id}">
							<span class="title">{c.title || 'Untitled'}</span>
							<span class="player">{c.player}</span>
							<span class="date">{formatDate(c.updatedAt)}</span>
						</a>
					</li>
				{/each}
			</ol>
		{/if}
	</section>
</div>

<style>
	.home {
		display: flex;
		flex-direction: column;
		gap: 40px;
		padding: 32px 16px;
	}
	.new {
		display: block;
		padding: 18px;
		border-radius: 8px;
		background: var(--correct);
		color: #fff;
		font-weight: 700;
		font-size: 1.1rem;
		text-align: center;
		text-decoration: none;
	}
	.new:hover {
		background: #5c9a56;
	}
	h3 {
		margin: 0 0 8px;
		font-size: 0.8rem;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--muted);
	}
	.empty {
		color: var(--muted);
	}
	ol {
		list-style: none;
		margin: 0;
		padding: 0;
	}
	li a {
		display: grid;
		grid-template-columns: 1fr 2rem auto;
		gap: 8px;
		align-items: center;
		padding: 12px 4px;
		border-bottom: 1px solid var(--tile-border);
		color: inherit;
		text-decoration: none;
	}
	li a:hover {
		background: #f6f7f8;
	}
	.title {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.player {
		font-weight: 700;
		text-align: center;
	}
	.date {
		color: var(--muted);
		font-size: 0.85rem;
		font-variant-numeric: tabular-nums;
	}
</style>
