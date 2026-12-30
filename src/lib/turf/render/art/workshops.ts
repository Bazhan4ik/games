import type { workshops } from '../../buildings/workshops.ts';
import { shade, type Pen } from '../iso.ts';
import { archY, bricks, chimney, courses, crates, DARK_WOOD, doorY, fire, GLASS, glow, heap, sawRoof, smoke, sparks, STONE, steelWheel, windowX, windowY, WOOD } from '../parts.ts';
import type { ArtFor } from './art.ts';

const BRICK = '#b5563a';
const STEEL = '#6d7b91';

/** Bricks, ready to be taken away. */
const stack = (pen: Pen, x: number, y: number, rows = 4) => {
	for (let i = 0; i < rows; i++) pen.box(x + (i % 2) * 0.02, y, i * 0.09, 0.42, 0.26, 0.085, i % 2 ? BRICK : '#c4694a');
	for (const dx of [0.14, 0.28]) pen.line([[x + dx, y + 0.265, 0], [x + dx, y + 0.265, rows * 0.09]], shade(BRICK, -0.3), 0.9, 'butt');
};
/** Panes of glass, leaning in a rack. */
const panes = (pen: Pen, x: number, y: number, count = 5) => {
	pen.box(x, y, 0, 0.14 * count + 0.08, 0.36, 0.08, WOOD);
	for (let i = 0; i < count; i++) {
		pen.ctx.globalAlpha *= 0.75;
		pen.face([[x + 0.06 + i * 0.14, y + 0.04, 0.08], [x + 0.06 + i * 0.14, y + 0.34, 0.08], [x + 0.14 + i * 0.14, y + 0.34, 0.62], [x + 0.14 + i * 0.14, y + 0.04, 0.62]], i % 2 ? '#bfe6ea' : '#a5d4da');
		pen.ctx.globalAlpha /= 0.75;
	}
};

