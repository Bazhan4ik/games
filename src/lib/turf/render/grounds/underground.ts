import { PLOT } from '../../config.ts';
import type { Random } from '../../random.ts';
import { ABOVE, SIDE, type Painter } from '../ground.ts';
import { HALF_H, HALF_W, shade, type Pen } from '../iso.ts';
import { boulder } from '../props.ts';
import { isOwn, OVER, toOwn, within } from './edges.ts';

const FLOOR = '#6e6266';
const ROCK = '#453c49';
const WALL = '#574b58';
/** Tiles that the rock stands up around what's been dug out. */
const HIGH = 1.5;

/** A bare floor where it has been dug out, with walls behind it, and rock everywhere else. */
export const underground: Painter = {
	color: '#2b2530',
	edge: '#3a323d',
	dust: ['#8d7a79', '#b7a7a4'],
	kind: (_, __, yours) => (yours ? 'floor' : 'rock'),
	paint(pen, kind, mask, random) {
		if (kind === 'floor') return paintFloor(pen, random);
		pen.flat(-OVER, -OVER, PLOT + OVER * 2, PLOT + OVER * 2, ROCK);
		const near = (x: number, y: number) => toOwn(mask, x, y);

		within(pen, () => {
			for (let i = 0; i < 120; i++) pen.disc(random() * PLOT, random() * PLOT, 0, 0.4 + random() * 1.3, shade(ROCK, (random() - 0.6) * 0.16));
		});
		// Lumps of rock, close together.
		const lumps: [x: number, y: number, r: number, tone: number][] = [];
		const gap = 1.15;
		for (let gy = gap / 2; gy < PLOT; gy += gap) for (let gx = gap / 2; gx < PLOT; gx += gap) {
			const [x, y, r] = [gx + (random() - 0.5) * 0.8, gy + (random() - 0.5) * 0.8, 0.28 + random() * 0.42];
			// None on your floor, and behind it only what shows over the wall.
			if (random() < 0.24 || near(x, y) < r + 0.15) continue;
			lumps.push([x, y, r, (random() - 0.5) * 0.16]);
		}
		lumps.sort((a, b) => a[0] + a[1] - b[0] - b[1]);
		for (const [x, y, r, tone] of lumps) boulder(pen, x, y, r, shade(ROCK, 0.06 + tone));
		wall(pen, mask, random);
		if (mask) return;
		// Further in there's no light.
		const { ctx } = pen;
		ctx.globalCompositeOperation = 'source-atop';
		ctx.fillStyle = 'rgba(20, 15, 26, .5)';
		ctx.fillRect(-PLOT * HALF_W - SIDE, -ABOVE, PLOT * HALF_W * 2 + SIDE * 2, PLOT * HALF_H * 2 + ABOVE + SIDE);
		ctx.globalCompositeOperation = 'source-over';
	}
};

function paintFloor(pen: Pen, random: Random) {
	pen.flat(-OVER, -OVER, PLOT + OVER * 2, PLOT + OVER * 2, FLOOR);
	const at = () => 0.4 + random() * (PLOT - 0.8);
	within(pen, () => {
		for (let i = 0; i < 70; i++) pen.disc(at(), at(), 0, 0.5 + random() * 1.4, shade(FLOOR, (random() - 0.5) * 0.09));
	});
	for (let i = 0; i < 16; i++) {
		const [x, y, a] = [at(), at(), random() * Math.PI];
		const [dx, dy] = [Math.cos(a) * 0.5, Math.sin(a) * 0.5];
		pen.line([[x, y, 0], [x + dx, y + dy * 0.6, 0], [x + dx * 1.7, y + dy * 1.5, 0]], shade(FLOOR, -0.2), 1.3);
	}
	for (let i = 0; i < 90; i++) {
		const [x, y, r] = [at(), at(), 0.04 + random() * 0.06];
		pen.disc(x + r * 0.5, y, 0, r, shade(FLOOR, -0.3));
		pen.disc(x, y, 0.03, r, shade(FLOOR, 0.05 + random() * 0.2));
	}
}

/** The sides of the rock that face us, where your floor is in front of it, with a lamp here and there. */
function wall(pen: Pen, mask: number, random: Random) {
	const lamps: [x: number, y: number][] = [];
	for (const along of ['x', 'y'] as const) {
		if (!(along === 'x' ? isOwn(mask, 0, 1) : isOwn(mask, 1, 0))) continue;
		const color = along === 'x' ? WALL : shade(WALL, -0.26);
		const point = (t: number, z: number, out = 0): [number, number, number] => (along === 'x' ? [t, PLOT + out, z] : [PLOT + out, t, z]);
		// The other side of a corner has to meet this one.
		const steps = 11;
		const top = Array.from({ length: steps + 1 }, (_, i) => HIGH + (i % steps ? (random() - 0.5) * 0.5 : 0));
		const stop = (i: number) => (i / steps) * PLOT;
		for (let i = 0; i < steps; i++) {
			pen.face([point(stop(i), 0), point(stop(i + 1), 0), point(stop(i + 1), top[i + 1]), point(stop(i), top[i])], shade(color, (random() - 0.5) * 0.12));
			// A crooked step in it, and the light on its rim.
			const z = 0.35 + random() * 0.6;
			pen.line([point(stop(i) + 0.1, z), point(stop(i) + 0.7, z + 0.1), point(stop(i + 1) - 0.1, z - 0.05)], shade(color, -0.24), 2);
			pen.line([point(stop(i), top[i]), point(stop(i + 1), top[i + 1])], shade(color, 0.26), 3);
			if (random() < 0.5) pen.face([point(stop(i) + 0.4, z + 0.2), point(stop(i) + 0.75, z + 0.15), point(stop(i) + 0.62, z + 0.42)], ['#8a5a44', '#c06f38', '#2c2833'][Math.floor(random() * 3)]);
		}
		for (let t = 1; t < PLOT; t += 0.8 + random() * 0.7) {
			const [x, y] = point(t, 0, 0.12);
			boulder(pen, x, y, 0.09 + random() * 0.12, shade(ROCK, 0.14));
		}
		for (const t of [PLOT * 0.27, PLOT * 0.73]) {
			const [x, y] = point(t, 0, 0.03);
			lamps.push([x, y]);
		}
	}
	for (const [x, y] of lamps) {
		pen.line([[x, y, 0.74], [x, y, 1.06]], '#2c2530', 3);
		pen.at(x, y, 0.8, () => {
			const { ctx } = pen;
			const glow = ctx.createRadialGradient(0, 0, 1, 0, 0, 58);
			glow.addColorStop(0, 'rgba(255, 206, 120, .6)');
			glow.addColorStop(1, 'rgba(255, 190, 100, 0)');
			ctx.fillStyle = glow;
			ctx.fillRect(-58, -58, 116, 116);
			ctx.fillStyle = '#ffe3a0';
			ctx.fillRect(-3, -5, 6, 9);
		});
	}
}
