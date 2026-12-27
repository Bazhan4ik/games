import type { BUILDINGS, BuildingId } from '../buildings.ts';
import type { ResourceId } from '../resources.ts';
import { shade, type Pen } from './iso.ts';
import { drawTree } from './props.ts';
import { bees, crates, CREAM, crop, DARK_WOOD, doorY, GLASS, log, pit, planks, recoil, smoke, STONE, steelWheel, turned, wares, wheel, windowX, windowY, WOOD } from './parts.ts';

/** What the still part of a building may depend on. Every combination is drawn once and kept. */
export interface Look {
	/** How full it is, 0–4. Only for buildings with `stages`. */
	stage: number;
	/** Fences and paths: which neighbours are the same (1: +x, 2: +y, 4: −x, 8: −y; paths also 16–128: across a corner). */
	links: number;
	/** Stalls: what's out for sale. */
	goods?: ResourceId;
}

export interface Moment {
	/** Seconds, for anything that keeps moving. */
	time: number;
	/** Up and running. */
	working: boolean;
	/** Direction its weapon points on the map, and seconds since it fired. */
	angle: number;
	sinceShot: number;
	/** 0–1. */
	full: number;
	/** Either end of a lift: how far up it is, 0–1. Null while there's no lift. */
	cage: number | null;
}

export interface Art {
	/** Rough height in tiles: room for the picture. */
	tall: number;
	stages?: true;
	/** The still part, in tile units from the building's top corner. */
	draw(pen: Pen, look: Look): void;
	/** Moving parts, drawn over it every frame. */
	animate?(pen: Pen, moment: Moment): void;
	/** If this level takes more tiles than the ones before: what's around it, and where in there the picture above goes. One that was built when it didn't goes without. */
	yard?: { x: number; y: number; back(pen: Pen): void; front?(pen: Pen): void };
}

