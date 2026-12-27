import type { ResourceId } from '../resources.ts';
import { shade, type Pen } from './iso.ts';

/** Bits and pieces that several buildings are made of. */

export const WOOD = '#a8733f';
export const DARK_WOOD = '#7a4e2c';
export const CREAM = '#f0dfbd';
export const STONE = '#a3a9b5';
export const GLASS = '#ffe7a1';

export function windowY(pen: Pen, y: number, x: number, z: number, w = 0.3, h = 0.34) {
	pen.wallY(y + 0.01, x - 0.04, x + w + 0.04, z - 0.04, z + h + 0.04, '#fff8e6');
	pen.wallY(y + 0.02, x, x + w, z, z + h, GLASS);
	pen.line([[x + w / 2, y + 0.03, z], [x + w / 2, y + 0.03, z + h]], '#fff8e6', 1.4);
}
export function windowX(pen: Pen, x: number, y: number, z: number, w = 0.3, h = 0.34) {
	pen.wallX(x + 0.01, y - 0.04, y + w + 0.04, z - 0.04, z + h + 0.04, '#d9cdbf');
	pen.wallX(x + 0.02, y, y + w, z, z + h, '#f1d389');
	pen.line([[x + 0.03, y + w / 2, z], [x + 0.03, y + w / 2, z + h]], '#d9cdbf', 1.4);
}
export function doorY(pen: Pen, y: number, x: number, color: string, w = 0.36, h = 0.62) {
	pen.wallY(y + 0.01, x - 0.05, x + w + 0.05, 0, h + 0.06, shade(color, -0.35));
	pen.wallY(y + 0.02, x, x + w, 0, h, color);
	pen.ctx.fillStyle = '#ffe7a1';
	pen.at(x + w * 0.8, y + 0.03, h * 0.48, () => pen.ctx.fillRect(-1, -1, 2.2, 2.2));
}
export function log(pen: Pen, x: number, y: number, z: number, length: number, r = 0.11) {
	pen.line([[x, y, z + r], [x + length, y, z + r]], '#8f5d34', r * 2 * 34, 'butt');
	pen.line([[x, y, z + r * 1.5], [x + length, y, z + r * 1.5]], '#b07a48', r * 14, 'butt');
	pen.at(x + length, y, z + r, () => {
		const { ctx } = pen;
		for (const [scale, color] of [[1, '#e2bb84'], [0.55, '#c4935a']] as const) {
			ctx.beginPath();
			ctx.ellipse(0, 0, r * 24 * scale, r * 34 * scale, 0, 0, Math.PI * 2);
			ctx.fillStyle = color;
			ctx.fill();
		}
	});
}
export function smoke(pen: Pen, x: number, y: number, z: number, time: number) {
	for (let i = 0; i < 4; i++) {
		const t = (time * 0.28 + i / 4) % 1;
		pen.at(x + t * 0.35, y - t * 0.2, z + t * 1.1, () => {
			pen.ctx.globalAlpha = 0.5 * (1 - t);
			pen.ctx.beginPath();
			pen.ctx.arc(Math.sin(time + i * 2) * 2, 0, 3 + t * 6, 0, Math.PI * 2);
			pen.ctx.fillStyle = '#f4f1ea';
			pen.ctx.fill();
			pen.ctx.globalAlpha = 1;
		});
	}
}
/** Quick kick and slow return after a shot, 1 → 0. */
export const recoil = (since: number, time = 0.35) => Math.max(0, 1 - since / time);

/** One plant, from seedling (stage 0) to ripe (stage 4). */
export function crop(pen: Pen, kind: 'cabbage' | 'tomato' | 'pumpkin', x: number, y: number, stage: number, i: number) {
	const z = 0.2;
	const leaf = i % 2 ? '#5fa14a' : '#70b355';
	if (stage === 0) {
		pen.line([[x, y, z], [x, y, z + 0.08]], leaf, 2.4);
		return;
	}
	const size = 0.05 + stage * 0.025;
	if (kind === 'cabbage') {
		pen.ball(x, y, z + size * 0.7, size * 1.15, leaf, 0.75);
		if (stage >= 3) pen.ball(x, y, z + size * 1.1, size * 0.7, '#b5d98a', 0.85);
	} else if (kind === 'tomato') {
		pen.line([[x, y, z], [x, y, z + 0.12 * stage]], '#8a6a42', 1.6);
		pen.ball(x, y, z + 0.06 * stage, size, leaf, 1.3);
		if (stage >= 3) for (const [dx, dz] of [[-0.06, 0.1], [0.07, 0.18], [0, 0.3]]) pen.ball(x + dx, y - dx, z + dz, 0.05, stage === 4 ? '#d8392f' : '#e8a03c');
	} else {
		for (const d of [-0.1, 0.1]) pen.ball(x + d, y - d, z + 0.04, size * 0.8, leaf, 0.6);
		if (stage >= 2) {
			pen.ball(x, y, z + size * 0.7, size * 1.1, stage === 4 ? '#e8822c' : '#c9b04a', 0.8);
			pen.line([[x, y, z + size * 1.3], [x, y, z + size * 1.8]], '#4d7a34', 1.8);
		}
	}
}

