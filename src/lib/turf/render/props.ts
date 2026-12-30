import type { BiomeId } from '../biomes.ts';
import type { SeamId } from '../land.ts';
import type { Prop } from '../types.ts';
import { shade, type Pen } from './iso.ts';

/** Height in tiles of a prop's picture. */
export const PROP_TALL = 2.4;

/** `biome` is the kind of country it's in: a tree in the desert is something else. */
export function drawProp(pen: Pen, { type, variant }: Pick<Prop, 'type' | 'variant'>, biome?: BiomeId) {
	if (type === 'tree') return drawTree(pen, 0.5, 0.5, variant, 1, true, biome);
	if (type === 'rock') {
		const s = [1, 0.82, 1.1][variant] ?? 1;
		const tone = biome === 'desert' ? '#bf9068' : '#9aa1ae';
		pen.roundShadow(0.54, 0.5, 0.36 * s);
		if (variant !== 1) boulder(pen, 0.24, 0.34, 0.2, shade(tone, 0.05));
		boulder(pen, 0.5, 0.48, 0.34 * s, tone);
		if (biome === 'snow') pen.disc(0.52, 0.48, 0.47 * s, 0.19 * s, '#ffffff');
		if (variant !== 0) boulder(pen, 0.72, 0.78, 0.17, shade(tone, -0.08));
		return;
	}
	if (type === 'rubble') {
		pen.roundShadow(0.54, 0.5, 0.36);
		const turn = variant * 0.12;
		boulder(pen, 0.3, 0.3 + turn, 0.17, '#7d6c70');
		boulder(pen, 0.62, 0.36, 0.2, '#8d7a79');
		boulder(pen, 0.4 + turn, 0.6, 0.21, '#96837f');
		if (variant) boulder(pen, 0.76, 0.72 - turn, 0.13, '#85736f');
		return;
	}
	pen.disc(0.5, 0.5, 0, 0.42, 'rgba(150, 226, 248, .22)');
	for (const [x, y, h, lean] of [[0.36, 0.36, 0.5, -0.12], [0.62, 0.34, 0.72, 0.1], [0.5, 0.52, 0.98, -0.02], [0.3, 0.64, 0.4, -0.14], [0.7, 0.66, 0.5, 0.14]]) spike(pen, x, y, h * (1 - variant * 0.08), lean);
}

/** One long gem, growing out of the ground at a slant. */
function spike(pen: Pen, x: number, y: number, h: number, lean: number) {
	const r = 0.1;
	const low: [number, number, number][] = [[x - r, y + r, 0], [x + r, y + r, 0], [x + r, y - r, 0]];
	const high = low.map(([a, b]): [number, number, number] => [a + lean, b - lean, h * 0.75]);
	const tip: [number, number, number] = [x + lean * 1.2, y - lean * 1.2, h];
	pen.face([low[0], low[1], high[1], high[0]], '#7fd3ec');
	pen.face([low[1], low[2], high[2], high[1]], '#3f93b8');
	pen.face([high[0], high[1], tip], '#e6fbff');
	pen.face([high[1], high[2], tip], '#5cb6d6');
}

/** What shows of it through the ground. */
const LUMPS: Record<Exclude<SeamId, 'crack' | 'spring'>, [earth: string, lump: string, glint: string]> = {
	coal: ['#5d584f', '#34333d', '#7d8294'],
	clay: ['#a86c49', '#b7774f', '#dba57c'],
	iron: ['#a8805f', '#a8512f', '#e39a70'],
	sand: ['#d9bd7e', '#e3c98c', '#fff6d8'],
	copper: ['#8f8264', '#bd6d38', '#6fc4a8'],
	diamond: ['#4c4450', '#6b6f86', '#c9f6ff']
};

/** Water that comes up by itself, 2 × 2 tiles. */
function drawSpring(pen: Pen) {
	pen.disc(1, 1, 0, 0.92, '#b9ab86');
	pen.disc(1, 1, 0, 0.76, '#8fc9d6');
	pen.disc(1, 1, 0, 0.62, '#5fa8cf');
	pen.disc(1.04, 1.04, 0, 0.34, '#4389b5');
	for (const r of [0.24, 0.46]) for (const a of [0.4, 2.4, 4.4]) pen.line([0, 0.3, 0.6].map((d): [number, number, number] => [1 + Math.cos(a + d) * r, 1 + Math.sin(a + d) * r, 0]), 'rgba(255, 255, 255, .6)', 1.4);
	for (const [x, y, r] of [[0.3, 0.7, 0.16], [0.62, 0.28, 0.19], [1.2, 0.2, 0.14], [1.76, 0.92, 0.18], [1.5, 1.6, 0.17], [0.42, 1.44, 0.2]] as const) boulder(pen, x, y, r, '#98a0a8');
}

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
	if (seam === 'spring') return drawSpring(pen);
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

