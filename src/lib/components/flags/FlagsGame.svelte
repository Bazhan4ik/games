<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import { countriesIn, flagUrl, isAnswer, type Country, type Region } from '#lib/flags/countries.ts';
	import { formatTime } from '#lib/flags/types.ts';

	interface Props {
		region: Region;
		/** Called once, when every flag is named or the player gives up. */
		onFinish: (result: { correct: number; timeMs: number; missed: Country[] }) => void;
	}

	let { region, onFinish }: Props = $props();

	const shuffle = <T,>(items: T[]) => {
		const a = [...items];
		for (let i = a.length - 1; i > 0; i--) {
			const j = Math.floor(Math.random() * (i + 1));
			[a[i], a[j]] = [a[j], a[i]];
		}
		return a;
	};

	// Picked once per game; the page remounts this component for a new one.
	const flags = untrack(() => shuffle(countriesIn(region)));
	const startedAt = Date.now();

	let solved = $state<boolean[]>(flags.map(() => false));
	let current = $state(0);
	let guess = $state('');
	let wrong = $state(false);
	let now = $state(Date.now());
	let input: HTMLInputElement;

	const correct = $derived(solved.filter(Boolean).length);
	const country = $derived(flags[current]);
	const others = $derived(flags.length - correct - 1);

	onMount(() => {
		input.focus();
		// Warm the cache so each flag shows up instantly.
		for (const f of flags) new Image().src = flagUrl(f.code);
		const timer = setInterval(() => (now = Date.now()), 250);
		return () => clearInterval(timer);
	});

	function finish() {
		onFinish({
			correct,
			timeMs: Date.now() - startedAt,
			missed: flags.filter((_, i) => !solved[i])
		});
	}

	/** Moves to the next unsolved flag in `dir`, wrapping around. Stays put if there's none. */
	function step(dir: 1 | -1) {
		for (let k = 1; k < flags.length; k++) {
			const i = (current + dir * k + flags.length) % flags.length;
			if (!solved[i]) {
				current = i;
				break;
			}
		}
		guess = '';
		wrong = false;
	}

	function submit(e: SubmitEvent) {
		e.preventDefault();
		if (!guess.trim()) return;
		if (!isAnswer(country, guess)) {
			wrong = true;
			return;
		}
		solved[current] = true;
		if (correct === flags.length) return finish();
		step(1);
	}

	// Buttons don't take focus, so the input (and the phone keyboard) stays up.
	const keepFocus = (e: PointerEvent) => e.preventDefault();
</script>

<div class="game">
	<div class="bar">
		<span class="time">{formatTime(now - startedAt)}</span>
		<span class="count">
			<strong>{correct}</strong> / {flags.length}
			<button type="button" class="give-up" onpointerdown={keepFocus} onclick={finish}>Give up</button>
		</span>
	</div>

	<div class="flag">
		{#key country.code}
			<img src={flagUrl(country.code)} alt="Flag to name" draggable="false" />
		{/key}
	</div>

	<form onsubmit={submit}>
		<input
			bind:this={input}
			bind:value={guess}
			oninput={() => (wrong = false)}
			class:wrong
			placeholder="Country"
			aria-label="Country"
			autocomplete="off"
			autocapitalize="words"
			spellcheck="false"
			enterkeyhint="go"
		/>
		<div class="controls">
			<button
				type="button"
				class="arrow"
				aria-label="Previous flag"
				disabled={others === 0}
				onpointerdown={keepFocus}
				onclick={() => step(-1)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg></button
			>
			<button
				type="button"
				class="arrow"
				aria-label="Next flag"
				disabled={others === 0}
				onpointerdown={keepFocus}
				onclick={() => step(1)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg></button
			>
			<button class="submit" onpointerdown={keepFocus}>Submit</button>
		</div>
	</form>
</div>

<style>
	.game {
		display: flex;
		flex-direction: column;
		gap: 20px;
		padding: 16px;
	}
	.bar {
		display: flex;
		justify-content: space-between;
		align-items: center;
		font-variant-numeric: tabular-nums;
	}
	.time {
		color: var(--muted);
		font-weight: 700;
	}
	.count {
		display: flex;
		align-items: center;
		gap: 12px;
		font-size: 1.1rem;
	}
	.give-up {
		padding: 4px 10px;
		border: 1px solid var(--tile-border-filled);
		border-radius: 12px;
		background: none;
		color: var(--muted);
		font-size: 0.75rem;
		font-weight: 700;
	}
	/* Fixed height so wide and tall flags don't move the input. */
	.flag {
		height: 220px;
		display: flex;
		align-items: center;
		justify-content: center;
	}
	img {
		max-width: 100%;
		max-height: 100%;
		/* Outline so white edges (Japan, Cyprus…) don't blend into the page. */
		box-shadow: 0 0 0 1px var(--tile-border);
		user-select: none;
	}
	form {
		display: flex;
		flex-direction: column;
		gap: 16px;
	}
	input {
		padding: 12px 14px;
		border: 2px solid var(--tile-border-filled);
		border-radius: 8px;
		font: inherit;
		font-size: 1.1rem;
		outline: none;
	}
	input:focus {
		border-color: var(--text);
	}
	input.wrong {
		border-color: var(--lost);
		animation: shake 0.3s;
	}
	@keyframes shake {
		25% {
			transform: translateX(-6px);
		}
		75% {
			transform: translateX(6px);
		}
	}
	.controls {
		display: flex;
		align-items: center;
		gap: 8px;
	}
	button {
		font: inherit;
		cursor: pointer;
		touch-action: manipulation;
	}
	button:disabled {
		cursor: default;
		opacity: 0.4;
	}
	.arrow {
		width: 52px;
		height: 52px;
		border: 0;
		border-radius: 50%;
		display: flex;
		align-items: center;
		justify-content: center;
		background: var(--key-bg);
		color: var(--text);
	}
	.arrow svg {
		width: 24px;
		height: 24px;
		fill: none;
		stroke: currentColor;
		stroke-width: 2.5;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.submit {
		margin-left: auto;
		padding: 14px 40px;
		border: 0;
		border-radius: 28px;
		background: var(--correct);
		color: #fff;
		font-size: 1.1rem;
		font-weight: 700;
	}
</style>