export const workshopsArt: ArtFor<typeof workshops> = {
	kiln: [
		{
			tall: 2.3,
			draw(pen) {
				pen.face([[0.1, 0.5, 0], [0.7, 0.08, 0], [1.6, 0.14, 0], [1.93, 0.8, 0], [1.8, 1.7, 0], [1, 1.93, 0], [0.2, 1.7, 0]], '#a88a68');
				// Shaped like a bottle, to draw the fire up.
				pen.roundShadow(0.92, 0.84, 0.72);
				pen.drum(0.9, 0.86, 0, 0.64, 0.62, BRICK, 0.6);
				for (const z of [0.16, 0.32, 0.48]) pen.drum(0.9, 0.86, z, 0.645 - z * 0.06, 0.02, shade(BRICK, -0.2));
				pen.drum(0.9, 0.86, 0.62, 0.6, 0.86, shade(BRICK, 0.05), 0.24);
				pen.drum(0.9, 0.86, 1.48, 0.24, 0.44, BRICK, 0.22);
				pen.drum(0.9, 0.86, 1.88, 0.26, 0.08, '#e3d3b4');
				pen.disc(0.9, 0.86, 1.965, 0.16, '#2a2226');
				archY(pen, 1.5, 0.72, 0, 0.4, 0.5, '#33262a', shade(BRICK, -0.3));
				stack(pen, 1.42, 1.46);
				heap(pen, 0.38, 1.64, '#33323c', '#7d8294', 0.62);
			},
			animate(pen, { time, working, full }) {
				if (!working || full >= 1) return;
				fire(pen, 1.51, 0.78, 1.06, 0.34, time);
				smoke(pen, 0.9, 0.86, 2, time);
			}
		},
		{
			tall: 3.7,
			draw(pen) {
				pen.flat(0.04, 0.04, 2.92, 2.92, '#a88a68');
				chimney(pen, 1.44, 0.9, 3.2, 0.24, BRICK);
				// A long oval with an oven behind every arch: the fire goes round and round.
				pen.shadow(0.4, 0.5, 2.2, 1.5, 0.9);
				pen.drum(0.84, 1.26, 0, 0.64, 0.86, BRICK);
				pen.drum(2.1, 1.26, 0, 0.64, 0.86, BRICK);
				bricks(pen, 0.84, 0.62, 0, 1.26, 1.28, 0.86, BRICK);
				pen.drum(0.84, 1.26, 0.86, 0.72, 0.08, '#5f6b80');
				pen.drum(2.1, 1.26, 0.86, 0.72, 0.08, '#5f6b80');
				pen.box(0.84, 0.54, 0.86, 1.26, 1.44, 0.08, '#5f6b80');
				pen.gable(0.7, 0.8, 0.94, 1.56, 0.92, 0.36, 'x', '#7b879b', '#5f6b80', 0.08);
				for (const x of [0.92, 1.33, 1.74]) archY(pen, 1.905, x, 0, 0.3, 0.52, '#33262a', shade(BRICK, -0.3));
				stack(pen, 0.2, 2.4, 5);
				stack(pen, 0.72, 2.46, 4);
				stack(pen, 1.24, 2.42, 3);
				heap(pen, 2.42, 2.4, '#b7774f', '#dba57c', 0.95);
			},
			animate(pen, { time, working, full }) {
				if (!working || full >= 1) return;
				const at = Math.floor(time * 0.3) % 3;
				for (const [i, x] of [0.92, 1.33, 1.74].entries()) fire(pen, 1.915, x + 0.03, x + 0.27, i === at ? 0.42 : 0.2, time + i);
				smoke(pen, 1.44, 0.9, 3.25, time);
				smoke(pen, 1.46, 0.88, 3.3, time + 1.7);
			}
		}
	],
	steelworks: [
		{
			tall: 4.1,
			draw(pen) {
				const [brick, slate] = ['#8f5546', '#566176'];
				pen.flat(0.04, 0.04, 2.92, 2.92, '#8b8479');
				pen.shadow(0.2, 0.2, 2.5, 1.9, 2);
				// The chimney at the back.
				pen.drum(0.52, 0.5, 0, 0.27, 3.5, '#a4604c', 0.18);
				for (const z of [2.9, 3.3]) pen.drum(0.52, 0.5, z, 0.22, 0.09, '#e3d3b4');
				pen.disc(0.52, 0.5, 3.51, 0.12, '#2a2226');
				pen.box(0.25, 0.8, 0, 2.4, 1.5, 1.25, brick);
				for (let z = 0.16; z < 1.2; z += 0.14) pen.line([[0.25, 2.3, z], [2.65, 2.3, z], [2.65, 0.8, z]], shade(brick, -0.18), 0.8, 'butt');
				// Three roofs like the teeth of a saw, glass on their steep side.
				for (let i = 0; i < 3; i++) {
					const [x, w] = [0.25 + i * 0.8, 0.8];
					pen.face([[x, 2.3, 1.25], [x + w, 2.3, 1.25], [x + w, 2.3, 1.78]], shade(brick, 0.06));
					pen.face([[x, 0.76, 1.25], [x, 2.36, 1.25], [x + w, 2.36, 1.8], [x + w, 0.76, 1.8]], shade(slate, 0.2));
					pen.wallX(x + w + 0.005, 0.8, 2.3, 1.27, 1.78, '#a9cdd6');
					for (const y of [1.18, 1.55, 1.92]) pen.line([[x + w + 0.01, y, 1.27], [x + w + 0.01, y, 1.78]], '#4a5568', 1.4, 'butt');
				}
				for (const y of [1.02, 1.62]) windowX(pen, 2.65, y, 0.4, 0.36, 0.5);
				windowY(pen, 2.3, 2.02, 0.42, 0.36, 0.5);
				// The opening of the furnace.
				pen.wallY(2.31, 0.5, 1.7, 0, 0.94, '#33262a');
				pen.box(0.42, 2.26, 0.94, 1.36, 0.1, 0.12, '#7b8aa0');
				// Bars of steel, a heap of coal and one of iron.
				for (let i = 0; i < 6; i++) pen.box(2.04 + (i % 3) * 0.22, 2.48, Math.floor(i / 3) * 0.12, 0.17, 0.46, 0.1, i % 2 ? '#a9b8cc' : '#8fa0b8');
				for (const [x, y, r, color] of [[0.3, 2.62, 0.17, '#33323c'], [0.5, 2.74, 0.13, '#33323c'], [0.98, 2.68, 0.15, '#b0563a'], [1.16, 2.78, 0.11, '#b0563a']] as const) pen.ball(x, y, r * 0.45, r, color, 0.74);
			},
			animate(pen, { time, working, full }) {
				const hot = working && full < 1;
				const flicker = hot ? 0.8 + Math.sin(time * 9) * 0.1 + Math.sin(time * 5.3) * 0.1 : 0;
				if (hot) {
					pen.ctx.globalAlpha *= flicker;
					pen.wallY(2.32, 0.62, 1.32, 0.04, 0.66, '#f0702a');
					pen.wallY(2.325, 0.72, 1.2, 0.08, 0.5, '#ffc04a');
					pen.wallY(2.33, 0.82, 1.08, 0.1, 0.36, '#fff0b8');
					pen.ctx.globalAlpha /= flicker;
					for (let i = 0; i < 7; i++) {
						const t = (time * 0.9 + i / 7) % 1;
						pen.at(0.96 + Math.sin(i * 2.4) * 0.3 * t, 2.36 + t * 0.4, 0.3 + t * 0.9 - t * t * 1.1, () => {
							pen.ctx.fillStyle = `rgba(255, 190, 80, ${1 - t})`;
							pen.ctx.fillRect(-1.2, -1.2, 2.6, 2.6);
						});
					}
					smoke(pen, 0.52, 0.5, 3.55, time);
					smoke(pen, 0.54, 0.48, 3.6, time + 2.1);
				}
				// The ladle that hangs in front of it.
				const swing = hot ? Math.sin(time * 0.8) * 0.08 : 0;
				pen.line([[1.46 + swing, 2.34, 0.92], [1.46 + swing, 2.34, 0.6]], '#1d1f2b', 1.4);
				pen.drum(1.46 + swing, 2.38, 0.34, 0.11, 0.26, '#6d7b91', 0.15, hot ? '#ffb347' : '#3d4252');
			}
		},
		{
			tall: 4.3,
			draw(pen) {
				pen.flat(0.04, 0.04, 2.92, 2.92, '#7d7a77');
				// Three stoves that heat the air, with domes on top.
				for (const [x, y] of [[0.42, 0.42], [1, 0.36], [1.58, 0.32]]) {
					pen.roundShadow(x, y, 0.28);
					pen.drum(x, y, 0, 0.26, 1.9, '#8a96ab');
					pen.ball(x, y, 1.92, 0.36, '#9aa6ba', 0.7);
					for (const z of [0.5, 1, 1.5]) pen.drum(x, y, z, 0.268, 0.05, '#5d6a80');
				}
				// The furnace itself, wide in the middle.
				pen.roundShadow(1.24, 1.36, 0.7);
				pen.drum(1.2, 1.32, 0, 0.6, 0.5, '#8f5546');
				pen.drum(1.2, 1.32, 0.5, 0.52, 0.6, STEEL, 0.62);
				pen.drum(1.2, 1.32, 1.1, 0.62, 1.5, shade(STEEL, 0.06), 0.34);
				for (const [z, r] of [[1.1, 0.64], [1.7, 0.51], [2.2, 0.42]]) pen.drum(1.2, 1.32, z, r, 0.07, '#3d4252');
				pen.drum(1.2, 1.32, 2.6, 0.38, 0.12, '#3d4252');
				pen.drum(1.2, 1.32, 2.72, 0.2, 0.5, STEEL, 0.16);
				// The pipe that goes round it and back to the stoves.
				pen.line([[1.2, 1.32, 3.2], [1.2, 1.32, 3.36], [1.72, 0.8, 3.36], [1.72, 0.44, 2.2]], '#8a96ab', 8);
				pen.line([[1.2, 1.32, 3.4], [1.72, 0.8, 3.4]], shade('#8a96ab', 0.35), 2.4);
				// The hall where it's poured.
				pen.shadow(1.7, 1.5, 1.1, 1.1, 0.9);
				bricks(pen, 1.7, 1.42, 0, 1.12, 1.1, 0.8, '#8f5546');
				pen.gable(1.7, 1.42, 0.8, 1.12, 1.1, 0.4, 'x', '#566176', '#8f5546', 0.08);
				for (const y of [1.6, 2.06]) windowX(pen, 2.82, y, 0.26, 0.28, 0.36);
				pen.wallY(2.53, 1.86, 2.5, 0, 0.62, '#33262a');
				// Red-hot bars on the ground, and cold ones in a stack.
				for (let i = 0; i < 8; i++) pen.box(0.14 + (i % 4) * 0.2, 2.42, Math.floor(i / 4) * 0.12, 0.16, 0.46, 0.1, i % 2 ? '#a9b8cc' : '#8fa0b8');
				heap(pen, 0.42, 1.98, '#33323c', '#7d8294', 0.8);
				pen.box(1.06, 2.5, 0, 0.6, 0.36, 0.06, '#4b4a50');
			},
			animate(pen, { time, working, full }) {
				const hot = working && full < 1;
				// A skip goes up the slope to the top and down again.
				pen.line([[0.3, 2, 0.1], [1.06, 1.46, 2.72]], '#3d4252', 5, 'butt');
				pen.line([[0.3, 2, 0.14], [1.06, 1.46, 2.76]], '#7f8ea6', 2, 'butt');
				const t = hot ? Math.abs(((time * 0.18) % 2) - 1) : 0;
				pen.box(0.3 + t * 0.7 - 0.09, 2 - t * 0.5 - 0.09, 0.14 + t * 2.5, 0.2, 0.2, 0.18, '#c98a1b', t > 0.5 ? '#2f2c33' : '#b0563a');
				if (!hot) return;
				fire(pen, 2.535, 1.94, 2.42, 0.42, time);
				pen.line([[2.1, 2.54, 0.05], [1.62, 2.68, 0.07], [1.2, 2.68, 0.07]], '#ff9a3c', 4);
				pen.line([[2.1, 2.54, 0.06], [1.62, 2.68, 0.08], [1.2, 2.68, 0.08]], '#ffe39a', 1.6);
				sparks(pen, 2.1, 2.54, 0.3, time);
				smoke(pen, 1.2, 1.32, 3.3, time);
				smoke(pen, 1, 0.36, 2.2, time + 1.1);
			}
		}
	],
	glassworks: [
		{
			tall: 3.2,
			draw(pen) {
				const wall = '#a86b4b';
				pen.flat(0.04, 0.04, 2.92, 2.92, '#b9a98a');
				// The cone over the furnace, with the shop built up against it.
				pen.roundShadow(1, 0.98, 0.84);
				pen.drum(0.98, 0.96, 0, 0.8, 0.5, wall, 0.78);
				pen.drum(0.98, 0.96, 0.5, 0.78, 1.9, shade(wall, 0.05), 0.26);
				for (const [z, r] of [[0.5, 0.79], [1.1, 0.62], [1.7, 0.45]]) pen.drum(0.98, 0.96, z, r, 0.05, shade(wall, -0.22));
				pen.drum(0.98, 0.96, 2.38, 0.29, 0.1, '#e3d3b4');
				pen.disc(0.98, 0.96, 2.485, 0.19, '#2a2226');
				pen.shadow(1.3, 1.1, 1.4, 1, 0.8);
				bricks(pen, 1.3, 1.02, 0, 1.44, 1, 0.8, wall);
				pen.gable(1.3, 1.02, 0.8, 1.44, 1, 0.46, 'x', '#4f7f7a', wall, 0.09);
				pen.wallY(2.03, 1.42, 2.06, 0, 0.6, '#33262a');
				windowY(pen, 2.02, 2.26, 0.26, 0.32, 0.34);
				windowX(pen, 2.74, 1.34, 0.26, 0.36, 0.34);
				panes(pen, 1.7, 2.42);
				heap(pen, 0.52, 2.2, '#e3c98c', '#f8ebc0', 1.05);
				heap(pen, 1.2, 2.56, '#33323c', '#7d8294', 0.66);
			},
			animate(pen, { time, working, full }) {
				if (!working || full >= 1) return;
				fire(pen, 2.04, 1.5, 1.92, 0.42, time);
				// Somebody's always blowing a new one.
				const r = 0.05 + 0.07 * Math.abs(Math.sin(time * 0.8));
				pen.line([[1.72, 2.1, 0.5], [1.72, 2.4, 0.36]], '#5d6474', 2);
				pen.ball(1.72, 2.44, 0.34, r, '#ffb868');
				smoke(pen, 0.98, 0.96, 2.5, time);
			}
		},
		{
			tall: 4,
			draw(pen) {
				const wall = '#9c5f4a';
				pen.flat(0.04, 0.04, 2.92, 2.92, '#b9b5ad');
				chimney(pen, 0.46, 0.44, 3.4, 0.22);
				chimney(pen, 1.06, 0.4, 3.1, 0.2);
				pen.shadow(0.2, 0.7, 2.5, 1.5, 1.4);
				bricks(pen, 0.2, 0.76, 0, 2.56, 1.44, 1.1, wall);
				sawRoof(pen, 0.2, 0.76, 1.1, 2.56, 1.44, 4, wall, '#4f7f7a', '#c6eef0');
				for (const x of [1.36, 1.8, 2.24]) archY(pen, 2.21, x, 0.24, 0.3, 0.62, '#c6eef0');
				for (const y of [0.96, 1.4, 1.82]) windowX(pen, 2.76, y, 0.34, 0.26, 0.5);
				pen.wallY(2.21, 0.34, 1.14, 0, 0.78, '#33262a');
				pen.box(0.28, 2.18, 0.78, 0.92, 0.08, 0.1, STEEL);
				panes(pen, 1.36, 2.5, 6);
				panes(pen, 2.24, 2.5, 4);
				heap(pen, 0.5, 2.62, '#e3c98c', '#f8ebc0', 0.95);
			},
			animate(pen, { time, working, full }) {
				if (!working || full >= 1) return;
				fire(pen, 2.22, 0.42, 1.06, 0.56, time);
				// A ribbon of glass that keeps coming out.
				pen.line([[0.74, 2.24, 0.16], [0.98, 2.5, 0.14], [1.4, 2.62, 0.12]], '#ffb868', 5);
				pen.line([[0.98, 2.5, 0.15], [1.4, 2.62, 0.13]], '#e8f8fa', 2.4);
				smoke(pen, 0.46, 0.44, 3.45, time);
				smoke(pen, 1.06, 0.4, 3.15, time + 1.4);
			}
		}
	],
	works: [
		{
			tall: 2.9,
			draw(pen) {
				const wall = '#8f5b4c';
				pen.flat(0.04, 0.04, 2.92, 2.92, '#a9a49a');
				chimney(pen, 0.4, 0.42, 2.4, 0.18);
				pen.shadow(0.2, 0.6, 2.5, 1.5, 1.2);
				bricks(pen, 0.2, 0.62, 0, 2.56, 1.5, 0.98, wall);
				sawRoof(pen, 0.2, 0.62, 0.98, 2.56, 1.5, 3, wall);
				for (const x of [1.36, 1.8, 2.24]) archY(pen, 2.13, x, 0.22, 0.3, 0.56);
				for (const y of [0.84, 1.24, 1.64]) windowX(pen, 2.76, y, 0.3, 0.26, 0.46);
				pen.wallY(2.13, 0.36, 1.12, 0, 0.72, '#2f2a2e');
				pen.wallX(2.77, 0.62, 0.7, 0, 0.98, shade(wall, -0.4));
				crates(pen, 2.2, 2.42, 3);
				// Big gears, waiting to be fetched.
				for (const [x, z, r] of [[1.42, 0.24, 0.24], [1.72, 0.18, 0.18]]) {
					steelWheel(pen, x, 2.62, z, r, 0.2);
					for (let i = 0; i < 10; i++) pen.ball(x + Math.cos(i * 0.628) * r, 2.62, z + Math.sin(i * 0.628) * r, 0.035, '#2f3340');
				}
			},
			animate(pen, { time, working, full }) {
				const busy = working && full < 1;
				// The shaft with its belts, seen through the door.
				for (const [x, r, s] of [[0.56, 0.12, 5], [0.9, 0.17, 3.4]]) steelWheel(pen, x, 2.14, 0.44, r, busy ? time * s : 0.3);
				pen.line([[0.44, 2.15, 0.62], [1.06, 2.15, 0.62]], '#93a3ba', 2, 'butt');
				// A hammer that comes down in front.
				const down = busy ? Math.max(0, Math.sin(time * 4)) * 0.2 : 0;
				pen.box(0.46, 2.4, 0, 0.34, 0.28, 0.16, '#3d4252');
				pen.line([[0.5, 2.44, 0.1], [0.5, 2.44, 0.76], [0.78, 2.44, 0.76]], STEEL, 4, 'butt');
				pen.box(0.56, 2.46, 0.4 - down, 0.16, 0.14, 0.2, '#93a3ba');
				if (!busy) return;
				if (down > 0.16) sparks(pen, 0.64, 2.56, 0.2, time * 2);
				smoke(pen, 0.4, 0.42, 2.45, time);
			}
		},
		{
			tall: 3.2,
			draw(pen) {
				const [frame, wall] = ['#4f6f86', '#c3b7a2'];
				pen.flat(0.04, 0.04, 2.92, 2.92, '#b9bdc4');
				pen.shadow(0.16, 0.3, 2.6, 1.9, 2);
				bricks(pen, 0.16, 0.26, 0, 2.66, 1.9, 0.4, '#8f5b4c');
				pen.box(0.16, 0.26, 0.4, 2.66, 1.9, 1.2, wall);
				// Almost all of it is window.
				for (let i = 0; i < 6; i++) {
					const x = 0.24 + i * 0.43;
					if (i < 2) continue;
					pen.wallY(2.17, x, x + 0.34, 0.46, 1.5, '#bfe3ea');
					for (const z of [0.72, 0.98, 1.24]) pen.line([[x, 2.175, z], [x + 0.34, 2.175, z]], frame, 1.2, 'butt');
					pen.line([[x + 0.17, 2.175, 0.46], [x + 0.17, 2.175, 1.5]], frame, 1.2, 'butt');
				}
				for (let i = 0; i < 4; i++) {
					const y = 0.36 + i * 0.44;
					pen.wallX(2.83, y, y + 0.34, 0.46, 1.5, '#8fc0cc');
					for (const z of [0.72, 0.98, 1.24]) pen.line([[2.835, y, z], [2.835, y + 0.34, z]], frame, 1.2, 'butt');
				}
				pen.gable(0.16, 0.26, 1.6, 2.66, 1.9, 0.62, 'x', '#5f7486', wall, 0.08);
				pen.face([[0.5, 1.88, 1.77], [2.5, 1.88, 1.77], [2.5, 1.5, 2.02], [0.5, 1.5, 2.02]], '#cdeef2');
				pen.wallY(2.175, 0.26, 1.06, 0, 1.3, '#2f2a2e');
				pen.box(0.2, 2.14, 1.3, 0.92, 0.08, 0.12, '#f4bf3a');
				crates(pen, 1.3, 2.4, 3);
				crates(pen, 1.8, 2.44, 2);
				for (const [x, z, r] of [[2.44, 0.22, 0.22], [2.68, 0.15, 0.15]]) steelWheel(pen, x, 2.66, z, r, 0.2);
			},
			animate(pen, { time, working, full }) {
				const busy = working && full < 1;
				// A crane on rails brings out one after the other.
				const out = busy ? Math.abs(((time * 0.3) % 2) - 1) : 0.3;
				for (const x of [0.3, 1.02]) pen.line([[x, 2.16, 1.14], [x, 2.9, 1.14]], '#c98a1b', 4, 'butt');
				const y = 2.3 + out * 0.5;
				pen.line([[0.28, y, 1.2], [1.04, y, 1.2]], '#e0a030', 6, 'butt');
				pen.line([[0.66, y, 1.16], [0.66, y, 0.66]], '#3d4252', 1.4);
				steelWheel(pen, 0.66, y, 0.46, 0.2, busy ? time * 0.6 : 0.2);
				if (!busy) return;
				pen.wallY(2.18, 0.36, 0.96, 0.04, 0.2, '#ffe7a1');
				if (Math.sin(time * 5) > 0.2) glow(pen, 0.5, 2.2, 0.5, 16, '190, 225, 255', 0.9);
			}
		}
	],
	dynamo: [
		{
			tall: 4.9,
			draw(pen) {
				const wall = '#9a5744';
				pen.flat(0.04, 0.04, 2.92, 2.92, '#a9a49a');
				for (const x of [0.5, 1.2]) chimney(pen, x, 0.42, 4.3, 0.24);
				pen.shadow(0.18, 0.66, 2, 1.4, 1.7);
				bricks(pen, 0.18, 0.68, 0, 1.86, 1.44, 1.6, wall);
				pen.box(0.12, 0.62, 1.6, 1.98, 1.56, 0.12, '#f3e6cc');
				pen.flat(0.2, 0.7, 1.82, 1.4, '#7c8492', 1.725);
				for (const x of [0.5, 1.24]) pen.gable(x, 0.9, 1.72, 0.44, 1, 0.2, 'y', '#a9cdd6', '#7c8492', 0.02);
				for (const x of [0.32, 0.9, 1.48]) archY(pen, 2.13, x, 0.3, 0.38, 1.04);
				for (const y of [0.9, 1.42]) {
					pen.wallX(2.05, y, y + 0.4, 0.3, 1.2, '#f1d389');
					pen.line([[2.055, y + 0.2, 0.3], [2.055, y + 0.2, 1.2]], '#d9cdbf', 1.4, 'butt');
					pen.line([[2.055, y, 0.75], [2.055, y + 0.4, 0.75]], '#d9cdbf', 1.4, 'butt');
				}
				doorY(pen, 2.13, 0.94, '#2f5d50', 0.3, 0.2);
				// Outside: transformers behind a low rail.
				for (const y of [0.9, 1.5]) {
					pen.box(2.3, y, 0, 0.44, 0.4, 0.5, '#5d7a6e');
					for (let i = 1; i < 5; i++) pen.line([[2.3 + i * 0.088, y + 0.405, 0.06], [2.3 + i * 0.088, y + 0.405, 0.46]], shade('#5d7a6e', -0.3), 1.6, 'butt');
					for (const x of [2.38, 2.52, 2.66]) {
						pen.drum(x, y + 0.2, 0.5, 0.045, 0.26, '#d9cdbf');
						pen.ball(x, y + 0.2, 0.8, 0.05, '#c4763f');
					}
				}
				heap(pen, 0.5, 2.56, '#33323c', '#7d8294', 0.95);
				pen.drum(1.4, 2.6, 0, 0.24, 0.36, '#4c7a8c');
				pen.disc(1.4, 2.6, 0.365, 0.18, '#5fa8cf');
				pen.line([[2.52, 2.4, 0], [2.52, 2.4, 1.9]], '#5d6474', 4, 'butt');
				pen.line([[2.34, 2.4, 1.72], [2.7, 2.4, 1.72]], '#5d6474', 3.4, 'butt');
			},
			animate(pen, { time, working }) {
				if (!working) return;
				smoke(pen, 0.5, 0.42, 4.35, time);
				smoke(pen, 1.2, 0.42, 4.35, time + 1.6);
				// The big wheel behind the windows, and a hum in the air.
				for (const x of [0.51, 1.09, 1.67]) glow(pen, x, 2.14, 0.8, 26, '255, 226, 150', 0.35 + Math.sin(time * 7 + x) * 0.06);
				steelWheel(pen, 1.09, 2.135, 0.72, 0.17, time * 5);
				if (Math.sin(time * 3.1) > 0.92) for (const y of [1.1, 1.7]) pen.line([[2.38, y, 0.84], [2.45, y, 0.92], [2.52, y, 0.83]], '#cfeaff', 1.8);
			}
		}
	],
	pylon: [
		{
			tall: 2.7,
			draw(pen) {
				const at = (x: number, y: number, z: number): [number, number, number] => {
					const lean = 1 - Math.min(1, z / 2.2) * 0.82;
					return [0.5 + (x - 0.5) * lean, 0.5 + (y - 0.5) * lean, z];
				};
				pen.roundShadow(0.52, 0.5, 0.34);
				for (const [x, y, tone] of [[0.2, 0.2, -0.35], [0.8, 0.2, -0.3], [0.2, 0.8, 0.1], [0.8, 0.8, -0.05]]) {
					pen.box(x - 0.07, y - 0.07, 0, 0.14, 0.14, 0.07, STONE);
					pen.line([at(x, y, 0.05), at(x, y, 2.3)], shade(STEEL, tone), 2.6, 'butt');
				}
				for (let i = 0; i < 5; i++) {
					const [a, b] = [i * 0.44 + 0.06, (i + 1) * 0.44];
					pen.line([at(0.2, 0.8, a), at(0.8, 0.8, b), at(0.8, 0.2, a)], shade(STEEL, 0.1), 1.3, 'butt');
					pen.line([at(0.2, 0.8, b), at(0.8, 0.8, a), at(0.8, 0.2, b)], shade(STEEL, -0.06), 1.3, 'butt');
				}
				for (const [z, w] of [[1.86, 0.46], [2.24, 0.34]]) {
					pen.line([[0.5 - w, 0.5 + w, z], [0.5 + w, 0.5 - w, z]], STEEL, 3, 'butt');
					for (const s of [-1, 1]) {
						pen.line([[0.5 + s * w, 0.5 - s * w, z], [0.5 + s * w, 0.5 - s * w, z - 0.16]], '#e8dfd0', 3);
					}
				}
			}
		}
	]
};