/** Different everywhere: 0 is round, 1 pointed and 2 has apples, but in the snow they're all pointed and white, and in the desert it's a palm or a cactus. */
export function drawTree(pen: Pen, x: number, y: number, variant: number, size = 1, shadow = true, biome?: BiomeId) {
	if (biome === 'desert') return variant === 1 ? drawPalm(pen, x, y, size, shadow) : drawCactus(pen, x, y, size, shadow);
	if (shadow) pen.roundShadow(x + 0.06, y - 0.02, 0.42 * size);
	if (variant === 1 || biome === 'snow') {
		const [color, white] = biome === 'snow' ? ['#4a7f70', true] : ['#3f8a5a', false];
		pen.drum(x, y, 0, 0.09, 0.3, '#7a4e2c');
		for (let i = 0; i < 3; i++) {
			const [z, r] = [(0.26 + i * 0.42) * size, (0.46 - i * 0.1) * size];
			pen.cone(x, y, z, r, 0.78 * size, shade(color, i * 0.07));
			if (white) pen.cone(x, y, z + 0.34 * size, r * 0.57, 0.46 * size, '#f2f7fb');
		}
		return;
	}
	const leaf = variant === 2 ? '#8fae3e' : '#5a9e48';
	pen.drum(x, y, 0, 0.09 * size, 0.62 * size, '#80562f');
	for (const [dx, dy, z, r, by] of [[0.16, -0.16, 0.92, 0.36, -0.14], [-0.16, 0.16, 0.86, 0.38, -0.04], [0.08, 0.08, 0.82, 0.32, -0.08], [0, 0, 1.2, 0.4, 0.06]]) {
		pen.ball(x + dx * size, y + dy * size, z * size, r * size, shade(leaf, by), 0.92);
	}
	if (variant === 2) for (const [dx, dy, z] of [[-0.2, 0.2, 1], [0.15, 0.05, 0.92], [0, 0.1, 1.3], [-0.05, 0.25, 0.72]]) pen.ball(x + dx, y + dy, z, 0.06, '#d8392f');
}

function drawPalm(pen: Pen, x: number, y: number, size: number, shadow: boolean) {
	if (shadow) pen.roundShadow(x + 0.1, y - 0.04, 0.34 * size);
	const top: [number, number, number] = [x + 0.16 * size, y - 0.16 * size, 1.4 * size];
	pen.line([[x, y, 0], [x + 0.05 * size, y - 0.05 * size, 0.7 * size], top], '#8a6239', 6 * size);
	pen.line([[x - 0.01, y, 0.1], [x + 0.04 * size, y - 0.05 * size, 0.7 * size]], '#b08655', 2 * size);
	for (const [i, a] of [3.9, 5.1, 2.8, 0.2, 1.8, 1].entries()) {
		const [dx, dy] = [Math.cos(a) * 0.62 * size, Math.sin(a) * 0.62 * size];
		const leaf = shade('#5c9a45', i * 0.05 - 0.14);
		pen.line([top, [top[0] + dx * 0.55, top[1] + dy * 0.55, top[2] + 0.2 * size], [top[0] + dx, top[1] + dy, top[2] - 0.14 * size]], leaf, 6 * size);
	}
	for (const [dx, dy] of [[-0.05, 0.07], [0.07, 0.02]]) pen.ball(top[0] + dx, top[1] + dy, top[2] - 0.08, 0.07 * size, '#7a4e2c');
}

function drawCactus(pen: Pen, x: number, y: number, size: number, shadow: boolean) {
	if (shadow) pen.roundShadow(x + 0.05, y, 0.24 * size);
	const color = '#5f9a5a';
	const arm = (dx: number, low: number, high: number) => {
		pen.line([[x, y, low], [x + dx, y - dx, low], [x + dx, y - dx, high]].map(([a, b, c]): [number, number, number] => [a, b, c * size]), shade(color, dx > 0 ? -0.2 : 0.02), 6.5 * size);
	};
	arm(0.2 * size, 0.5, 0.86);
	pen.line([[x, y, 0], [x, y, 1.12 * size]], color, 10 * size);
	pen.line([[x - 0.04, y + 0.04, 0.1], [x - 0.04, y + 0.04, 1.08 * size]], shade(color, 0.28), 2.4 * size);
	arm(-0.2 * size, 0.36, 0.72);
	pen.ball(x, y, 1.18 * size, 0.06 * size, '#e98aa8');
}
