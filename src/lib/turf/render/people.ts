import type { ResourceId } from '../resources.ts';
import { oval, shape, stroke } from './ink.ts';
import { shade, type Pen } from './iso.ts';
import { LUMPS } from './parts.ts';

export type Tool = 'axe' | 'pick' | 'hammer' | 'hoe';
/** Point in a swing at which the tool comes down. */
export const HIT = 0.55;

/** What something looks like in a basket or a cart: its colour, and whether it's in lumps, bars or panes, or liquid. */
const LOADS: Record<ResourceId, { color: string; as: 'lumps' | 'bars' | 'liquid' }> = {
	coins: { color: '#f4bf3a', as: 'lumps' },
	food: { color: '#ee7f2d', as: 'lumps' },
	wood: { color: '#b07a48', as: 'bars' },
	stone: { color: '#a3a9b5', as: 'lumps' },
	coal: { color: LUMPS.coal!, as: 'lumps' },
	water: { color: '#5fa8cf', as: 'liquid' },
	clay: { color: LUMPS.clay!, as: 'lumps' },
	bricks: { color: '#b5563a', as: 'bars' },
	iron: { color: LUMPS.iron!, as: 'lumps' },
	steel: { color: '#a9b8cc', as: 'bars' },
	sand: { color: LUMPS.sand!, as: 'lumps' },
	glass: { color: '#bfe6ea', as: 'bars' },
	copper: { color: LUMPS.copper!, as: 'lumps' },
	parts: { color: '#8fa0b8', as: 'lumps' },
	diamonds: { color: '#8fe0f5', as: 'lumps' }
};

/** What somebody is taking somewhere, and how: 1 is in a basket, 2 with a handcart, 3 on a cart on rails, like the rank of a way. */
export interface Carrying {
	what: ResourceId | null;
	on: number;
}

/** A load, seen from the side, between two points at a height. */
function load(ctx: CanvasRenderingContext2D, what: ResourceId, x1: number, x2: number, y: number) {
	const { color, as } = LOADS[what];
	const w = x2 - x1;
	if (as === 'liquid') oval(ctx, x1 + w / 2, y, w / 2, 1.8, color);
	else if (as === 'bars') for (let i = 0; i < 3; i++) shape(ctx, shade(color, i * 0.14 - 0.1), [[x1 + i, y - i * 1.9], [x2 - i, y - i * 1.9], [x2 - i, y + 2 - i * 1.9], [x1 + i, y + 2 - i * 1.9]]);
	else {
		const r = Math.min(3.6, w * 0.24);
		for (const [t, up, tone] of [[0.2, 0, 0], [0.8, 0, -0.18], [0.5, r * 0.5, 0.06], [0.58, r * 1.05, 0.2]]) oval(ctx, x1 + w * t, y - up, r, r * 0.86, shade(color, tone));
	}
}

/** Strides are this long, so that feet don't slide over the ground however fast somebody goes. */
const PER_TILE = 5.2;

