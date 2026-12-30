import { PLOT } from '../../config.ts';
import type { Random } from '../../random.ts';
import type { Plot } from '../../types.ts';
import { project, type Pen } from '../iso.ts';

/** The eight plots around one, starting at the one behind it. */
export const AROUND: Plot[] = [{ x: -1, y: -1 }, { x: 0, y: -1 }, { x: 1, y: -1 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }, { x: -1, y: 1 }, { x: -1, y: 0 }];
export const isOwn = (mask: number, dx: number, dy: number) => AROUND.some((d, i) => d.x === dx && d.y === dy && mask & (1 << i));

/** Distance from a point on a plot to the closest land that's yours, as far as its `mask` can tell. */
export const toOwn = (mask: number, x: number, y: number) =>
	Math.min(...AROUND.map((d, i) => {
		if (!(mask & (1 << i))) return Infinity;
		const dx = d.x < 0 ? x : d.x > 0 ? PLOT - x : 0;
		const dy = d.y < 0 ? y : d.y > 0 ? PLOT - y : 0;
		return Math.hypot(dx, dy);
	}));

/** A little over the edge, so no seam shows between two plots. */
export const OVER = 0.03;

/** Paints something soft that mustn't end up on the plots around this one. */
export function within(pen: Pen, draw: () => void) {
	const { ctx } = pen;
	ctx.save();
	ctx.beginPath();
	// Past the edge, or its soft rim would show as a line between plots.
	const past = 0.1;
	for (const [x, y] of [[-past, -past], [PLOT + past, -past], [PLOT + past, PLOT + past], [-past, PLOT + past]]) {
		const p = project(x, y);
		ctx.lineTo(p.x, p.y);
	}
	ctx.clip();
	draw();
	ctx.restore();
}

/** Blobs along one side of a plot, in the colour of what's next to it, so that the border isn't a straight line. */
export function spill(pen: Pen, side: Plot, color: string, random: Random) {
	for (let t = 0.3; t < PLOT - 0.2; t += 0.42) {
		// Less of it near the corners, where other plots join in.
		const middle = Math.min(1, Math.min(t, PLOT - t) / 1.6);
		const r = (0.42 + random() * 0.5) * (0.5 + middle / 2);
		const into = (random() * 0.95 - 0.25) * middle;
		const along = t + (random() - 0.5) * 0.4;
		const [x, y] = side.x ? [side.x > 0 ? PLOT - into : into, along] : [along, side.y > 0 ? PLOT - into : into];
		pen.disc(x, y, 0, r, color);
		if (random() < 0.4) pen.disc(x - side.x * (0.9 + random() * 0.7), y - side.y * (0.9 + random() * 0.7), 0, 0.12 + random() * 0.16, color);
	}
}
