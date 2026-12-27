import type { SeamId } from '../land.ts';
import type { Prop } from '../types.ts';
import { shade, type Pen } from './iso.ts';
import { drawUnit } from './units.ts';

/** Height in tiles of a prop's picture. */
export const PROP_TALL = 2.4;

export function drawProp(pen: Pen, prop: Pick<Prop, 'type' | 'variant' | 'was'>) {
	if (prop.type === 'tree') return drawTree(pen, 0.5, 0.5, prop.variant);
	if (prop.type === 'rock') {
		const s = [1, 0.82, 1.1][prop.variant] ?? 1;
		pen.roundShadow(0.54, 0.5, 0.36 * s);
		if (prop.variant !== 1) boulder(pen, 0.24, 0.34, 0.2, '#a4abb7');
		boulder(pen, 0.5, 0.48, 0.34 * s, '#9aa1ae');
		if (prop.variant !== 0) boulder(pen, 0.72, 0.78, 0.17, '#8d95a3');
		return;
	}
	if (prop.type === 'rubble') {
		pen.roundShadow(0.54, 0.5, 0.36);
		const turn = prop.variant * 0.12;
		boulder(pen, 0.3, 0.3 + turn, 0.17, '#7d6c70');
		boulder(pen, 0.62, 0.36, 0.2, '#8d7a79');
		boulder(pen, 0.4 + turn, 0.6, 0.21, '#96837f');
		if (prop.variant) boulder(pen, 0.76, 0.72 - turn, 0.13, '#85736f');
		return;
	}
	if (prop.type === 'crystal') {
		pen.disc(0.5, 0.5, 0, 0.42, 'rgba(190, 130, 240, .22)');
		for (const [x, y, h, lean] of [[0.36, 0.36, 0.5, -0.12], [0.62, 0.34, 0.72, 0.1], [0.5, 0.52, 0.98, -0.02], [0.3, 0.64, 0.4, -0.14], [0.7, 0.66, 0.5, 0.14]]) spike(pen, x, y, h * (1 - prop.variant * 0.08), lean);
		return;
	}
	pen.at(0.5, 0.5, 0, () => drawUnit(pen.ctx, prop.was ?? 'grunt', { time: 0, moving: false, face: 1, sinceHit: 9, stone: true }));
}

/** One long gem, growing out of the ground at a slant. */
function spike(pen: Pen, x: number, y: number, h: number, lean: number) {
	const r = 0.1;
	const low: [number, number, number][] = [[x - r, y + r, 0], [x + r, y + r, 0], [x + r, y - r, 0]];
	const high = low.map(([a, b]): [number, number, number] => [a + lean, b - lean, h * 0.75]);
	const tip: [number, number, number] = [x + lean * 1.2, y - lean * 1.2, h];
	pen.face([low[0], low[1], high[1], high[0]], '#b27be0');
	pen.face([low[1], low[2], high[2], high[1]], '#7a42b0');
	pen.face([high[0], high[1], tip], '#e2c4f7');
	pen.face([high[1], high[2], tip], '#9a5fd0');
}

/** What shows of it through the ground. */
const LUMPS: Record<Exclude<SeamId, 'crack'>, [earth: string, lump: string, glint: string]> = {
	coal: ['#5d584f', '#34333d', '#7d8294'],
	iron: ['#a8805f', '#a8512f', '#e39a70'],
	copper: ['#8f8264', '#bd6d38', '#6fc4a8']
};

/** The ground split open, 4 × 4 tiles: dark all the way down. */
function drawCrack(pen: Pen) {
	pen.face([[0.3, 1.1, 0], [1.2, 0.35, 0], [2.4, 0.2, 0], [3.5, 0.8, 0], [3.85, 1.9, 0], [3.5, 3.1, 0], [2.6, 3.75, 0], [1.3, 3.7, 0], [0.4, 3, 0], [0.12, 2, 0]], '#a58c66');
	pen.face([[0.6, 1.3, 0], [1.4, 0.65, 0], [2.4, 0.5, 0], [3.2, 1, 0], [3.5, 1.9, 0], [3.2, 2.9, 0], [2.5, 3.4, 0], [1.4, 3.35, 0], [0.7, 2.8, 0], [0.45, 2, 0]], '#8a7353');
	type Rim = [x: number, y: number][];
	const back: Rim = [[0.75, 2.55], [1, 1.9], [1.55, 1.75], [1.75, 1.15], [2.3, 1.2], [2.6, 0.75], [3.1, 1.05]];
	const front: Rim = [[3.25, 1.55], [2.75, 1.85], [2.85, 2.35], [2.2, 2.55], [2, 3.1], [1.45, 2.8], [1.1, 3]];
	const flat = (rim: Rim, z = 0) => rim.map(([x, y]): [number, number, number] => [x, y, z]);
	pen.face(flat([...back, ...front]), '#17121b');
	// The far side of the hole, as far down as there's light.
	for (let i = 0; i < back.length - 1; i++) {
		const [[x1, y1], [x2, y2]] = [back[i], back[i + 1]];
		pen.face([[x1, y1, 0], [x2, y2, 0], [x2 + 0.12, y2 + 0.12, -0.34], [x1 + 0.12, y1 + 0.12, -0.34]], i % 2 ? '#5b4836' : '#6d5742');
	}
	pen.line(flat(back), '#c9b083', 2);
	pen.line(flat(front), '#6b573e', 2.5);
	for (const [x, y, r] of [[0.6, 1.5, 0.2], [2, 0.6, 0.16], [3.5, 1.3, 0.22], [3.25, 2.7, 0.18], [2.5, 3.25, 0.24], [0.8, 3.1, 0.15]] as const) boulder(pen, x, y, r, '#9c927f');
}