/** A villager, after walking this many tiles or standing still, with `swing` (0–1) using a tool, or carrying something. Drawn upright at their feet. */
export function drawVillager(ctx: CanvasRenderingContext2D, seed: number, steps: number | null, face: 1 | -1, tool: Tool, swing: number | null, carrying?: Carrying) {
	const shirt = ['#c9604a', '#4c7fa8', '#d0a13d', '#6a9a55', '#8d6aa0'][seed % 5];
	const skin = ['#efb98d', '#c98d62', '#8c5a3c'][seed % 3];
	const stride = steps === null ? 0 : Math.sin(steps * PER_TILE + seed);
	const pushing = carrying?.on === 2;
	const jolt = Math.abs(stride) * 0.8;
	ctx.save();
	ctx.scale(face, 1);
	oval(ctx, 1.5, 0, 7, 3.2, 'rgba(28,38,58,.22)');
	stroke(ctx, '#4d4a5c', 3.2, [[-1.5, -10], [-2 + stride * 3, -1]]);
	stroke(ctx, '#3d3a4a', 3.2, [[1.5, -10], [2 - stride * 3, -1]]);
	if (carrying?.on === 2) {
		// A handcart on two big wheels, behind the arms and in front of the legs.
		oval(ctx, 18, 0, 11, 3.2, 'rgba(28,38,58,.2)');
		if (carrying.what) load(ctx, carrying.what, 10, 29, -12.5 - jolt);
		shape(ctx, '#8a5a34', [[8, -12.5 - jolt], [31, -12.5 - jolt], [28.5, -5.5], [10.5, -5.5]]);
		shape(ctx, '#a97446', [[8, -12.5 - jolt], [31, -12.5 - jolt], [30.2, -10 - jolt], [8.8, -10 - jolt]]);
		stroke(ctx, '#6b4a30', 2, [[3, -11], [12, -8]]);
		oval(ctx, 19.5, -4.6, 5, 5, '#3a2a20');
		oval(ctx, 19.5, -4.6, 3.6, 3.6, '#a97446');
		oval(ctx, 19.5, -4.6, 1.2, 1.2, '#3a2a20');
	}
	shape(ctx, shirt, [[-5, -9], [-4, -20], [4, -20], [5, -9]]);
	shape(ctx, shade(shirt, -0.22), [[1.5, -9], [2, -20], [4, -20], [5, -9]]);
	oval(ctx, 0.5, -24, 4.6, 4.8, skin);
	oval(ctx, 0, -27.5, 7.5, 2.2, '#e0b95a');
	oval(ctx, 0, -29, 4, 2.8, '#e9c76c');
	if (pushing) stroke(ctx, shade(shirt, -0.12), 3, [[1, -18], [5.5, -12]]);
	if (carrying?.on === 1) {
		// A basket, held in front.
		if (carrying.what) load(ctx, carrying.what, 3, 13.5, -14.5 - jolt * 0.6);
		shape(ctx, '#c79a5b', [[2.5, -14.5 - jolt * 0.6], [14, -14.5 - jolt * 0.6], [12, -8 - jolt * 0.6], [4.5, -8 - jolt * 0.6]]);
		stroke(ctx, '#9b7340', 1.2, [[3.2, -12 - jolt * 0.6], [13.4, -12 - jolt * 0.6]]);
		stroke(ctx, shade(shirt, -0.12), 3, [[0.5, -18], [5, -11.5 - jolt * 0.6]]);
	}
	if (swing !== null) {
		// Slowly up over the shoulder, fast down on it, then a moment's rest.
		const up = swing < 0.42 ? swing / 0.42 : swing < HIT ? 1 - (swing - 0.42) / (HIT - 0.42) : 0;
		ctx.translate(2.5, -17);
		ctx.rotate(0.55 - up * 2.3);
		stroke(ctx, shade(shirt, -0.1), 3, [[0, 0], [6, 0]]);
		stroke(ctx, '#8a5a34', 1.9, [[4, 0], [17, 0]]);
		if (tool === 'axe') shape(ctx, '#c0c7d1', [[13.5, -0.5], [17.5, -0.5], [19, 6], [12, 6]]);
		else if (tool === 'pick') stroke(ctx, '#aab2be', 2.4, [[13, -6], [17, 0], [14, 7]]);
		else if (tool === 'hoe') stroke(ctx, '#aab2be', 2.8, [[16.5, 0], [16, 6.5]]);
		else {
			ctx.fillStyle = '#8d95a3';
			ctx.fillRect(14, -3.5, 4.5, 7.5);
		}
		oval(ctx, 6.5, 0, 2, 2, skin);
	}
	ctx.restore();
}

/* ---- On rails ---- */

/** How high the step on the back of a cart is. */
export const STEP_UP = 0.13;

/** Somewhere on the map, and the way it's pointing there. */
export interface Heading {
	x: number;
	y: number;
	dx: number;
	dy: number;
}

/** Places things around something that's pointing somewhere: this far forward, this far to the side, this high. */
function frame({ x, y, dx, dy }: Heading) {
	const length = Math.hypot(dx, dy) || 1;
	const [fx, fy] = [dx / length || (dx ? 0 : 1), dy / length];
	const at = (forward: number, side: number, z: number): [number, number, number] => [x + fx * forward - fy * side, y + fy * forward + fx * side, z];
	/** A box, of which only the sides that face us are drawn. */
	const box = (pen: Pen, from: number, to: number, half: number, z: number, h: number, color: string, top = shade(color, 0.22)) => {
		const side = (nx: number, ny: number, points: [number, number, number][]) => {
			if (nx + ny <= 0.01) return;
			pen.face(points, shade(color, ny > nx ? 0 : -0.24));
		};
		side(fx, fy, [at(to, -half, z), at(to, half, z), at(to, half, z + h), at(to, -half, z + h)]);
		side(-fx, -fy, [at(from, -half, z), at(from, half, z), at(from, half, z + h), at(from, -half, z + h)]);
		side(-fy, fx, [at(from, half, z), at(to, half, z), at(to, half, z + h), at(from, half, z + h)]);
		side(fy, -fx, [at(from, -half, z), at(to, -half, z), at(to, -half, z + h), at(from, -half, z + h)]);
		pen.face([at(from, -half, z + h), at(to, -half, z + h), at(to, half, z + h), at(from, half, z + h)], top);
	};
	const wheels = (pen: Pen, forward: number[], half: number, r: number) => {
		const near = fx - fy > 0 ? half : -half;
		for (const d of forward) pen.wheel(...at(d, near, r), r, fx, fy, '#23262f');
	};
	const heap = (pen: Pen, what: ResourceId, from: number, to: number, half: number, z: number) => {
		const { color, as } = LOADS[what];
		if (as === 'liquid') return pen.face([at(from, -half, z), at(to, -half, z), at(to, half, z), at(from, half, z)], color);
		if (as === 'bars') return [-0.5, 0, 0.5].forEach((s, i) => box(pen, from + 0.03, to - 0.03, half * 0.3, z + (i === 1 ? 0.09 : 0), 0.09, shade(color, s * 0.2)));
		const r = Math.min(half * 0.62, 0.11);
		for (const [t, s, up] of [[0.2, -0.4, 0], [0.8, -0.4, 0], [0.5, 0, 0.05], [0.2, 0.4, 0], [0.8, 0.4, 0], [0.5, 0.1, 0.12]]) pen.ball(...at(from + (to - from) * t, half * s, z + up), r, shade(color, up), 0.85);
	};
	return { at, box, wheels, heap, fx, fy };
}

