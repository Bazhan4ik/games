import type { BiomeId } from '../biomes.ts';
import { PLOT } from '../config.ts';
import { owns, SIDES } from '../land.ts';
import { seeded, type Random } from '../random.ts';
import type { Sim } from '../sim.ts';
import type { Plot } from '../types.ts';
import type { WorldId } from '../worlds/index.ts';
import type { Camera } from './camera.ts';
import { AROUND, spill } from './grounds/edges.ts';
import { home } from './grounds/home.ts';
import { underground } from './grounds/underground.ts';
import { HALF_H, HALF_W, LIFT, Pen, project } from './iso.ts';

/** What the ground of a world looks like. It's painted plot by plot. */
export interface Painter {
	/** Behind everything. */
	color: string;
	/** The line around your land. */
	edge: string;
	/** What flies up when a plot is opened. */
	dust: string[];
	/** Which kind of country a plot is, if there's more than one: that's what trees and boulders on it look like, too. */
	biome?(sim: Sim, plot: Plot): BiomeId;
	/** Which kind of picture a plot gets. */
	kind(sim: Sim, plot: Plot, yours: boolean): string;
	/** Paints one, from its top corner. `mask` says which of the plots `AROUND` it are yours, when it isn't itself. */
	paint(pen: Pen, kind: string, mask: number, random: Random): void;
	/** What stands on it. That goes over the ground of all plots. */
	cover?(pen: Pen, kind: string, mask: number, random: Random): void;
	/** Its colour, where it borders on a plot of another kind and has to run into it. `far` from your land it's darker. */
	soil?(kind: string, far: boolean): string;
	/** Something that's only on this plot: a name for it, and how to paint it. */
	feature?(sim: Sim, plot: Plot): { name: string; paint(pen: Pen): void } | undefined;
	/** And how that moves. */
	animate?(pen: Pen, sim: Sim, plot: Plot, time: number): void;
}

/** A look for every world; the compiler complains about a missing one. */
const GROUNDS: Record<WorldId, Painter> = { home, underground };
export const groundOf = (sim: Sim) => GROUNDS[sim.state.type];
/** What kind of country a tile is in. */
export const biomeAt = (sim: Sim, x: number, y: number) => groundOf(sim).biome?.(sim, { x: Math.floor(x / PLOT), y: Math.floor(y / PLOT) });

/** Picture sizes, in pixels per zoom-1 pixel. The smallest one that's still sharp is used. */
const SCALES = [0.35, 0.7, 1.25];
/** Pixels of pictures kept at most, not counting those on screen. The same few are used all over, so this is plenty for a big map. */
const KEEP = 24e6;
/** Room around a plot's picture for what sticks out of it. */
export const SIDE = 40;
export const ABOVE = 2.6 * LIFT;

interface Picture {
	canvas: HTMLCanvasElement;
	/** The last frame it was on. */
	used: number;
}

/**
 * Paints the ground plot by plot, so it doesn't matter how much land there is or what shape it has.
 */
export class Ground {
	/** In order of last use. */
	#pictures = new Map<string, Picture>();
	#frame = 0;

	draw(ctx: CanvasRenderingContext2D, sim: Sim, camera: Camera, ratio: number, time: number) {
		this.#frame++;
		const painter = groundOf(sim);
		const wanted = camera.zoom * ratio * 0.8;
		const scale = SCALES.find((s) => s >= wanted) ?? SCALES[SCALES.length - 1];
		const stamp = (p: Plot, key: string, paint: (pen: Pen) => void) => this.#stamp(ctx, p, `${sim.state.type}:${key}:${scale}`, scale, paint);

		const plots = visiblePlots(camera).map((p) => {
			const mine = owns(sim.state, p);
			const mask = mine ? 0 : AROUND.reduce((sum, d, i) => sum + (owns(sim.state, { x: p.x + d.x, y: p.y + d.y }) ? 1 << i : 0), 0);
			const odd = Math.abs(p.x * 7 + p.y * 13) % 3;
			return { p, mine, mask, odd, kind: painter.kind(sim, p, mine), seed: odd * 977 + mask * 31 + 5 };
		});
		for (const { p, mask, odd, kind, seed } of plots) stamp(p, `${kind}:${mask || odd % 2}`, (pen) => painter.paint(pen, kind, mask, seeded(seed)));
		if (painter.soil) {
			// Where two kinds of country meet, one runs into the other.
			for (const { p, mine, mask, kind, odd } of plots) for (const side of SIDES) {
				const next = { x: p.x + side.x, y: p.y + side.y };
				if (owns(sim.state, next) !== mine) continue;
				const other = painter.kind(sim, next, mine);
				const far = !mine && !mask;
				const color = painter.soil(other, far);
				if (color <= painter.soil(kind, far)) continue;
				stamp(p, `${color}>${side.x},${side.y}:${odd}`, (pen) => spill(pen, side, color, seeded(odd * 31 + 7)));
			}
		}
		for (const { p, mask, odd, kind, seed } of plots) {
			const feature = painter.feature?.(sim, p);
			if (feature) {
				stamp(p, feature.name, (pen) => feature.paint(pen));
				const at = project(p.x * PLOT, p.y * PLOT);
				ctx.save();
				ctx.translate(at.x, at.y);
				painter.animate?.(new Pen(ctx), sim, p, time);
				ctx.restore();
			}
			if (painter.cover) stamp(p, `${kind}:${mask || odd % 2}:cover`, (pen) => painter.cover!(pen, kind, mask, seeded(seed + 1)));
		}
		this.#forget();
		this.#edge(ctx, sim, camera, painter.edge);
	}

