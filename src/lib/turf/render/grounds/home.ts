import { biomeDef, biomeOf, pondOn, type BiomeId } from '../../biomes.ts';
import { PLOT } from '../../config.ts';
import { isOnPlot } from '../../nests.ts';
import { seeded, type Random } from '../../random.ts';
import type { Vec } from '../../types.ts';
import { ABOVE, SIDE, type Painter } from '../ground.ts';
import { HALF_H, HALF_W, mix, project, shade, type Pen } from '../iso.ts';
import { boulder, drawTree } from '../props.ts';
import { OVER, toOwn, within } from './edges.ts';

/** What a kind of country looks like. */
interface Country {
	/** Land that's yours: two tones, in stripes if it can be mown. And the same while there's still a nest on it. */
	own: [string, string];
	stripes?: true;
	rough: [string, string];
	/** Land that isn't. */
	wild: string;
	/** Tufts of grass: their colours, and how many there are on a wild plot. */
	tufts?: { colors: [string, string]; count: number };
	flowers?: number;
	/** How much of a wild plot has something standing on it, 0–1, and how much of that is boulders. */
	thick: number;
	rocks?: number;
	/** Nothing stands around the middle: there's a pond. */
	open?: number;
	/** Looks of the trees there, see `drawTree`. */
	trees: number[];
	/** Anything else on the ground, on land of any kind. */
	extra?(pen: Pen, random: Random): void;
}

const GRASS: Country['tufts'] = { colors: ['#5f9a45', '#96c768'], count: 260 };
const anywhere = (random: Random) => 0.5 + random() * (PLOT - 1);
const pebbles = (color: string, count: number) => (pen: Pen, random: Random) => {
	for (let i = 0; i < count; i++) {
		const [x, y, r] = [anywhere(random), anywhere(random), 0.04 + random() * 0.07];
		pen.disc(x + r * 0.5, y, 0, r, shade(color, -0.25));
		pen.disc(x, y, 0.03, r, shade(color, random() * 0.25));
	}
};

/** A look for every kind of country; the compiler complains about a missing one. */
const COUNTRIES: Record<BiomeId, Country> = {
	meadow: { own: ['#93c95f', '#86bf57'], stripes: true, rough: ['#7fb354', '#79ad50'], wild: '#78ad52', tufts: GRASS, flowers: 0.16, thick: 0.12, trees: [0, 0, 2] },
	woods: { own: ['#8abf5c', '#7eb555'], stripes: true, rough: ['#74a84f', '#6da14b'], wild: '#3f7a4a', tufts: { colors: ['#4d8f4d', '#6fae5a'], count: 90 }, thick: 0.88, trees: [1, 1, 1, 0, 0] },
	hills: { own: ['#a9b97c', '#9fb074'], rough: ['#98a76d', '#909f67'], wild: '#8e9c67', tufts: { colors: ['#76864f', '#b3bf85'], count: 130 }, thick: 0.34, rocks: 0.72, trees: [1], extra: pebbles('#a3a59b', 60) },
	lake: { own: ['#98cc7e', '#8cc274'], stripes: true, rough: ['#83b96c', '#7cb266'], wild: '#79b06a', tufts: { colors: ['#5b9c55', '#a3d283'], count: 280 }, flowers: 0.08, thick: 0.4, open: 6.4, trees: [0, 0, 1] },
	snow: {
		own: ['#f2f6fa', '#e8eff5'], rough: ['#e4ebf2', '#dce5ed'], wild: '#dde6ee', thick: 0.5, rocks: 0.12, trees: [1],
		extra(pen, random) {
			for (let i = 0; i < 26; i++) pen.disc(anywhere(random), anywhere(random), 0, 0.3 + random() * 0.6, random() < 0.5 ? 'rgba(255, 255, 255, .55)' : 'rgba(176, 200, 222, .3)');
		}
	},
	desert: {
		own: ['#efdcaa', '#e8d39e'], rough: ['#e4cd96', '#dcc48c'], wild: '#e0c88f', thick: 0.12, rocks: 0.45, trees: [0, 1],
		extra(pen, random) {
			// Ripples in the sand.
			for (let i = 0; i < 38; i++) {
				const [x, y, l] = [anywhere(random), anywhere(random), 0.3 + random() * 0.5];
				pen.line([[x - l, y + l * 0.6, 0], [x, y + 0.12, 0], [x + l, y - l * 0.6, 0]], 'rgba(178, 140, 84, .35)', 1.4);
			}
		}
	}
};