/** A drill that eats its way into the rock, a belt that takes the ore up, and a heap of it. */
const deepMine = (ore: string, glint: string): Art => ({
	tall: 1.9,
	draw(pen) {
		const steel = '#74839a';
		pen.flat(0.04, 0.04, 1.92, 1.92, '#574d50');
		for (const [x, y, r] of [[0.34, 0.5, 0.3], [0.78, 0.28, 0.32], [1.3, 0.24, 0.26], [0.26, 0.98, 0.24]]) {
			pen.ball(x, y, r * 0.6, r, '#6b5f66', 0.95);
			pen.ball(x + 0.1, y + 0.12, r * 0.95, r * 0.36, ore, 0.8);
		}
		// The engine: a boiler on its side, with a stack.
		pen.shadow(1.05, 0.55, 0.75, 0.5, 0.8);
		pen.box(1.02, 0.56, 0, 0.82, 0.5, 0.16, '#3d4252');
		pen.box(1.06, 0.6, 0.16, 0.74, 0.42, 0.44, steel);
		for (const x of [1.24, 1.5]) pen.line([[x, 1.02, 0.18], [x, 1.02, 0.6], [x, 0.6, 0.6]], shade(steel, -0.3), 2, 'butt');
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
		pen.line([[0.6 - push, 0.8 - push, 0.34], [0.46 - push, 0.68 - push, 0.24]], '#dfe4ea', 4);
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

/** Both arms and the post of a piece of fence, in the order they have to be drawn. */
function fence(pen: Pen, links: number, post: () => void, arm: (x1: number, y1: number, x2: number, y2: number, alongX: boolean) => void) {
	pen.roundShadow(0.52, 0.5, 0.2);
	if (links & 4) arm(0, 0.5, 0.5, 0.5, true);
	if (links & 8) arm(0.5, 0, 0.5, 0.5, false);
	post();
	if (links & 1) arm(0.5, 0.5, 1, 0.5, true);
	if (links & 2) arm(0.5, 0.5, 0.5, 1, false);
}

/** A picture for every level of every building; the compiler complains about a missing one. */
export const ART: { [Id in BuildingId]: Record<keyof (typeof BUILDINGS)[Id]['levels'], Art> } = {
	house: {
		1: {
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
		2: {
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
		3: {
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
		4: {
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
		5: {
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
		}
	},

	garden: {
		1: {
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
		2: {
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
		3: {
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
		4: {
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
		}
	},

	lodging: {
		1: {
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
		2: {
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
		3: {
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
		4: {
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
		}
	},

	timber: {
		1: {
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
		2: {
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
		3: {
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
		4: {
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
	},

	quarry: {
		1: {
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
		2: {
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
		3: {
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
		4: {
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
		}
	},

	stall: {
		1: {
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
		2: {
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
		3: {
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
		4: {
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
		}
	},

	storage: {
		1: {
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
		2: {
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
		3: {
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
		4: {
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
		}
	},

	beehive: {
		2: {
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
		3: {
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
		4: {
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
	},

	sprinkler: {
		3: {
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
		4: {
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
	},

	coalmine: {
		4: {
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
		}
	},

	ironmine: {
		4: {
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
		}
	},

	steelworks: {
		4: {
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
		}
	},

	shaft: {
		5: {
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
	},

	elevator: {
		5: {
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
	},

	bunks: {
		5: {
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
	},

	deepcoal: { 5: deepMine('#33323c', '#8f94a8') },
	deepiron: { 5: deepMine('#b0563a', '#f0a679') },
	coppermine: { 5: deepMine('#c4763f', '#74cbb0') },

	orestore: {
		5: {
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
	},

	path: {
		4: {
			tall: 0.1,
			draw(pen, { links }) {
				const [edge, gravel] = ['#a8977a', '#cbbd9f'];
				// Rounded at its ends, straight through to the next piece.
				for (const [color, r] of [[edge, 0.4], [gravel, 0.33]] as const) {
					pen.disc(0.5, 0.5, 0, r * 0.98, color);
					if (links & 1) pen.flat(0.5, 0.5 - r, 0.51, r * 2, color);
					if (links & 2) pen.flat(0.5 - r, 0.5, r * 2, 0.51, color);
					if (links & 4) pen.flat(-0.01, 0.5 - r, 0.51, r * 2, color);
					if (links & 8) pen.flat(0.5 - r, -0.01, r * 2, 0.51, color);
					// Across a corner, when there's no other way round.
					for (const [bit, dx, dy] of [[16, 1, 1], [32, -1, 1], [64, -1, -1], [128, 1, -1]]) {
						if (links & bit) pen.face([[0.5 - dy * r * 0.7, 0.5 + dx * r * 0.7, 0], [0.5 + dy * r * 0.7, 0.5 - dx * r * 0.7, 0], [0.5 + dx * 0.51 + dy * r * 0.7, 0.5 + dy * 0.51 - dx * r * 0.7, 0], [0.5 + dx * 0.51 - dy * r * 0.7, 0.5 + dy * 0.51 + dx * r * 0.7, 0]], color);
					}
				}
				for (const [x, y, color] of [[0.36, 0.42, '#b3a587'], [0.6, 0.34, '#e0d4ba'], [0.46, 0.64, '#e0d4ba'], [0.68, 0.58, '#b3a587'], [0.3, 0.6, '#ddd0b4'], [0.54, 0.5, '#b3a587']] as const) pen.disc(x, y, 0, 0.028, color);
			}
		}
	},

	weapon: {
		1: {
			tall: 1.4,
			draw(pen) {
				pen.face([[0.2, 0.4, 0], [1.4, 0.14, 0], [1.88, 1, 0], [1.5, 1.8, 0], [0.5, 1.84, 0], [0.12, 1.1, 0]], '#b99a68');
				pen.roundShadow(1.04, 0.98, 0.62);
				for (const [x, y, r] of [[0.3, 1.5, 0.12], [0.5, 1.68, 0.13], [0.42, 1.56, 0.1]]) pen.ball(x, y, r === 0.1 ? 0.26 : 0.1, r, '#9aa1ae');
			},
			animate(pen, { angle, sinceShot }) {
				const { at, dx, dy, near } = turned(angle);
				// The arm flings up, then is slowly wound back.
				const up = sinceShot < 0.1 ? sinceShot / 0.1 : Math.max(0, 1 - (sinceShot - 0.1) / 2);
				const side = (s: number) => {
					for (const d of [-0.52, 0.52]) {
						const [x, y] = at(d, s * 0.4, 0);
						wheel(pen, x, y, 0.2, 0.2, dx, dy);
					}
					pen.line([at(-0.74, s * 0.32, 0.26), at(0.74, s * 0.32, 0.26)], s === near ? WOOD : DARK_WOOD, 7, 'butt');
					pen.line([at(0.3, s * 0.32, 0.26), at(0.1, s * 0.32, 0.98)], s === near ? WOOD : DARK_WOOD, 5.5);
					pen.line([at(-0.3, s * 0.32, 0.26), at(0.1, s * 0.32, 0.92)], shade(DARK_WOOD, -0.1), 3.5);
				};
				const arm = () => {
					const a = 0.2 + up * 1.3;
					const tip = at(0.05 - Math.cos(a) * 0.92, 0, 0.32 + Math.sin(a) * 0.92);
					pen.line([at(0.05, 0, 0.32), tip], '#c08a50', 5.5);
					pen.ball(...tip, 0.13, DARK_WOOD, 0.7);
					if (up < 0.1) pen.ball(tip[0], tip[1], tip[2] + 0.11, 0.15, '#9aa1ae');
				};
				side(-near);
				for (const d of [-0.7, 0.7]) pen.line([at(d, -0.32, 0.26), at(d, 0.32, 0.26)], DARK_WOOD, 6, 'butt');
				pen.line([at(0.05, -0.32, 0.32), at(0.05, 0.32, 0.32)], '#e2cfa2', 8, 'butt');
				arm();
				pen.line([at(0.1, -0.36, 0.98), at(0.1, 0.36, 0.98)], DARK_WOOD, 6.5);
				side(near);
			}
		},
		2: {
			tall: 1.3,
			draw(pen) {
				pen.shadow(0.3, 0.3, 1.4, 1.4, 0.2);
				pen.drum(1, 1, 0, 0.8, 0.12, '#b39a74');
				pen.drum(1, 1, 0.12, 0.62, 0.08, WOOD);
				// Spare bolts in a barrel.
				pen.drum(0.34, 1.7, 0, 0.13, 0.28, '#8f5d34');
				for (const [x, y] of [[0.3, 1.68], [0.38, 1.72], [0.34, 1.64]]) pen.line([[x, y, 0.2], [x + 0.02, y, 0.62]], '#d9ad70', 2.2);
			},
			animate(pen, { angle, sinceShot }) {
				const { at, near } = turned(angle);
				const kick = recoil(sinceShot, 0.25) * 0.08;
				// The string snaps forward and is drawn back bit by bit.
				const drawn = Math.min(1, Math.max(0, (sinceShot - 0.2) / 1.1));
				const z = 0.82;
				for (const [d, s] of [[-0.4, 0], [0.3, -0.36], [0.3, 0.36]]) pen.line([at(d, s, 0.2), at(0, 0, z - 0.1)], DARK_WOOD, 5);
				const limb = (s: number) => {
					const bend = 0.12 + drawn * 0.1;
					const tip = at(0.48 - bend - kick, s * 0.78, z + 0.02);
					pen.line([at(0.55 - kick, 0, z), at(0.53 - kick, s * 0.42, z + 0.03), tip], '#6b4a30', 6.5);
					pen.line([at(0.55 - kick, 0, z + 0.03), at(0.53 - kick, s * 0.42, z + 0.06), tip], '#b07a48', 2.6);
					pen.line([tip, at(0.3 - drawn * 0.62 - kick, 0, z + 0.06)], '#f4ecd8', 1.5);
				};
				limb(-near);
				pen.line([at(-0.72 - kick, 0, z - 0.04), at(0.66 - kick, 0, z - 0.02)], DARK_WOOD, 9, 'butt');
				pen.line([at(-0.72 - kick, 0, z), at(0.66 - kick, 0, z + 0.02)], WOOD, 5.5, 'butt');
				if (drawn > 0.95) {
					pen.line([at(-0.3, 0, z + 0.08), at(0.78, 0, z + 0.08)], '#ecd09a', 3);
					pen.line([at(0.76, 0, z + 0.08), at(0.92, 0, z + 0.08)], '#8a92a0', 4.5);
				}
				limb(near);
			}
		},
		3: {
			tall: 1.2,
			draw(pen) {
				pen.shadow(0.15, 0.15, 1.7, 1.7, 0.3);
				pen.drum(1, 1, 0, 0.84, 0.16, STONE);
				pen.drum(1, 1, 0.16, 0.66, 0.1, '#8d95a3');
				for (const [x, y] of [[0.3, 1.62], [0.46, 1.74], [0.4, 1.66]]) pen.ball(x, y, x === 0.4 ? 0.22 : 0.09, 0.09, '#3d4252');
			},
			animate(pen, { angle, sinceShot }) {
				const metal = '#4b5163';
				const { at, dx, dy, near } = turned(angle);
				const kick = recoil(sinceShot) * 0.16;
				const on = (d: number, z: number) => at(d - kick, 0, z);
				const side = (s: number) => {
					const [x, y] = at(0, s * 0.27, 0);
					wheel(pen, x, y, 0.47, 0.25, dx, dy);
				};
				// Muzzle visible only when it points towards us.
				const muzzle = () => pen.ball(...on(0.76, 0.815), 0.17, '#1d1f2b');
				side(-near);
				if (dx + dy < 0) muzzle();
				pen.line([on(-0.34, 0.56), on(0.72, 0.8)], shade(metal, -0.3), 19, 'butt');
				pen.line([on(-0.34, 0.6), on(0.72, 0.84)], metal, 14, 'butt');
				pen.line([on(-0.3, 0.68), on(0.7, 0.92)], shade(metal, 0.3), 3.5, 'butt');
				pen.line([on(0.62, 0.785), on(0.76, 0.815)], shade(metal, -0.15), 22, 'butt');
				pen.ball(...on(-0.36, 0.56), 0.25, metal);
				if (dx + dy >= 0) muzzle();
				side(near);
			}
		},
		4: {
			tall: 1.5,
			draw(pen) {
				pen.shadow(0.08, 0.08, 1.84, 1.84, 0.35);
				pen.drum(1, 1, 0, 0.92, 0.14, '#8d95a3');
				pen.drum(1, 1, 0.14, 0.74, 0.12, '#5d6a80');
				for (let i = 0; i < 12; i++) pen.disc(1 + Math.cos((i / 12) * Math.PI * 2) * 0.66, 1 + Math.sin((i / 12) * Math.PI * 2) * 0.66, 0.265, 0.035, '#a9b8cc');
				// Shells, standing ready.
				for (const [x, y] of [[0.16, 1.72], [0.3, 1.84], [0.34, 1.68]]) {
					pen.drum(x, y, 0, 0.07, 0.24, '#d3a13c');
					pen.cone(x, y, 0.24, 0.07, 0.14, '#7b8aa0');
				}
			},
			animate(pen, { angle, sinceShot }) {
				const steel = '#7488a3';
				const { at, near, dx, dy } = turned(angle);
				const kick = recoil(sinceShot, 0.45) * 0.3;
				const cheek = (s: number) => {
					const color = s === near ? shade(steel, -0.08) : shade(steel, -0.35);
					pen.face([at(-0.5, s * 0.25, 0.26), at(0.36, s * 0.25, 0.26), at(0.2, s * 0.25, 0.86), at(-0.12, s * 0.25, 0.86)], color);
					pen.ball(...at(0.04, s * 0.27, 0.72), 0.07, '#c3d0e0');
				};
				const on = (d: number, side = 0): [number, number, number] => at(d - kick, side, 0.7 + d * 0.16);
				const muzzle = () => pen.ball(...on(1.13), 0.095, '#1d1f2b');
				cheek(-near);
				if (dx + dy < 0) muzzle();
				// A long barrel, thicker towards the back.
				pen.line([on(-0.45), on(0.35)], shade(steel, -0.32), 19, 'butt');
				pen.line([on(-0.45), on(0.35)], steel, 14, 'butt');
				pen.line([on(0.3), on(1.1)], shade(steel, -0.32), 12, 'butt');
				pen.line([on(0.3), on(1.1)], steel, 8, 'butt');
				pen.line([on(-0.4), on(1.06)], shade(steel, 0.45), 2, 'butt');
				pen.line([on(1), on(1.12)], shade(steel, -0.1), 14, 'butt');
				pen.ball(...on(-0.48), 0.2, shade(steel, -0.15));
				if (dx + dy >= 0) muzzle();
				cheek(near);
			}
		}
	},

	fence: {
		1: {
			tall: 0.8,
			draw(pen, { links }) {
				const post = () => {
					pen.line([[0.5, 0.5, 0], [0.5, 0.5, 0.58]], '#7a5230', 6.5);
					pen.line([[0.485, 0.5, 0.04], [0.485, 0.5, 0.56]], '#a67a4c', 2.4);
				};
				fence(pen, links, post, (x1, y1, x2, y2) => {
					const at = (t: number, z: number): [number, number, number] => [x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, z];
					for (const [t, h, lean] of [[0.2, 0.5, 0.05], [0.5, 0.42, -0.06], [0.8, 0.52, 0.04]]) pen.line([at(t, 0), at(t + lean, h)], '#9b6f43', 3.4);
					pen.line([at(0, 0.32), at(0.5, 0.28), at(1, 0.33)], '#c79a63', 2.6);
				});
			}
		},
		2: {
			tall: 0.9,
			draw(pen, { links }) {
				const post = () => {
					pen.box(0.42, 0.42, 0, 0.16, 0.16, 0.66, '#f6efe0');
					pen.pyramid(0.4, 0.4, 0.66, 0.2, 0.2, 0.12, '#f6efe0');
				};
				fence(pen, links, post, (x1, y1, x2, y2) => {
					for (const z of [0.18, 0.42]) pen.line([[x1, y1, z], [x2, y2, z]], '#d8cdb8', 3, 'butt');
					for (const t of [0.28, 0.72]) {
						const [x, y] = [x1 + (x2 - x1) * t, y1 + (y2 - y1) * t];
						pen.line([[x, y, 0.02], [x, y, 0.56]], '#fdf8ec', 4.4, 'butt');
						pen.line([[x, y, 0.54], [x, y, 0.6]], '#fdf8ec', 2.2);
					}
				});
			}
		},
		3: {
			tall: 0.9,
			draw(pen, { links }) {
				const color = '#a7adb9';
				const post = () => {
					pen.box(0.33, 0.33, 0, 0.34, 0.34, 0.68, '#9aa1ae');
					pen.box(0.3, 0.3, 0.68, 0.4, 0.4, 0.08, '#b9bfca');
				};
				fence(pen, links, post, (x1, y1, x2, y2, alongX) => {
					const t = 0.13;
					if (alongX) pen.box(x1, y1 - t, 0, x2 - x1, 2 * t, 0.52, color);
					else pen.box(x1 - t, y1, 0, 2 * t, y2 - y1, 0.52, color);
					if (alongX) pen.line([[x1, y1 + t, 0.26], [x2, y1 + t, 0.26]], shade(color, -0.2), 1, 'butt');
					else pen.line([[x1 + t, y1, 0.26], [x1 + t, y2, 0.26]], shade(color, -0.4), 1, 'butt');
				});
			}
		},
		4: {
			tall: 1.1,
			draw(pen, { links }) {
				const steel = '#5d6a80';
				const post = () => {
					pen.box(0.4, 0.4, 0, 0.2, 0.2, 0.84, steel);
					pen.pyramid(0.38, 0.38, 0.84, 0.24, 0.24, 0.16, '#8fa0b8');
				};
				fence(pen, links, post, (x1, y1, x2, y2) => {
					for (const t of [0.2, 0.5, 0.8]) {
						const [x, y] = [x1 + (x2 - x1) * t, y1 + (y2 - y1) * t];
						pen.line([[x, y, 0], [x, y, 0.74]], shade(steel, 0.12), 3, 'butt');
						pen.line([[x, y, 0.72], [x, y, 0.86]], '#a9b8cc', 1.8, 'butt');
					}
					for (const z of [0.16, 0.6]) pen.line([[x1, y1, z], [x2, y2, z]], '#8fa0b8', 3.4, 'butt');
				});
			}
		}
	}
};

export const artOf = (type: BuildingId, level: number): Art => (ART[type] as Record<number, Art>)[level];
