<script lang="ts">
	import { buildingDef } from '#lib/turf/buildings.ts';
	import type { Game } from '#lib/turf/game.svelte.ts';
	import { Renderer } from '#lib/turf/render/renderer.ts';
	import { isBuilding } from '#lib/turf/types.ts';

	/** `ontap`: something on the map was tapped, or the bare ground. Not when that only collected something. */
	let { game, ontap }: { game: Game; ontap: () => void } = $props();

	/** Further than this from where it went down, a press is a drag. */
	const SLOP = 7;
	const KEY_PAN = 700;
	/** On screens narrower than this, a panel covers most of the map. */
	const NARROW = 700;

	let renderer: Renderer;
	/** Fingers or mouse buttons that are down, by pointer id. */
	const pointers = new Map<number, { x: number; y: number }>();
	/** What the current gesture turned out to be. */
	let gesture: 'press' | 'pan' | 'aim' | 'pinch' | null = null;
	let start = { x: 0, y: 0 };
	let lastTile = '';
	const held = new Set<string>();
	/** Pixels the map still has to slide up, to bring what was tapped out from under its panel. */
	let slide = 0;

	/** Where a new building first shows up: the middle of what's on screen. */
	export const middle = () => renderer.camera.toMap(renderer.camera.width / 2, renderer.camera.height * 0.45);

	/** Moves the map so that a point is a little above the middle, clear of the panels. */
	export const show = (x: number, y: number) => renderer.camera.lookAt(x, y, renderer.camera.height * 0.08);

	function run(canvas: HTMLCanvasElement) {
		renderer = new Renderer(canvas);
		game.onevent = (event) => renderer.play(event);

		const resize = new ResizeObserver(([{ contentRect }]) => renderer.resize(contentRect.width, contentRect.height));
		resize.observe(canvas);

		let last = performance.now();
		let request = requestAnimationFrame(function frame(now) {
			const seconds = (now - last) / 1000;
			last = now;
			const dt = Math.min(0.1, seconds);
			const pan = KEY_PAN * dt;
			const dir = (...keys: string[]) => (keys.some((k) => held.has(k)) ? pan : 0);
			const dx = dir('ArrowLeft', 'KeyA') - dir('ArrowRight', 'KeyD');
			const dy = dir('ArrowUp', 'KeyW') - dir('ArrowDown', 'KeyS');
			if (dx || dy) renderer.camera.pan(dx, dy);

			if (slide > 0.5) {
				const part = slide * Math.min(1, dt * 9);
				renderer.camera.pan(0, -part);
				slide -= part;
			}

			game.frame(seconds);
			renderer.draw(game.sim, { selected: game.selected, placing: game.placing, calling: game.calling }, dt);
			request = requestAnimationFrame(frame);
		});
		return () => {
			cancelAnimationFrame(request);
			resize.disconnect();
			game.onevent = () => {};
		};
	}

	function at(e: PointerEvent | WheelEvent) {
		const box = (e.currentTarget as HTMLElement).getBoundingClientRect();
		return { x: e.clientX - box.left, y: e.clientY - box.top };
	}

	function aim(p: { x: number; y: number }) {
		const m = renderer.camera.toMap(p.x, p.y);
		game.aim(m.x, m.y);
	}

	/** While dragging out a row, places one on every tile the pointer comes by. */
	function paint() {
		const p = game.placing;
		if (!p || p.moving || !buildingDef(p.type).repeat) return;
		const tile = `${p.x},${p.y}`;
		if (tile === lastTile) return;
		lastTile = tile;
		game.place();
	}

	function onpointerdown(e: PointerEvent) {
		game.sound.unlock();
		const p = at(e);
		(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
		pointers.set(e.pointerId, p);
		if (pointers.size > 1) {
			gesture = 'pinch';
			return;
		}
		start = p;
		slide = 0;
		lastTile = '';
		gesture = 'press';
		if (game.placing && e.button === 0) {
			gesture = 'aim';
			aim(p);
		}
	}

	function onpointermove(e: PointerEvent) {
		const p = at(e);
		const before = pointers.get(e.pointerId);
		if (!before) {
			// A mouse passing over: the building being placed follows it.
			if (game.placing) aim(p);
			return;
		}
		if (gesture === 'pinch' && pointers.size === 2) {
			const other = [...pointers].find(([id]) => id !== e.pointerId)![1];
			const spread = (a: { x: number; y: number }) => Math.hypot(a.x - other.x, a.y - other.y);
			renderer.camera.pan((p.x - before.x) / 2, (p.y - before.y) / 2);
			renderer.camera.zoomAt((p.x + other.x) / 2, (p.y + other.y) / 2, spread(p) / Math.max(1, spread(before)));
		} else if (gesture === 'aim') {
			// Fill in the tiles a fast drag skipped.
			const steps = Math.max(1, Math.ceil(Math.hypot(p.x - before.x, p.y - before.y) / (12 * renderer.camera.zoom)));
			const dragged = Math.hypot(p.x - start.x, p.y - start.y) > SLOP;
			for (let i = 1; i <= steps; i++) {
				aim({ x: before.x + ((p.x - before.x) * i) / steps, y: before.y + ((p.y - before.y) * i) / steps });
				if (dragged) paint();
			}
		} else {
			if (gesture === 'press' && Math.hypot(p.x - start.x, p.y - start.y) > SLOP) gesture = 'pan';
			if (gesture === 'pan') renderer.camera.pan(p.x - before.x, p.y - before.y);
		}
		pointers.set(e.pointerId, p);
	}

	function onpointerup(e: PointerEvent) {
		if (!pointers.delete(e.pointerId)) return;
		if (gesture === 'aim' && e.type === 'pointerup') {
			// The last tile of a row was already placed on the way.
			if (!lastTile) game.place();
		} else if (gesture === 'press' && e.type === 'pointerup') {
			if (game.placing) game.cancel();
			else {
				const { thing, sign } = renderer.pick(game.sim, start.x, start.y);
				if (game.calling) game.callFrom(thing);
				else if (sign === 'ripe' && thing && isBuilding(thing)) game.collect(thing);
				else if (sign === 'crew' && thing && isBuilding(thing)) {
					ontap();
					game.callFor(thing);
				} else {
					ontap();
					game.tap(thing);
					const { width, height } = renderer.camera;
					if (game.selected && width < NARROW) slide = Math.max(0, start.y - height * 0.3);
				}
			}
		}
		// After a pinch, the finger still down does nothing until it's lifted.
		gesture = pointers.size ? 'pinch' : null;
	}

	function onwheel(e: WheelEvent) {
		e.preventDefault();
		const p = at(e);
		const amount = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
		renderer.camera.zoomAt(p.x, p.y, Math.exp(-Math.max(-60, Math.min(60, amount)) * (e.ctrlKey ? 0.01 : 0.004)));
	}

	function onkeydown(e: KeyboardEvent) {
		if (e.metaKey || e.ctrlKey || e.altKey) return;
		if (/^(Arrow|Key[WASD]$)/.test(e.code)) {
			held.add(e.code);
			if (e.code.startsWith('Arrow')) e.preventDefault();
		}
		const { camera } = renderer;
		if (e.key === '+' || e.key === '=') camera.zoomAt(camera.width / 2, camera.height / 2, 1.2);
		if (e.key === '-') camera.zoomAt(camera.width / 2, camera.height / 2, 1 / 1.2);
	}
</script>

<svelte:window {onkeydown} onkeyup={(e) => held.delete(e.code)} onblur={() => held.clear()} />

<!-- Wheel isn't passive here: it zooms the map instead of scrolling. -->
<canvas
	class={{ placing: game.placing, calling: game.calling }}
	aria-label="Map of your land"
	{@attach run}
	{@attach (canvas) => {
		canvas.addEventListener('wheel', onwheel, { passive: false });
		return () => canvas.removeEventListener('wheel', onwheel);
	}}
	{onpointerdown}
	{onpointermove}
	{onpointerup}
	onpointercancel={onpointerup}
	oncontextmenu={(e) => e.preventDefault()}
></canvas>

<style>
	canvas {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		display: block;
		touch-action: none;
		user-select: none;
		-webkit-user-select: none;
		-webkit-tap-highlight-color: transparent;
	}
	.placing {
		cursor: crosshair;
	}
	.calling {
		cursor: pointer;
	}
</style>