/** Further off it gets darker: that land can't be opened yet. */
const HAZE = '#182e3a';
const HAZY = 0.17;
function fade({ ctx }: Pen) {
	ctx.globalCompositeOperation = 'source-atop';
	ctx.globalAlpha = HAZY;
	ctx.fillStyle = HAZE;
	ctx.fillRect(-PLOT * HALF_W - SIDE, -ABOVE, PLOT * HALF_W * 2 + SIDE * 2, PLOT * HALF_H * 2 + ABOVE + SIDE);
	ctx.globalAlpha = 1;
	ctx.globalCompositeOperation = 'source-over';
}

/** Tiles of open ground between your land and the first trees. */
const VERGE = 2.3;
type State = 'own' | 'rough' | 'wild';
const read = (kind: string) => {
	const [biome, state] = kind.split('/') as [BiomeId, State];
	return { biome, state, country: COUNTRIES[biome] };
};

/** Mown or trodden where it's yours, rough while there's still a nest on it, and wild everywhere else. */
export const home: Painter = {
	color: '#3c7a4c',
	edge: '#5a9341',
	dust: ['#8fbf6a', '#d9e6bd'],
	biome: (sim, plot) => biomeOf(sim.base.save.seed, plot),
	kind: (sim, plot, yours) => `${biomeOf(sim.base.save.seed, plot)}/${!yours ? 'wild' : sim.state.nests.some((n) => isOnPlot(n, plot)) ? 'rough' : 'own'}`,
	soil(kind, far) {
		const { state, country } = read(kind);
		return state !== 'wild' ? country[state][1] : far ? mix(country.wild, HAZE, HAZY) : country.wild;
	},
	paint(pen, kind, mask, random) {
		const { state, country } = read(kind);
		const { ctx } = pen;
		const tuft = (x: number, y: number, color: string, h: number) => {
			const p = project(x, y);
			ctx.strokeStyle = color;
			ctx.lineWidth = 1.3;
			ctx.beginPath();
			for (const d of [-2.4, 0, 2.4]) {
				ctx.moveTo(p.x + d, p.y);
				ctx.lineTo(p.x + d * 1.7, p.y - h * (d ? 0.75 : 1));
			}
			ctx.stroke();
		};
		const flower = (x: number, y: number) => {
			const p = project(x, y);
			ctx.fillStyle = ['#ffffff', '#f6d655', '#e98aa8'][Math.floor(random() * 3)];
			ctx.fillRect(p.x - 1.4, p.y - 8, 2.8, 2.8);
		};
		const { tufts, flowers = 0 } = country;

		if (state === 'wild') pen.flat(-OVER, -OVER, PLOT + OVER * 2, PLOT + OVER * 2, country.wild);
		else if (country.stripes) for (let i = 0; i < PLOT; i += 2) pen.flat(i - OVER, -OVER, 2 + OVER * 2, PLOT + OVER * 2, country[state][(i / 2) % 2]);
		else {
			pen.flat(-OVER, -OVER, PLOT + OVER * 2, PLOT + OVER * 2, country[state][0]);
			within(pen, () => {
				for (let i = 0; i < 46; i++) pen.disc(anywhere(random), anywhere(random), 0, 0.5 + random() * 1.1, country[state][1]);
			});
		}
		country.extra?.(pen, random);
		const mown = state === 'own';
		for (let i = 0; tufts && i < (mown ? 80 : tufts.count); i++) {
			const [x, y] = [0.3 + random() * (PLOT - 0.6), 0.3 + random() * (PLOT - 0.6)];
			if (mown) tuft(x, y, country.stripes ? 'rgba(72, 130, 52, .35)' : 'rgba(96, 112, 58, .4)', 4);
			else {
				tuft(x, y, tufts.colors[random() < 0.5 ? 0 : 1], 5 + random() * 4);
				if (random() < flowers) flower(x, y);
			}
		}
		if (state === 'wild' && !mask) fade(pen);
	},
	cover(pen, kind, mask, random) {
		const { biome, state, country } = read(kind);
		if (state !== 'wild') return;
		const { thick, rocks = 0, open = 0, trees } = country;
		const things: [x: number, y: number, rock: boolean, size: number][] = [];
		const gap = 1.34;
		for (let gy = gap / 2; gy < PLOT; gy += gap) for (let gx = gap / 2; gx < PLOT; gx += gap) {
			const [x, y] = [gx + (random() - 0.5) * 0.9, gy + (random() - 0.5) * 0.9];
			const [grows, rock, size] = [random() < thick, random() < rocks, 0.9 + random() * 0.5];
			if (grows && toOwn(mask, x, y) > VERGE && Math.hypot(x - PLOT / 2, y - PLOT / 2) > open) things.push([x, y, rock, size]);
		}
		things.sort((a, b) => a[0] + a[1] - b[0] - b[1]);
		for (const [x, y, rock, size] of things) {
			if (rock) hill(pen, x, y, size, biome, random);
			else drawTree(pen, x, y, trees[Math.floor(random() * trees.length)], size, true, biome);
		}
		if (!mask) fade(pen);
	},
	feature(sim, plot) {
		const { seed } = sim.base.save;
		if (!biomeDef(biomeOf(seed, plot)).pond) return;
		return { name: `pond${seed}:${plot.x},${plot.y}`, paint: (pen) => paintPond(pen, pondOn(seed, plot), seeded(seed ^ (plot.x * 31 + plot.y * 17))) };
	},
	animate(pen, sim, plot, time) {
		// Light on the water.
		const tiles = pondOn(sim.base.save.seed, plot);
		for (let i = 0; i < 9; i++) {
			const { x, y } = tiles[(i * 37) % tiles.length];
			const t = (time * 0.13 + i * 0.37) % 1;
			pen.ctx.globalAlpha = Math.sin(t * Math.PI) * 0.5;
			pen.line([[x + 0.1 + t * 0.4, y + 0.5 - t * 0.4, 0], [x + 0.5 + t * 0.4, y + 0.1 - t * 0.4, 0]], '#ffffff', 1.6);
		}
		pen.ctx.globalAlpha = 1;
	}
};

