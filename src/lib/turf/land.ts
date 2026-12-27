import { PLOT } from './config.ts';
import type { NestId } from './nests.ts';
import type { Random } from './random.ts';
import type { Plot, Prop, Seam, Vec, World } from './types.ts';

/**
 * A world is a grid of plots, in every direction. Which ones are yours is just a list in the save, in any
 * shape; what's on the others follows from the seed. How far it goes is up to the world, see worlds/.
 */
export const plotOf = (x: number, y: number): Plot => ({ x: Math.floor(x / PLOT), y: Math.floor(y / PLOT) });
export const samePlot = (a: Plot, b: Plot) => a.x === b.x && a.y === b.y;
export const middleOfPlot = (p: Plot): Vec => ({ x: (p.x + 0.5) * PLOT, y: (p.y + 0.5) * PLOT });
export const SIDES: Plot[] = [{ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }];

export const owns = (world: Pick<World, 'land'>, p: Plot) => world.land.some((own) => samePlot(own, p));

/** Steps from the land the world started with: the further out, the worse the neighbours. */
export const ringOf = (world: Pick<World, 'land' | 'home'>, p: Plot) =>
	Math.min(...world.land.slice(0, world.home).map((own) => Math.abs(own.x - p.x) + Math.abs(own.y - p.y)));

/** What can be in the ground, what there is of it for whoever asks, and how many tiles along a side it takes up: as many as what goes on it. */
export const SEAMS = {
	coal: { name: 'Coal seam', what: 'Coal', size: 2 },
	iron: { name: 'Iron seam', what: 'Iron', size: 2 },
	copper: { name: 'Copper seam', what: 'Copper', size: 2 },
	crack: { name: 'Crack in the ground', what: 'A crack', size: 4 }
};
export type SeamId = keyof typeof SEAMS;
export const seamSize = (s: Pick<Seam, 'seam'>) => SEAMS[s.seam].size;
export const middleOfSeam = (s: Seam): Vec => ({ x: s.x + seamSize(s) / 2, y: s.y + seamSize(s) / 2 });

/** What's on a plot that nobody has opened yet. */
export interface Survey {
	name: string;
	seams: Seam[];
	props: Omit<Prop, 'id'>[];
	nests: { type: NestId; x: number; y: number; rank: number }[];
}

/** Whether two squares of tiles are closer together than `gap`. */
export const meets = (a: Vec, size: number, b: Vec, other: number, gap: number) =>
	a.x < b.x + other + gap && b.x < a.x + size + gap && a.y < b.y + other + gap && b.y < a.y + size + gap;

/** Puts props on a plot in clumps, off the tiles that are taken. */
export function scatter(random: Random, plot: Plot, type: Prop['type'], count: number, taken: Set<string>): Omit<Prop, 'id'>[] {
	const props: Omit<Prop, 'id'>[] = [];
	const [left, top] = [plot.x * PLOT, plot.y * PLOT];
	for (let tries = 0; props.length < count && tries < 60; tries++) {
		const cx = left + random() * PLOT;
		const cy = top + random() * PLOT;
		for (let i = 0; i < 6 && props.length < count; i++) {
			const x = Math.floor(cx + (random() - 0.5) * 5);
			const y = Math.floor(cy + (random() - 0.5) * 5);
			const inside = x >= left && y >= top && x < left + PLOT && y < top + PLOT;
			if (!inside || taken.has(`${x},${y}`)) continue;
			taken.add(`${x},${y}`);
			props.push({ type, x, y, variant: Math.floor(random() * 3), ...(type === 'statue' ? { loot: { hats: 1 }, was: 'grunt' as const } : {}) });
		}
	}
	return props;
}
