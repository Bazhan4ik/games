import type { mining } from '../../buildings/mining.ts';
import { shade, type Pen } from '../iso.ts';
import { boulder } from '../props.ts';
import { chimney, courses, crates, DARK_WOOD, doorY, GLASS, heap, pit, planks, smoke, STONE, steelWheel, windowX, windowY, WOOD } from '../parts.ts';
import type { Art, ArtFor } from './art.ts';

/** What the things that come out of the ground look like: the ore, what glints in it, and the earth around it. */
const COAL = { ore: '#33323c', glint: '#8f94a8', earth: '#5d584f' };
const IRON = { ore: '#b0563a', glint: '#f0a679', earth: '#a8805f' };
const COPPER = { ore: '#c4763f', glint: '#74cbb0', earth: '#8f8264' };
const CLAY = { ore: '#b7774f', glint: '#dba57c', earth: '#a86c49' };
const SAND = { ore: '#e3c98c', glint: '#f8ebc0', earth: '#d9bd7e' };
type Ore = typeof COAL;

/** A hole somebody is digging by hand: a ladder, a barrow and a heap. */
const dig = ({ ore, glint, earth }: Ore): Art => ({
	tall: 0.9,
	draw(pen) {
		pen.face([[0.14, 0.4, 0], [0.9, 0.08, 0], [1.76, 0.22, 0], [1.93, 1, 0], [1.66, 1.78, 0], [0.8, 1.92, 0], [0.12, 1.5, 0]], shade(earth, 0.2));
		pen.face([[0.34, 0.46, 0], [1.1, 0.26, 0], [1.52, 0.66, 0], [1.36, 1.2, 0], [0.7, 1.32, 0], [0.32, 1, 0]], shade(earth, -0.25));
		pen.face([[0.5, 0.6, 0], [1.05, 0.46, 0], [1.34, 0.74, 0], [1.2, 1.08, 0], [0.74, 1.16, 0], [0.48, 0.92, 0]], shade(earth, -0.5));
		for (const [x, y, r] of [[0.66, 0.72, 0.13], [1, 0.66, 0.15], [0.9, 0.96, 0.13]]) boulder(pen, x, y, r, ore);
		for (const x of [1.16, 1.32]) pen.line([[x, 0.84, -0.1], [x + 0.16, 1.24, 0.4]], WOOD, 2.8);
		for (let i = 0; i < 4; i++) pen.line([[1.18 + i * 0.04, 0.9 + i * 0.1, i * 0.12], [1.34 + i * 0.04, 0.9 + i * 0.1, i * 0.12]], '#c99a5e', 2);
		heap(pen, 0.5, 1.58, ore, glint);
		pen.line([[1.56, 1.6, 0], [1.44, 1.5, 0.56]], '#b98d5b', 3);
		pen.line([[1.32, 1.52, 0.47], [1.44, 1.5, 0.58], [1.55, 1.46, 0.48]], '#8a92a0', 3);
	}
});

/** A boiler that drives a pump and a winding wheel, under a tall chimney. */
const steamMine = ({ ore, glint, earth }: Ore): Art => ({
	tall: 3,
	draw(pen) {
		const steel = '#5f6c82';
		pen.flat(0.04, 0.04, 1.92, 1.92, shade(earth, -0.12));
		chimney(pen, 0.34, 0.34, 2.5, 0.15);
		pen.shadow(0.12, 0.5, 0.86, 0.8, 1.1);
		pen.box(0.12, 0.52, 0, 0.86, 0.76, 0.92, '#9c5743');
		courses(pen, 0.12, 0.52, 0, 0.86, 0.76, 0.92, '#9c5743');
		pen.wallY(1.29, 0.26, 0.5, 0.36, 0.74, GLASS);
		doorY(pen, 1.28, 0.62, '#4d6b57', 0.24, 0.56);
		pen.gable(0.12, 0.52, 0.92, 0.86, 0.76, 0.36, 'x', '#566176', '#9c5743', 0.08);
		// The way down, and the frame above it.
		pen.box(1.16, 0.56, 0, 0.7, 0.62, 0.1, '#5a5248');
		pen.flat(1.28, 0.67, 0.46, 0.4, '#17161a', 0.105);
		for (const [x, y, c] of [[1.18, 0.6, -0.3], [1.84, 0.6, -0.35], [1.18, 1.14, 0], [1.84, 1.14, -0.15]]) pen.line([[x, y, 0.08], [1.51 + (x - 1.51) * 0.4, 0.87 + (y - 0.87) * 0.4, 1.9]], shade(steel, c), 4.5, 'butt');
		pen.line([[1.25, 1.07, 0.7], [1.77, 1.07, 0.7], [1.77, 0.67, 0.7]], shade(steel, 0.2), 2.4, 'butt');
		pen.box(1.34, 0.72, 1.88, 0.34, 0.3, 0.08, steel);
		heap(pen, 0.5, 1.66, ore, glint, 1.15);
		for (const y of [1.5, 1.7]) pen.line([[1, y, 0.02], [1.94, y, 0.02]], '#5d6474', 2.2, 'butt');
		for (let x = 1.08; x < 1.94; x += 0.18) pen.line([[x, 1.43, 0.01], [x, 1.78, 0.01]], DARK_WOOD, 2.6, 'butt');
	},
	animate(pen, { time, working, full }) {
		const busy = working && full < 1;
		// The beam on top of the engine house goes up and down, and the wheel round.
		const tip = busy ? Math.sin(time * 2.2) * 0.16 : 0.05;
		pen.line([[0.7, 0.9, 1.44 - tip], [1.04, 0.9, 1.44], [1.42, 0.88, 1.44 + tip]], '#3d4252', 5);
		pen.line([[1.42, 0.88, 1.44 + tip], [1.42, 0.88, 0.16]], '#2b2f3a', 1.8);
		steelWheel(pen, 1.52, 0.88, 2.14, 0.24, busy ? time * 3 : 0.4);
		const out = busy ? Math.min(1, Math.abs(((time * 0.24) % 2) - 1) * 1.6) : 0.4;
		const x = 1.12 + out * 0.46;
		pen.box(x, 1.46, 0.08, 0.32, 0.28, 0.17, '#5d6a80');
		for (const [dx, dy] of [[0.1, 0.09], [0.2, 0.17], [0.23, 0.07]]) pen.ball(x + dx, 1.46 + dy, 0.27, 0.07, ore);
		for (const d of [0.07, 0.25]) pen.wheel(x + d, 1.745, 0.07, 0.07, 1, 0, '#2b2f3a');
		if (busy) smoke(pen, 0.34, 0.34, 2.55, time);
	}
});