/** What's left of a building of any size. */
export function drawRuin(pen: Pen, size: number) {
	const s = size;
	pen.face([[0.1 * s, 0.2 * s, 0], [0.7 * s, 0.05 * s, 0], [0.95 * s, 0.5 * s, 0], [0.8 * s, 0.9 * s, 0], [0.25 * s, 0.92 * s, 0], [0.04 * s, 0.6 * s, 0]], 'rgba(60, 48, 40, .55)');
	const bits: [number, number, number, number, string][] = [[0.2, 0.25, 0.22, 0.16, STONE], [0.55, 0.2, 0.18, 0.1, WOOD], [0.6, 0.55, 0.24, 0.2, '#8f96a4'], [0.25, 0.6, 0.2, 0.12, '#b56a4e'], [0.42, 0.42, 0.18, 0.24, DARK_WOOD]];
	for (const [x, y, w, h, color] of bits) pen.box(x * s, y * s, 0, w * Math.sqrt(s), w * Math.sqrt(s), h * Math.sqrt(s), color);
	pen.line([[0.15 * s, 0.8 * s, 0.02], [0.75 * s, 0.35 * s, 0.3]], DARK_WOOD, 4);
	pen.line([[0.35 * s, 0.15 * s, 0.05], [0.85 * s, 0.75 * s, 0.12]], WOOD, 4);
}

/** A plot that's only marked out: pegs with a string around them. */
export function drawPlot(pen: Pen, size: number) {
	const [a, b] = [0.08, size - 0.08];
	pen.flat(a, a, b - a, b - a, 'rgba(120, 84, 48, .28)');
	for (const [x, y] of [[a, a], [b, a], [a, b], [b, b]]) pen.line([[x, y, 0], [x, y, 0.26]], WOOD, 3);
	pen.line([[a, a, 0.2], [b, a, 0.2], [b, b, 0.2], [a, b, 0.2], [a, a, 0.2]], '#fff6dc', 1.2);
}

/** Scaffolding around a building being worked on. */
export function drawScaffold(pen: Pen, size: number, tall: number, part: 'back' | 'front') {
	const [a, b] = [0.06, size - 0.06];
	const h = Math.max(0.5, tall * 0.62);
	const pole = (x: number, y: number) => pen.line([[x, y, 0], [x, y, h]], '#c99a5e', 3);
	if (part === 'back') {
		pole(a, a);
		pen.line([[a, b, h * 0.55], [a, a, h * 0.55], [b, a, h * 0.55]], '#b3854c', 2.4);
		return;
	}
	pole(a, b);
	pole(b, a);
	pole(b, b);
	for (const z of [h * 0.5, h]) pen.line([[a, b, z], [b, b, z], [b, a, z]], '#d9ad70', 3);
	pen.line([[a, b, 0], [b, b, h * 0.5]], '#b3854c', 2);
}

/** Planks: thin lines on the two sides of a box that can be seen. */
export function planks(pen: Pen, x: number, y: number, z: number, w: number, d: number, h: number, color: string, across = false, gap = 0.24) {
	if (across) {
		for (let i = gap; i < h - 0.05; i += gap) pen.line([[x, y + d, z + i], [x + w, y + d, z + i], [x + w, y, z + i]], shade(color, -0.3), 1.1, 'butt');
		return;
	}
	for (let i = gap; i < w - 0.05; i += gap) pen.line([[x + i, y + d, z], [x + i, y + d, z + h]], shade(color, -0.2), 1, 'butt');
	for (let i = gap; i < d - 0.05; i += gap) pen.line([[x + w, y + i, z], [x + w, y + i, z + h]], shade(color, -0.42), 1, 'butt');
}

