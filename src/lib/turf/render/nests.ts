import type { NestId } from '../nests.ts';
import { oval, shape, stroke } from './ink.ts';
import { shade, type Pen } from './iso.ts';
import { boulder } from './props.ts';

const EARTH = '#7d5a3a';
const WOOD = '#8f6238';
const RED = '#d8392f';
const NIGHT = '#1f1b26';

interface NestArt {
	/** Rough height in tiles. */
	tall: number;
	/** The still part, in tile units from its top corner. `rank` makes it bigger or better kept. */
	draw(pen: Pen, rank: number): void;
	/** Moving parts, drawn over it every frame. */
	animate(pen: Pen, time: number): void;
}

function mound(pen: Pen, x: number, y: number, r: number, h: number, color = EARTH, grass = '#6aa04a') {
	pen.roundShadow(x + 0.12, y - 0.04, r * 1.05);
	pen.drum(x, y, 0, r, h * 0.45, color, r * 0.82);
	pen.drum(x, y, h * 0.45, r * 0.82, h * 0.35, shade(grass, -0.08), r * 0.5, grass);
	pen.drum(x, y, h * 0.8, r * 0.5, h * 0.2, grass, r * 0.16, shade(grass, 0.12));
}

/** Little round door facing lower left. */
function door(pen: Pen, x: number, y: number, r: number, color: string) {
	pen.at(x, y, r, () => {
		const { ctx } = pen;
		for (const [scale, fill] of [[1.25, '#5c4025'], [1, color]] as const) {
			ctx.beginPath();
			ctx.ellipse(0, 0, r * 27 * scale, r * 34 * scale, 0.1, 0, Math.PI * 2);
			ctx.fillStyle = fill;
			ctx.fill();
		}
		ctx.fillStyle = '#ffe7a1';
		ctx.fillRect(r * 12, -1, 2.6, 2.6);
	});
}

function toadstool(pen: Pen, x: number, y: number, s: number) {
	pen.drum(x, y, 0, 0.06 * s, 0.3 * s, '#f2e7d2');
	pen.drum(x, y, 0.28 * s, 0.2 * s, 0.14 * s, RED, 0.06 * s);
	for (const [dx, dy] of [[-0.06, 0.1], [0.08, 0.04]]) pen.ball(x + dx * s, y + dy * s, 0.35 * s, 0.03 * s, '#ffffff');
}

/** A dark way in between the rocks, facing lower left; `r` in tiles, standing on the ground. */
function mouth(pen: Pen, x: number, y: number, r: number) {
	pen.at(x, y, 0, () => {
		const hole = (grow: number): [number, number][] =>
			[[-1, 0.02], [-0.95, -0.85], [-0.5, -1.45], [0.1, -1.6], [0.65, -1.2], [0.95, -0.55], [0.98, 0.45]].map(([dx, dy]) => [dx * r * 34 * grow, dy * r * 34 * grow]);
		shape(pen.ctx, '#5d6069', hole(1.14));
		shape(pen.ctx, NIGHT, hole(1));
	});
}

function bone(pen: Pen, x: number, y: number, turn: number) {
	pen.at(x, y, 0.03, () => {
		const { ctx } = pen;
		ctx.rotate(turn);
		stroke(ctx, '#f3ecd8', 2.600, [[-6, 0], [6, 0]]);
		for (const [bx, by] of [[-7, -1.700], [-7, 1.700], [7, -1.700], [7, 1.700]]) oval(ctx, bx, by, 2, 1.800, '#f3ecd8');
	});
}

function flag(pen: Pen, x: number, y: number, z: number, h: number, color: string, time: number) {
	pen.line([[x, y, z], [x, y, z + h]], '#5c4025', 2.6);
	pen.at(x, y, z + h, () => {
		const { ctx } = pen;
		const w = (i: number) => Math.sin(time * 5 - i * 1.2) * 2.2;
		ctx.beginPath();
		ctx.moveTo(0, 0);
		ctx.quadraticCurveTo(10, -1 + w(1), 21, 6 + w(2));
		ctx.quadraticCurveTo(10, 10 + w(1), 0, 14);
		ctx.closePath();
		ctx.fillStyle = color;
		ctx.fill();
	});
}

function balloon(pen: Pen, x: number, y: number, z: number, color: string) {
	pen.line([[x, y, z - 0.75], [x, y, z - 0.2]], '#6b5a44', 1);
	pen.ball(x, y, z, 0.27, color, 1.15);
}

