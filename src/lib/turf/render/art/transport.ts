import type { transport } from '../../buildings/transport.ts';
import { shade, type Pen } from '../iso.ts';
import { archY, bricks, chimney, courses, CREAM, crates, DARK_WOOD, doorY, GLASS, log, planks, smoke, STONE, steelWheel, windowX, windowY, WOOD } from '../parts.ts';
import type { Art, ArtFor } from './art.ts';

type Spot = [x: number, y: number, z: number];

/** A strip through a tile, rounded at its ends and straight through to the next piece. */
function strip(pen: Pen, links: number, layers: [color: string, half: number][]) {
	for (const [color, r] of layers) {
		pen.disc(0.5, 0.5, 0, r * 0.98, color);
		if (links & 1) pen.flat(0.5, 0.5 - r, 0.51, r * 2, color);
		if (links & 2) pen.flat(0.5 - r, 0.5, r * 2, 0.51, color);
		if (links & 4) pen.flat(-0.01, 0.5 - r, 0.51, r * 2, color);
		if (links & 8) pen.flat(0.5 - r, -0.01, r * 2, 0.51, color);
	}
}

/** Where the arms of a tile lead, by the bit of `links` they have. */
const ARMS: [bit: number, dx: number, dy: number][] = [[1, 1, 0], [2, 0, 1], [4, -1, 0], [8, 0, -1]];

/** Sleepers and two rails: round the corner if there's just one, straight across everywhere else. */
function rails(pen: Pen, links: number) {
	const arms = ARMS.filter(([bit]) => links & bit);
	const wide = 0.15;
	const track = (points: (side: number) => Spot[], ties: [Spot, Spot][]) => {
		for (const [a, b] of ties) pen.line([a, b], '#6b4a30', 3.6, 'butt');
		for (const s of [-wide, wide]) {
			pen.line(points(s).map(([x, y, z]): Spot => [x, y, z + 0.02]), '#4b5163', 2.6, 'butt');
			pen.line(points(s).map(([x, y, z]): Spot => [x, y, z + 0.05]), '#c3d0e0', 1.1, 'butt');
		}
	};
	if (arms.length === 2 && arms[0][1] * arms[1][1] + arms[0][2] * arms[1][2] === 0) {
		const [cx, cy] = [0.5 + (arms[0][1] + arms[1][1]) * 0.5, 0.5 + (arms[0][2] + arms[1][2]) * 0.5];
		const from = Math.atan2(0.5 - cy, 0.5 - cx);
		const at = (t: number, r: number): Spot => [cx + Math.cos(from + (t - 0.5) * (Math.PI / 2)) * r, cy + Math.sin(from + (t - 0.5) * (Math.PI / 2)) * r, 0.01];
		track((s) => Array.from({ length: 9 }, (_, i) => at(i / 8, 0.5 + s)), [0.12, 0.37, 0.63, 0.88].map((t): [Spot, Spot] => [at(t, 0.24), at(t, 0.76)]));
		return;
	}
	const along = (dx: number, dy: number, from: number, to: number) => track(
		(s) => [from, to].map((t): Spot => [0.5 + dx * t - dy * s, 0.5 + dy * t + dx * s, 0.01]),
		[-0.375, -0.125, 0.125, 0.375].filter((t) => t > from && t < to).map((t): [Spot, Spot] => [[0.5 + dx * t - dy * 0.26, 0.5 + dy * t + dx * 0.26, 0.01], [0.5 + dx * t + dy * 0.26, 0.5 + dy * t - dx * 0.26, 0.01]])
	);
	if (!links) along(1, 0, -0.5, 0.5);
	if (links & 5) along(1, 0, links & 4 ? -0.51 : -0.2, links & 1 ? 0.51 : 0.2);
	if (links & 10) along(0, 1, links & 8 ? -0.51 : -0.2, links & 2 ? 0.51 : 0.2);
}