/** A few big stones together, with snow on them where it's cold. */
function hill(pen: Pen, x: number, y: number, size: number, biome: BiomeId, random: Random) {
	const color = { desert: '#c08a5c', snow: '#a9b6c4' }[biome as string] ?? '#9b9c94';
	pen.roundShadow(x, y, 0.5 * size);
	boulder(pen, x - 0.24 * size, y - 0.2 * size, 0.3 * size, shade(color, -0.06));
	boulder(pen, x + 0.08 * size, y + 0.02, 0.44 * size, color);
	if (random() < 0.6) boulder(pen, x + 0.3 * size, y + 0.36 * size, 0.2 * size, shade(color, 0.05));
	if (biome === 'snow') pen.disc(x + 0.1 * size, y + 0.02, 0.6 * size, 0.24 * size, '#ffffff');
}

/** Sand around it, shallow at the sides, deep in the middle, and reeds. */
function paintPond(pen: Pen, tiles: Vec[], random: Random) {
	const wet = new Set(tiles.map((t) => `${t.x},${t.y}`));
	const deep = tiles.filter((t) => [-1, 0, 1].every((dx) => [-1, 0, 1].every((dy) => wet.has(`${t.x + dx},${t.y + dy}`))));
	const blobs = (at: Vec[], r: number, color: string) => {
		for (const { x, y } of at) {
			pen.disc(x + 0.5, y + 0.5, 0, r, color);
			// Between it and the next ones, so the edge comes out smooth.
			for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [1, -1]]) if (wet.has(`${x + dx},${y + dy}`) && at.some((t) => t.x === x + dx && t.y === y + dy)) pen.disc(x + 0.5 + dx / 2, y + 0.5 + dy / 2, 0, r, color);
		}
	};
	blobs(tiles, 0.98, '#dcc892');
	blobs(tiles, 0.8, '#cdb77e');
	blobs(tiles, 0.64, '#8fc9d6');
	blobs(tiles, 0.52, '#5fa8cf');
	blobs(deep, 0.5, '#4a93c0');
	const rim = tiles.filter((t) => !deep.includes(t));
	for (const { x, y } of rim) {
		if (random() < 0.62) continue;
		const [cx, cy] = [x + 0.3 + random() * 0.4, y + 0.3 + random() * 0.4];
		for (let i = 0; i < 4; i++) {
			const [rx, ry, h] = [cx + (random() - 0.5) * 0.3, cy + (random() - 0.5) * 0.3, 0.34 + random() * 0.3];
			pen.line([[rx, ry, 0], [rx + 0.03, ry - 0.03, h]], '#4f8a4a', 1.8);
			if (i % 2) pen.line([[rx + 0.03, ry - 0.03, h - 0.02], [rx + 0.04, ry - 0.04, h + 0.12]], '#7a4e2c', 3);
		}
	}
	for (const { x, y } of deep) if (random() < 0.1) {
		pen.disc(x + 0.5, y + 0.5, 0, 0.2, '#6fae5a');
		if (random() < 0.5) pen.ball(x + 0.5, y + 0.5, 0.05, 0.07, '#f3c6d8');
	}
}
