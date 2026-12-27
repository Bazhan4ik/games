<script lang="ts">
	/** A small "i" that shows or hides what something is for. */
	let { name, open, onclick }: { name: string; open: boolean; onclick: (e: MouseEvent & { currentTarget: HTMLButtonElement }) => void } = $props();
</script>

<button aria-label="About {name.toLowerCase()}" aria-expanded={open} {onclick}><span aria-hidden="true">i</span></button>

<style>
	/* Bigger to tap than it looks. */
	button {
		display: grid;
		place-items: center;
		width: 36px;
		height: 36px;
		padding: 0;
		border: 0;
		background: none;
		cursor: pointer;
		touch-action: manipulation;
		-webkit-tap-highlight-color: transparent;
	}
	span {
		display: grid;
		place-items: center;
		width: 20px;
		height: 20px;
		border: 1.5px solid #8b9094;
		box-sizing: border-box;
		border-radius: 50%;
		background: var(--bg);
		color: #5f6365;
		font: italic 700 0.8rem/1 Georgia, 'Times New Roman', serif;
	}
	button:hover span,
	button[aria-expanded='true'] span {
		border-color: #35713a;
		background: #35713a;
		color: #fff;
	}
</style>