/** Two posts with a door between them, in line with the fence it's part of. */
const gate = (post: string, door: string, tall: number, bars: boolean): Art => ({
	tall: tall + 0.4,
	draw(pen, { links }) {
		const alongX = !!(links & 5) || !(links & 10);
		const at = (t: number, off: number, z: number): Spot => (alongX ? [t, 0.5 + off, z] : [0.5 + off, t, z]);
		pen.flat(0.06, 0.06, 0.88, 0.88, 'rgba(120, 100, 72, .28)');
		const pole = (t: number) => {
			const [x, y] = at(t, 0, 0);
			pen.box(x - 0.09, y - 0.09, 0, 0.18, 0.18, tall, post);
			pen.pyramid(x - 0.11, y - 0.11, tall, 0.22, 0.22, 0.14, shade(post, 0.2));
		};
		const wing = (t: number, to: number) => {
			const [a, b] = [at(t, 0, 0), at(to, 0.32, 0)];
			const corner = (p: Spot, z: number): Spot => [p[0], p[1], z];
			if (!bars) pen.face([corner(a, 0.06), corner(b, 0.06), corner(b, tall * 0.82), corner(a, tall * 0.82)], shade(door, alongX ? 0 : -0.2));
			for (let i = 0; i <= 3; i++) {
				const [x, y] = [a[0] + ((b[0] - a[0]) * i) / 3, a[1] + ((b[1] - a[1]) * i) / 3];
				pen.line([[x, y, 0.06], [x, y, tall * 0.82]], shade(door, bars ? 0.1 : -0.25), bars ? 2.4 : 1.2, 'butt');
			}
			for (const z of [0.18, tall * 0.7]) pen.line([corner(a, z), corner(b, z)], shade(door, bars ? 0.3 : -0.35), 2.4, 'butt');
		};
		// The far post first, and both doors open towards us.
		pole(alongX ? 0.09 : 0.09);
		wing(0.16, 0.3);
		wing(0.84, 0.7);
		pole(0.91);
		pen.line([at(0.09, 0, tall), at(0.91, 0, tall)], shade(post, 0.1), 4, 'butt');
	}
});

/** A roof on posts along a platform. */
const canopy = (pen: Pen, x: number, y: number, w: number, d: number, z: number, color: string) => {
	for (let i = 0; i <= 3; i++) pen.line([[x + 0.08 + ((w - 0.16) * i) / 3, y + d - 0.1, 0.16], [x + 0.08 + ((w - 0.16) * i) / 3, y + d - 0.1, z]], '#2f5d50', 3, 'butt');
	pen.box(x, y, z, w, d, 0.08, color);
	const count = Math.round(w / 0.17);
	for (let i = 0; i < count; i++) pen.face([[x + (w * i) / count, y + d + 0.005, z], [x + (w * (i + 1)) / count, y + d + 0.005, z], [x + (w * (i + 0.5)) / count, y + d + 0.005, z - 0.12]], CREAM);
};

const clock = (pen: Pen, x: number, y: number, z: number, size = 1) => pen.at(x, y, z, () => {
	const { ctx } = pen;
	ctx.scale(size, size);
	ctx.fillStyle = '#fbf6e9';
	ctx.beginPath();
	ctx.ellipse(0, 0, 5.4, 6.6, 0.35, 0, Math.PI * 2);
	ctx.fill();
	ctx.strokeStyle = '#3d4252';
	ctx.lineWidth = 1.3;
	ctx.stroke();
	ctx.beginPath();
	ctx.moveTo(0.5, -4);
	ctx.lineTo(0, 0);
	ctx.lineTo(2.6, 2);
	ctx.stroke();
});