/** One entry per nest; the compiler complains about a missing one. Every nest is 3 × 3 tiles. */
export const NEST_ART: Record<NestId, NestArt> = {
	burrow: {
		tall: 2.4,
		draw(pen, rank) {
			mound(pen, 1.45, 1.4, 1.35, 1.35 + Math.min(4, rank) * 0.08);
			door(pen, 1.35, 2.52, 0.34, '#3e7c6b');
			if (rank > 1) door(pen, 0.62, 2.18, 0.2, '#c9992e');
			pen.box(1.95, 0.95, 0.9, 0.24, 0.24, 0.75, '#a9675a');
			toadstool(pen, 2.62, 1.9, 1.2);
			toadstool(pen, 2.35, 2.45, 0.8);
			toadstool(pen, 0.3, 2.6, 0.7);
		},
		animate(pen, time) {
			flag(pen, 1.3, 1.2, 1.3, 0.9, RED, time);
		}
	},
	molehill: {
		tall: 1.6,
		draw(pen, rank) {
			const heap = (x: number, y: number, r: number) => {
				pen.roundShadow(x + 0.08, y - 0.02, r);
				pen.drum(x, y, 0, r, r * 0.55, EARTH, r * 0.7);
				pen.drum(x, y, r * 0.55, r * 0.7, r * 0.4, shade(EARTH, 0.08), r * 0.3, shade(EARTH, 0.2));
			};
			heap(0.75, 0.6, 0.5);
			heap(2.3, 0.75, 0.6);
			if (rank > 1) heap(1.45, 0.45, 0.35);
			heap(1.45, 1.5, 1.02);
			pen.disc(1.45, 1.5, 0.97, 0.36, '#2b1c12');
			heap(0.55, 2.25, 0.45);
			heap(2.45, 2.3, 0.5);
			// A signpost, for the moles.
			pen.line([[1.9, 2.7, 0], [1.9, 2.7, 0.75]], WOOD, 3);
			pen.wallY(2.72, 1.55, 2.3, 0.52, 0.78, '#d9ad70');
		},
		animate(pen, time) {
			// Now and then a clod of earth flies out.
			const t = (time * 0.6) % 1.6;
			if (t < 1) for (const [dx, dy] of [[0.5, 0.1], [-0.3, 0.5], [0.1, -0.4]]) pen.ball(1.45 + dx * t, 1.5 + dy * t, 1 + Math.sin(t * Math.PI) * 0.6, 0.05, '#5d3d2b');
		}
	},
	yard: {
		tall: 2,
		draw(pen, rank) {
			pen.flat(0.1, 0.1, 2.8, 2.8, '#a98a5e');
			pen.shadow(0.3, 0.3, 1.5, 1.4, 1.2);
			pen.box(0.3, 0.3, 0, 1.5, 1.3, 0.95, WOOD);
			for (const z of [0.3, 0.62]) pen.line([[0.3, 1.61, z], [1.8, 1.61, z]], shade(WOOD, -0.25), 1.4, 'butt');
			pen.wallY(1.62, 0.65, 1.35, 0, 0.72, '#3a2a1c');
			pen.gable(0.3, 0.3, 0.95, 1.5, 1.3, 0.65, 'x', '#6e7a55', WOOD, 0.16);
			// Logs waiting to become rams.
			for (const [y, z] of [[2.15, 0.02], [2.42, 0.02], [2.28, 0.24]]) {
				pen.line([[0.4, y, z + 0.12], [1.5, y, z + 0.12]], '#9a6a3c', 8, 'butt');
				pen.ball(1.5, y, z + 0.12, 0.11, '#e2bb84');
			}
			if (rank > 1) pen.box(2.1, 0.4, 0, 0.6, 0.6, 0.5, '#7a5a3a');
			// A barrow on its side.
			pen.box(2.1, 1.5, 0.2, 0.62, 0.45, 0.24, '#e0862a');
			pen.wheel(2.4, 2.08, 0.2, 0.2, 1, 0, '#4b3a2a');
		},
		animate(pen, time) {
			flag(pen, 0.45, 0.45, 1.2, 0.95, '#e0862a', time);
			// Sparks from the grindstone.
			for (let i = 0; i < 3; i++) {
				const t = (time * 1.7 + i / 3) % 1;
				pen.ball(2.5 + t * 0.3, 2.5 - t * 0.2, 0.3 + Math.sin(t * Math.PI) * 0.35, 0.025, '#ffd36a');
			}
		}
	},
	mast: {
		tall: 3.6,
		draw(pen, rank) {
			pen.flat(0.35, 0.35, 2.3, 2.3, '#a98a5e');
			pen.shadow(1, 1, 1, 1, 2.6);
			// Four legs leaning in to a platform.
			for (const [x, y] of [[0.8, 0.8], [2.2, 0.8], [0.8, 2.2], [2.2, 2.2]]) pen.line([[x, y, 0], [1.5 + (x - 1.5) * 0.4, 1.5 + (y - 1.5) * 0.4, 2.1]], WOOD, 4);
			for (const z of [0.7, 1.4]) {
				const w = 0.7 * (1 - (z / 2.1) * 0.6);
				pen.line([[1.5 - w, 1.5 + w, z], [1.5 + w, 1.5 + w, z], [1.5 + w, 1.5 - w, z]], shade(WOOD, 0.15), 2.6);
			}
			pen.box(1.1, 1.1, 2.1, 0.8, 0.8, 0.14, '#b9834d');
			// Gas bottles.
			for (let i = 0; i < Math.min(3, rank); i++) pen.drum(0.55 + i * 0.32, 2.5, 0, 0.13, 0.42, ['#4c8f6b', '#d0a13d', '#4c7fa8'][i], 0.1);
		},
		animate(pen, time) {
			for (const [i, [x, y, z, color]] of ([[1.2, 1.7, 3, RED], [1.85, 1.35, 3.2, '#f4bf3a'], [1.5, 1.5, 3.55, '#4c7fa8']] as const).entries()) {
				balloon(pen, x + Math.sin(time * 1.1 + i * 2) * 0.07, y, z + Math.sin(time * 1.6 + i) * 0.06, color);
			}
		}
	},
	court: {
		tall: 3.4,
		draw(pen, rank) {
			const [stone, roof] = ['#9b93a8', '#8e2d52'];
			pen.shadow(0.2, 0.2, 2.6, 2.6, 2);
			const tower = (x: number, y: number, h: number) => {
				pen.drum(x, y, 0, 0.42, h, stone);
				pen.cone(x, y, h, 0.55, 0.85, roof);
			};
			tower(0.55, 0.55, 1.75);
			tower(2.45, 0.55, 1.5 + Math.min(3, rank - 1) * 0.08);
			pen.box(0.55, 0.55, 0, 1.9, 1.9, 1.15, stone);
			for (let i = 0; i < 4; i++) {
				pen.box(0.62 + i * 0.5, 2.2, 1.15, 0.26, 0.25, 0.2, stone);
				pen.box(2.2, 0.62 + i * 0.5, 1.15, 0.25, 0.26, 0.2, stone);
			}
			pen.wallY(2.46, 1.05, 1.95, 0, 0.8, '#5c4025');
			pen.wallY(2.47, 1.12, 1.88, 0, 0.72, '#7a3c24');
			pen.line([[1.5, 2.48, 0], [1.5, 2.48, 0.72]], '#5c4025', 1.6);
			tower(0.55, 2.45, 1.5);
			tower(2.45, 2.45, 1.6);
			// A red carpet, naturally.
			pen.flat(1.15, 2.5, 0.7, 0.5, '#b01f3a');
		},
		animate(pen, time) {
			flag(pen, 0.55, 0.55, 2.55, 0.7, '#f4bf3a', time);
			flag(pen, 2.45, 2.45, 2.4, 0.6, '#f4bf3a', time + 1);
		}
	},
	den: {
		tall: 2.1,
		draw(pen, rank) {
			pen.flat(0.2, 0.2, 2.6, 2.6, '#8d9a5c');
			pen.roundShadow(1.6, 1.3, 1.4);
			boulder(pen, 0.62, 0.72, 0.6, '#8b8f98');
			boulder(pen, 2.3, 0.72, 0.62, '#83878f');
			boulder(pen, 1.45, 1.05, 1.02, '#959aa4');
			boulder(pen, 0.5, 1.65, 0.5, '#9aa1ae');
			boulder(pen, 2.45, 1.6, 0.48, '#8d95a3');
			mouth(pen, 1.38, 2.22, 0.5);
			if (rank > 2) boulder(pen, 2.6, 2.3, 0.26, '#8b8f98');
			for (const [x, y, turn] of [[0.75, 2.5, 0.4], [1.9, 2.68, -0.5], [2.25, 2.3, 1.2]].slice(0, rank)) bone(pen, x, y, turn);
		},
		animate(pen, time) {
			// Somebody's in.
			for (const [i, [dx, dy]] of [[-6, -1], [4, -7]].entries()) {
				const t = (time * 0.35 + i * 0.45) % 1;
				if (t > 0.62 || (t > 0.3 && t < 0.33)) continue;
				pen.at(1.38, 2.22, 0.45, () => {
					for (const x of [-2.200, 2.200]) oval(pen.ctx, dx + x, dy, 1.300, 1.500, '#f2c84b');
				});
			}
		}
	},
	rookery: {
		tall: 3.4,
		draw(pen, rank) {
			pen.roundShadow(1.6, 1.4, 0.9);
			pen.disc(1.5, 1.5, 0, 0.95, '#8d8a5c');
			const [bark, dark] = ['#6d5f55', '#54483f'];
			for (const [x, y] of [[0.95, 1.75], [1.95, 1.95], [2.1, 1.2]]) pen.line([[1.5, 1.5, 0.25], [x, y, 0]], dark, 7);
			pen.line([[1.5, 1.5, 0], [1.46, 1.5, 0.9], [1.56, 1.46, 1.7]], bark, 15);
			pen.line([[1.42, 1.58, 0.1], [1.4, 1.55, 1.5]], shade(bark, 0.2), 4);
			for (const [from, to, tip] of [
				[[1.5, 1.5, 1.1], [0.85, 1.95, 1.75], [0.5, 2, 2.35]],
				[[1.52, 1.48, 1.45], [2.2, 1.15, 2], [2.6, 0.95, 2.6]],
				[[1.55, 1.46, 1.65], [1.45, 1.6, 2.35], [1.15, 1.65, 2.95]],
				[[1.55, 1.46, 1.6], [1.95, 1.35, 2.4], [1.95, 1.2, 3.1]]
			] as [number, number, number][][]) {
				pen.line([from, to], bark, 7);
				pen.line([to, tip], bark, 3.5);
				pen.line([to, [tip[0] + 0.35, tip[1] - 0.25, to[2] + 0.35]], dark, 2.4);
			}
			// The nests, one more with every rank.
			for (const [x, y, z] of [[0.85, 1.95, 1.75], [2.2, 1.15, 2], [1.45, 1.6, 2.35], [1.95, 1.35, 2.45]].slice(0, rank + 1)) {
				pen.drum(x, y, z, 0.16, 0.2, '#8a6a45', 0.27, '#4b3826');
				for (const d of [-0.08, 0.08]) pen.ball(x + d, y - d, z + 0.22, 0.07, '#bcd3cf');
				pen.line([[x - 0.2, y + 0.2, z + 0.14], [x + 0.25, y - 0.12, z + 0.2]], '#a98a5e', 1.6);
			}
		},
		animate(pen, time) {
			for (const i of [0, 1, 2]) {
				const a = time * (0.7 + i * 0.12) + i * 2.1;
				const r = 1 + i * 0.22;
				pen.at(1.5 + Math.cos(a) * r, 1.4 + Math.sin(a) * r, 2.7 + i * 0.35, () => {
					const flap = Math.sin(time * 10 + i * 2) * 4;
					stroke(pen.ctx, '#33323f', 2.600, [[-8, -flap], [-3, -1.500], [0, 0], [3, -1.500], [8, -flap]]);
				});
			}
		}
	},
	pool: {
		tall: 1.2,
		draw(pen, rank) {
			const bank = (grow: number, color: string) =>
				pen.face(Array.from({ length: 28 }, (_, i): [number, number, number] => {
					const a = (i / 28) * Math.PI * 2;
					const r = grow * (1.24 + Math.sin(a * 3 + 1) * 0.09 + Math.sin(a * 5) * 0.05);
					return [1.5 + Math.cos(a) * r, 1.5 + Math.sin(a) * r, 0];
				}), color);
			bank(1.08, '#6d7a44');
			bank(0.98, '#4d5c30');
			bank(0.9, '#6fae3e');
			bank(0.7, '#86c550');
			for (const [x, y, r] of [[1, 1.2, 0.18], [1.9, 1.9, 0.22], [2, 1.05, 0.13]]) pen.disc(x, y, 0, r, '#a7dc72');
			// What's left of an earlier visitor.
			pen.disc(1.3, 1.85, 0, 0.22, '#5f9c36');
			pen.cone(1.3, 1.85, 0.02, 0.17, 0.46, RED);
			if (rank > 1) {
				pen.disc(1.85, 1.35, 0, 0.18, '#5f9c36');
				pen.cone(1.85, 1.35, 0.02, 0.14, 0.38, '#3f6fa8');
			}
			for (const [x, y, h] of [[0.42, 0.75, 0.9], [0.58, 0.6, 1.1], [0.3, 0.95, 0.7], [2.55, 0.62, 1], [2.68, 0.82, 0.75], [2.62, 2.35, 0.7]]) {
				pen.line([[x, y, 0], [x + 0.05, y - 0.05, h]], '#5b7a35', 2.200);
				pen.line([[x + 0.03, y - 0.03, h * 0.72], [x + 0.05, y - 0.05, h]], '#6d4a2c', 4.500);
			}
			boulder(pen, 0.4, 2.2, 0.26, '#8d95a3');
			boulder(pen, 0.75, 2.55, 0.18, '#9aa1ae');
		},
		animate(pen, time) {
			for (const [i, [x, y]] of [[1.1, 0.95], [1.75, 1.7], [0.9, 1.5], [2.1, 1.4], [1.5, 2.2]].entries()) {
				const t = (time * (0.32 + i * 0.05) + i * 0.37) % 1;
				if (t < 0.8) pen.ball(x, y, t * 0.12, 0.05 + t * 0.12, '#a7dc72', 0.85);
				else pen.disc(x, y, 0, 0.12 + (t - 0.8) * 0.9, `rgba(214, 245, 170, ${(1 - t) * 3})`);
			}
		}
	},
	cave: {
		tall: 2.3,
		draw(pen, rank) {
			const stone = '#8b8d86';
			pen.flat(0.1, 0.1, 2.8, 2.8, '#93835f');
			pen.roundShadow(1.75, 1.2, 1.3);
			boulder(pen, 0.62, 0.7, 0.62, shade(stone, -0.1));
			boulder(pen, 1.5, 0.6, 0.72, shade(stone, -0.16));
			boulder(pen, 2.4, 0.72, 0.6, shade(stone, -0.1));
			// Dark in there, under a slab that only a troll could have lifted.
			pen.face([[0.8, 1.62, 0], [2.1, 1.62, 0], [2.1, 1.3, 1.2], [0.8, 1.3, 1.2]], NIGHT);
			boulder(pen, 0.58, 1.5, 0.56, stone);
			boulder(pen, 2.38, 1.5, 0.54, shade(stone, 0.04));
			const slab = ([[0.05, 0.55], [0.95, 0.12], [2.2, 0.2], [2.9, 0.75], [2.86, 1.62], [2.05, 1.98], [0.85, 2.02], [0.12, 1.5]] as const).map(([x, y], i) => [x, y, 1.02 + ((i * 5) % 3) * 0.05] as const);
			const lift = 0.42;
			for (const i of [6, 7, 5, 4, 3]) {
				const [a, c] = [slab[i], slab[(i + 1) % 8]];
				pen.face([[...a], [...c], [c[0], c[1], c[2] + lift], [a[0], a[1], a[2] + lift]], shade(stone, [0, 0, 0, -0.26, -0.18, 0.04, 0.12, 0.18][i]));
			}
			pen.face(slab.map(([x, y, z]) => [x, y, z + lift]), '#83935f');
			pen.face([[0.5, 0.7, 1.5], [1.2, 0.42, 1.52], [2, 0.55, 1.53], [2.2, 1.1, 1.5], [1.4, 1.45, 1.5], [0.6, 1.2, 1.5]], '#6f8a4a');
			for (const [x, y, turn] of [[0.55, 2.45, 0.6], [2.3, 2.6, -0.3], [2.55, 2.2, 1]].slice(0, rank)) bone(pen, x, y, turn);
			// Somebody's club, for when they go out.
			pen.line([[2.75, 2, 0], [2.62, 1.92, 0.75]], '#6d4a2c', 6);
			pen.ball(2.61, 1.91, 0.85, 0.15, '#8a6240', 1.2);
			for (const [dx, dy] of [[-0.24, 0], [0.24, 0], [0, 0.24], [0, -0.24], [0.17, 0.17], [-0.17, -0.17]]) boulder(pen, 1.45 + dx, 2.42 + dy, 0.08, '#6f737c');
			pen.disc(1.45, 2.42, 0, 0.18, '#3a2f2a');
		},
		animate(pen, time) {
			pen.at(1.45, 2.42, 0.02, () => {
				for (const [i, [w, h, color]] of ([[8, 23, '#e0662a'], [5.5, 16, '#f2a83a'], [3, 9, '#ffe48a']] as const).entries()) {
					const sway = Math.sin(time * 7 + i) * 2;
					const tall = h * (0.85 + Math.sin(time * 11 + i * 2) * 0.15);
					shape(pen.ctx, color, [[-w, -1], [-w * 0.7, -tall * 0.5], [sway, -tall], [w * 0.7, -tall * 0.45], [w, -1], [0, 2.5]]);
				}
			});
		}
	},
	graveyard: {
		tall: 2.2,
		draw(pen, rank) {
			pen.flat(0.1, 0.1, 2.8, 2.8, '#68785a');
			// Railings along the back.
			for (let i = 0; i <= 7; i++) {
				const at = 0.15 + i * 0.38;
				pen.line([[at, 0.15, 0], [at, 0.15, 0.62]], '#3d3b4a', 2);
				pen.line([[0.15, at, 0], [0.15, at, 0.62]], '#3d3b4a', 2);
			}
			pen.line([[2.81, 0.15, 0.5], [0.15, 0.15, 0.5], [0.15, 2.81, 0.5]], '#3d3b4a', 2);
			// A small house for somebody important.
			pen.shadow(0.55, 0.5, 1.1, 1, 1.2);
			pen.box(0.55, 0.5, 0, 1.1, 1, 0.85, '#8f93a3');
			pen.wallY(1.51, 0.85, 1.35, 0, 0.62, NIGHT);
			pen.gable(0.55, 0.5, 0.85, 1.1, 1, 0.5, 'y', '#5d6078', '#a3a7b5', 0.1);
			const grave = (x: number, y: number, h: number, color: string) => {
				pen.flat(x - 0.02, y + 0.14, 0.4, 0.55, '#5b4a3a');
				pen.shadow(x, y, 0.36, 0.12, h);
				pen.box(x, y, 0, 0.36, 0.13, h, color);
				pen.box(x + 0.06, y, h, 0.24, 0.13, 0.08, color);
				pen.line([[x + 0.18, y + 0.14, h * 0.35], [x + 0.18, y + 0.14, h * 0.85]], shade(color, -0.35), 1.600);
				pen.line([[x + 0.09, y + 0.14, h * 0.68], [x + 0.27, y + 0.14, h * 0.68]], shade(color, -0.35), 1.600);
			};
			for (const [x, y, h, color] of ([[2.05, 0.75, 0.5, '#a7adb8'], [2.3, 1.55, 0.42, '#9aa1ae'], [0.5, 2, 0.46, '#a7adb8'], [1.2, 2.05, 0.55, '#b3b8c2'], [1.95, 2.2, 0.4, '#9aa1ae']] as const).slice(0, rank + 2)) grave(x, y, h, color);
			// A tree that didn't make it.
			pen.line([[2.7, 0.55, 0], [2.66, 0.55, 0.9], [2.5, 0.6, 1.5]], '#54483f', 5);
			pen.line([[2.66, 0.55, 0.85], [2.85, 0.4, 1.4]], '#54483f', 3);
			pen.line([[2.58, 0.58, 1.2], [2.3, 0.75, 1.55]], '#54483f', 2.400);
		},
		animate(pen, time) {
			// Mist, and a light behind the door.
			pen.at(1.1, 1.53, 0.28, () => oval(pen.ctx, 0, 0, 3.500, 6, `rgba(150, 220, 255, ${0.45 + Math.sin(time * 3) * 0.25})`));
			for (let i = 0; i < 4; i++) {
				const t = (time * 0.09 + i / 4) % 1;
				pen.disc(0.4 + t * 2.2, 1.9 + Math.sin(time * 0.5 + i * 2) * 0.7, 0.12, 0.42 + i * 0.07, `rgba(225, 233, 250, ${Math.sin(t * Math.PI) * 0.17})`);
			}
		}
	}
};
