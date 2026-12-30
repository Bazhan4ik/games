import type { town } from '../../buildings/town.ts';
import { shade, type Pen } from '../iso.ts';
import { archY, bricks, courses, crates, CREAM, crop, DARK_WOOD, doorY, GLASS, glow, log, planks, smoke, STONE, wares, windowX, windowY, WOOD } from '../parts.ts';
import { drawTree } from '../props.ts';
import type { ArtFor } from './art.ts';

/** A window that's lit or not, for walls with a lot of them. */
const pane = (i: number) => (i * 7 % 5 < 3 ? GLASS : '#a9c3d2');

export const townArt: ArtFor<typeof town> = {
	house: [
		{
			tall: 2.2,
			draw(pen) {
				const [wall, roof] = ['#ab8558', '#8d7c5b'];
				pen.face([[0.2, 0.5, 0], [2.6, 0.3, 0], [2.85, 1.7, 0], [2.2, 2.8, 0], [0.5, 2.75, 0], [0.12, 1.6, 0]], '#b99a68');
				pen.shadow(0.55, 0.5, 1.9, 1.55, 1.3);
				pen.box(0.55, 0.5, 0, 1.9, 1.55, 0.98, wall);
				planks(pen, 0.55, 0.5, 0, 1.9, 1.55, 0.98, wall);
				doorY(pen, 2.05, 0.86, '#6d5a49', 0.42, 0.72);
				windowY(pen, 2.05, 1.72, 0.4, 0.34, 0.3);
				windowX(pen, 2.45, 1.05, 0.42);
				pen.drum(1.95, 0.85, 1.1, 0.075, 0.85, '#6d7483');
				pen.cone(1.95, 0.85, 1.95, 0.13, 0.12, '#59606f');
				pen.gable(0.55, 0.5, 0.98, 1.9, 1.55, 0.6, 'x', roof, wall, 0.17);
				// Patches on the roof, and a plank over the worst of it.
				const slope = (x: number, t: number): [number, number, number] => [x, 2.22 - 0.94 * t, 0.87 + 0.71 * t];
				pen.face([slope(0.75, 0.2), slope(1.15, 0.2), slope(1.15, 0.55), slope(0.75, 0.55)], '#b8935d');
				pen.face([slope(1.7, 0.45), slope(2.2, 0.4), slope(2.2, 0.75), slope(1.72, 0.8)], '#74809a');
				pen.line([slope(1.25, 0.1), slope(1.5, 0.85)], '#c9a36b', 4, 'butt');
				pen.drum(0.36, 2.2, 0, 0.17, 0.36, '#8a5a34');
				pen.disc(0.36, 2.2, 0.37, 0.12, '#7fa6bd');
				log(pen, 1.6, 2.5, 0, 0.7);
				log(pen, 1.66, 2.34, 0, 0.62);
				log(pen, 1.63, 2.42, 0.19, 0.64);
			},
			animate(pen, { time, working }) {
				if (working) smoke(pen, 1.95, 0.85, 2.05, time);
			}
		},
		{
			tall: 2.8,
			draw(pen) {
				const [wall, roof] = ['#b27b48', '#5c7a53'];
				pen.shadow(0.3, 0.3, 2.3, 1.95, 1.9);
				pen.box(0.22, 0.22, 0, 2.5, 2.1, 0.12, STONE);
				pen.box(2.02, 0.5, 0.1, 0.34, 0.34, 2.1, '#969dab');
				pen.box(0.32, 0.32, 0.12, 2.3, 1.85, 1.1, wall);
				planks(pen, 0.32, 0.32, 0.12, 2.3, 1.85, 1.1, wall, true, 0.18);
				// Log ends sticking out at the corners.
				for (let i = 0; i < 6; i++) for (const [x, y] of [[0.34, 2.21], [2.63, 2.19]]) pen.ball(x, y, 0.21 + i * 0.18, 0.075, '#dcb27a');
				windowX(pen, 2.62, 1.05, 0.52, 0.36, 0.36);
				windowY(pen, 2.17, 1.86, 0.52, 0.36, 0.36);
				doorY(pen, 2.17, 0.92, '#a8453a', 0.42, 0.8);
				pen.gable(0.32, 0.32, 1.22, 2.3, 1.85, 0.95, 'x', roof, wall, 0.17);
				// Porch.
				pen.box(0.66, 2.24, 0, 0.95, 0.46, 0.1, '#c79661');
				for (const x of [0.68, 1.52]) pen.box(x, 2.6, 0.1, 0.07, 0.07, 0.95, DARK_WOOD);
				pen.face([[0.54, 2.1, 1.28], [1.74, 2.1, 1.28], [1.74, 2.8, 1], [0.54, 2.8, 1]], shade(roof, 0.12));
				pen.face([[0.54, 2.8, 1], [1.74, 2.8, 1], [1.74, 2.8, 0.93], [0.54, 2.8, 0.93]], shade(roof, -0.2));
				for (const [x, color] of [[1.9, '#e56b8b'], [2.08, '#f3c94c'], [2.26, '#e56b8b']] as const) pen.ball(x, 2.42, 0.1, 0.1, color);
			},
			animate(pen, { time, working }) {
				if (working) smoke(pen, 2.19, 0.67, 2.3, time);
			}
		},
		{
			tall: 3,
			draw(pen) {
				const roof = '#c8553d';
				pen.shadow(0.2, 0.2, 2.6, 2.6, 2.2);
				pen.box(0.12, 0.12, 0, 2.76, 2.76, 0.12, STONE);
				pen.box(0.62, 0.5, 0.1, 0.28, 0.28, 2.1, '#b56a4e');
				pen.box(2, 0.45, 0.1, 0.3, 0.3, 2.15, '#b56a4e');
				pen.box(0.35, 0.4, 0.1, 2.2, 1.7, 1.1, CREAM);
				windowX(pen, 2.55, 0.62, 0.5);
				windowX(pen, 2.55, 1.5, 0.5);
				pen.gable(0.35, 0.4, 1.2, 2.2, 1.7, 1, 'x', roof, CREAM, 0.16);
				// Front wing with the door.
				pen.box(0.55, 2, 0.1, 1.2, 0.6, 1, shade(CREAM, 0.15));
				doorY(pen, 2.6, 0.96, '#3e7c6b', 0.38, 0.74);
				pen.gable(0.55, 1.5, 1.1, 1.2, 1.1, 0.68, 'y', roof, shade(CREAM, 0.15), 0.12);
				pen.at(1.15, 2.62, 1.36, () => {
					pen.ctx.beginPath();
					pen.ctx.ellipse(0, 0, 4.4, 5.2, 0, 0, Math.PI * 2);
					pen.ctx.fillStyle = GLASS;
					pen.ctx.fill();
				});
				pen.box(1.95, 2.1, 0.1, 0.75, 0.5, 0.6, '#d9b98c');
				pen.gable(1.95, 2.1, 0.7, 0.75, 0.5, 0.3, 'x', roof, '#d9b98c', 0.08);
				windowY(pen, 2.6, 2.18, 0.28, 0.28, 0.24);
				for (const [x, color] of [[0.36, '#e56b8b'], [0.52, '#f3c94c'], [2.02, '#e56b8b']] as const) pen.ball(x, 2.76, 0.18, 0.1, color);
			},
			animate(pen, { time, working }) {
				if (!working) return;
				smoke(pen, 2.15, 0.6, 2.35, time);
				smoke(pen, 0.76, 0.64, 2.3, time + 1.7);
			}
		},
		{
			tall: 3.7,
			draw(pen) {
				const [brick, trim, slate] = ['#b5614a', '#f3e6cc', '#5d677d'];
				pen.shadow(0.25, 0.25, 2.5, 2.3, 2.8);
				pen.box(0.12, 0.12, 0, 2.76, 2.7, 0.14, STONE);
				for (const [x, y] of [[0.5, 0.6], [2.2, 0.6]]) pen.box(x, y, 1.6, 0.32, 0.32, 1.65, '#8f4a38');
				// Two floors with a band between them.
				for (const [z, h] of [[0.14, 0.92], [1.14, 0.9]]) {
					pen.box(0.3, 0.3, z, 2.4, 2.2, h, brick);
					for (let i = 0.14; i < h; i += 0.14) pen.line([[0.3, 2.5, z + i], [2.7, 2.5, z + i], [2.7, 0.3, z + i]], shade(brick, -0.16), 0.8, 'butt');
					if (z < 1) pen.box(0.26, 0.26, 1.06, 2.48, 2.28, 0.08, trim);
				}
				for (const x of [0.52, 2.12]) windowY(pen, 2.5, x, 0.42, 0.34, 0.42);
				for (const x of [0.52, 1.33, 2.12]) windowY(pen, 2.5, x, 1.32, 0.34, 0.44);
				for (const y of [0.6, 1.3, 1.95]) for (const z of [0.42, 1.32]) windowX(pen, 2.7, y, z, 0.32, 0.42);
				pen.box(0.22, 0.22, 2.04, 2.56, 2.36, 0.1, trim);
				// A steep slate roof with a flat top.
				const [a, b, c, d] = [0.22, 2.78, 0.22, 2.58];
				const [z1, z2, inset] = [2.14, 2.78, 0.42];
				pen.face([[a, d, z1], [b, d, z1], [b - inset, d - inset, z2], [a + inset, d - inset, z2]], shade(slate, 0.12));
				pen.face([[b, c, z1], [b, d, z1], [b - inset, d - inset, z2], [b - inset, c + inset, z2]], shade(slate, -0.2));
				pen.flat(a + inset, c + inset, b - a - inset * 2, d - c - inset * 2, shade(slate, 0.26), z2);
				pen.rows([a, d, z1], [b, d, z1], [b - inset, d - inset, z2], [a + inset, d - inset, z2], shade(slate, -0.08));
				for (const x of [0.86, 1.8]) {
					pen.box(x, 2.18, 2.24, 0.34, 0.26, 0.3, trim);
					pen.wallY(2.45, x + 0.07, x + 0.27, 2.29, 2.5, GLASS);
					pen.gable(x, 2.1, 2.54, 0.34, 0.34, 0.16, 'y', slate, trim, 0.05);
				}
				// Front door with a porch on two pillars, and steps.
				pen.box(1.12, 2.5, 0, 0.76, 0.3, 0.14, '#c3c9d2');
				doorY(pen, 2.5, 1.32, '#2f5d50', 0.36, 0.8);
				for (const x of [1.14, 1.8]) pen.box(x, 2.72, 0.14, 0.07, 0.07, 0.78, trim);
				pen.box(1.08, 2.48, 0.92, 0.84, 0.36, 0.09, trim);
				for (const x of [0.36, 0.62, 2.1, 2.36]) pen.ball(x, 2.68, 0.16, 0.12, '#4f8a4a');
			},
			animate(pen, { time, working }) {
				if (!working) return;
				smoke(pen, 0.66, 0.76, 3.3, time);
				smoke(pen, 2.36, 0.76, 3.3, time + 1.9);
			}
		},
		{
			tall: 4.6,
			draw(pen) {
				const [brick, trim, slate] = ['#a9543f', '#f5ead2', '#4d5a73'];
				pen.flat(0.05, 0.05, 3.9, 3.9, '#d3c29c');
				pen.shadow(0.35, 0.3, 3.3, 2.7, 2.9);
				pen.box(0.22, 0.22, 0, 3.56, 2.4, 0.16, STONE);
				for (const x of [0.8, 2.86]) {
					pen.box(x, 0.55, 2, 0.34, 0.34, 1.7, '#84402f');
					pen.box(x - 0.04, 0.51, 3.6, 0.42, 0.42, 0.1, trim);
				}
				/** Two floors of brick, with a band between them and windows all around. */
				const block = (x: number, y: number, w: number, d: number, windows: number[], side: number[]) => {
					for (const z of [0.16, 1.2]) {
						pen.box(x, y, z, w, d, 0.96, brick);
						for (let i = 0.14; i < 0.96; i += 0.14) pen.line([[x, y + d, z + i], [x + w, y + d, z + i], [x + w, y, z + i]], shade(brick, -0.15), 0.8, 'butt');
						for (const wx of windows) windowY(pen, y + d, x + wx, z + 0.26, 0.28, 0.46);
						for (const wy of side) windowX(pen, x + w, y + wy, z + 0.26, 0.28, 0.46);
						pen.box(x - 0.04, y - 0.04, z + 0.96, w + 0.08, d + 0.08, 0.08, trim);
					}
				};
				/** One on either side, with its gable to the front. */
				const wing = (x: number, side: number[]) => {
					block(x, 0.42, 1.04, 2.5, [0.14, 0.62], side);
					pen.gable(x, 0.42, 2.24, 1.04, 2.5, 0.74, 'y', slate, brick, 0.1);
					pen.at(x + 0.52, 2.94, 2.5, () => {
						pen.ctx.fillStyle = GLASS;
						pen.ctx.beginPath();
						pen.ctx.ellipse(0, 0, 4, 5, 0.3, 0, Math.PI * 2);
						pen.ctx.fill();
					});
				};
				wing(0.34, []);
				block(1.38, 0.42, 1.24, 1.9, [0.04, 0.92], []);
				pen.gable(1.3, 0.42, 2.24, 1.4, 1.9, 0.86, 'x', slate, brick, 0.1);
				// A clock tower in the middle.
				pen.box(1.72, 1.7, 2.24, 0.56, 0.56, 1.1, brick);
				pen.box(1.68, 1.66, 3.3, 0.64, 0.64, 0.08, trim);
				pen.at(2, 2.27, 2.98, () => {
					const { ctx } = pen;
					ctx.fillStyle = trim;
					ctx.beginPath();
					ctx.ellipse(0, 0, 6.5, 8, 0.35, 0, Math.PI * 2);
					ctx.fill();
					ctx.strokeStyle = '#3d4252';
					ctx.lineWidth = 1.4;
					ctx.beginPath();
					ctx.moveTo(0.5, -4.5);
					ctx.lineTo(0, 0);
					ctx.lineTo(3, 2.4);
					ctx.stroke();
				});
				pen.pyramid(1.64, 1.62, 3.38, 0.72, 0.72, 0.8, slate);
				wing(2.62, [0.3, 0.98, 1.66]);
				// The front door, up some steps and under a porch.
				for (const [y, h] of [[2.3, 0.18], [2.3, 0.1]] as const) pen.box(1.6 - (h < 0.15 ? 0.06 : 0), y, 0, 0.8 + (h < 0.15 ? 0.12 : 0), h < 0.15 ? 0.62 : 0.48, h, '#cfd4db');
				doorY(pen, 2.33, 1.8, '#2f5d50', 0.4, 0.86);
				for (const x of [1.6, 2.32]) pen.box(x, 2.68, 0.18, 0.08, 0.08, 0.86, trim);
				pen.box(1.54, 2.32, 1.04, 0.92, 0.5, 0.1, trim);
				// Clipped bushes along the drive, and the pond.
				pen.flat(1.72, 2.92, 0.56, 1.04, '#e6d8b6');
				for (const x of [0.36, 0.74, 1.12, 2.7, 3.08, 3.46]) {
					pen.roundShadow(x + 0.05, 3.2, 0.14);
					pen.ball(x + 0.05, 3.2, 0.15, 0.17, '#4f8a4a');
				}
				for (const x of [0.62, 3.1]) {
					pen.flat(x - 0.42, 3.42, 1.12, 0.42, '#7fb354');
					for (let i = 0; i < 5; i++) pen.ball(x - 0.28 + i * 0.2, 3.62 + (i % 2) * 0.1, 0.09, 0.07, ['#d8392f', '#f6d655', '#e98aa8'][i % 3]);
				}
				pen.drum(2, 3.42, 0, 0.36, 0.14, '#b9bec8');
				pen.disc(2, 3.42, 0.145, 0.29, '#7fb7d0');
				pen.drum(2, 3.42, 0.12, 0.07, 0.3, '#cfd4db');
			},
			animate(pen, { time, working }) {
				for (let i = 0; i < 9; i++) {
					const t = (time * 0.7 + i / 9) % 1;
					const a = i * 2.4;
					pen.at(2 + Math.cos(a) * 0.24 * t, 3.42 + Math.sin(a) * 0.24 * t, 0.44 + t * 0.7 - t * t * 1, () => {
						pen.ctx.fillStyle = 'rgba(226, 244, 252, .9)';
						pen.ctx.fillRect(-1.1, -1.1, 2.3, 2.3);
					});
				}
				if (!working) return;
				smoke(pen, 0.97, 0.72, 3.75, time);
				smoke(pen, 3.03, 0.72, 3.75, time + 1.9);
			}
		},
		{
			tall: 5.6,
			draw(pen) {
				const [wall, trim, copper] = ['#e2d6bd', '#f7f0df', '#6fa596'];
				pen.flat(0.04, 0.04, 3.92, 3.92, '#cfc8b8');
				pen.shadow(0.3, 0.3, 3.3, 2.6, 2.6);
				// Two wings and a middle that sticks out, all of pale stone.
				const block = (x: number, y: number, w: number, d: number, h: number) => {
					pen.box(x, y, 0, w, d, h, wall);
					pen.box(x - 0.03, y - 0.03, 0, w + 0.06, d + 0.06, 0.2, shade(wall, -0.12));
					pen.box(x - 0.05, y - 0.05, h, w + 0.1, d + 0.1, 0.12, trim);
				};
				block(0.26, 0.34, 3.48, 2.2, 2.1);
				for (const z of [0.38, 1.22]) {
					for (const x of [0.4, 0.8, 2.86, 3.26]) archY(pen, 2.545, x, z, 0.24, 0.56, GLASS, trim);
					for (const y of [0.5, 0.96, 1.42, 1.88]) windowX(pen, 3.74, y, z, 0.26, 0.5);
				}
				pen.gable(0.26, 0.34, 2.22, 3.48, 2.2, 0.5, 'x', '#5d677d', wall, 0.06);
				block(1.26, 0.9, 1.48, 1.9, 2.3);
				pen.gable(1.26, 0.9, 2.42, 1.48, 1.9, 0.52, 'y', copper, trim, 0.08);
				// The dome over the middle.
				pen.drum(2, 1.5, 2.7, 0.52, 0.62, trim);
				for (let i = 0; i < 6; i++) {
					const a = 0.1 + i * 0.3;
					pen.line([[2 + Math.cos(a) * 0.53, 1.5 + Math.sin(a) * 0.53, 2.78], [2 + Math.cos(a) * 0.53, 1.5 + Math.sin(a) * 0.53, 3.22]], '#8aa3ad', 4, 'butt');
				}
				pen.drum(2, 1.5, 3.32, 0.58, 0.09, trim);
				pen.ball(2, 1.5, 3.42, 0.74, copper, 0.86);
				pen.drum(2, 1.5, 3.98, 0.12, 0.34, trim);
				pen.cone(2, 1.5, 4.32, 0.14, 0.4, copper);
				// Columns, steps, and three big doors.
				for (const x of [1.42, 1.86, 2.3]) archY(pen, 2.805, x, 0.3, 0.28, 0.9, '#5a4334', trim);
				for (const x of [1.42, 1.86, 2.3]) windowY(pen, 2.8, x + 0.02, 1.5, 0.24, 0.44);
				for (const [d, h] of [[0.78, 0.1], [0.6, 0.2], [0.42, 0.3]]) pen.box(1.16, 2.8, 0, 1.68, d, h, '#d9d2c2');
				for (const x of [1.28, 1.7, 2.14, 2.58]) {
					pen.drum(x + 0.06, 3.1, 0.3, 0.08, 1.5, trim, 0.07);
					pen.box(x - 0.04, 3, 1.8, 0.2, 0.2, 0.08, trim);
				}
				pen.box(1.18, 2.78, 1.88, 1.64, 0.46, 0.16, trim);
				pen.gable(1.18, 2.78, 2.04, 1.64, 0.46, 0.4, 'y', copper, trim, 0.05);
				// Lawns with clipped trees, and lamps by the steps.
				for (const x of [0.2, 2.98]) {
					pen.flat(x, 2.86, 0.82, 0.94, '#7fb354');
					for (const [dx, dy] of [[0.2, 0.24], [0.62, 0.24], [0.2, 0.7], [0.62, 0.7]]) {
						pen.roundShadow(x + dx, 2.86 + dy, 0.12);
						pen.cone(x + dx, 2.86 + dy, 0.04, 0.14, 0.5, '#4f8a4a');
					}
				}
				for (const x of [1.1, 2.9]) {
					pen.line([[x, 3.7, 0], [x, 3.7, 0.86]], '#2f3340', 3);
					pen.ball(x, 3.7, 0.94, 0.1, '#ffe7a1');
				}
			},
			animate(pen, { time }) {
				const wave = Math.sin(time * 3) * 0.05;
				pen.line([[2, 1.5, 4.7], [2, 1.5, 5.4]], '#5d6474', 2.4);
				pen.face([[2, 1.5, 5.36], [2.32, 1.5, 5.3 + wave], [2.6, 1.5, 5.34 - wave], [2.6, 1.5, 5.06 - wave], [2.32, 1.5, 5.02 + wave], [2, 1.5, 5.08]], '#d8392f');
			}
		},
		{
			tall: 9,
			draw(pen) {
				const [wall, trim, glass] = ['#c9b79a', '#eee2c8', '#8fb7c6'];
				pen.flat(0.04, 0.04, 3.92, 3.92, '#b9bdc4');
				pen.box(0.2, 0.2, 0, 3.6, 3.3, 0.12, '#cfd4db');
				pen.shadow(0.4, 0.4, 3.2, 2.8, 4);
				let n = 0;
				/** A part of the tower: strips of windows from top to bottom. */
				const part = (inset: number, z: number, h: number) => {
					const [x, y, w, d] = [0.36 + inset, 0.32 + inset, 3.28 - inset * 2, 2.96 - inset * 2];
					pen.box(x, y, z, w, d, h, wall);
					const [cols, rows] = [Math.round(w / 0.34), Math.round(h / 0.36)];
					for (let i = 0; i < cols; i++) for (let row = 0; row < rows; row++) {
						const a = x + (w * (i + 0.24)) / cols;
						const low = z + (h * (row + 0.2)) / rows;
						pen.wallY(y + d + 0.005, a, a + (w / cols) * 0.54, low, low + (h / rows) * 0.66, pane(n++));
					}
					const side = Math.round(d / 0.34);
					for (let i = 0; i < side; i++) for (let row = 0; row < rows; row++) {
						const a = y + (d * (i + 0.24)) / side;
						const low = z + (h * (row + 0.2)) / rows;
						pen.wallX(x + w + 0.005, a, a + (d / side) * 0.54, low, low + (h / rows) * 0.66, shade(pane(n++), -0.22));
					}
					for (let i = 0; i <= cols; i += 2) pen.line([[x + (w * i) / cols, y + d + 0.01, z], [x + (w * i) / cols, y + d + 0.01, z + h]], trim, 1.8, 'butt');
					pen.box(x - 0.04, y - 0.04, z + h, w + 0.08, d + 0.08, 0.1, trim);
				};
				part(0, 0.12, 1.5);
				part(0.38, 1.72, 2.5);
				part(0.72, 4.32, 1.9);
				part(1, 6.32, 0.8);
				// A crown of glass, and a needle on top.
				const [cx, cy] = [2, 1.8];
				pen.pyramid(cx - 0.52, cy - 0.44, 7.22, 1.04, 0.88, 0.9, glass);
				pen.line([[cx, cy, 8], [cx, cy, 8.8]], '#dfe6ee', 3);
				// The way in: brass doors under a wide roof.
				for (const x of [1.44, 1.86, 2.28]) archY(pen, 3.3, x, 0.12, 0.3, 0.9, '#d3a13c', '#8f6d24');
				pen.box(1.24, 3.26, 1.08, 1.54, 0.44, 0.1, '#d3a13c');
				for (const x of [0.32, 0.86, 2.94, 3.44]) {
					pen.box(x, 3.58, 0, 0.28, 0.22, 0.12, '#8d95a3');
					pen.ball(x + 0.14, 3.69, 0.22, 0.15, '#4f8a4a');
				}
			},
			animate(pen, { time }) {
				pen.ball(2, 1.8, 8.84, 0.07, Math.sin(time * 2.4) > 0 ? '#ff5a45' : '#8a3a30');
			}
		}
	],
	lodging: [
		{
			tall: 1.7,
			draw(pen) {
				const wall = '#8fa98c';
				pen.flat(0.1, 0.1, 1.8, 1.8, '#b9b07c');
				pen.shadow(0.35, 0.3, 1.2, 1.15, 1.1);
				pen.box(0.35, 0.3, 0, 1.2, 1.15, 0.84, wall);
				planks(pen, 0.35, 0.3, 0, 1.2, 1.15, 0.84, wall, false, 0.2);
				doorY(pen, 1.45, 0.5, '#6e8468', 0.38, 0.64);
				windowY(pen, 1.45, 1.1, 0.36, 0.28, 0.26);
				pen.gable(0.35, 0.3, 0.84, 1.2, 1.15, 0.5, 'y', '#6c6f7d', wall, 0.12);
				// Rakes against the wall, and somebody's boots.
				pen.line([[1.66, 0.72, 0], [1.57, 0.72, 0.84]], '#c08a50', 2.6);
				pen.line([[1.57, 0.6, 0.84], [1.57, 0.84, 0.84]], '#7c8594', 2.6);
				pen.line([[1.7, 1.08, 0], [1.57, 1.04, 0.76]], '#c08a50', 2.6);
				pen.drum(0.42, 1.68, 0, 0.09, 0.18, '#c66e45', 0.12);
				pen.ball(0.42, 1.68, 0.26, 0.1, '#7fb04c');
				for (const x of [0.98, 1.1]) pen.box(x, 1.58, 0, 0.07, 0.14, 0.13, '#4d4438');
			}
		},
		{
			tall: 2,
			draw(pen) {
				pen.roundShadow(1.12, 0.96, 0.84);
				pen.drum(1, 1, 0, 0.74, 0.08, STONE);
				pen.drum(1, 1, 0.08, 0.68, 0.68, '#e6cfa2');
				pen.at(1.48, 1.48, 0.06, () => {
					const { ctx } = pen;
					for (const [w, h, color] of [[10, 25, '#6b4a30'], [8, 22, '#4c7fa8']] as const) {
						ctx.beginPath();
						ctx.moveTo(-w, 0);
						ctx.lineTo(-w, -h + w);
						ctx.arc(0, -h + w, w, Math.PI, 0);
						ctx.lineTo(w, 0);
						ctx.fillStyle = color;
						ctx.fill();
					}
					ctx.fillStyle = GLASS;
					ctx.fillRect(3.5, -11, 2.2, 2.2);
				});
				for (const [x, y] of [[0.98, 1.66], [1.66, 0.98]]) pen.at(x, y, 0.42, () => {
					pen.ctx.beginPath();
					pen.ctx.ellipse(0, 0, 4.2, 5.4, 0, 0, Math.PI * 2);
					pen.ctx.fillStyle = GLASS;
					pen.ctx.strokeStyle = '#6b4a30';
					pen.ctx.lineWidth = 2;
					pen.ctx.fill();
					pen.ctx.stroke();
				});
				pen.drum(0.72, 0.72, 1, 0.07, 0.72, '#6d7483');
				// Thatch, in three layers.
				for (const [z, r, h, top] of [[0.68, 0.96, 0.42, 0.68], [1.02, 0.74, 0.4, 0.42], [1.34, 0.48, 0.46, 0.001]]) pen.drum(1, 1, z, r, h, '#cda24d', top);
			},
			animate(pen, { time, working }) {
				if (working) smoke(pen, 0.72, 0.72, 1.78, time + 0.8);
			}
		},
		{
			tall: 2,
			draw(pen) {
				const [wall, roof, h] = ['#f1e5cc', '#4f8a83', 0.8];
				pen.shadow(0.2, 0.25, 1.6, 1.4, h + 0.4);
				pen.box(0.2, 0.25, 0, 1.6, 1.45, 0.07, STONE);
				pen.box(0.45, 0.4, 0, 0.24, 0.24, h + 0.85, '#a8644a');
				pen.box(0.28, 0.33, 0.05, 1.44, 1.28, h, wall);
				doorY(pen, 1.61, 0.86, '#b9573f', 0.32, 0.54);
				windowY(pen, 1.61, 0.44, 0.3, 0.24, 0.26);
				windowY(pen, 1.61, 1.34, 0.3, 0.24, 0.26);
				windowX(pen, 1.72, 0.8, 0.32, 0.32, 0.28);
				pen.gable(0.28, 0.33, h + 0.05, 1.44, 1.28, 0.68, 'x', roof, wall, 0.15);
			},
			animate(pen, { time, working }) {
				if (working) smoke(pen, 0.57, 0.52, 1.7, time + 1.3);
			},
			yard: {
				x: 0.5,
				y: 0.35,
				back(pen) {
					pen.flat(0.06, 0.06, 2.88, 2.88, '#7cb552');
					for (let i = 0.3; i < 2.9; i += 0.34) {
						pen.ball(i, 0.18, 0.14, 0.19, i % 0.68 < 0.34 ? '#4f8a4a' : '#5a9650');
						if (i > 0.4) pen.ball(0.18, i, 0.14, 0.19, '#5a9650');
					}
					drawTree(pen, 0.38, 0.86, 2, 0.72);
				},
				front(pen) {
					pen.face([[1.36, 1.98, 0], [1.72, 1.98, 0], [1.72, 2.94, 0], [1.36, 2.94, 0]], '#d8c49a');
					// Two beds of flowers, one of cabbages, and the washing.
					pen.flat(0.3, 2.14, 0.86, 0.5, '#7d5b3d');
					for (let i = 0; i < 8; i++) crop(pen, 'cabbage', 0.42 + (i % 4) * 0.2, 2.26 + (i >> 2) * 0.24, 4, i);
					pen.flat(1.92, 2.14, 0.9, 0.5, '#7d5b3d');
					for (let i = 0; i < 10; i++) {
						const [x, y] = [2.02 + (i % 5) * 0.17, 2.28 + Math.floor(i / 5) * 0.2];
						pen.line([[x, y, 0], [x, y, 0.13]], '#4f8a4a', 1.6);
						pen.ball(x, y, 0.17, 0.055, ['#e98aa8', '#f6d655', '#ffffff', '#d8392f'][i % 4]);
					}
					for (const y of [0.7, 1.75]) pen.line([[2.64, y, 0], [2.64, y, 0.72]], WOOD, 3);
					pen.line([[2.64, 0.7, 0.7], [2.64, 1.75, 0.7]], '#f4f1ea', 1.2);
					for (const [y, color] of [[0.84, '#f4f1ea'], [1.12, '#86b3d3'], [1.4, '#e8b0a0']] as const) pen.wallX(2.64, y, y + 0.2, 0.36, 0.7, color);
					for (let i = 0; i <= 14; i++) {
						const x = 0.12 + i * 0.197;
						if (x > 1.3 && x < 1.76) continue;
						pen.line([[x, 2.9, 0], [x, 2.9, 0.3]], '#fbf6e9', 3.4, 'butt');
					}
					for (const [a, b] of [[0.1, 1.32], [1.78, 2.9]]) pen.line([[a, 2.9, 0.18], [b, 2.9, 0.18]], '#e9dfc8', 2);
				}
			}
		},
		{
			tall: 2.2,
			draw(pen) {
				const roof = '#5f6b80';
				pen.shadow(0.1, 0.25, 1.8, 1.4, 1.5);
				pen.flat(0.04, 1.62, 1.92, 0.34, '#b9bdc4');
				// One house after another, each in its own brick.
				for (const [i, [wall, door]] of ([['#b86a50', '#2f5d50'], ['#c98a62', '#7a3b46'], ['#a95a46', '#33506e']] as const).entries()) {
					const x = 0.1 + i * 0.6;
					pen.box(x + 0.38, 0.72, 1.05, 0.17, 0.2, 0.72, shade(wall, -0.2));
					pen.box(x, 0.3, 0, 0.6, 1.3, 1.12, wall);
					doorY(pen, 1.6, x + 0.09, door, 0.18, 0.46);
					windowY(pen, 1.6, x + 0.36, 0.22, 0.15, 0.24);
					for (const w of [0.11, 0.36]) windowY(pen, 1.6, x + w, 0.72, 0.15, 0.24);
				}
				for (const y of [0.55, 1.1]) for (const z of [0.24, 0.72]) windowX(pen, 1.9, y, z, 0.22, 0.26);
				pen.gable(0.1, 0.3, 1.12, 1.8, 1.3, 0.55, 'x', roof, '#a95a46', 0.1);
				for (const x of [0.7, 1.3]) pen.line([[x, 1.7, 1.06], [x, 0.95, 1.67]], shade(roof, 0.3), 2, 'butt');
			},
			animate(pen, { time, working }) {
				if (!working) return;
				smoke(pen, 0.57, 0.8, 1.82, time);
				smoke(pen, 1.77, 0.8, 1.82, time + 1.4);
			},
			yard: {
				x: 0.55,
				y: 0.42,
				back(pen) {
					pen.flat(0.05, 0.05, 2.9, 2.9, '#a9a49a');
					pen.flat(0.05, 0.05, 2.9, 0.62, '#7cb552');
					// A brick shed behind every house, and a wall around them.
					pen.box(0.08, 0.06, 0, 2.84, 0.08, 0.42, '#96503f');
					pen.box(0.08, 0.06, 0, 0.08, 2.1, 0.42, '#96503f');
				},
				front(pen) {
					// Small front gardens behind a wall, with a gap for every door.
					for (let i = 0; i < 3; i++) {
						const x = 0.66 + i * 0.6;
						pen.flat(x + 0.24, 2.14, 0.34, 0.34, '#6fa84f');
						pen.ball(x + 0.4, 2.3, 0.1, 0.1, ['#4f8a4a', '#e98aa8', '#f6d655'][i]);
						pen.box(x + 0.22, 2.48, 0, 0.38, 0.07, 0.2, '#b86a50');
					}
					pen.flat(0.05, 2.6, 2.9, 0.35, '#c9ccd1');
					for (let x = 0.4; x < 2.9; x += 0.42) pen.line([[x, 2.6, 0], [x, 2.95, 0]], '#aeb2b8', 1, 'butt');
					// A lamp at either end.
					for (const x of [0.32, 2.7]) {
						pen.line([[x, 2.7, 0], [x, 2.7, 0.94]], '#2f3340', 3);
						pen.box(x - 0.06, 2.64, 0.94, 0.12, 0.12, 0.17, '#ffe7a1', '#3d4252');
					}
				}
			}
		},
		{
			tall: 3.6,
			draw(pen) {
				const [wall, trim] = ['#a9604a', '#efe2c6'];
				pen.flat(0.04, 0.04, 2.92, 2.92, '#b1ada4');
				pen.shadow(0.2, 0.2, 2.5, 2.1, 2.8);
				bricks(pen, 0.2, 0.18, 0, 2.6, 2.1, 2.9, wall);
				for (const z of [0.72, 1.42, 2.12]) pen.box(0.17, 0.15, z, 2.66, 2.16, 0.05, trim);
				let n = 0;
				for (let floor = 0; floor < 4; floor++) {
					const z = 0.2 + floor * 0.7;
					for (const x of [0.34, 0.78, 1.42, 1.98, 2.42]) if (floor || x !== 1.42) {
						pen.wallY(2.285, x - 0.03, x + 0.25, z - 0.03, z + 0.41, trim);
						pen.wallY(2.29, x, x + 0.22, z, z + 0.38, pane(n++));
					}
					for (const y of [0.36, 0.84, 1.32, 1.8]) {
						pen.wallX(2.805, y - 0.03, y + 0.25, z - 0.03, z + 0.41, shade(trim, -0.2));
						pen.wallX(2.81, y, y + 0.22, z, z + 0.38, shade(pane(n++), -0.14));
					}
				}
				doorY(pen, 2.28, 1.36, '#2f5d50', 0.32, 0.6);
				pen.box(1.28, 2.28, 0, 0.48, 0.24, 0.08, '#c3c9d2');
				// Balconies and stairs of iron in front.
				for (const z of [0.72, 1.42, 2.12]) {
					pen.box(0.7, 2.28, z, 0.94, 0.26, 0.04, '#3d4252');
					for (let i = 0; i <= 5; i++) pen.line([[0.7 + i * 0.188, 2.54, z + 0.04], [0.7 + i * 0.188, 2.54, z + 0.26]], '#3d4252', 1.2, 'butt');
					pen.line([[0.7, 2.54, z + 0.26], [1.64, 2.54, z + 0.26]], '#3d4252', 1.8, 'butt');
					if (z > 1) pen.line([[0.8, 2.56, z - 0.68], [1.5, 2.56, z]], '#4b5163', 3, 'butt');
				}
				pen.box(0.14, 0.12, 2.9, 2.72, 2.22, 0.12, trim);
				pen.flat(0.24, 0.22, 2.52, 2.02, '#7c8492', 3.025);
				for (const [x, y] of [[0.5, 0.6], [2.1, 0.6]]) pen.box(x, y, 3.02, 0.3, 0.3, 0.42, shade(wall, -0.15));
				// The washing, out on the roof.
				for (const x of [1, 1.86]) pen.line([[x, 1.5, 3.02], [x, 1.5, 3.44]], DARK_WOOD, 2);
				pen.line([[1, 1.5, 3.42], [1.86, 1.5, 3.42]], '#f4f1ea', 1);
				for (const [x, color] of [[1.08, '#f4f1ea'], [1.32, '#86b3d3'], [1.58, '#e8b0a0']] as const) pen.wallY(1.5, x, x + 0.18, 3.16, 3.42, color);
				pen.line([[2.7, 2.72, 0], [2.7, 2.72, 1]], '#2f3340', 3);
				pen.box(2.64, 2.66, 1, 0.12, 0.12, 0.17, '#ffe7a1', '#3d4252');
				crates(pen, 0.24, 2.46, 2);
			},
			animate(pen, { time, working }) {
				if (!working) return;
				smoke(pen, 0.65, 0.75, 3.46, time);
				smoke(pen, 2.25, 0.75, 3.46, time + 1.4);
			}
		}
	],
	stall: [
		{
			tall: 1.1,
			draw(pen, { goods }) {
				pen.face([[0.2, 0.5, 0], [1.6, 0.35, 0], [1.9, 1.2, 0], [1.5, 1.85, 0], [0.4, 1.8, 0], [0.1, 1.2, 0]], '#cdb488');
				pen.shadow(0.35, 0.62, 1.1, 0.56, 0.4);
				for (const [x, y] of [[0.38, 0.65], [1.38, 0.65], [0.38, 1.1], [1.38, 1.1]]) pen.box(x, y, 0, 0.07, 0.07, 0.34, DARK_WOOD);
				pen.box(0.33, 0.6, 0.34, 1.16, 0.6, 0.07, WOOD);
				wares(pen, goods, 0.5, 0.78, 0.41, 4);
				// The box, on its post.
				pen.box(1.56, 1.42, 0, 0.09, 0.09, 0.5, DARK_WOOD);
				pen.box(1.43, 1.29, 0.5, 0.34, 0.34, 0.24, '#c8553d');
				pen.line([[1.52, 1.46, 0.745], [1.68, 1.46, 0.745]], '#3b1d18', 2, 'butt');
				// A board with the price chalked on it.
				pen.face([[0.42, 1.52, 0], [0.86, 1.52, 0], [0.82, 1.4, 0.46], [0.46, 1.4, 0.46]], '#3d4252');
				pen.line([[0.53, 1.45, 0.32], [0.76, 1.45, 0.32]], '#e8eaee', 1.6, 'butt');
				pen.line([[0.53, 1.48, 0.2], [0.68, 1.48, 0.2]], '#f4bf3a', 1.6, 'butt');
			}
		},
		{
			tall: 1.7,
			draw(pen, { goods }) {
				pen.flat(0.05, 0.05, 1.9, 1.9, '#cdb488');
				pen.shadow(0.2, 0.8, 1.6, 0.56, 0.5);
				pen.box(0.28, 0.24, 0, 0.34, 0.32, 0.26, '#c08a50');
				pen.box(1.36, 0.26, 0, 0.34, 0.32, 0.34, WOOD);
				pen.line([[1, 0.62, 0], [1, 0.62, 1.42]], DARK_WOOD, 4);
				pen.box(0.2, 0.8, 0, 1.6, 0.56, 0.44, '#c08a50');
				for (let i = 0; i < 8; i++) pen.wallY(1.37, 0.2 + i * 0.2, 0.4 + i * 0.2, 0.1, 0.46, i % 2 ? '#fbf3e2' : '#3f8c8a');
				wares(pen, goods, 0.36, 0.96, 0.44, 5);
				// A big umbrella.
				pen.drum(1, 0.62, 1.12, 0.78, 0.3, '#3f8c8a', 0.12);
				pen.ball(1, 0.62, 1.46, 0.05, '#fbf3e2');
				pen.drum(1.62, 1.66, 0, 0.13, 0.26, '#b98d5b');
			}
		},
		{
			tall: 1.6,
			draw(pen, { goods }) {
				pen.shadow(0.15, 0.2, 1.7, 1.2, 1.1);
				pen.flat(0.05, 0.05, 1.9, 1.9, '#cdb488');
				for (const [x, y] of [[0.2, 0.25], [1.72, 0.25]]) pen.box(x, y, 0, 0.08, 0.08, 1.3, DARK_WOOD);
				pen.box(0.22, 0.28, 0, 1.55, 0.08, 0.8, WOOD);
				pen.box(0.25, 0.9, 0, 1.5, 0.42, 0.44, '#c08a50');
				wares(pen, goods, 0.4, 1, 0.44, 5, 0.3);
				for (const [x, y] of [[0.2, 1.3], [1.72, 1.3]]) pen.box(x, y, 0, 0.08, 0.08, 1.02, DARK_WOOD);
				for (let i = 0; i < 6; i++) {
					const [a, b] = [0.1 + i * 0.3, 0.4 + i * 0.3];
					const color = i % 2 ? '#fbf3e2' : '#d9594c';
					pen.face([[a, 0.18, 1.42], [b, 0.18, 1.42], [b, 1.5, 1.02], [a, 1.5, 1.02]], color);
					pen.face([[a, 1.5, 1.02], [b, 1.5, 1.02], [b, 1.5, 0.92], [(a + b) / 2, 1.5, 0.86], [a, 1.5, 0.92]], shade(color, -0.14));
				}
				pen.box(1.3, 1.58, 0, 0.32, 0.3, 0.24, WOOD);
				for (const [x, y] of [[1.38, 1.66], [1.5, 1.74], [1.52, 1.64]]) pen.ball(x, y, 0.28, 0.08, '#7fb04c');
				pen.drum(0.45, 1.72, 0, 0.13, 0.26, '#b98d5b');
			}
		},
		{
			tall: 2,
			draw(pen, { goods }) {
				const [wall, trim, green] = ['#b86a50', '#f3e6cc', '#2f5d50'];
				pen.flat(0.04, 0.04, 1.92, 1.92, '#b9bdc4');
				pen.shadow(0.18, 0.18, 1.6, 1.3, 1.5);
				pen.box(0.18, 0.18, 0, 1.64, 1.3, 1.36, wall);
				for (let z = 0.95; z < 1.3; z += 0.13) pen.line([[0.18, 1.48, z], [1.82, 1.48, z], [1.82, 0.18, z]], shade(wall, -0.18), 0.8, 'butt');
				// The shop front: a big window with what's for sale, a door, and a name over it.
				pen.wallY(1.49, 0.18, 1.82, 0, 0.88, green);
				pen.wallY(1.5, 0.28, 1.2, 0.2, 0.74, GLASS);
				pen.wallY(1.5, 1.38, 1.7, 0, 0.72, shade(green, -0.3));
				pen.wallY(1.51, 1.43, 1.65, 0.3, 0.64, GLASS);
				wares(pen, goods, 0.4, 1.52, 0.22, 4, 0.22);
				pen.line([[0.74, 1.52, 0.2], [0.74, 1.52, 0.74]], green, 1.6, 'butt');
				pen.wallX(1.83, 0.4, 1.24, 0.2, 0.74, '#f1d389');
				pen.line([[1.84, 0.82, 0.2], [1.84, 0.82, 0.74]], shade(green, -0.3), 1.6, 'butt');
				pen.box(0.14, 0.14, 1.36, 1.72, 1.38, 0.1, trim);
				pen.flat(0.24, 0.24, 1.52, 1.18, '#8d95a3', 1.46);
				for (let i = 0; i < 8; i++) {
					const [a, b] = [0.18 + i * 0.205, 0.18 + (i + 1) * 0.205];
					const color = i % 2 ? '#fbf3e2' : '#3f8c6b';
					pen.face([[a, 1.49, 0.98], [b, 1.49, 0.98], [b, 1.84, 0.8], [a, 1.84, 0.8]], color);
					pen.face([[a, 1.84, 0.8], [b, 1.84, 0.8], [b, 1.84, 0.72], [a, 1.84, 0.72]], shade(color, -0.16));
				}
				for (const x of [0.46, 1.32]) windowY(pen, 1.48, x, 1.05, 0.22, 0.24);
				// The till at the side: a lamp and a barrel.
				pen.drum(1.7, 1.74, 0, 0.12, 0.26, '#8f5d34');
				pen.line([[0.12, 1.78, 0], [0.12, 1.78, 1.05]], '#3d4252', 2.6);
				pen.ball(0.12, 1.78, 1.12, 0.09, '#ffe7a1');
			}
		},
		{
			tall: 3,
			draw(pen, { goods }) {
				const [wall, trim, green] = ['#a9604a', '#f3e6cc', '#2f5d50'];
				pen.flat(0.04, 0.04, 1.92, 1.92, '#b9bdc4');
				pen.shadow(0.12, 0.12, 1.7, 1.4, 2.2);
				bricks(pen, 0.12, 0.12, 0, 1.76, 1.42, 2.1, wall);
				// Shop windows all along the ground floor.
				pen.wallY(1.55, 0.12, 1.88, 0, 0.84, green);
				pen.wallX(1.885, 0.12, 1.54, 0, 0.84, shade(green, -0.25));
				for (const x of [0.2, 1.3]) pen.wallY(1.56, x, x + 0.48, 0.16, 0.72, '#cdeef2');
				pen.wallY(1.56, 0.8, 1.2, 0, 0.74, shade(green, -0.35));
				pen.wallY(1.565, 0.86, 1.14, 0.1, 0.68, GLASS);
				wares(pen, goods, 0.28, 1.58, 0.18, 2, 0.24);
				wares(pen, goods, 1.38, 1.58, 0.18, 2, 0.24);
				for (const y of [0.28, 0.92]) pen.wallX(1.89, y, y + 0.46, 0.16, 0.72, '#8fc0cc');
				pen.box(0.08, 0.08, 0.84, 1.84, 1.5, 0.14, trim);
				for (const x of [0.24, 0.62, 1, 1.38]) for (const z of [1.1, 1.6]) archY(pen, 1.55, x + 0.06, z, 0.22, 0.38);
				for (const y of [0.28, 0.66, 1.04]) for (const z of [1.1, 1.6]) windowX(pen, 1.88, y, z, 0.24, 0.34);
				pen.box(0.06, 0.06, 2.1, 1.88, 1.54, 0.12, trim);
				pen.flat(0.16, 0.16, 1.68, 1.34, '#7c8492', 2.225);
				// A small dome on the corner, with a flagpole.
				pen.drum(1.5, 1.2, 2.22, 0.3, 0.2, trim);
				pen.ball(1.5, 1.2, 2.44, 0.4, '#6fa596', 0.86);
				pen.line([[1.5, 1.2, 2.76], [1.5, 1.2, 3.02]], '#d3a13c', 2.4);
				crates(pen, 0.12, 1.62, 1);
				pen.drum(1.74, 1.76, 0, 0.11, 0.24, '#8f5d34');
			},
			animate(pen, { working }) {
				if (working) glow(pen, 1, 1.6, 0.5, 34, '255, 226, 150', 0.4);
			}
		}
	],
	lamp: [
		{
			tall: 1.3,
			draw(pen) {
				pen.roundShadow(0.5, 0.5, 0.14);
				pen.box(0.42, 0.42, 0, 0.16, 0.16, 0.08, STONE);
				pen.line([[0.5, 0.5, 0.06], [0.5, 0.5, 1.12]], DARK_WOOD, 4);
				pen.line([[0.5, 0.5, 1.08], [0.72, 0.5, 1.08]], DARK_WOOD, 3.4);
				pen.line([[0.5, 0.5, 0.86], [0.64, 0.5, 1.06]], DARK_WOOD, 2);
				pen.line([[0.7, 0.5, 1.06], [0.7, 0.5, 0.98]], '#2c2530', 1.4);
				pen.box(0.63, 0.43, 0.76, 0.14, 0.14, 0.2, '#6d6358', '#2c2530');
			},
			animate(pen, { lit }) {
				if (lit) pen.box(0.645, 0.445, 0.78, 0.11, 0.11, 0.16, '#ffd76a', '#fff0b8');
			}
		},
		{
			tall: 1.7,
			draw(pen) {
				const iron = '#2f4a48';
				pen.roundShadow(0.5, 0.5, 0.16);
				pen.drum(0.5, 0.5, 0, 0.16, 0.12, iron, 0.12);
				pen.drum(0.5, 0.5, 0.12, 0.06, 1.06, iron, 0.04);
				pen.line([[0.36, 0.64, 1.06], [0.64, 0.36, 1.06]], iron, 2.4);
				pen.box(0.39, 0.39, 1.18, 0.22, 0.22, 0.28, '#7f8f8c', iron);
				pen.pyramid(0.35, 0.35, 1.46, 0.3, 0.3, 0.2, iron);
			},
			animate(pen, { lit }) {
				if (!lit) return;
				pen.wallY(0.615, 0.41, 0.59, 1.2, 1.44, '#ffe08a');
				pen.wallX(0.615, 0.41, 0.59, 1.2, 1.44, '#f6c860');
			}
		},
		{
			tall: 2.3,
			draw(pen) {
				const steel = '#74839a';
				pen.roundShadow(0.5, 0.5, 0.18);
				pen.box(0.36, 0.36, 0, 0.28, 0.28, 0.14, '#8d95a3');
				pen.drum(0.5, 0.5, 0.14, 0.06, 1.8, steel, 0.04);
				for (const s of [-1, 1]) {
					pen.line([[0.5, 0.5, 1.9], [0.5 + s * 0.18, 0.5 - s * 0.18, 2.06], [0.5 + s * 0.34, 0.5 - s * 0.34, 2]], steel, 3);
					pen.drum(0.5 + s * 0.36, 0.5 - s * 0.36, 1.88, 0.12, 0.1, '#5d6a80', 0.05);
				}
			},
			animate(pen, { lit }) {
				for (const s of [-1, 1]) {
					const [x, y] = [0.5 + s * 0.36, 0.5 - s * 0.36];
					pen.ball(x, y, 1.86, 0.075, lit ? '#fffbe6' : '#a9c3d2');
				}
			}
		}
	],
	bunks: [
		{
			tall: 2.2,
			draw(pen) {
				const [wall, roof] = ['#a4774c', '#8792a6'];
				pen.flat(0.04, 0.04, 1.92, 1.92, '#5b5154');
				pen.shadow(0.14, 0.16, 1.7, 1.2, 1.5);
				// Two floors of bunks, with a gallery in front of the upper one.
				pen.box(0.14, 0.16, 0, 1.72, 1.2, 1.36, wall);
				planks(pen, 0.14, 0.16, 0, 1.72, 1.2, 1.36, wall, true, 0.17);
				for (const x of [0.26, 1.42]) windowY(pen, 1.36, x, 0.26, 0.26, 0.28);
				doorY(pen, 1.36, 0.82, '#5a4a6b', 0.3, 0.56);
				for (const x of [0.3, 1.36]) windowY(pen, 1.36, x, 0.92, 0.26, 0.26);
				doorY(pen, 1.36, 0.84, '#5a4a6b', 0.26, 0.01);
				for (const y of [0.36, 0.88]) for (const z of [0.26, 0.92]) windowX(pen, 1.86, y, z, 0.26, 0.26);
				pen.box(0.14, 1.36, 0.7, 1.72, 0.3, 0.06, WOOD);
				for (const x of [0.18, 0.72, 1.26, 1.8]) pen.line([[x, 1.64, 0], [x, 1.64, 1]], DARK_WOOD, 3, 'butt');
				pen.line([[0.16, 1.64, 0.98], [1.82, 1.64, 0.98]], WOOD, 3, 'butt');
				pen.gable(0.14, 0.16, 1.36, 1.72, 1.2, 0.44, 'x', roof, wall, 0.14);
				pen.box(1.4, 0.4, 1.5, 0.14, 0.14, 0.62, '#3d4252');
				// Stairs up, boots, and a bench.
				for (let i = 0; i < 6; i++) pen.box(0.2 + i * 0.13, 1.68, i * 0.115, 0.13, 0.2, 0.05, WOOD);
				pen.box(1.2, 1.76, 0.12, 0.56, 0.12, 0.05, '#c99a5e');
				for (const x of [1.24, 1.68]) pen.line([[x, 1.84, 0], [x, 1.84, 0.12]], DARK_WOOD, 2.4);
			},
			animate(pen, { time, working }) {
				if (working) smoke(pen, 1.47, 0.47, 2.15, time);
			}
		}
	]
};