export const transportArt: ArtFor<typeof transport> = {
	path: [
		{
			tall: 0.1,
			draw(pen, { links }) {
				strip(pen, links, [['#a8875c', 0.32], ['#c4a273', 0.25]]);
				for (const [x, y, color] of [[0.42, 0.44, '#a8875c'], [0.6, 0.4, '#d8bb8d'], [0.48, 0.62, '#d8bb8d'], [0.62, 0.58, '#b08f62']] as const) pen.disc(x, y, 0, 0.028, color);
			}
		},
		{
			tall: 0.1,
			draw(pen, { links }) {
				strip(pen, links, [['#83796a', 0.46], ['#aba394', 0.4]]);
				// Cobbles.
				for (let row = 0; row < 5; row++) for (let i = 0; i < 5; i++) {
					const [x, y] = [0.12 + i * 0.19 + (row % 2) * 0.05, 0.12 + row * 0.19];
					const inside = Math.abs(x - 0.5) < 0.37 && Math.abs(y - 0.5) < 0.37;
					const arm = (links & 1 && x > 0.5) || (links & 4 && x < 0.5) ? Math.abs(y - 0.5) < 0.37 : (links & 2 && y > 0.5) || (links & 8 && y < 0.5) ? Math.abs(x - 0.5) < 0.37 : false;
					if (inside || arm) pen.disc(x, y, 0, 0.072, ['#bdb5a6', '#a0988a', '#b3ab9b'][(i * 2 + row) % 3]);
				}
			}
		},
		{
			tall: 0.12,
			draw(pen, { links }) {
				strip(pen, links || 5, [['#8d8578', 0.36], ['#9f978a', 0.3]]);
				rails(pen, links);
			}
		}
	],
	gate: [gate('#7a5230', '#a8733f', 0.86, false), gate('#4b5163', '#5d6a80', 1.05, true)],
	storage: [
		{
			tall: 1.1,
			draw(pen) {
				const crate = (x: number, y: number, z: number, s: number, color: string) => {
					pen.box(x, y, z, s, s, s, color);
					planks(pen, x, y, z, s, s, s, color, true, s / 3);
					pen.line([[x, y + s, z], [x + s, y + s, z + s]], shade(color, -0.24), 2, 'butt');
				};
				pen.flat(0.12, 0.12, 1.76, 1.76, '#c4ad7c');
				pen.shadow(0.3, 0.3, 1.3, 1.2, 0.7);
				crate(0.3, 0.3, 0, 0.62, '#b98650');
				crate(1.02, 0.34, 0, 0.56, '#a8733f');
				crate(0.46, 0.36, 0.62, 0.42, '#c99a5e');
				crate(0.34, 1.06, 0, 0.52, '#a8733f');
				pen.drum(1.3, 1.36, 0, 0.24, 0.5, '#8f5d34', 0.22);
				pen.line([[1.09, 1.45, 0.14], [1.3, 1.6, 0.14], [1.5, 1.42, 0.14]], '#5d6474', 1.8);
			}
		},
		{
			tall: 2,
			draw(pen) {
				const wall = '#b98a58';
				pen.shadow(0.3, 0.3, 1.4, 1.3, 1.5);
				for (const [x, y] of [[0.36, 0.36], [1.5, 0.36], [0.36, 1.42], [1.5, 1.42]]) {
					pen.drum(x + 0.06, y + 0.06, 0, 0.09, 0.32, DARK_WOOD, 0.07);
					// Nothing with claws gets past these.
					pen.drum(x + 0.06, y + 0.06, 0.32, 0.17, 0.06, STONE);
				}
				pen.box(0.26, 0.26, 0.38, 1.5, 1.4, 0.08, DARK_WOOD);
				pen.box(0.34, 0.34, 0.46, 1.34, 1.24, 0.66, wall);
				planks(pen, 0.34, 0.34, 0.46, 1.34, 1.24, 0.66, wall, true, 0.16);
				pen.wallY(1.59, 0.8, 1.2, 0.46, 0.98, shade(wall, -0.35));
				pen.line([[1, 1.6, 0.46], [1, 1.6, 0.98]], '#e6c18a', 1.6, 'butt');
				pen.gable(0.34, 0.34, 1.12, 1.34, 1.24, 0.58, 'y', '#9c5b46', wall, 0.14);
				for (const x of [0.86, 1.14]) pen.line([[x, 1.92, 0], [x, 1.6, 0.46]], '#d9ad70', 3);
				for (const t of [0.25, 0.5, 0.75]) pen.line([[0.86, 1.92 - 0.32 * t, 0.46 * t], [1.14, 1.92 - 0.32 * t, 0.46 * t]], '#d9ad70', 2.4);
			}
		},
		{
			tall: 2.1,
			draw(pen) {
				const [red, h] = ['#b5473a', 0.86];
				pen.shadow(0.15, 0.15, 1.7, 1.6, h + 0.6);
				pen.box(0.18, 0.15, 0, 1.64, 1.6, h, red);
				pen.wallY(1.76, 0.56, 1.44, 0, 0.68, '#fbf1df');
				pen.wallY(1.77, 0.62, 1.38, 0, 0.62, shade(red, -0.22));
				pen.line([[0.62, 1.78, 0], [1, 1.78, 0.62], [1.38, 1.78, 0]], '#fbf1df', 1.8);
				pen.line([[1, 1.78, 0], [1, 1.78, 0.62]], '#fbf1df', 1.8);
				for (const y of [0.4, 1]) pen.wallX(1.83, y, y + 0.36, 0.34, 0.62, '#e8dac6');
				pen.gable(0.18, 0.15, h, 1.64, 1.6, 0.86, 'y', '#6c6f7d', red, 0.12);
				pen.wallY(1.77, 0.86, 1.14, h + 0.18, h + 0.44, '#fbf1df');
				pen.wallY(1.78, 0.9, 1.1, h + 0.2, h + 0.4, '#e6bf5a');
				pen.drum(0.3, 1.88, 0, 0.13, 0.24, '#e6c25f');
			}
		},
		{
			tall: 2.4,
			draw(pen) {
				const [brick, slate] = ['#a95a46', '#5f6b80'];
				pen.shadow(0.08, 0.08, 1.84, 1.7, 1.8);
				pen.box(0.06, 0.06, 0, 1.88, 1.8, 0.14, '#b9bdc4');
				pen.box(0.12, 0.12, 0.14, 1.76, 1.66, 1.22, brick);
				for (let z = 0.28; z < 1.3; z += 0.14) pen.line([[0.12, 1.78, z], [1.88, 1.78, z], [1.88, 0.12, z]], shade(brick, -0.17), 0.8, 'butt');
				// Two loading doors, one above the other, with a beam to hoist things up.
				for (const [z, h] of [[0.14, 0.6], [0.9, 0.4]]) {
					pen.wallY(1.785, 0.7, 1.3, z, z + h + 0.05, '#e3d3b4');
					pen.wallY(1.79, 0.75, 1.25, z, z + h, '#4d6b57');
					pen.line([[1, 1.8, z], [1, 1.8, z + h]], '#334a3b', 1.6, 'butt');
				}
				for (const x of [0.28, 1.46]) for (const z of [0.36, 0.92]) windowY(pen, 1.78, x, z, 0.24, 0.26);
				for (const y of [0.36, 0.86, 1.34]) for (const z of [0.36, 0.92]) windowX(pen, 1.88, y, z, 0.24, 0.26);
				pen.gable(0.12, 0.12, 1.36, 1.76, 1.66, 0.62, 'y', slate, brick, 0.1);
				pen.line([[1, 1.72, 1.66], [1, 2.02, 1.66]], '#3d4252', 4, 'butt');
				pen.line([[1, 1.98, 1.64], [1, 1.98, 0.72]], '#4d4438', 1.3);
				pen.box(0.89, 1.88, 0.5, 0.22, 0.2, 0.2, WOOD);
			},
			yard: {
				x: 0.3,
				y: 0.3,
				back(pen) {
					pen.flat(0.04, 0.04, 2.92, 2.92, '#b0aca3');
					for (let i = 0.52; i < 2.9; i += 0.48) {
						pen.line([[i, 0.06, 0], [i, 2.94, 0]], '#9d998f', 1, 'butt');
						pen.line([[0.06, i, 0], [2.94, i, 0]], '#9d998f', 1, 'butt');
					}
				},
				front(pen) {
					crates(pen, 2.34, 0.4, 3);
					crates(pen, 2.4, 1.3, 2);
					for (const [x, y] of [[0.3, 2.5], [0.56, 2.62], [0.36, 2.78]]) {
						pen.drum(x, y, 0, 0.12, 0.3, WOOD);
						pen.line([[x - 0.1, y + 0.08, 0.15], [x + 0.1, y + 0.1, 0.15]], DARK_WOOD, 1.4);
					}
					// A cart that's being loaded.
					for (const y of [2.46, 2.8]) steelWheel(pen, 1.36, y, 0.15, 0.15);
					pen.box(1.14, 2.42, 0.16, 0.92, 0.42, 0.08, WOOD);
					pen.box(1.24, 2.5, 0.24, 0.3, 0.26, 0.26, '#c99a5e');
					pen.box(1.6, 2.48, 0.24, 0.34, 0.3, 0.2, '#b98a4e');
					steelWheel(pen, 1.88, 2.86, 0.15, 0.15);
					pen.line([[2.06, 2.62, 0.2], [2.5, 2.62, 0.08]], DARK_WOOD, 3);
				}
			}
		},
		{
			tall: 2.9,
			draw(pen) {
				const [wall, roof] = ['#a9553f', '#5f6b80'];
				pen.flat(0.04, 0.04, 2.92, 2.92, '#b9bdc4');
				pen.shadow(0.14, 0.14, 2.7, 1.9, 2);
				// Three floors of brick, with a loading dock all along the front.
				bricks(pen, 0.14, 0.14, 0, 2.72, 1.9, 1.94, wall);
				pen.box(0.14, 2.04, 0, 2.72, 0.42, 0.26, '#8d95a3');
				for (const [i, x] of [0.3, 0.98, 1.66, 2.34].entries()) {
					pen.wallY(2.05, x, x + 0.4, 0.26, 0.84, i % 2 ? '#3b3230' : '#4f7f6a');
					if (!(i % 2)) for (const z of [0.4, 0.54, 0.68]) pen.line([[x, 2.055, z], [x + 0.4, 2.055, z]], '#3c6152', 1.2, 'butt');
				}
				for (const z of [1.02, 1.5]) for (const x of [0.3, 0.76, 1.22, 1.68, 2.14, 2.6]) windowY(pen, 2.04, x - 0.06, z, 0.2, 0.26);
				for (const z of [0.44, 1.02, 1.5]) for (const y of [0.34, 0.9, 1.46]) windowX(pen, 2.86, y, z, 0.24, 0.26);
				pen.box(0.08, 0.08, 1.94, 2.84, 2.02, 0.12, CREAM);
				pen.flat(0.18, 0.18, 2.64, 1.82, roof, 2.065);
				for (const x of [0.5, 1.4]) {
					pen.box(x, 0.6, 2.06, 0.62, 0.86, 0.2, shade(roof, -0.1));
					pen.flat(x + 0.07, 0.67, 0.48, 0.72, '#c6eef0', 2.265);
				}
				// A water tank on the roof.
				for (const [x, y] of [[2.3, 0.5], [2.62, 0.5], [2.3, 0.82], [2.62, 0.82]]) pen.line([[x, y, 2.06], [x, y, 2.3]], DARK_WOOD, 2.6, 'butt');
				pen.drum(2.46, 0.66, 2.3, 0.24, 0.34, WOOD);
				pen.cone(2.46, 0.66, 2.64, 0.27, 0.18, '#5d677d');
				crates(pen, 0.2, 2.5, 3);
				pen.box(1.06, 2.56, 0, 0.36, 0.3, 0.26, '#c99a5e');
				for (const x of [1.72, 2]) pen.drum(x, 2.7, 0, 0.13, 0.3, '#8f5d34');
				for (let i = 0; i < 4; i++) pen.box(2.3, 2.52, i * 0.09, 0.48, 0.34, 0.085, i % 2 ? '#a9b8cc' : '#8fa0b8');
			},
			animate(pen, { time, working }) {
				// A hoist under a beam that sticks out over the dock.
				const down = working ? 0.5 + 0.4 * Math.sin(time * 0.7) : 0.3;
				pen.line([[1.5, 1.9, 1.96], [1.5, 2.34, 1.96]], '#3d4252', 4, 'butt');
				pen.line([[1.5, 2.3, 1.94], [1.5, 2.3, 1.94 - down]], '#3d4252', 1.2);
				pen.box(1.4, 2.2, 1.94 - down - 0.2, 0.2, 0.2, 0.2, '#c99a5e');
			}
		}
	],
	station: [
		{
			tall: 2.6,
			draw(pen) {
				const [wall, roof] = ['#b5614a', '#4d6f78'];
				pen.flat(0.04, 0.04, 2.92, 2.92, '#a9a49a');
				pen.box(0.08, 0.08, 0, 2.84, 2.84, 0.14, '#c3c0b8');
				pen.line([[0.12, 2.86, 0.145], [2.86, 2.86, 0.145], [2.86, 0.12, 0.145]], '#f4bf3a', 2.4, 'butt');
				pen.shadow(0.3, 0.3, 2, 1.1, 1.3);
				bricks(pen, 0.3, 0.26, 0.14, 2.3, 1.16, 1, wall);
				for (const x of [0.46, 1.72, 2.14]) archY(pen, 1.43, x, 0.36, 0.26, 0.54);
				for (const y of [0.44, 0.92]) windowX(pen, 2.6, y, 0.42, 0.26, 0.42);
				pen.gable(0.3, 0.26, 1.14, 2.3, 1.16, 0.5, 'x', roof, wall, 0.12);
				// The entrance, with a clock over it.
				bricks(pen, 1.02, 1.1, 0.14, 0.6, 0.42, 1.3, shade(wall, 0.06));
				pen.gable(1.02, 1.1, 1.44, 0.6, 0.42, 0.34, 'y', roof, wall, 0.08);
				archY(pen, 1.525, 1.16, 0.14, 0.32, 0.66, '#3b3230');
				clock(pen, 1.32, 1.53, 1.24);
				canopy(pen, 0.2, 1.86, 2.5, 0.62, 0.96, '#7b8aa0');
				pen.box(2.14, 2.52, 0.14, 0.46, 0.14, 0.12, WOOD);
				crates(pen, 0.24, 2.3, 2);
			},
			animate(pen, { time, working }) {
				// A signal that goes up when it's open.
				pen.line([[2.72, 2.72, 0.14], [2.72, 2.72, 1.7]], '#e8e2d2', 3.4, 'butt');
				const up = working ? 0.12 + Math.sin(time * 0.5) * 0.03 : -0.16;
				pen.line([[2.72, 2.72, 1.6], [2.38, 2.72, 1.6 + up]], '#d8392f', 6, 'butt');
				pen.ball(2.72, 2.72, 1.44, 0.06, working ? '#7ccf6a' : '#e5604d');
			}
		},
		{
			tall: 3.9,
			draw(pen) {
				const [wall, trim, roof] = ['#a9543f', '#f3e6cc', '#4d6f78'];
				pen.flat(0.04, 0.04, 2.92, 2.92, '#a9a49a');
				pen.box(0.06, 0.06, 0, 2.88, 2.88, 0.14, '#c9c6be');
				pen.line([[0.1, 2.9, 0.145], [2.9, 2.9, 0.145], [2.9, 0.1, 0.145]], '#f4bf3a', 2.4, 'butt');
				pen.shadow(0.2, 0.2, 2.5, 1.6, 2);
				// A hall of glass and iron, with a brick front.
				bricks(pen, 0.2, 0.2, 0.14, 2.56, 0.96, 1.3, wall);
				pen.box(0.16, 0.16, 1.44, 2.64, 1.04, 0.08, trim);
				for (const x of [0.3, 0.7, 1.8, 2.2]) archY(pen, 1.17, x, 0.4, 0.28, 0.82);
				pen.gable(0.2, 0.2, 1.52, 2.56, 0.96, 0.44, 'x', roof, wall, 0.08);
				bricks(pen, 1.12, 0.84, 0.14, 0.62, 0.5, 2.2, wall);
				pen.box(1.08, 0.8, 2.34, 0.7, 0.58, 0.08, trim);
				pen.pyramid(1.04, 0.76, 2.42, 0.78, 0.66, 0.86, roof);
				clock(pen, 1.43, 1.35, 2.04, 1.25);
				archY(pen, 1.345, 1.26, 0.14, 0.34, 0.86, '#3b3230');
				// Half a barrel of glass over the platform.
				const arch = (x: number): Spot[] => Array.from({ length: 9 }, (_, i) => {
					const a = (i / 8) * Math.PI;
					return [x, 2.06 + Math.cos(a) * 0.62, 0.86 + Math.sin(a) * 0.66];
				});
				const { ctx } = pen;
				ctx.save();
				ctx.globalAlpha *= 0.4;
				for (let i = 0; i < 8; i++) {
					const [a, b] = [arch(0.2), arch(2.76)];
					pen.face([a[i], a[i + 1], b[i + 1], b[i]], i < 4 ? '#c6eef0' : '#8fc0cc');
				}
				ctx.restore();
				for (const x of [0.2, 0.84, 1.48, 2.12, 2.76]) {
					pen.line(arch(x), '#3f5f68', x === 2.76 ? 3 : 2, 'butt');
					pen.line([[x, 2.68, 0.14], [x, 2.68, 0.86]], '#3f5f68', 3, 'butt');
				}
				pen.line([[0.2, 2.68, 0.86], [2.76, 2.68, 0.86]], '#3f5f68', 3, 'butt');
				crates(pen, 0.3, 2.2, 3);
				crates(pen, 0.72, 2.24, 2);
				pen.box(1.7, 2.3, 0.14, 0.5, 0.14, 0.12, WOOD);
			},
			animate(pen, { time, working }) {
				for (const [x, late] of [[2.82, 0], [0.14, 1.5]]) {
					pen.line([[x, 2.8, 0.14], [x, 2.8, 1.8]], '#e8e2d2', 3.4, 'butt');
					const up = working ? 0.12 + Math.sin(time * 0.5 + late) * 0.03 : -0.16;
					pen.line([[x, 2.8, 1.7], [x - 0.3, 2.8, 1.7 + up]], '#d8392f', 6, 'butt');
					pen.ball(x, 2.8, 1.54, 0.06, working ? '#7ccf6a' : '#e5604d');
				}
			}
		}
	],
	orestore: [
		{
			tall: 1.5,
			draw(pen) {
				pen.flat(0.04, 0.04, 1.92, 1.92, '#5b5154');
				pen.shadow(0.1, 0.1, 1.8, 1.8, 0.7);
				const steel = '#74839a';
				// Four bins with something else in each.
				const ores = [['#33323c', '#55566a'], ['#b0563a', '#dc8a62'], ['#c4763f', '#74cbb0'], ['#a9b8cc', '#d6e0ec']];
				for (const [i, [ore, light]] of ores.entries()) {
					const [x, y] = [0.12 + (i % 2) * 0.9, 0.12 + (i >> 1) * 0.9];
					pen.box(x, y, 0, 0.86, 0.86, 0.56, WOOD);
					planks(pen, x, y, 0, 0.86, 0.86, 0.56, WOOD, true, 0.18);
					pen.flat(x + 0.06, y + 0.06, 0.74, 0.74, '#2a2226', 0.565);
					if (i === 3) for (let n = 0; n < 6; n++) pen.box(x + 0.14 + (n % 3) * 0.2, y + 0.16, 0.56 + Math.floor(n / 3) * 0.12, 0.15, 0.54, 0.1, n % 2 ? ore : '#8fa0b8');
					else {
						for (const [dx, dy, z, r] of [[0.24, 0.24, 0.6, 0.18], [0.6, 0.26, 0.6, 0.18], [0.26, 0.6, 0.6, 0.18], [0.62, 0.62, 0.6, 0.17], [0.43, 0.42, 0.74, 0.21]]) pen.ball(x + dx, y + dy, z, r, ore, 0.8);
						for (const [dx, dy, z] of [[0.36, 0.42, 0.88], [0.6, 0.6, 0.72], [0.22, 0.58, 0.72]]) pen.ball(x + dx, y + dy, z, 0.045, light);
					}
					for (const t of [0, 0.86]) pen.line([[x + t, y + 0.86, 0], [x + t, y + 0.86, 0.6]], steel, 3.4, 'butt');
					pen.line([[x + 0.86, y, 0], [x + 0.86, y, 0.6]], shade(steel, -0.2), 3.4, 'butt');
				}
			}
		}
	]
};