/** A cart on rails, and what's in it. It never turns around: the back is where somebody stands, in both directions. */
export interface Cart extends Heading {
	what: ResourceId | null;
}

export function drawMineCart(pen: Pen, cart: Cart) {
	const { x, y, what } = cart;
	const { box, wheels, heap } = frame(cart);
	pen.disc(x, y, 0, 0.26, 'rgba(28, 38, 58, .22)');
	wheels(pen, [-0.14, 0.14], 0.17, 0.075);
	box(pen, -0.44, -0.24, 0.13, STEP_UP - 0.04, 0.04, '#6b4a30');
	box(pen, -0.24, 0.24, 0.17, 0.09, 0.2, '#5d6a80', '#2b2f3a');
	if (what) heap(pen, what, -0.21, 0.21, 0.15, 0.3);
}

/** A steam engine, or a wagon behind it. */
export function drawEngine(pen: Pen, heading: Heading, time: number, fast: boolean) {
	const { at, box, wheels, fx, fy } = frame(heading);
	const color = fast ? '#2f5d73' : '#3f6b4f';
	const ahead = fx + fy > 0;
	pen.disc(heading.x, heading.y, 0, 0.5, 'rgba(28, 38, 58, .2)');
	wheels(pen, [-0.32, 0, 0.32], 0.2, 0.11);
	box(pen, -0.52, 0.52, 0.2, 0.12, 0.08, '#2f3340');
	const cab = () => {
		box(pen, -0.5, -0.12, 0.21, 0.2, 0.5, color, '#2f3340');
		box(pen, -0.54, -0.08, 0.24, 0.7, 0.05, '#2f3340');
	};
	const boiler = () => {
		pen.line([at(-0.12, 0, 0.38), at(0.5, 0, 0.38)], shade(color, -0.25), 13, 'butt');
		pen.line([at(-0.12, 0, 0.4), at(0.5, 0, 0.4)], color, 9.5, 'butt');
		pen.line([at(-0.1, 0, 0.46), at(0.48, 0, 0.46)], shade(color, 0.4), 2, 'butt');
		pen.drum(...at(0.36, 0, 0.5), 0.055, 0.24, '#2f3340', 0.075);
		pen.ball(...at(0.08, 0, 0.56), 0.06, '#d3a13c');
		if (ahead) pen.ball(...at(0.5, 0, 0.38), 0.18, '#2f3340');
	};
	if (ahead) (cab(), boiler());
	else (boiler(), cab());
	for (let i = 0; i < 4; i++) {
		const t = (time * 0.8 + i / 4) % 1;
		pen.ctx.globalAlpha = 0.5 * (1 - t);
		pen.ball(...at(0.36 - t * 0.9, 0, 0.8 + t * 0.6), 0.08 + t * 0.16, '#f4f1ea');
		pen.ctx.globalAlpha = 1;
	}
}

export function drawWagon(pen: Pen, heading: Heading, what: ResourceId | null) {
	const { box, wheels, heap } = frame(heading);
	pen.disc(heading.x, heading.y, 0, 0.42, 'rgba(28, 38, 58, .2)');
	wheels(pen, [-0.26, 0.26], 0.2, 0.1);
	box(pen, -0.42, 0.42, 0.21, 0.13, 0.22, '#8f5a3a', '#3b2a22');
	if (what) heap(pen, what, -0.38, 0.38, 0.19, 0.36);
}