/** Something in the ground that shows, as big as its seam. */
export function drawSeam(pen: Pen, seam: SeamId) {
	if (seam === 'crack') return drawCrack(pen);
	const [earth, lump, glint] = LUMPS[seam];
	pen.face([[0.2, 0.42, 0], [0.95, 0.1, 0], [1.72, 0.26, 0], [1.92, 1, 0], [1.6, 1.74, 0], [0.86, 1.9, 0], [0.18, 1.52, 0], [0.06, 0.9, 0]], shade(earth, 0.18));
	pen.face([[0.38, 0.56, 0], [1, 0.3, 0], [1.56, 0.42, 0], [1.72, 1.04, 0], [1.42, 1.56, 0], [0.84, 1.68, 0], [0.36, 1.36, 0], [0.26, 0.92, 0]], earth);
	for (const [x, y, r] of [[0.72, 0.62, 0.2], [1.3, 0.56, 0.24], [0.46, 1.08, 0.17], [1.02, 1.02, 0.29], [1.56, 1.06, 0.18], [0.72, 1.46, 0.21], [1.26, 1.46, 0.2]] as const) boulder(pen, x, y, r, lump);
	for (const [x, y, z] of [[1.28, 0.5, 0.3], [0.98, 0.98, 0.37], [0.7, 0.58, 0.25], [1.24, 1.42, 0.25], [0.68, 1.42, 0.26]] as const) pen.disc(x, y, z, 0.05, glint);
}

/** A rough stone: six uneven sides leaning in to a smaller, tilted top. */
export function boulder(pen: Pen, x: number, y: number, r: number, color: string) {
	const ring = (radius: number, z: number, uneven: number) =>
		[0.2, 1.3, 2.2, 3.4, 4.3, 5.5].map((a, i): [number, number, number] => {
			const own = radius * (1 + (i % 2 ? uneven : -uneven));
			return [x + Math.cos(a) * own, y + Math.sin(a) * own, z + (i % 3) * uneven * r];
		});
	const low = ring(r, 0, 0.1).map(([a, b]): [number, number, number] => [a, b, 0]);
	const high = ring(r * 0.62, r * 1.25, 0.16);
	// Only the sides facing us, each lit by how far it's turned to the left.
	for (const [i, tone] of [[5, -0.3], [0, -0.26], [1, 0], [2, 0.12]] as const) {
		const j = (i + 1) % 6;
		pen.face([low[i], low[j], high[j], high[i]], shade(color, tone));
	}
	pen.face(high, shade(color, 0.3));
}

export function drawTree(pen: Pen, x: number, y: number, variant: number, size = 1, shadow = true) {
	if (shadow) pen.roundShadow(x + 0.06, y - 0.02, 0.42 * size);
	if (variant === 1) {
		pen.drum(x, y, 0, 0.09, 0.3, '#7a4e2c');
		for (let i = 0; i < 3; i++) pen.cone(x, y, (0.26 + i * 0.42) * size, (0.46 - i * 0.1) * size, 0.78 * size, shade('#3f8a5a', i * 0.07));
		return;
	}
	const leaf = variant === 2 ? '#8fae3e' : '#5a9e48';
	pen.drum(x, y, 0, 0.09 * size, 0.62 * size, '#80562f');
	for (const [dx, dy, z, r, by] of [[0.16, -0.16, 0.92, 0.36, -0.14], [-0.16, 0.16, 0.86, 0.38, -0.04], [0.08, 0.08, 0.82, 0.32, -0.08], [0, 0, 1.2, 0.4, 0.06]]) {
		pen.ball(x + dx * size, y + dy * size, z * size, r * size, shade(leaf, by), 0.92);
	}
	if (variant === 2) for (const [dx, dy, z] of [[-0.2, 0.2, 1], [0.15, 0.05, 0.92], [0, 0.1, 1.3], [-0.05, 0.25, 0.72]]) pen.ball(x + dx, y + dy, z, 0.06, '#d8392f');
}