/** A chain of buckets on an arm, that scoops up whatever is soft. */
const digger = ({ ore, glint, earth }: Ore): Art => ({
	tall: 2.3,
	draw(pen) {
		pen.flat(0.04, 0.04, 1.92, 1.92, shade(earth, 0.16));
		pen.face([[0.1, 0.9, 0], [0.7, 0.5, 0], [1.2, 0.7, 0], [1.1, 1.4, 0], [0.5, 1.6, 0], [0.12, 1.3, 0]], shade(earth, -0.22));
		for (const [y, tone] of [[0.3, -0.2], [0.94, 0]]) {
			pen.box(1, y, 0, 0.9, 0.2, 0.2, shade('#3d4252', tone));
			for (let i = 0; i < 4; i++) pen.wheel(1.12 + i * 0.22, y + 0.205, 0.1, 0.08, 1, 0, '#7f8ea6');
		}
		pen.shadow(1, 0.3, 0.9, 0.8, 0.9);
		pen.box(1.02, 0.36, 0.2, 0.86, 0.74, 0.56, '#d3a13c');
		pen.wallY(1.105, 1.1, 1.4, 0.4, 0.66, GLASS);
		windowX(pen, 1.88, 0.5, 0.38, 0.3, 0.26);
		pen.box(0.98, 0.32, 0.76, 0.94, 0.82, 0.07, '#8f6d24');
		pen.drum(1.7, 0.52, 0.83, 0.09, 0.66, '#3d4252', 0.11);
		heap(pen, 1.4, 1.6, ore, glint, 1.2);
	},
	animate(pen, { time, working, full }) {
		const busy = working && full < 1;
		const [a, b] = [[1.14, 0.74, 1.15], [0.36, 1.08, 0.1]] as [number, number, number][];
		pen.line([[1.3, 0.72, 0.8], [1.14, 0.74, 1.2]], '#3d4252', 5);
		pen.line([a, b], '#8f6d24', 9, 'butt');
		pen.line([a, b], '#e0b040', 5, 'butt');
		for (let i = 0; i < 7; i++) {
			const t = ((busy ? time * 0.45 : 0) + i / 7) % 1;
			const [x, y, z] = [0, 1, 2].map((k) => b[k] + (a[k] - b[k]) * t);
			pen.ball(x, y, z + 0.12, 0.085, i % 2 ? '#5d6474' : '#4b5163');
			pen.ball(x, y, z + 0.17, 0.055, ore);
		}
		if (busy) smoke(pen, 1.7, 0.52, 1.55, time);
	}
});

/** A drill that eats its way into the rock, a belt that takes the ore up, and a heap of it. */
const deepMine = ({ ore, glint }: Ore, tip = '#dfe4ea', body = '#74839a'): Art => ({
	tall: 1.9,
	draw(pen) {
		pen.flat(0.04, 0.04, 1.92, 1.92, '#574d50');
		for (const [x, y, r] of [[0.34, 0.5, 0.3], [0.78, 0.28, 0.32], [1.3, 0.24, 0.26], [0.26, 0.98, 0.24]]) {
			pen.ball(x, y, r * 0.6, r, '#6b5f66', 0.95);
			pen.ball(x + 0.1, y + 0.12, r * 0.95, r * 0.36, ore, 0.8);
		}
		// The engine: a boiler on its side, with a stack.
		pen.shadow(1.05, 0.55, 0.75, 0.5, 0.8);
		pen.box(1.02, 0.56, 0, 0.82, 0.5, 0.16, '#3d4252');
		pen.box(1.06, 0.6, 0.16, 0.74, 0.42, 0.44, body);
		for (const x of [1.24, 1.5]) pen.line([[x, 1.02, 0.18], [x, 1.02, 0.6], [x, 0.6, 0.6]], shade(body, -0.3), 2, 'butt');
		pen.drum(1.62, 0.78, 0.6, 0.09, 0.62, '#3d4252', 0.11);
		pen.wallX(1.805, 0.7, 0.92, 0.24, 0.46, '#ffb347');
		// The belt up to the bin.
		pen.line([[0.72, 1.5, 0.08], [1.3, 1.5, 0.62]], '#2b2f3a', 7, 'butt');
		for (const x of [0.8, 1.2]) pen.line([[x, 1.52, 0], [x, 1.52, 0.1 + (x - 0.72) * 0.9]], WOOD, 3, 'butt');
		pen.box(1.26, 1.28, 0, 0.6, 0.56, 0.5, WOOD);
		planks(pen, 1.26, 1.28, 0, 0.6, 0.56, 0.5, WOOD);
		pen.flat(1.31, 1.33, 0.5, 0.46, '#2a2226', 0.505);
		for (const [x, y, r] of [[1.44, 1.46, 0.15], [1.66, 1.5, 0.15], [1.5, 1.66, 0.15], [1.68, 1.68, 0.12]]) pen.ball(x, y, 0.52, r, ore, 0.8);
		for (const [x, y] of [[1.42, 1.44], [1.64, 1.6]]) pen.ball(x, y, 0.62, 0.04, glint);
		for (const [x, y, r] of [[0.32, 1.7, 0.13], [0.52, 1.8, 0.1]]) pen.ball(x, y, r * 0.5, r, ore, 0.75);
	},
	animate(pen, { time, working, full }) {
		const busy = working && full < 1;
		const push = busy ? Math.abs(Math.sin(time * 7)) * 0.08 : 0;
		// The drill, on an arm.
		pen.line([[1.1, 0.95, 0.5], [0.86 - push, 0.98 - push, 0.6], [0.6 - push, 0.8 - push, 0.34]], '#c98a1b', 6);
		pen.line([[0.6 - push, 0.8 - push, 0.34], [0.46 - push, 0.68 - push, 0.24]], tip, 4);
		if (!busy) return;
		for (let i = 0; i < 4; i++) {
			const t = (time * 0.35 + i / 4) % 1;
			pen.ball(0.74 + t * 0.56, 1.5, 0.14 + t * 0.54, 0.055, ore);
			const f = (time * 1.6 + i / 4) % 1;
			pen.at(0.44 + f * 0.3 * (i % 2 ? 1 : -0.4), 0.7 + f * 0.3, 0.3 + f * 0.5 - f * f * 0.8, () => {
				pen.ctx.fillStyle = i % 2 ? glint : '#c9bfc4';
				pen.ctx.fillRect(-1.2, -1.2, 2.6, 2.6);
			});
		}
		smoke(pen, 1.62, 0.78, 1.25, time);
	}
});
/** The same, with diamonds on its tip. */
const diamondDrill = (ore: Ore) => deepMine(ore, '#9fe8ff', '#4f8f9a');

