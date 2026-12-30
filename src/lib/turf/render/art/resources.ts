import type { resources } from '../../buildings/resources.ts';
import { shade } from '../iso.ts';
import { bees, crop, DARK_WOOD, GLASS, log, planks, STONE, windowX, WOOD } from '../parts.ts';
import type { ArtFor } from './art.ts';

export const resourcesArt: ArtFor<typeof resources> = {
	garden: [
		{
			tall: 0.8,
			stages: true,
			draw(pen, { stage }) {
				pen.face([[0.2, 0.3, 0], [0.9, 0.14, 0], [1.72, 0.22, 0], [1.86, 0.9, 0], [1.74, 1.66, 0], [1, 1.84, 0], [0.3, 1.72, 0], [0.12, 1, 0]], '#7d5b3d');
				for (let row = 0; row < 3; row++) {
					const y = 0.46 + row * 0.5;
					pen.line([[0.42, y, 0.03], [1.56 - (row % 2) * 0.12, y + 0.04, 0.03]], '#5f4129', 11);
					pen.line([[0.42, y - 0.03, 0.07], [1.56 - (row % 2) * 0.12, y + 0.01, 0.07]], '#74512f', 6);
					// Not everything comes up.
					for (let i = 0; i < 4; i++) if ((row * 4 + i) % 5 !== 3) pen.at(0, 0, -0.14, () => crop(pen, 'cabbage', 0.46 + i * 0.34, y, stage, row * 4 + i));
				}
				// A fork, left standing.
				pen.line([[1.72, 1.5, 0], [1.72, 1.5, 0.62]], '#b98d5b', 2.6);
				pen.line([[1.72, 1.43, 0.63], [1.72, 1.57, 0.63]], '#b98d5b', 2.6);
				pen.line([[1.66, 1.5, 0.12], [1.78, 1.5, 0.12]], '#8a92a0', 2.4);
			}
		},
		{
			tall: 0.9,
			stages: true,
			draw(pen, { stage }) {
				pen.flat(0.05, 0.05, 1.9, 1.9, '#c9b48a');
				for (const [bed, y] of [0.12, 1.08].entries()) {
					pen.shadow(0.12, y, 1.76, 0.78, 0.26);
					pen.box(0.12, y, 0, 1.76, 0.78, 0.24, WOOD);
					pen.flat(0.2, y + 0.08, 1.6, 0.62, '#5d3d2b', 0.24);
					for (let row = 0; row < 2; row++) for (let i = 0; i < 4; i++) {
						pen.at(0, 0, 0.05, () => crop(pen, 'tomato', 0.4 + i * 0.4, y + 0.24 + row * 0.32, stage, bed * 8 + row * 4 + i));
					}
				}
			}
		},
		{
			tall: 1,
			stages: true,
			draw(pen, { stage }) {
				pen.shadow(0.05, 0.05, 1.9, 1.9, 0.3);
				pen.box(0.05, 0.05, 0, 1.9, 1.9, 0.22, '#a7adb9', '#c3c9d2');
				pen.flat(0.18, 0.18, 1.64, 1.64, '#5d3d2b', 0.22);
				for (let row = 0; row < 3; row++) pen.box(0.24, 0.27 + row * 0.53, 0.2, 1.52, 0.36, 0.07, '#6f4a33', '#7d5539');
				for (let row = 0; row < 3; row++) for (let i = 0; i < 4; i++) pen.at(0, 0, 0.07, () => crop(pen, 'pumpkin', 0.42 + i * 0.38, 0.45 + row * 0.53, stage, row * 4 + i));
				for (const [x, y] of [[0.05, 1.75], [1.75, 1.75], [1.75, 0.05]]) {
					pen.box(x, y, 0, 0.2, 0.2, 0.34, '#949ba8');
					pen.ball(x + 0.1, y + 0.1, 0.4, 0.09, '#c3c9d2');
				}
			}
		},
		{
			tall: 1.7,
			stages: true,
			draw(pen, { stage }) {
				const steel = '#8fa0b0';
				const [a, b, w, d, h] = [0.12, 0.18, 1.76, 1.62, 0.78];
				pen.shadow(a, b, w, d, 1);
				pen.box(a, b, 0, w, d, 0.24, '#b0644c');
				pen.flat(a + 0.08, b + 0.08, w - 0.16, d - 0.16, '#5d3d2b', 0.24);
				for (let row = 0; row < 3; row++) for (let i = 0; i < 4; i++) pen.at(0, 0, 0.05, () => crop(pen, 'tomato', 0.4 + i * 0.4, 0.42 + row * 0.5, stage, row * 4 + i));
				// Glass is only a tint: what grows inside shows through.
				const { ctx } = pen;
				ctx.save();
				ctx.globalAlpha *= 0.34;
				pen.wallY(b + d, a, a + w, 0.24, h, '#d8f0f2');
				pen.wallX(a + w, b, b + d, 0.24, h, '#9fc6cf');
				pen.gable(a, b, h, w, d, 0.6, 'x', '#c4e6ea', '#9fc6cf', 0);
				ctx.restore();
				const m = b + d / 2;
				const bar = (points: [number, number, number][]) => pen.line(points, steel, 1.8, 'butt');
				for (let i = 0; i <= 4; i++) {
					const x = a + (w * i) / 4;
					bar([[x, b + d, 0.24], [x, b + d, h], [x, m, h + 0.6]]);
				}
				for (let i = 0; i <= 3; i++) bar([[a + w, b + (d * i) / 3, 0.24], [a + w, b + (d * i) / 3, h + (i % 3 ? 0.4 : 0)]]);
				for (const z of [0.24, h]) bar([[a, b + d, z], [a + w, b + d, z], [a + w, b, z]]);
				bar([[a, (b + d + m) / 2, h + 0.3], [a + w, (b + d + m) / 2, h + 0.3]]);
				bar([[a + w, b + d, h], [a + w, m, h + 0.6], [a + w, b, h]]);
				pen.line([[a, m, h + 0.62], [a + w, m, h + 0.62]], shade(steel, 0.35), 3, 'butt');
				// The door stands open.
				pen.face([[0.84, b + d, 0], [0.84, b + d + 0.2, 0], [0.84, b + d + 0.2, 0.68], [0.84, b + d, 0.68]], shade(steel, 0.2));
				pen.wallY(b + d + 0.005, 0.84, 1.16, 0, 0.68, '#5b4a3a');
			}
		},
		{
			tall: 2,
			stages: true,
			draw(pen, { stage }) {
				const steel = '#7f8ea6';
				pen.flat(0.04, 0.04, 1.92, 1.92, '#c9ced7');
				pen.shadow(0.12, 0.12, 1.76, 1.5, 1.3);
				pen.box(0.12, 0.12, 0, 1.76, 1.54, 0.16, '#8d95a3');
				// Three shelves of plants, one above the other.
				for (const z of [0.16, 0.6, 1.04]) {
					pen.box(0.22, 0.24, z, 1.56, 1.3, 0.08, steel);
					pen.flat(0.27, 0.29, 1.46, 1.2, '#4c3626', z + 0.085);
					for (let row = 0; row < 2; row++) for (let i = 0; i < 5; i++) pen.at(0, 0, z - 0.12, () => crop(pen, i % 2 ? 'cabbage' : 'tomato', 0.42 + i * 0.3, 0.66 + row * 0.56, Math.max(1, stage), i + row * 5));
				}
				const { ctx } = pen;
				ctx.save();
				ctx.globalAlpha *= 0.3;
				pen.wallY(1.66, 0.12, 1.88, 0.16, 1.5, '#d8f0f2');
				pen.wallX(1.88, 0.12, 1.66, 0.16, 1.5, '#9fc6cf');
				pen.flat(0.12, 0.12, 1.76, 1.54, '#e2f6f8', 1.5);
				ctx.restore();
				const bar = (points: [number, number, number][], width = 2) => pen.line(points, steel, width, 'butt');
				for (const x of [0.12, 0.56, 1, 1.44, 1.88]) bar([[x, 1.66, 0.16], [x, 1.66, 1.5]]);
				for (const y of [0.12, 0.63, 1.14]) bar([[1.88, y, 0.16], [1.88, y, 1.5]]);
				bar([[0.12, 1.66, 1.5], [1.88, 1.66, 1.5], [1.88, 0.12, 1.5], [0.12, 0.12, 1.5], [0.12, 1.66, 1.5]], 3);
				pen.box(0.24, 1.74, 0, 0.3, 0.18, 0.34, '#4f7f6a');
			},
			animate(pen, { time, working }) {
				// Purple light on all of it, day and night.
				if (!working) return;
				pen.ctx.globalAlpha *= 0.75 + Math.sin(time * 3) * 0.05;
				for (const z of [0.56, 1, 1.44]) pen.line([[0.24, 1.6, z], [1.78, 1.6, z]], '#f3a6ff', 2.4, 'butt');
			}
		}
	],
	timber: [
		{
			tall: 1.1,
			draw(pen) {
				pen.face([[0.2, 0.3, 0], [1.5, 0.12, 0], [1.88, 1, 0], [1.5, 1.82, 0], [0.4, 1.76, 0], [0.1, 1, 0]], '#b99a68');
				for (const [y, z] of [[0.3, 0], [0.52, 0], [0.41, 0.19]]) log(pen, 0.32 + z * 0.2, y, z, 1.1);
				pen.roundShadow(1.05, 1.18, 0.27);
				pen.drum(1.05, 1.18, 0, 0.27, 0.32, '#8a5f38', 0.25, '#e2bb84');
				pen.disc(1.05, 1.18, 0.33, 0.13, '#c99d63');
				// Split wood lying around it.
				for (const [x, y, turn] of [[0.45, 1.2, 0.2], [0.62, 1.52, -0.1], [1.5, 1.5, 0.15], [1.62, 1.16, -0.15]]) {
					pen.line([[x - 0.13, y - turn, 0.05], [x + 0.13, y + turn, 0.05]], '#8f5d34', 7, 'butt');
					pen.line([[x - 0.13, y - turn, 0.09], [x + 0.13, y + turn, 0.09]], '#e2bb84', 4, 'butt');
				}
			},
			animate(pen, { time, working, full }) {
				const busy = working && full < 1;
				const beat = (time * 0.7) % 1;
				// Slowly up, fast down, then a rest in the wood.
				const up = !busy ? 0 : beat < 0.45 ? beat / 0.45 : beat < 0.55 ? 1 - (beat - 0.45) / 0.1 : 0;
				pen.at(1.05, 1.18, 0.34, () => {
					const { ctx } = pen;
					ctx.translate(13, -4 - up * 8);
					ctx.rotate(-0.5 + up * 1.4);
					ctx.fillStyle = '#8a5a34';
					ctx.fillRect(-13, -1.4, 24, 2.8);
					ctx.fillStyle = '#c0c7d1';
					ctx.beginPath();
					for (const [x, y] of [[-15, -3], [-10, -3], [-8, 7], [-16, 7]]) ctx.lineTo(x, y);
					ctx.fill();
				});
			}
		},
		{
			tall: 1.5,
			draw(pen) {
				pen.shadow(0.12, 0.12, 1.76, 0.9, 1.1);
				pen.flat(0.06, 0.06, 1.88, 1.88, '#b99a68');
				for (const x of [0.16, 1.74]) pen.box(x, 0.16, 0, 0.09, 0.09, 1.25, DARK_WOOD);
				for (const [y, z] of [[0.36, 0], [0.56, 0], [0.46, 0.19]]) log(pen, 0.4, y, z, 1.1);
				for (const x of [0.16, 1.74]) pen.box(x, 0.98, 0, 0.09, 0.09, 1, DARK_WOOD);
				pen.face([[0.06, 0.08, 1.32], [1.94, 0.08, 1.32], [1.94, 1.16, 1], [0.06, 1.16, 1]], '#7d8f5a');
				pen.rows([0.06, 1.16, 1], [1.94, 1.16, 1], [1.94, 0.08, 1.32], [0.06, 0.08, 1.32], '#66764a');
				pen.face([[0.06, 1.16, 1], [1.94, 1.16, 1], [1.94, 1.16, 0.94], [0.06, 1.16, 0.94]], '#57653f');
				// Two trestles with a trunk across.
				for (const x of [0.45, 1.45]) {
					pen.line([[x, 1.28, 0], [x, 1.66, 0.5]], DARK_WOOD, 4.5);
					pen.line([[x, 1.66, 0], [x, 1.28, 0.5]], WOOD, 4.5);
				}
				log(pen, 0.25, 1.47, 0.32, 1.4, 0.13);
			},
			animate(pen, { time, working, full }) {
				const busy = working && full < 1;
				const slide = busy ? Math.sin(time * 5) * 0.16 : 0;
				const bite = busy ? 0.44 : 0.62;
				pen.line([[0.92, 1.05 + slide, bite + 0.12], [0.92, 1.92 + slide, bite + 0.12]], '#e3e8ee', 4.5, 'butt');
				pen.line([[0.92, 1.05 + slide, bite + 0.07], [0.92, 1.92 + slide, bite + 0.07]], '#8a92a0', 1.4, 'butt');
				for (const y of [1.03, 1.94]) pen.line([[0.92, y + slide, bite + 0.04], [0.92, y + slide, bite + 0.3]], DARK_WOOD, 3.4);
				if (!busy) return;
				for (let i = 0; i < 4; i++) {
					const t = (time * 1.3 + i / 4) % 1;
					pen.at(0.92 + (i % 2) * 0.1, 1.6 + t * 0.2, 0.4 - t * 0.38, () => {
						pen.ctx.fillStyle = '#ecd09a';
						pen.ctx.fillRect(-1, -1, 2.4, 2.4);
					});
				}
			}
		},
		{
			tall: 1.7,
			draw(pen) {
				pen.shadow(0.1, 0.1, 1.8, 1.2, 1.3);
				pen.flat(0.06, 0.06, 1.88, 1.88, '#b99a68');
				pen.box(0.15, 0.15, 0, 0.1, 0.1, 1.05, DARK_WOOD);
				pen.box(1.75, 0.15, 0, 0.1, 0.1, 1.05, DARK_WOOD);
				pen.box(0.2, 0.2, 0, 1.55, 0.12, 0.95, WOOD);
				pen.box(0.35, 0.55, 0, 1.3, 0.42, 0.36, STONE);
				pen.box(0.15, 1.1, 0, 0.1, 0.1, 1.05, DARK_WOOD);
				pen.box(1.75, 1.1, 0, 0.1, 0.1, 1.05, DARK_WOOD);
				pen.gable(0.1, 0.1, 1.05, 1.8, 1.15, 0.5, 'x', '#4f7f8d', WOOD, 0.08);
				log(pen, 0.25, 1.72, 0, 1.2);
				log(pen, 0.25, 1.48, 0, 1.2);
				log(pen, 0.3, 1.6, 0.19, 1.15);
			},
			animate(pen, { time, working, full }) {
				const turning = working && full < 1;
				pen.at(1, 0.98, 0.42, () => {
					const { ctx } = pen;
					ctx.transform(1, 0.5, 0, 1, 0, 0);
					ctx.rotate(turning ? time * 9 : 0.3);
					ctx.beginPath();
					for (let i = 0; i < 24; i++) {
						const r = i % 2 ? 9 : 11.5;
						ctx.lineTo(Math.cos((i / 24) * Math.PI * 2) * r, Math.sin((i / 24) * Math.PI * 2) * r);
					}
					ctx.closePath();
					ctx.fillStyle = '#dfe4ea';
					ctx.fill();
					ctx.fillStyle = '#8a92a0';
					ctx.fillRect(-1.2, -7, 2.4, 14);
				});
				if (!turning) return;
				for (let i = 0; i < 5; i++) {
					const t = (time * 1.6 + i / 5) % 1;
					pen.at(1.2 + t * 0.4, 1 + t * 0.3, 0.5 + t * 0.4 - t * t * 0.8, () => {
						pen.ctx.fillStyle = '#ecd09a';
						pen.ctx.fillRect(-1, -1, 2.4, 2.4);
					});
				}
			}
		},
		{
			tall: 1.9,
			draw(pen) {
				const [wall, roof] = ['#a86b4b', '#5f6b80'];
				pen.flat(0.04, 0.04, 1.92, 1.92, '#b99a68');
				pen.shadow(0.12, 0.12, 1.7, 1, 1.4);
				pen.box(0.12, 0.12, 0, 1.76, 0.95, 1.05, wall);
				for (let z = 0.16; z < 1; z += 0.15) pen.line([[0.12, 1.07, z], [1.88, 1.07, z], [1.88, 0.12, z]], shade(wall, -0.18), 0.8, 'butt');
				// The front is one wide opening, with the saw in it.
				pen.wallY(1.08, 0.28, 1.72, 0, 0.86, '#3b3230');
				pen.box(0.24, 1.02, 0.86, 1.52, 0.08, 0.1, '#7b8aa0');
				windowX(pen, 1.88, 0.42, 0.4, 0.3, 0.34);
				pen.gable(0.12, 0.12, 1.05, 1.76, 0.95, 0.5, 'x', roof, wall, 0.09);
				// Sawn boards in a neat stack.
				for (let i = 0; i < 4; i++) pen.box(1.16, 1.5, i * 0.09, 0.72, 0.34, 0.07, i % 2 ? '#d9b27a' : '#e6c592');
				log(pen, 0.14, 1.84, 0, 0.8);
				log(pen, 0.14, 1.62, 0, 0.8);
				log(pen, 0.18, 1.73, 0.19, 0.75);
			},
			animate(pen, { time, working, full }) {
				const busy = working && full < 1;
				const up = busy ? Math.sin(time * 9) * 0.09 : 0;
				// Three blades in one frame, going up and down through the trunk.
				const slide = busy ? (time * 0.16) % 0.5 : 0.2;
				log(pen, 0.42 + slide * 0.6, 1.2, 0.16, 0.7, 0.12);
				for (const x of [0.86, 0.98, 1.1]) pen.line([[x, 1.14, 0.12 + up], [x, 1.14, 0.7 + up]], '#dfe4ea', 2.4, 'butt');
				for (const z of [0.1, 0.72]) pen.line([[0.78, 1.14, z + up], [1.18, 1.14, z + up]], '#5d6474', 4, 'butt');
				if (!busy) return;
				for (let i = 0; i < 6; i++) {
					const t = (time * 1.5 + i / 6) % 1;
					pen.at(0.9 + (i % 3) * 0.1, 1.2 + t * 0.3, 0.3 - t * 0.28, () => {
						pen.ctx.fillStyle = '#ecd09a';
						pen.ctx.fillRect(-1, -1, 2.4, 2.4);
					});
				}
			},
			yard: {
				x: 0.92,
				y: 0.12,
				back(pen) {
					pen.flat(0.04, 0.04, 2.92, 2.92, '#b99a68');
					// Trunks, piled up as high as they'll go.
					pen.shadow(0.14, 0.2, 0.7, 1.5, 0.7);
					for (let row = 0; row < 4; row++) for (let i = 0; i < 6 - row; i++) log(pen, 0.12, 0.3 + (i + row / 2) * 0.24, row * 0.19, 0.72);
				},
				front(pen) {
					// Boards laid out to dry.
					for (const x of [0.16, 1.12]) for (let i = 0; i < 5; i++) pen.box(x, 2.3, i * 0.1, 0.82, 0.44, 0.07, i % 2 ? '#d9b27a' : '#e6c592');
					// A crane for the trunks.
					pen.box(2.3, 2.42, 0, 0.34, 0.34, 0.14, '#5d6474');
					pen.line([[2.47, 2.59, 0.1], [2.47, 2.59, 1.34]], '#c98a1b', 5, 'butt');
					pen.line([[2.47, 2.59, 1.3], [1.8, 2.3, 1.5]], '#e0a030', 4, 'butt');
					pen.line([[2.47, 2.59, 0.86], [2.1, 2.43, 1.4]], '#a87514', 2.4, 'butt');
					pen.line([[1.82, 2.31, 1.5], [1.82, 2.31, 0.98]], '#3d4252', 1.3);
					log(pen, 1.5, 2.31, 0.78, 0.62);
				}
			}
		}
	],
	beehive: [
		{
			tall: 1.1,
			draw(pen) {
				const straw = '#dcaa4e';
				pen.roundShadow(0.5, 0.5, 0.36);
				for (const [x, y] of [[0.24, 0.24], [0.68, 0.24], [0.24, 0.68], [0.68, 0.68]]) pen.box(x, y, 0, 0.08, 0.08, 0.24, DARK_WOOD);
				pen.box(0.16, 0.16, 0.22, 0.68, 0.68, 0.08, WOOD);
				for (let i = 0; i < 5; i++) pen.drum(0.5, 0.5, 0.3 + i * 0.12, 0.31 * Math.sqrt(1 - (i / 5) ** 2 * 0.85), 0.13, i % 2 ? shade(straw, -0.12) : straw);
				pen.at(0.68, 0.74, 0.44, () => {
					pen.ctx.beginPath();
					pen.ctx.ellipse(-4, -1, 3, 3.6, 0, 0, Math.PI * 2);
					pen.ctx.fillStyle = '#4a2f1c';
					pen.ctx.fill();
				});
			},
			animate(pen, { time, working }) {
				if (working) bees(pen, time);
			}
		},
		{
			tall: 1.3,
			draw(pen) {
				pen.shadow(0.2, 0.2, 0.6, 0.6, 0.9);
				for (const [x, y] of [[0.22, 0.22], [0.7, 0.22], [0.22, 0.7], [0.7, 0.7]]) pen.box(x, y, 0, 0.08, 0.08, 0.16, DARK_WOOD);
				for (const [i, color] of ['#f4f1ea', '#8fc0d6', '#f2cf6b'].entries()) {
					pen.box(0.2, 0.2, 0.16 + i * 0.25, 0.6, 0.6, 0.25, color);
					pen.line([[0.2, 0.8, 0.17 + i * 0.25], [0.8, 0.8, 0.17 + i * 0.25], [0.8, 0.2, 0.17 + i * 0.25]], shade(color, -0.3), 1.2, 'butt');
					pen.line([[0.42, 0.81, 0.3 + i * 0.25], [0.58, 0.81, 0.3 + i * 0.25]], '#4a2f1c', 2.4);
				}
				pen.box(0.14, 0.14, 0.91, 0.72, 0.72, 0.08, '#8d95a3');
			},
			animate(pen, { time, working }) {
				if (working) bees(pen, time);
			}
		},
		{
			tall: 1.6,
			draw(pen) {
				pen.shadow(0.12, 0.2, 0.76, 0.56, 1.1);
				for (const [x, y] of [[0.14, 0.24], [0.8, 0.24], [0.14, 0.7], [0.8, 0.7]]) pen.box(x, y, 0, 0.07, 0.07, 0.18, DARK_WOOD);
				pen.box(0.1, 0.2, 0.18, 0.8, 0.6, 0.74, '#d9b98c');
				// Six colonies, each behind its own front.
				for (const [i, color] of ['#e6c25f', '#8fc0d6', '#d98a78', '#9cc48a', '#f4f1ea', '#c9a5cf'].entries()) {
					const [x, z] = [0.14 + (i % 3) * 0.245, 0.24 + Math.floor(i / 3) * 0.33];
					pen.wallY(0.81, x, x + 0.22, z, z + 0.29, color);
					pen.line([[x + 0.05, 0.82, z + 0.07], [x + 0.17, 0.82, z + 0.07]], '#4a2f1c', 2.4, 'butt');
				}
				pen.gable(0.1, 0.2, 0.92, 0.8, 0.6, 0.34, 'x', '#5f6b80', '#d9b98c', 0.09);
			},
			animate(pen, { time, working }) {
				if (!working) return;
				bees(pen, time);
				bees(pen, time + 9);
			}
		}
	],
	sprinkler: [
		{
			tall: 0.8,
			draw(pen) {
				const metal = '#5f8f73';
				pen.disc(0.5, 0.5, 0, 0.44, '#6faa55');
				pen.roundShadow(0.5, 0.5, 0.2);
				pen.drum(0.5, 0.5, 0, 0.26, 0.08, shade(metal, -0.2));
				pen.drum(0.5, 0.5, 0.08, 0.09, 0.34, metal);
				pen.ball(0.5, 0.5, 0.46, 0.13, metal);
			},
			animate(pen, { time, working }) {
				const a = working ? time * 2.6 : 0.6;
				const [dx, dy] = [Math.cos(a), Math.sin(a)];
				pen.line([[0.5 - dx * 0.24, 0.5 - dy * 0.24, 0.52], [0.5 + dx * 0.24, 0.5 + dy * 0.24, 0.52]], '#d5dbe3', 3);
				if (!working) return;
				for (let i = 0; i < 26; i++) {
					const t = (i % 13) / 13;
					const lag = a - t * 1.1 + (i < 13 ? 0 : Math.PI);
					const d = 0.24 + t * 1.5;
					pen.at(0.5 + Math.cos(lag) * d, 0.5 + Math.sin(lag) * d, 0.52 + t * 0.75 - t * t * 1.25, () => {
						pen.ctx.fillStyle = `rgba(190, 228, 255, ${0.9 - t * 0.6})`;
						pen.ctx.fillRect(-1.2, -1.2, 2.6, 2.6);
					});
				}
			}
		},
		{
			tall: 1.3,
			draw(pen) {
				const iron = '#4c7a8c';
				pen.disc(0.5, 0.5, 0, 0.46, '#6faa55');
				pen.box(0.2, 0.2, 0, 0.6, 0.6, 0.12, STONE);
				pen.drum(0.5, 0.5, 0.12, 0.17, 0.1, shade(iron, -0.2));
				pen.drum(0.5, 0.5, 0.22, 0.1, 0.46, iron);
				pen.drum(0.5, 0.5, 0.68, 0.14, 0.08, shade(iron, 0.15));
				pen.cone(0.5, 0.5, 0.76, 0.13, 0.12, shade(iron, 0.1));
			},
			animate(pen, { time, working }) {
				const stroke = working ? Math.sin(time * 3) * 0.12 : 0;
				pen.line([[0.5, 0.5, 0.6], [0.3, 0.72, 0.62 + stroke], [0.22, 0.8, 0.44 + stroke]], '#2f4d5a', 3);
				const a = working ? time * 2.2 : 0.6;
				for (const turn of [0, Math.PI]) pen.line([[0.5, 0.5, 0.8], [0.5 + Math.cos(a + turn) * 0.26, 0.5 + Math.sin(a + turn) * 0.26, 0.84]], '#d5dbe3', 3);
				if (!working) return;
				for (let i = 0; i < 40; i++) {
					const t = (i % 20) / 20;
					const lag = a - t * 0.9 + (i < 20 ? 0 : Math.PI);
					const d = 0.26 + t * 1.8;
					pen.at(0.5 + Math.cos(lag) * d, 0.5 + Math.sin(lag) * d, 0.84 + t * 0.7 - t * t * 1.5, () => {
						pen.ctx.fillStyle = `rgba(190, 228, 255, ${0.9 - t * 0.6})`;
						pen.ctx.fillRect(-1.3, -1.3, 2.8, 2.8);
					});
				}
			}
		}
	]
};