/** What a stall has out for sale, in two rows on a table top that starts at x, y. */
export function wares(pen: Pen, goods: ResourceId | undefined, x: number, y: number, z: number, count: number, gap = 0.28) {
	for (let row = 0; row < 2; row++) for (let i = 0; i < count; i++) {
		const [cx, cy] = [x + i * gap, y + row * 0.2];
		if (goods === 'food') pen.ball(cx, cy, z + 0.06, 0.09, ['#ee7f2d', '#5fa14a', '#d8392f'][(i + row * 2) % 3]);
		if (goods === 'wood') log(pen, cx - 0.1, cy, z, 0.18, 0.05);
		if (goods === 'stone') pen.box(cx - 0.08, cy - 0.07, z, 0.16, 0.14, 0.1 + ((i + row) % 2) * 0.04, STONE);
		if (goods === 'steel') pen.box(cx - 0.1, cy - 0.05, z, 0.2, 0.1, 0.07 + ((i + row) % 2) * 0.05, '#a9b8cc');
		if (goods === 'hats') pen.cone(cx, cy, z, 0.09, 0.26, '#d8392f');
	}
}

/** The hole that stone comes out of, with a few blocks lying about. */
export function pit(pen: Pen) {
	pen.flat(0.05, 0.05, 1.9, 1.9, '#b8ab96');
	pen.face([[0.2, 0.3, 0], [1.3, 0.2, 0], [1.75, 0.9, 0], [1.5, 1.55, 0], [0.5, 1.6, 0], [0.2, 1.1, 0]], '#8f8573');
	pen.face([[0.38, 0.5, 0], [1.2, 0.42, 0], [1.5, 0.95, 0], [1.3, 1.4, 0], [0.65, 1.42, 0], [0.38, 1.05, 0]], '#6d6557');
	pen.box(0.5, 0.55, -0.02, 0.5, 0.42, 0.24, STONE);
	pen.box(1, 0.75, -0.02, 0.36, 0.4, 0.14, '#8f96a4');
}

export function bees(pen: Pen, time: number) {
	const { ctx } = pen;
	for (let i = 0; i < 5; i++) {
		const a = time * (1.3 + i * 0.23) + i * 1.7;
		pen.at(0.5 + Math.cos(a) * 0.55, 0.5 + Math.sin(a * 1.3) * 0.55, 0.65 + Math.sin(a * 2.1) * 0.25, () => {
			ctx.fillStyle = 'rgba(255,255,255,.75)';
			ctx.fillRect(-1.6, -3.4, 3, 2);
			ctx.fillStyle = '#f2b51d';
			ctx.fillRect(-2.2, -1.6, 4.4, 3);
			ctx.fillStyle = '#3b2a17';
			ctx.fillRect(-0.4, -1.6, 1.3, 3);
		});
	}
}

type Spot = [x: number, y: number, z: number];

/** Places things around the middle of a 2 × 2 building that turns: how far forward, how far to the side, how high. */
export const turned = (angle: number) => {
	const [dx, dy] = [Math.cos(angle), Math.sin(angle)];
	return {
		at: (forward: number, side: number, z: number): Spot => [1 + dx * forward - dy * side, 1 + dy * forward + dx * side, z],
		dx,
		dy,
		/** Which side is nearer to us, so what's on it can be drawn last. */
		near: dx - dy > 0 ? 1 : -1
	};
};

export function wheel(pen: Pen, x: number, y: number, z: number, r: number, dx: number, dy: number) {
	pen.wheel(x, y, z, r, dx, dy, shade(DARK_WOOD, -0.25));
	pen.wheel(x, y, z, r * 0.76, dx, dy, WOOD);
	pen.wheel(x, y, z, r * 0.24, dx, dy, '#e2bb84');
}

/** A spoked wheel of steel, facing the lower left. */
export function steelWheel(pen: Pen, x: number, y: number, z: number, r: number, turn = 0.4) {
	pen.wheel(x, y, z, r, 1, 0, '#2f3340');
	pen.wheel(x, y, z, r * 0.8, 1, 0, '#93a3ba');
	for (let i = 0; i < 3; i++) {
		const a = turn + (i * Math.PI) / 3;
		const [dx, dz] = [Math.cos(a) * r * 0.82, Math.sin(a) * r * 0.82];
		pen.line([[x + dx, y, z + dz], [x - dx, y, z - dz]], '#2f3340', 1.8, 'butt');
	}
}

/** A stack of wooden boxes, about half a tile across. */
export function crates(pen: Pen, x: number, y: number, count: number) {
	for (const [dx, dy, z] of [[0, 0, 0], [0.04, 0.36, 0], [0.05, 0.12, 0.32]].slice(0, count)) {
		pen.box(x + dx, y + dy, z, 0.32, 0.32, 0.3, '#c99a5e');
		pen.line([[x + dx, y + dy + 0.32, z + 0.02], [x + dx + 0.32, y + dy + 0.32, z + 0.28]], DARK_WOOD, 1.6);
	}
}
