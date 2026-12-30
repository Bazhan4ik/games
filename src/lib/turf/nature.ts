import { biomeOf } from './biomes.ts';
import { buildingDef } from './buildings.ts';
import { PLOT } from './config.ts';
import { sizeOf } from './grid.ts';
import { ringOf, samePlot, plotOf } from './land.ts';
import { NEST_IDS, nestDef } from './nests.ts';
import { pick } from './random.ts';
import type { Sim } from './sim.ts';
import type { Plot } from './types.ts';
import { worldDef } from './worlds/index.ts';

/** What turns up on your land by itself: now and then a tree or a boulder, and once in a long while somebody who wants to live there. */

/** Average seconds between two attempts at a tree or boulder, for every plot you have. It only works out on open ground. */
export const SPROUTS_EVERY = 3600;
/** And between two attempts to settle, wherever that is: the more empty land there is, the more of them work out. */
export const SETTLES_EVERY = 3600;
/** With this many trees and boulders a plot is no open field any more, and gets no others. */
export const OVERGROWN = 10;
/** Tiles around buildings where nothing grows. */
export const TIDY = 2;
/** Tiles between a new nest and anything people live or work in. Further than any weapon reaches. */
export const FAR = 10;
/** Seconds until newcomers send their first party. Nobody asked for them, so there's time to find them and get a weapon up. */
export const SETTLING = 420;
/** So many plots for every nest that may have turned up by itself and is still there; the first one is always allowed. */
export const ELBOW_ROOM = 10;

/** `quiet`: nobody is playing. Things grow, but nobody moves in. */
export function stepNature(sim: Sim, dt: number, quiet: boolean) {
	if (!worldDef(sim.state.type).alive) return;
	const plots = sim.state.land.length;
	for (let n = tries(sim, (dt * plots) / SPROUTS_EVERY); n > 0; n--) sprout(sim);
	if (!quiet && !sim.state.truce) for (let n = tries(sim, dt / SETTLES_EVERY); n > 0; n--) settle(sim);
}

/** A whole number that comes to `expected` on average, however short the step. */
const tries = (sim: Sim, expected: number) => Math.floor(expected) + (sim.random() < expected % 1 ? 1 : 0);

/** Somewhere on a plot, with this many tiles left to its edge. */
const somewhere = (sim: Sim, plot: Plot, edge: number, size: number) => {
	const at = () => edge + Math.floor(sim.random() * (PLOT - size - edge * 2 + 1));
	return { x: plot.x * PLOT + at(), y: plot.y * PLOT + at() };
};

/** Whether all tiles of a square, and as many around it as `margin` says, pass. */
function every(x: number, y: number, size: number, margin: number, passes: (x: number, y: number) => boolean) {
	for (let ty = y - margin; ty < y + size + margin; ty++) for (let tx = x - margin; tx < x + size + margin; tx++) if (!passes(tx, ty)) return false;
	return true;
}

function sprout(sim: Sim) {
	const { grid, state } = sim;
	const plot = pick(sim.random, state.land);
	const { x, y } = somewhere(sim, plot, 0, 1);
	if (grid.prop(x, y) || grid.seam(x, y) || grid.wet(x, y) || state.props.filter((p) => samePlot(plotOf(p.x, p.y), plot)).length >= OVERGROWN) return;
	if (!every(x, y, 1, TIDY, (tx, ty) => !grid.building(tx, ty)) || !every(x, y, 1, 1, (tx, ty) => !grid.nest(tx, ty))) return;
	if (sim.units.some((u) => Math.hypot(u.x - x - 0.5, u.y - y - 0.5) < 1.5)) return;
	sim.grow({ type: sim.random() < 0.6 ? 'tree' : 'rock', x, y, variant: Math.floor(sim.random() * 3) });
}

function settle(sim: Sim) {
	const { grid, state } = sim;
	if (state.nests.filter((n) => n.settled).length >= 1 + Math.floor(state.land.length / ELBOW_ROOM)) return;
	const plot = pick(sim.random, state.land);
	const rank = Math.max(1, ringOf(state, plot));
	const biome = biomeOf(sim.base.save.seed, plot);
	const type = pick(sim.random, NEST_IDS.filter((id) => !nestDef(id).alone && nestDef(id).from <= rank && (nestDef(id).lives?.includes(biome) ?? true)));
	const { size } = nestDef(type);
	const { x, y } = somewhere(sim, plot, 1, size);
	if (!every(x, y, size, 1, (tx, ty) => !grid.building(tx, ty) && !grid.prop(tx, ty) && !grid.nest(tx, ty) && !grid.seam(tx, ty) && !grid.wet(tx, ty))) return;
	// A fence or a path in the middle of nowhere keeps nobody away.
	const lived = state.buildings.filter((b) => !buildingDef(b.type).barrier && !buildingDef(b.type).flat);
	const apart = (from: number, own: number, to: number) => Math.max(from - to - size, 0, to - from - own);
	if (lived.some((b) => Math.hypot(apart(b.x, sizeOf(b), x), apart(b.y, sizeOf(b), y)) < FAR)) return;
	sim.settle({ type, x, y, rank }, SETTLING);
}
