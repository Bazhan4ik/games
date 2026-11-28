<script lang="ts">
	import { enhance } from '$app/forms';
	import FlagsGame from '#lib/components/flags/FlagsGame.svelte';
	import FlagsResults from '#lib/components/flags/FlagsResults.svelte';
	import { REGIONS, countriesIn, flagUrl, type Country, type Region } from '#lib/flags/countries.ts';
	import { formatTime } from '#lib/flags/types.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	type Finished = { region: Region; correct: number; timeMs: number; missed: Country[] };

	let region = $state<Region | null>(null);
	let finished = $state<Finished | null>(null);
	let saveForm = $state<HTMLFormElement>();

	// The result form is rendered with the finished game; submit it as soon as it exists.
	$effect(() => {
		if (finished && saveForm) saveForm.requestSubmit();
	});

	function finish(result: Omit<Finished, 'region'>) {
		finished = { region: region!, ...result };
		region = null;
	}
</script>

<svelte:head>
	<title>Flags · B vs S</title>
</svelte:head>

{#if region}
	<FlagsGame {region} onFinish={finish} />
{:else}
	<div class="home">
		{#if finished}
			<div class="result">
				<p class="score">
					<strong>{finished.correct}</strong> / {countriesIn(finished.region).length}
				</p>
				<p class="meta">{REGIONS[finished.region]} · {formatTime(finished.timeMs)}</p>
				{#if form?.error}<p class="error">{form.error}</p>{/if}
				<form method="POST" action="?/finish" use:enhance bind:this={saveForm}>
					<input type="hidden" name="region" value={finished.region} />
					<input type="hidden" name="correct" value={finished.correct} />
					<input type="hidden" name="timeMs" value={finished.timeMs} />
				</form>
				{#if finished.missed.length}
					<ul class="missed" aria-label="Missed flags">
						{#each finished.missed as c (c.code)}
							<li><img src={flagUrl(c.code)} alt="" />{c.name}</li>
						{/each}
					</ul>
				{/if}
			</div>
		{/if}

		<nav aria-label="Regions">
			{#each Object.entries(REGIONS) as [key, name] (key)}
				<button class:world={key === 'world'} onclick={() => (region = key as Region)}>
					<span>{name}</span>
					<span class="n">{countriesIn(key as Region).length}</span>
				</button>
			{/each}
		</nav>

		<FlagsResults results={data.results} />
	</div>
{/if}

<style>
	.home {
		display: flex;
		flex-direction: column;
		gap: 40px;
		padding: 32px 0;
	}
	nav {
		display: flex;
		flex-direction: column;
		gap: 8px;
		padding: 0 16px;
	}
	nav button {
		display: flex;
		justify-content: space-between;
		align-items: center;
		padding: 14px 18px;
		border: 2px solid var(--tile-border);
		border-radius: 8px;
		background: none;
		color: inherit;
		font: inherit;
		font-weight: 700;
		cursor: pointer;
		touch-action: manipulation;
		-webkit-tap-highlight-color: transparent;
	}
	nav button:hover,
	nav button:focus-visible {
		background: #f6f7f8;
	}
	nav button.world {
		margin-bottom: 8px;
		padding: 20px 18px;
		border-color: var(--tile-border-filled);
		font-family: Georgia, 'Times New Roman', serif;
		font-size: 1.4rem;
	}
	.n {
		color: var(--muted);
		font-family: 'Helvetica Neue', Arial, sans-serif;
		font-size: 0.9rem;
		font-variant-numeric: tabular-nums;
	}
	.result {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 4px;
		padding: 0 16px;
	}
	.result p {
		margin: 0;
	}
	.score {
		font-size: 2rem;
		font-variant-numeric: tabular-nums;
	}
	.meta {
		color: var(--muted);
		font-weight: 700;
	}
	.missed {
		list-style: none;
		align-self: stretch;
		margin: 16px 0 0;
		padding: 0;
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
		gap: 8px 12px;
		font-size: 0.85rem;
	}
	.missed li {
		display: flex;
		align-items: center;
		gap: 8px;
	}
	.missed img {
		width: 32px;
		flex-shrink: 0;
		box-shadow: 0 0 0 1px var(--tile-border);
	}
	.error {
		color: var(--lost);
		font-size: 0.85rem;
	}
</style>
