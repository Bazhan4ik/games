<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import { SvelteSet } from 'svelte/reactivity';
	import { beforeNavigate, goto } from '$app/navigation';
	import PianoRoll from './PianoRoll.svelte';
	import Transport, { type SaveState } from './Transport.svelte';
	import { Player } from '#lib/piano/player.svelte.ts';
	import type { Composition } from '#lib/piano/types.ts';
	import { DEFAULT_NOTE_COLUMNS, SNAP } from '#lib/piano/view.ts';

	/** `id` is null until the first save. Remount (e.g. with {#key}) to open another composition. */
	let { id: initialId, initial }: { id: string | null; initial: Composition } = $props();

	let id = $state(untrack(() => initialId));
	let composition = $state(untrack(() => structuredClone(initial)));
	/** The blue start mark: Play always starts here. Not saved. */
	let start = $state(0);
	/** Length of newly placed notes, in grid columns. Not saved. */
	let noteLength = $state(DEFAULT_NOTE_COLUMNS);
	let savedJson = $state(untrack(() => JSON.stringify(initial)));
	let saving = $state(false);
	let failed = $state(false);

	const dirty = $derived(JSON.stringify(composition) !== savedJson);
	const saveState: SaveState = $derived(saving ? 'saving' : failed ? 'error' : dirty || !id ? 'unsaved' : 'saved');

	const player = new Player(() => composition);
	onMount(() => () => player.destroy());

	// Only one track for now; the editor edits it.
	const track = $derived(composition.tracks[0]);

	/** Ids of the selected notes. */
	const selected = new SvelteSet<string>();
	const selectedNotes = $derived(track.notes.filter((n) => selected.has(n.id)));
	const allSilenced = $derived(selectedNotes.length > 0 && selectedNotes.every((n) => n.muted));

	function deleteSelected() {
		track.notes = track.notes.filter((n) => !selected.has(n.id));
		selected.clear();
	}

	/** Silences the selection, or un-silences it if it's all silent already. */
	function toggleSilence() {
		const silence = !allSilenced;
		for (const note of selectedNotes) {
			if (silence) note.muted = true;
			else delete note.muted;
		}
	}

	function toggle() {
		if (player.playing) player.pause();
		else player.play(start);
	}

	async function save() {
		if (saving) return;
		saving = true;
		failed = false;
		const snapshot = $state.snapshot(composition);
		try {
			const res = await fetch(id ? `/api/piano/${id}` : '/api/piano', {
				method: id ? 'PUT' : 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ composition: snapshot })
			});
			if (!res.ok) throw new Error(`Save failed: ${res.status}`);
			savedJson = JSON.stringify(snapshot);
			if (!id) {
				id = (await res.json()).id as string;
				// Shallow: the URL now points at the saved composition without reloading the editor.
				goto(`/piano/${id}`, { shallow: true, replace: true });
			}
		} catch {
			failed = true;
		} finally {
			saving = false;
		}
	}

	function onkeydown(e: KeyboardEvent) {
		if ((e.metaKey || e.ctrlKey) && e.key === 's') {
			e.preventDefault();
			save();
			return;
		}
		if ((e.target as HTMLElement).closest('input, textarea')) return;
		if (e.key === 'Backspace' || e.key === 'Delete') {
			e.preventDefault();
			deleteSelected();
		} else if (e.key === 'Escape') {
			selected.clear();
		} else if (e.code === 'Space' && !e.repeat) {
			e.preventDefault();
			// Otherwise the focused button would also be clicked when the key comes up.
			(document.activeElement as HTMLElement | null)?.blur();
			toggle();
		}
	}

	beforeNavigate(({ cancel, type, shallow }) => {
		if (!dirty || shallow) return;
		// On 'leave' (closing the tab) cancelling shows the browser's own prompt.
		if (type === 'leave' || !confirm('Leave without saving your changes?')) cancel();
	});
</script>

<svelte:window {onkeydown} />

<div class="editor fill wide">
	<Transport
		bind:title={composition.title}
		bind:bpm={composition.bpm}
		bind:noteLength
		playing={player.playing}
		position={player.tick}
		selection={selectedNotes.length}
		{allSilenced}
		{saveState}
		ontoggle={toggle}
		ondelete={deleteSelected}
		onsilence={toggleSilence}
		onsave={save}
	/>
	<PianoRoll
		bind:notes={track.notes}
		bind:start
		position={player.tick}
		playing={player.playing}
		{selected}
		newLength={noteLength * SNAP}
		onseek={(tick) => player.play(tick)}
		onpreview={(pitch) => player.preview(pitch, track.instrument)}
	/>
</div>

<style>
	.editor {
		flex: 1;
		min-height: 0;
		display: flex;
		flex-direction: column;
	}
</style>