	#stamp(ctx: CanvasRenderingContext2D, p: Plot, key: string, scale: number, paint: (pen: Pen) => void) {
		const width = PLOT * HALF_W * 2 + SIDE * 2;
		const height = PLOT * HALF_H * 2 + ABOVE + SIDE;
		let picture = this.#pictures.get(key);
		if (picture) this.#pictures.delete(key);
		else {
			const canvas = document.createElement('canvas');
			canvas.width = Math.ceil(width * scale);
			canvas.height = Math.ceil(height * scale);
			const own = canvas.getContext('2d')!;
			own.scale(scale, scale);
			own.translate(width / 2, ABOVE);
			paint(new Pen(own));
			picture = { canvas, used: 0 };
		}
		picture.used = this.#frame;
		this.#pictures.set(key, picture);
		const at = project(p.x * PLOT, p.y * PLOT);
		ctx.drawImage(picture.canvas, at.x - width / 2, at.y - ABOVE, width, height);
	}

	#forget() {
		let pixels = 0;
		for (const { canvas } of this.#pictures.values()) pixels += canvas.width * canvas.height;
		for (const [key, { canvas, used }] of this.#pictures) {
			if (pixels <= KEEP || used === this.#frame) break;
			this.#pictures.delete(key);
			pixels -= canvas.width * canvas.height;
		}
	}

	/** A line around all of your land. */
	#edge(ctx: CanvasRenderingContext2D, sim: Sim, camera: Camera, color: string) {
		const pen = new Pen(ctx);
		for (const p of sim.state.land) {
			if (!isPlotVisible(camera, p)) continue;
			const [x, y] = [p.x * PLOT, p.y * PLOT];
			const side = (dx: number, dy: number, a: [number, number], b: [number, number]) => {
				if (!owns(sim.state, { x: p.x + dx, y: p.y + dy })) pen.line([[...a, 0], [...b, 0]], color, 2.5);
			};
			side(0, -1, [x, y], [x + PLOT, y]);
			side(1, 0, [x + PLOT, y], [x + PLOT, y + PLOT]);
			side(0, 1, [x, y + PLOT], [x + PLOT, y + PLOT]);
			side(-1, 0, [x, y], [x, y + PLOT]);
		}
	}
}

export function isPlotVisible(camera: Camera, p: Plot) {
	const top = camera.toScreen(p.x * PLOT, p.y * PLOT);
	const [w, h] = [PLOT * HALF_W * camera.zoom, PLOT * HALF_H * 2 * camera.zoom];
	const [side, above] = [SIDE * camera.zoom, ABOVE * camera.zoom];
	return top.x + w + side > 0 && top.x - w - side < camera.width && top.y + h + side > 0 && top.y - above < camera.height;
}

/** Every plot on screen, yours or not, back to front. */
export function visiblePlots(camera: Camera): Plot[] {
	const corners = [camera.toMap(0, 0), camera.toMap(camera.width, 0), camera.toMap(0, camera.height + ABOVE * camera.zoom), camera.toMap(camera.width, camera.height + ABOVE * camera.zoom)];
	const range = (of: 'x' | 'y') => [Math.floor(Math.min(...corners.map((c) => c[of])) / PLOT), Math.floor(Math.max(...corners.map((c) => c[of])) / PLOT)];
	const [x1, x2] = range('x');
	const [y1, y2] = range('y');
	const plots: Plot[] = [];
	for (let x = x1; x <= x2; x++) for (let y = y1; y <= y2; y++) if (isPlotVisible(camera, { x, y })) plots.push({ x, y });
	return plots.sort((a, b) => a.x + a.y - b.x - b.y);
}