/** What goes up and down between two worlds: a cage of steel bars. `z` can be below the ground, and then only the top shows. */
function cage(pen: Pen, x: number, y: number, z: number, size: number) {
	const h = 0.72;
	const low = Math.max(0.03, z);
	if (z + h <= low) return;
	pen.flat(x, y, size, size, '#3d4252', low);
	pen.ctx.globalAlpha *= 0.55;
	pen.box(x, y, low, size, size, z + h - low, '#93a3ba', '#dfe6ee');
	pen.ctx.globalAlpha /= 0.55;
	for (const t of [0, 0.33, 0.66, 1]) {
		pen.line([[x + size * t, y + size, low], [x + size * t, y + size, z + h]], '#3d4252', t % 1 ? 1.4 : 2.6, 'butt');
		pen.line([[x + size, y + size * t, low], [x + size, y + size * t, z + h]], '#2f3340', t % 1 ? 1.4 : 2.6, 'butt');
	}
	pen.line([[x, y + size, z + h], [x + size, y + size, z + h], [x + size, y, z + h]], '#f4bf3a', 2.6);
}

export const miningArt: ArtFor<typeof mining> = {
	quarry: [
		{
			tall: 0.9,
			draw(pen) {
				pit(pen);
				pen.box(1.36, 1.5, 0, 0.3, 0.26, 0.18, STONE);
				pen.box(0.98, 1.64, 0, 0.22, 0.2, 0.13, '#b4bac5');
				// Bucket, and a pickaxe leaning on it.
				pen.drum(0.42, 1.7, 0, 0.12, 0.26, '#8a5a34', 0.15, '#c3c9d2');
				pen.line([[0.72, 1.62, 0], [0.46, 1.7, 0.6]], '#c08a50', 3);
				pen.line([[0.36, 1.56, 0.5], [0.46, 1.7, 0.62], [0.58, 1.82, 0.5]], '#7c8594', 3.2);
			}
		},
		{
			tall: 1.4,
			draw(pen) {
				pit(pen);
				pen.box(1.4, 1.5, 0, 0.36, 0.3, 0.24, STONE);
				pen.box(1.04, 1.62, 0, 0.3, 0.24, 0.2, '#b4bac5');
				pen.box(1.42, 1.5, 0.24, 0.26, 0.24, 0.18, '#c0c5cf');
				// A-frames on both sides of the hole.
				for (const y of [0.36, 1.36]) {
					pen.line([[0.62, y, 0], [0.88, y, 1.05]], DARK_WOOD, 4.5);
					pen.line([[1.14, y, 0], [0.88, y, 1.05]], WOOD, 4.5);
				}
			},
			animate(pen, { time, working, full }) {
				const turn = working && full < 1 ? time : 0;
				const drop = 0.45 + 0.35 * Math.sin(turn * 0.9);
				pen.line([[0.88, 0.86, 1.02], [0.88, 0.86, 1.02 - drop]], '#4d4438', 1.4);
				pen.drum(0.88, 0.86, 0.82 - drop, 0.1, 0.2, '#8a5a34', 0.12, '#b9bfca');
				pen.line([[0.88, 0.32, 1.05], [0.88, 1.46, 1.05]], '#c08a50', 6);
				pen.line([[0.88, 0.7, 1.05], [0.88, 1.02, 1.05]], '#e2cfa2', 8, 'butt');
				const [cx, cz] = [Math.cos(turn * 3) * 0.17, Math.sin(turn * 3) * 0.17];
				pen.line([[0.88, 1.48, 1.05], [0.88 + cx, 1.48, 1.05 + cz], [0.88 + cx, 1.62, 1.05 + cz]], '#5d6474', 3);
			}
		},
		{
			tall: 1.7,
			draw(pen) {
				pit(pen);
				pen.box(1.45, 1.42, 0, 0.36, 0.34, 0.26, STONE);
				pen.box(1.06, 1.56, 0, 0.32, 0.3, 0.22, '#b4bac5');
				pen.box(1.4, 1.4, 0.26, 0.3, 0.28, 0.2, '#c0c5cf');
				const beam = '#6d7688';
				pen.shadow(0.2, 1.55, 0.2, 0.2, 1.5);
				pen.box(0.18, 1.5, 0, 0.18, 0.18, 1.45, beam);
				pen.line([[0.27, 1.59, 0.75], [0.62, 1.24, 1.32]], shade(beam, -0.25), 3);
				pen.line([[0.12, 1.74, 1.42], [1.02, 0.84, 1.42]], beam, 5, 'butt');
			},
			animate(pen, { time, working, full }) {
				const drop = working && full < 1 ? 0.5 + 0.35 * Math.sin(time * 1.4) : 0.2;
				pen.line([[0.95, 0.91, 1.4], [0.95, 0.91, 1.4 - drop]], '#4d4438', 1.2);
				pen.box(0.86, 0.82, 1.4 - drop - 0.2, 0.18, 0.18, 0.18, '#c0c5cf');
			}
		},
		{
			tall: 2.4,
			draw(pen) {
				pit(pen);
				for (const [x, y, z] of [[1.42, 1.46, 0], [1.42, 1.46, 0.28], [1.02, 1.6, 0]]) pen.box(x, y, z, 0.38, 0.34, 0.27, z ? '#c0c5cf' : STONE);
				// A lattice tower of steel, with a cabin on top.
				const steel = '#7b8aa0';
				pen.shadow(0.14, 1.44, 0.34, 0.34, 1.8);
				for (const [x, y] of [[0.14, 1.44], [0.46, 1.44], [0.14, 1.76], [0.46, 1.76]]) pen.line([[x, y, 0], [x, y, 1.6]], x === 0.46 && y === 1.44 ? shade(steel, -0.3) : steel, 3, 'butt');
				for (let i = 0; i < 4; i++) {
					const [z, up] = [i * 0.4, (i + 1) * 0.4];
					pen.line([[0.14, 1.76, z], [0.46, 1.76, up], [0.46, 1.44, z]], shade(steel, 0.12), 1.8, 'butt');
					pen.line([[0.14, 1.76, up], [0.46, 1.76, up], [0.46, 1.44, up]], shade(steel, -0.12), 1.8, 'butt');
				}
				pen.box(0.1, 1.4, 1.6, 0.42, 0.42, 0.3, '#d3a13c');
				pen.wallY(1.83, 0.17, 0.44, 1.68, 1.84, GLASS);
			},
			animate(pen, { time, working, full }) {
				const busy = working && full < 1;
				const a = -0.62 + (busy ? Math.sin(time * 0.5) * 0.34 : 0);
				const [dx, dy] = [Math.cos(a), Math.sin(a)];
				const at = (d: number, z: number): [number, number, number] => [0.31 + dx * d, 1.61 + dy * d, z];
				pen.line([at(-0.45, 1.96), at(1.35, 1.96)], '#7b8aa0', 5, 'butt');
				pen.line([at(-0.4, 1.96), at(0, 2.28), at(1.25, 1.98)], '#9fb0c4', 1.6);
				pen.box(...at(-0.5, 1.8), 0.16, 0.16, 0.2, '#6d7483');
				const drop = busy ? 0.95 + 0.55 * Math.sin(time * 1.1) : 0.6;
				pen.line([at(1.15, 1.94), at(1.15, 1.94 - drop)], '#3d4252', 1.4);
				const [x, y, z] = at(1.15, 1.94 - drop);
				pen.box(x - 0.13, y - 0.13, z - 0.22, 0.26, 0.26, 0.22, '#c0c5cf');
			}
		},
		{
			tall: 2.6,
			draw(pen) {
				pit(pen);
				// Steps blown out of the rock behind it.
				pen.shadow(0.1, 0.08, 1.1, 0.5, 1.1);
				pen.box(0.08, 0.06, 0, 1.5, 0.3, 1.15, '#8f96a4');
				pen.box(0.08, 0.36, 0, 1.24, 0.24, 0.66, '#9aa1ae');
				for (const [x, z] of [[0.3, 0.8], [0.7, 0.5], [1.1, 0.9]]) pen.line([[x, 0.37, z], [x + 0.12, 0.37, z + 0.2], [x + 0.06, 0.37, z + 0.34]], '#6d7483', 1.6);
				// A crusher with a hopper on top.
				const steel = '#6d7b91';
				pen.box(1.16, 1.1, 0, 0.72, 0.6, 0.62, steel);
				pen.face([[1.1, 1.7, 0.62], [1.94, 1.7, 0.62], [2, 1.78, 0.98], [1.04, 1.78, 0.98]], shade(steel, 0.12));
				pen.face([[1.94, 1.1, 0.62], [1.94, 1.7, 0.62], [2, 1.78, 0.98], [2, 1.02, 0.98]], shade(steel, -0.3));
				pen.face([[1.04, 1.02, 0.98], [2, 1.02, 0.98], [2, 1.78, 0.98], [1.04, 1.78, 0.98]], '#2f3340');
				for (const [x, y] of [[1.3, 1.26], [1.62, 1.3], [1.46, 1.54], [1.74, 1.56]]) boulder(pen, x, y, 0.17, '#a3a9b5');
				pen.drum(1.72, 1.02, 0, 0.08, 1.5, '#3d4252', 0.1);
				heap(pen, 0.62, 1.62, '#a3a9b5', '#d3d8df', 1.2);
			},
			animate(pen, { time, working, full }) {
				const busy = working && full < 1;
				steelWheel(pen, 1.44, 1.72, 0.34, 0.24, busy ? time * 5 : 0.3);
				if (!busy) return;
				smoke(pen, 1.72, 1.02, 1.55, time);
				// Every few seconds another charge goes off.
				const since = (time % 7) / 0.9;
				if (since > 1) return;
				for (let i = 0; i < 9; i++) {
					const a = i * 2.1;
					pen.at(0.6 + Math.cos(a) * since * 0.7, 0.7 + Math.sin(a) * since * 0.4, 0.5 + since * 1.5 - since * since * 1.6 + (i % 3) * 0.1, () => {
						pen.ctx.globalAlpha *= 1 - since;
						pen.ctx.fillStyle = i % 3 ? '#c3c9d2' : '#ffb347';
						pen.ctx.fillRect(-2.5, -2.5, 5, 5);
					});
				}
			}
		}
	],
	coal: [
		dig(COAL),
		{
			tall: 1.5,
			draw(pen) {
				// A way into the hillside, held up with timber.
				const rock = '#7f776c';
				pen.flat(0.04, 0.04, 1.92, 1.92, '#847b6c');
				pen.shadow(0.2, 0.14, 1.4, 0.9, 0.9);
				const top: [number, number, number][] = [[0.5, 0.3, 0.94], [1.3, 0.26, 1.08], [1.56, 0.62, 0.8], [1.22, 0.92, 0.9], [0.6, 0.92, 0.86]];
				pen.face([[0.12, 1.14, 0], [1.5, 1.2, 0], top[3], top[4]], rock);
				pen.face([[1.5, 1.2, 0], [1.88, 0.62, 0], top[2], top[3]], shade(rock, -0.28));
				pen.face([[1.88, 0.62, 0], [1.6, 0.12, 0], top[1], top[2]], shade(rock, -0.36));
				pen.face([[0.12, 1.14, 0], [0.18, 0.32, 0], top[0], top[4]], shade(rock, 0.16));
				pen.face(top, '#86a85e');
				pen.wallY(1.2, 0.56, 1.12, 0, 0.62, '#17161a');
				for (const x of [0.5, 1.1]) pen.box(x, 1.14, 0, 0.1, 0.1, 0.64, WOOD);
				pen.box(0.42, 1.12, 0.64, 0.86, 0.14, 0.11, DARK_WOOD);
				pen.box(1.36, 1.5, 0, 0.44, 0.36, 0.3, WOOD);
				planks(pen, 1.36, 1.5, 0, 0.44, 0.36, 0.3, WOOD, true, 0.1);
				for (const [x, y] of [[1.48, 1.6], [1.66, 1.62], [1.56, 1.74]]) boulder(pen, x, y, 0.13, COAL.ore);
				heap(pen, 0.46, 1.6, COAL.ore, COAL.glint);
			},
			animate(pen, { time, working }) {
				// A lamp by the entrance, swinging a little.
				const swing = Math.sin(time * 1.6) * 0.02;
				pen.line([[0.84, 1.28, 0.64], [0.84 + swing, 1.28, 0.54]], '#2c2530', 1.6);
				pen.ball(0.84 + swing, 1.28, 0.5, 0.06, working ? '#ffd76a' : '#8a7a5a');
			}
		},
		{
			tall: 2.5,
			draw(pen) {
				const steel = '#6d7b91';
				pen.flat(0.04, 0.04, 1.92, 1.92, '#7d7568');
				pen.face([[0.9, 1.1, 0], [1.9, 0.95, 0], [1.94, 1.85, 0], [1.1, 1.92, 0]], '#4a4640');
				// The shed the rope runs into.
				pen.shadow(0.14, 0.14, 0.7, 0.8, 0.9);
				pen.box(0.14, 0.14, 0, 0.72, 0.84, 0.7, '#a95a46');
				windowX(pen, 0.86, 0.4, 0.24, 0.28, 0.26);
				pen.gable(0.14, 0.14, 0.7, 0.72, 0.84, 0.34, 'y', '#5f6b80', '#a95a46', 0.08);
				// The tower over the shaft.
				pen.box(0.92, 0.72, 0, 0.72, 0.62, 0.1, '#5a5248');
				pen.flat(1.06, 0.84, 0.44, 0.38, '#17161a', 0.105);
				const leg = (x: number, y: number, tx: number, ty: number, color: string) => pen.line([[x, y, 0.08], [tx, ty, 1.86]], color, 4.5, 'butt');
				leg(0.96, 0.76, 1.16, 0.94, shade(steel, -0.3));
				leg(1.6, 0.76, 1.4, 0.94, shade(steel, -0.3));
				leg(0.96, 1.3, 1.16, 1.12, steel);
				leg(1.6, 1.3, 1.4, 1.12, shade(steel, -0.1));
				for (const [z, i] of [[0.62, 0.065], [1.2, 0.13]]) pen.line([[0.96 + i, 1.3 - i, z], [1.6 - i, 1.3 - i, z], [1.6 - i, 0.76 + i, z]], shade(steel, 0.15), 2.4, 'butt');
				pen.line([[0.18, 1.16, 0], [1.16, 1.04, 1.8]], shade(steel, -0.15), 4, 'butt');
				pen.box(1.1, 0.88, 1.84, 0.38, 0.3, 0.08, shade(steel, 0.1));
				for (const [x, y, r] of [[1.4, 1.58, 0.22], [1.66, 1.5, 0.17], [1.24, 1.72, 0.15], [1.58, 1.76, 0.15]]) pen.ball(x, y, r * 0.45, r, '#33323c', 0.72);
				for (const [x, y, z] of [[1.36, 1.6, 0.2], [1.64, 1.52, 0.17], [1.5, 1.72, 0.12]]) pen.ball(x, y, z, 0.045, '#7d8294');
			},
			animate(pen, { time, working, full }) {
				const turn = working && full < 1 ? time * 3.4 : 0.4;
				// The big wheel on top, with the rope over it.
				pen.line([[0.6, 0.6, 0.9], [1.12, 1.03, 2.2]], '#3d4252', 1.3);
				pen.wheel(1.29, 1.03, 2.08, 0.27, 1, 0, '#3d4252');
				pen.wheel(1.29, 1.03, 2.08, 0.21, 1, 0, '#93a3ba');
				for (let i = 0; i < 3; i++) {
					const a = turn + (i * Math.PI) / 3;
					pen.line([[1.29 + Math.cos(a) * 0.22, 1.03, 2.08 + Math.sin(a) * 0.22], [1.29 - Math.cos(a) * 0.22, 1.03, 2.08 - Math.sin(a) * 0.22]], '#3d4252', 1.8, 'butt');
				}
				pen.line([[1.29, 1.05, 1.84], [1.29, 1.05, 0.14]], '#3d4252', 1.3);
			}
		},
		steamMine(COAL)
	],
	clay: [
		dig(CLAY),
		{
			tall: 1.5,
			draw(pen) {
				pen.flat(0.04, 0.04, 1.92, 1.92, shade(CLAY.earth, 0.18));
				// Terraces down to the good clay.
				for (const [i, tone] of [0.02, -0.14, -0.3].entries()) pen.face([[0.12 + i * 0.14, 0.3 + i * 0.1, 0], [0.9, 0.1 + i * 0.14, 0], [1.4 - i * 0.12, 0.4 + i * 0.08, 0], [1.3 - i * 0.14, 1.16 - i * 0.12, 0], [0.4 + i * 0.1, 1.26 - i * 0.14, 0]], shade(CLAY.earth, tone));
				// A roof for the clay to dry under.
				pen.shadow(1.04, 1.1, 0.84, 0.74, 0.8);
				for (const [x, y] of [[1.08, 1.14], [1.8, 1.14]]) pen.box(x, y, 0, 0.07, 0.07, 0.8, DARK_WOOD);
				for (let i = 0; i < 9; i++) pen.box(1.18 + (i % 3) * 0.2, 1.3 + Math.floor(i / 3) * 0.17, 0, 0.16, 0.13, 0.16 + (i % 2) * 0.14, CLAY.ore);
				for (const [x, y] of [[1.08, 1.8], [1.8, 1.8]]) pen.box(x, y, 0, 0.07, 0.07, 0.8, DARK_WOOD);
				pen.gable(1.04, 1.1, 0.8, 0.86, 0.8, 0.3, 'x', '#b98d5b', WOOD, 0.08);
				heap(pen, 0.42, 1.62, CLAY.ore, CLAY.glint);
			},
			animate(pen, { time, working, full }) {
				const a = working && full < 1 ? time * 0.9 : 0.4;
				// A beam that somebody walks around with, to knead it.
				pen.drum(0.72, 0.72, 0, 0.2, 0.34, '#8a5a34', 0.22, CLAY.ore);
				pen.line([[0.72, 0.72, 0.34], [0.72, 0.72, 0.62]], DARK_WOOD, 5);
				pen.line([[0.72 - Math.cos(a) * 0.2, 0.72 - Math.sin(a) * 0.2, 0.6], [0.72 + Math.cos(a) * 0.62, 0.72 + Math.sin(a) * 0.62, 0.6]], WOOD, 4.5);
			}
		},
		digger(CLAY)
	],
	well: [
		{
			tall: 1.5,
			draw(pen) {
				pen.face([[0.2, 0.4, 0], [1.1, 0.14, 0], [1.8, 0.5, 0], [1.88, 1.4, 0], [1.2, 1.86, 0], [0.34, 1.7, 0]], '#c2ab80');
				pen.roundShadow(1, 0.96, 0.56);
				pen.drum(1, 1, 0, 0.5, 0.42, STONE);
				pen.disc(1, 1, 0.425, 0.38, '#3f4a55');
				pen.disc(1.02, 1.02, 0.426, 0.3, '#4f93b8');
				for (let i = 0; i < 9; i++) pen.line([[1 + Math.cos(i * 0.36 + 0.2) * 0.5, 1 + Math.sin(i * 0.36 + 0.2) * 0.5, 0.12 + (i % 2) * 0.12], [1 + Math.cos(i * 0.36 + 0.2) * 0.5, 1 + Math.sin(i * 0.36 + 0.2) * 0.5, 0.26 + (i % 2) * 0.12]], shade(STONE, -0.24), 1.4);
				for (const x of [0.5, 1.5]) pen.line([[x, 1, 0.1], [x, 1, 1.12]], x > 1 ? DARK_WOOD : WOOD, 5, 'butt');
				pen.drum(1.72, 1.62, 0, 0.14, 0.26, '#8a5a34', 0.17, '#5fa8cf');
			},
			animate(pen, { time, working, full }) {
				const turn = working && full < 1 ? time : 0;
				const drop = 0.5 + 0.28 * Math.sin(turn * 0.8);
				pen.line([[0.46, 1, 0.94], [1.56, 1, 0.94]], '#c08a50', 5);
				pen.line([[1, 1, 0.92], [1, 1, 0.94 - drop * 0.7]], '#4d4438', 1.4);
				pen.drum(1, 1, 0.72 - drop * 0.6, 0.1, 0.18, '#8a5a34', 0.12, '#5fa8cf');
				pen.line([[1.56, 1, 0.94], [1.6, 1 + Math.cos(turn * 3) * 0.14, 0.94 + Math.sin(turn * 3) * 0.14]], '#5d6474', 3);
				pen.gable(0.42, 0.66, 1.08, 1.16, 0.68, 0.3, 'x', '#b5614a', WOOD, 0.06);
			}
		},
		{
			tall: 2.5,
			draw(pen) {
				const iron = '#4c7a8c';
				pen.flat(0.04, 0.04, 1.92, 1.92, '#b9bdc4');
				chimney(pen, 0.34, 0.36, 2, 0.13);
				pen.shadow(0.14, 0.5, 0.9, 0.8, 1);
				pen.box(0.14, 0.5, 0, 0.94, 0.82, 0.84, '#a95a46');
				courses(pen, 0.14, 0.5, 0, 0.94, 0.82, 0.84, '#a95a46');
				for (const x of [0.28, 0.7]) windowY(pen, 1.32, x, 0.28, 0.22, 0.36);
				pen.gable(0.14, 0.5, 0.84, 0.94, 0.82, 0.32, 'x', '#5f6b80', '#a95a46', 0.08);
				// The tank, up on its legs.
				for (const [x, y] of [[1.28, 0.5], [1.8, 0.5], [1.28, 1.02], [1.8, 1.02]]) pen.line([[x, y, 0], [x, y, 0.86]], '#3d4252', 3.4, 'butt');
				pen.drum(1.54, 0.76, 0.86, 0.36, 0.66, iron);
				for (const z of [1.02, 1.32]) pen.drum(1.54, 0.76, z, 0.365, 0.04, shade(iron, -0.25));
				pen.cone(1.54, 0.76, 1.52, 0.4, 0.24, '#5d677d');
				pen.line([[1.54, 0.98, 0.9], [1.54, 1.5, 0.5], [1.54, 1.5, 0.1]], iron, 6);
				pen.box(1.26, 1.42, 0, 0.56, 0.44, 0.2, STONE);
				pen.flat(1.31, 1.47, 0.46, 0.34, '#5fa8cf', 0.205);
			},
			animate(pen, { time, working, full }) {
				const busy = working && full < 1;
				steelWheel(pen, 0.5, 1.42, 0.34, 0.26, busy ? time * 4 : 0.5);
				if (!busy) return;
				smoke(pen, 0.34, 0.36, 2.05, time);
				for (let i = 0; i < 6; i++) {
					const t = (time * 1.6 + i / 6) % 1;
					pen.at(1.54, 1.54 + t * 0.12, 0.46 - t * 0.26, () => {
						pen.ctx.fillStyle = 'rgba(214, 240, 252, .85)';
						pen.ctx.fillRect(-1.6, -1.6, 3.2, 3.6);
					});
				}
			}
		}
	],
	iron: [
		dig(IRON),
		{
			tall: 1.7,
			draw(pen) {
				const rock = '#a5765c';
				pen.flat(0.04, 0.04, 1.92, 1.92, '#9c8369');
				pen.shadow(0.16, 0.12, 1.55, 1.05, 1.1);
				// A hill with a way in.
				const top: [number, number, number][] = [[0.42, 0.34, 1.16], [1.2, 0.24, 1.32], [1.6, 0.6, 0.98], [1.28, 0.95, 1.08], [0.56, 0.95, 0.98]];
				pen.face([[0.08, 1.18, 0], [1.56, 1.26, 0], top[3], top[4]], rock);
				pen.face([[1.56, 1.26, 0], [1.92, 0.6, 0], top[2], top[3]], shade(rock, -0.3));
				pen.face([[1.92, 0.6, 0], [1.66, 0.1, 0], top[1], top[2]], shade(rock, -0.38));
				pen.face([[0.08, 1.18, 0], [0.14, 0.3, 0], top[0], top[4]], shade(rock, 0.18));
				pen.face(top, shade(rock, 0.26));
				for (const [x, z] of [[0.24, 0.3], [0.36, 0.74], [1.3, 0.72], [1.4, 0.24]]) pen.line([[x, 1.2 - z * 0.2, z], [x + 0.14, 1.2 - z * 0.2, z + 0.05]], '#c9512c', 4);
				pen.wallY(1.26, 0.56, 1.16, 0, 0.72, '#1f1a1c');
				for (const x of [0.5, 1.14]) pen.box(x, 1.2, 0, 0.09, 0.1, 0.74, WOOD);
				pen.box(0.44, 1.18, 0.74, 0.86, 0.14, 0.11, DARK_WOOD);
				// Rails, and what came out.
				for (const x of [0.74, 0.98]) pen.line([[x, 1.26, 0.02], [x, 1.94, 0.02]], '#5d6474', 2.2, 'butt');
				for (const y of [1.36, 1.54, 1.72, 1.88]) pen.line([[0.64, y, 0.01], [1.08, y, 0.01]], DARK_WOOD, 2.6, 'butt');
				for (const [x, y, r] of [[1.5, 1.6, 0.2], [1.72, 1.46, 0.15], [1.36, 1.78, 0.14], [1.68, 1.74, 0.14]]) pen.ball(x, y, r * 0.45, r, '#b0563a', 0.74);
			},
			animate(pen, { time, working, full }) {
				// A cart comes out, waits, and goes in again.
				const t = working && full < 1 ? (time * 0.16) % 1 : 0.5;
				const out = t < 0.3 ? t / 0.3 : t < 0.7 ? 1 : 1 - (t - 0.7) / 0.3;
				if (out < 0.12) return;
				const y = 1.2 + out * 0.34;
				pen.box(0.72, y, 0.08, 0.28, 0.32, 0.18, '#5d6a80');
				for (const [x, d] of [[0.8, 0.1], [0.92, 0.2], [0.84, 0.22]]) pen.ball(x, y + d, 0.28, 0.07, '#b0563a');
				for (const d of [0.06, 0.26]) pen.wheel(1.005, y + d, 0.07, 0.07, 0, 1, '#2b2f3a');
			}
		},
		steamMine(IRON)
	],
	sand: [
		{
			tall: 1.2,
			draw(pen) {
				pen.face([[0.1, 0.4, 0], [0.9, 0.06, 0], [1.8, 0.24, 0], [1.94, 1.1, 0], [1.6, 1.86, 0], [0.7, 1.92, 0], [0.08, 1.4, 0]], shade(SAND.earth, 0.1));
				pen.face([[0.3, 0.5, 0], [0.96, 0.24, 0], [1.4, 0.5, 0], [1.3, 1.04, 0], [0.6, 1.16, 0]], shade(SAND.earth, -0.18));
				heap(pen, 1.4, 1.4, SAND.ore, SAND.glint, 1.8);
				// A sieve on legs, and a shovel stuck in the sand.
				pen.line([[0.42, 1.42, 0], [0.62, 1.42, 0.6]], WOOD, 3);
				pen.face([[0.3, 1.24, 0.08], [0.3, 1.74, 0.08], [0.66, 1.74, 0.62], [0.66, 1.24, 0.62]], '#8f7a52');
				for (let i = 1; i < 5; i++) pen.line([[0.3 + i * 0.072, 1.24, 0.08 + i * 0.108], [0.3 + i * 0.072, 1.74, 0.08 + i * 0.108]], '#c9b48a', 1);
				pen.line([[1.62, 0.8, 0], [1.56, 0.74, 0.62]], '#b98d5b', 3);
				pen.line([[1.52, 0.68, 0.62], [1.6, 0.8, 0.62]], '#b98d5b', 3);
			}
		},
		digger(SAND)
	],
	copper: [
		{
			tall: 1.7,
			draw(pen) {
				const rock = '#8f7f6a';
				pen.flat(0.04, 0.04, 1.92, 1.92, '#948872');
				pen.shadow(0.16, 0.12, 1.3, 0.9, 1);
				const top: [number, number, number][] = [[0.4, 0.3, 1.02], [1.06, 0.22, 1.2], [1.42, 0.56, 0.9], [1.14, 0.88, 0.96], [0.52, 0.9, 0.9]];
				pen.face([[0.1, 1.12, 0], [1.38, 1.18, 0], top[3], top[4]], rock);
				pen.face([[1.38, 1.18, 0], [1.7, 0.58, 0], top[2], top[3]], shade(rock, -0.3));
				pen.face([[1.7, 0.58, 0], [1.44, 0.1, 0], top[1], top[2]], shade(rock, -0.38));
				pen.face([[0.1, 1.12, 0], [0.14, 0.28, 0], top[0], top[4]], shade(rock, 0.18));
				pen.face(top, shade(rock, 0.24));
				for (const [x, z] of [[0.22, 0.3], [0.34, 0.66], [1.16, 0.66], [1.22, 0.24]]) pen.line([[x, 1.14 - z * 0.2, z], [x + 0.13, 1.14 - z * 0.2, z + 0.06]], x < 0.3 || x > 1.2 ? COPPER.glint : COPPER.ore, 4);
				pen.wallY(1.18, 0.5, 1.04, 0, 0.64, '#1f1a1c');
				for (const x of [0.44, 1.02]) pen.box(x, 1.12, 0, 0.09, 0.1, 0.66, WOOD);
				pen.box(0.38, 1.1, 0.66, 0.8, 0.14, 0.11, DARK_WOOD);
				crates(pen, 1.5, 1.02, 2);
				heap(pen, 0.5, 1.64, COPPER.ore, COPPER.glint, 1.1);
			},
			animate(pen, { time, working, full }) {
				// A winch next to it.
				const a = working && full < 1 ? time * 2 : 0.5;
				for (const y of [1.44, 1.82]) pen.line([[1.16, y, 0], [1.3, y, 0.46], [1.44, y, 0]], WOOD, 3.4);
				pen.line([[1.3, 1.4, 0.44], [1.3, 1.88, 0.44]], '#c08a50', 6);
				pen.line([[1.3, 1.9, 0.44], [1.3 + Math.cos(a) * 0.15, 1.92, 0.44 + Math.sin(a) * 0.15]], '#5d6474', 3);
			}
		},
		steamMine(COPPER)
	],
	shaft: [
		{
			tall: 5.4,
			draw(pen) {
				const [brick, slate, steel] = ['#9c5743', '#566176', '#6d7b91'];
				pen.flat(0.04, 0.04, 3.92, 3.92, '#8f877b');
				for (const [x, y, r] of [[0.8, 3.3, 0.6], [2.9, 0.7, 0.7], [3.2, 3, 0.5]]) pen.disc(x, y, 0, r, '#7f776c');
				// The engine house, with the rope coming out of its roof.
				pen.shadow(0.2, 0.2, 1.7, 1.5, 1.7);
				pen.drum(0.46, 0.44, 0, 0.2, 2.9, '#a4604c', 0.14);
				pen.drum(0.46, 0.44, 2.7, 0.18, 0.09, '#e3d3b4');
				pen.box(0.2, 0.62, 0, 1.6, 1.2, 1.4, brick);
				for (let z = 0.16; z < 1.36; z += 0.14) pen.line([[0.2, 1.82, z], [1.8, 1.82, z], [1.8, 0.62, z]], shade(brick, -0.17), 0.8, 'butt');
				for (const x of [0.36, 1.32]) windowY(pen, 1.82, x, 0.42, 0.3, 0.6);
				doorY(pen, 1.82, 0.84, '#4d6b57', 0.34, 0.74);
				for (const y of [0.8, 1.32]) windowX(pen, 1.8, y, 0.42, 0.3, 0.6);
				pen.gable(0.2, 0.62, 1.4, 1.6, 1.2, 0.56, 'x', slate, brick, 0.1);
				// The way down.
				pen.box(1.98, 1.78, 0, 1.5, 1.5, 0.16, '#6b6259');
				pen.flat(2.2, 2, 1.06, 1.06, '#141017', 0.165);
				pen.face([[2.2, 2, 0.165], [3.26, 2, 0.165], [3.26, 2.16, 0.165], [2.36, 2.16, 0.165], [2.36, 3.06, 0.165], [2.2, 3.06, 0.165]], '#3c332f');
				// The far legs of the tower.
				const leg = (x: number, y: number, tx: number, ty: number, color: string) => pen.line([[x, y, 0.12], [tx, ty, 4.1]], color, 6, 'butt');
				leg(2.04, 1.84, 2.4, 2.24, shade(steel, -0.35));
				leg(3.42, 1.84, 3.06, 2.24, shade(steel, -0.35));
				for (const [z, i] of [[1.2, 0.1], [2.3, 0.2], [3.3, 0.29]]) pen.line([[2.04 + i, 3.22 - i, z], [2.04 + i, 1.84 + i, z], [3.42 - i, 1.84 + i, z]], shade(steel, -0.35), 3, 'butt');
				// What came up last, sorted.
				for (const [x, y, color] of [[0.5, 2.5, '#33323c'], [0.62, 3.3, '#b0563a'], [1.5, 3.5, '#c4763f']] as const) {
					for (const [dx, dy, r] of [[0, 0, 0.26], [0.28, 0.1, 0.2], [0.02, 0.26, 0.18], [0.12, 0.08, 0.2]]) pen.ball(x + dx, y + dy, r * 0.45 + (dx === 0.12 ? 0.2 : 0), r, color, 0.74);
				}
				for (const y of [3.36, 3.62]) pen.line([[1.98, y, 0.02], [3.92, y, 0.02]], '#5d6474', 2.2, 'butt');
				for (let x = 2.08; x < 3.9; x += 0.24) pen.line([[x, 3.28, 0.01], [x, 3.7, 0.01]], DARK_WOOD, 2.6, 'butt');
			},
			animate(pen, { time, working, cage: up }) {
				const steel = '#6d7b91';
				const busy = working && !!up && up < 1;
				if (up !== null) cage(pen, 2.38, 2.18, -0.9 + Math.max(0, up - 0.7) * 3.6, 0.7);
				pen.line([[2.73, 2.53, 4.1], [2.73, 2.53, 0.17]], '#2b2f3a', 1.6);
				// The near legs, over the cage, and the platform with the wheels.
				const leg = (x: number, y: number, tx: number, ty: number, color: string) => pen.line([[x, y, 0.12], [tx, ty, 4.1]], color, 6, 'butt');
				leg(2.04, 3.22, 2.4, 2.82, steel);
				leg(3.42, 3.22, 3.06, 2.82, shade(steel, -0.12));
				for (const [z, i] of [[1.2, 0.1], [2.3, 0.2], [3.3, 0.29]]) pen.line([[2.04 + i, 3.22 - i, z], [3.42 - i, 3.22 - i, z], [3.42 - i, 1.84 + i, z]], shade(steel, 0.12), 3.4, 'butt');
				pen.line([[2.14, 3.12, 1.2], [3.22, 3.02, 2.3]], shade(steel, -0.05), 2.4, 'butt');
				pen.line([[3.32, 3.12, 1.2], [2.24, 3.02, 2.3]], shade(steel, -0.05), 2.4, 'butt');
				pen.line([[1.2, 1.5, 1.2], [2.36, 2.3, 3.9]], shade(steel, -0.2), 5, 'butt');
				pen.box(2.3, 2.14, 4.08, 0.86, 0.78, 0.1, shade(steel, 0.1));
				pen.line([[1, 1.22, 1.96], [2.5, 2.4, 4.86]], '#3d4252', 1.4);
				for (const y of [2.36, 2.7]) steelWheel(pen, 2.73, y, 4.56, 0.4, busy ? time * 4 : 0.4);
				if (busy) smoke(pen, 0.46, 0.44, 2.95, time);
			}
		}
	],
	elevator: [
		{
			tall: 4.6,
			draw(pen) {
				const steel = '#8393aa';
				pen.flat(0.05, 0.05, 2.9, 2.9, '#4d4549');
				pen.box(0.62, 0.62, 0, 1.76, 1.76, 0.12, '#7b8290');
				for (let i = 0.84; i < 2.3; i += 0.22) pen.line([[i, 0.62, 0.125], [i, 2.38, 0.125]], '#6a717f', 1, 'butt');
				pen.line([[0.62, 2.38, 0.125], [2.38, 2.38, 0.125], [2.38, 0.62, 0.125]], '#f4bf3a', 3);
				// Three of the four rails, all the way up into the dark.
				for (const [x, y, color] of [[0.86, 0.86, shade(steel, -0.4)], [2.14, 0.86, shade(steel, -0.3)], [0.86, 2.14, shade(steel, -0.1)]] as const) pen.line([[x, y, 0.1], [x, y, 4.4]], color, 5, 'butt');
				for (const z of [1.3, 2.5, 3.7]) pen.line([[0.86, 2.14, z], [0.86, 0.86, z], [2.14, 0.86, z]], shade(steel, -0.4), 3, 'butt');
				crates(pen, 0.14, 0.2, 2);
				// A hut for whoever works the lever.
				pen.box(0.14, 1.3, 0, 0.42, 0.5, 0.74, '#a86b4b');
				windowX(pen, 0.56, 1.42, 0.34, 0.24, 0.24);
				pen.box(0.08, 1.24, 0.74, 0.54, 0.62, 0.07, '#5f6b80');
				for (const [x, y, color] of [[0.4, 2.56, '#33323c'], [1.3, 2.66, '#b0563a'], [2.1, 2.66, '#c4763f']] as const) for (const [dx, dy, r] of [[0, 0, 0.17], [0.2, 0.06, 0.13], [0.04, 0.14, 0.1]]) pen.ball(x + dx, y + dy, r * 0.5, r, color, 0.74);
			},
			animate(pen, { time, cage: up }) {
				const steel = '#8393aa';
				const z = 0.12 + (up ?? 0) * 4.2;
				pen.line([[1.5, 1.5, 4.5], [1.5, 1.5, Math.min(4.5, z + 0.72)]], '#1f2029', 1.8);
				// It fades out near the top, on its way through the rock.
				const { ctx } = pen;
				const before = ctx.globalAlpha;
				ctx.globalAlpha = before * Math.min(1, Math.max(0, (4.1 - z) / 0.9));
				cage(pen, 1, 1, z, 1);
				ctx.globalAlpha = before;
				pen.line([[2.14, 2.14, 0.1], [2.14, 2.14, 4.4]], steel, 5, 'butt');
				for (const h of [1.3, 2.5, 3.7]) pen.line([[0.86, 2.14, h], [2.14, 2.14, h], [2.14, 0.86, h]], shade(steel, -0.12), 3, 'butt');
				pen.ball(2.14, 2.14, 1.62, 0.09, up && Math.sin(time * 9) > 0 ? '#ff6a4d' : '#8a3a30');
			}
		}
	],
	deepcoal: [deepMine(COAL), diamondDrill(COAL)],
	deepiron: [deepMine(IRON), diamondDrill(IRON)],
	deepcopper: [deepMine(COPPER), diamondDrill(COPPER)],
	diamond: [deepMine({ ore: '#6b6f86', glint: '#9fe8ff', earth: '#574d50' }, '#dfe4ea', '#6a5a8c')]
};
