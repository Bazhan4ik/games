import { biomeOf, raiderFrom, type BiomeId } from './biomes.ts';
import { PLOT } from './config.ts';
import { centerOf } from './grid.ts';
import { owns, SIDES } from './land.ts';
import { insideOf, middleOfNest, MOST_ABOUT, MOST_OUT, nestDef, nestHp, party, rankOf } from './nests.ts';
import { pick } from './random.ts';
import { addBag } from './resources.ts';
import type { Sim } from './sim.ts';
import type { Nest, Plot, Vec } from './types.ts';
import type { UnitId } from './units.ts';
import { worldDef } from './worlds/index.ts';

/**
 * Who comes to visit, and when. Nests send parties. And enemies come out of the woods, from any side of your land,
 * whether there are nests on it or not: more of them at night, and stronger ones as you get further and as time goes by.
 */

/* ---- Out of the woods ---- */

/** Seconds from one raid to the next, at least and at most, by day. */
const EVERY = [800, 1600];
/** At night they come this many times as often, and with this many times as many. */
const BY_NIGHT = 2;
const MORE = 1.5;
/** Seconds they stay at most. Whoever has wrecked something leaves sooner. */
const STAY = 110;
/** From this threat on they may come from two sides at once. */
const PINCER = 4;
/** Tiles they come from outside your land. */
const OUTSIDE = 3;

export function stepRaids(sim: Sim, dt: number) {
	const { state } = sim;
	if (!worldDef(state.type).alive || state.truce > 0 || sim.units.length >= MOST_ABOUT) return;
	state.raids.next -= dt * (sim.dark ? BY_NIGHT : 1);
	if (state.raids.next > 0) return;
	state.raids.next = EVERY[0] + sim.random() * (EVERY[1] - EVERY[0]);
	state.raids.sent++;
	const { threat } = sim.base;
	const budget = (0.7 + threat * 1.1) * (sim.dark ? MORE : 1) * (0.75 + sim.random() * 0.5);
	const sides = threat >= PINCER && sim.random() < 0.4 ? 2 : 1;
	for (let i = 0; i < sides; i++) raid(sim, budget / sides, threat);
}

/** Somewhere along the edge of your land where somebody could come in: what's on the other side, and which way that is. */
function wayIn(sim: Sim): { at: Vec; out: Plot; biome: BiomeId } | null {
	const { state, grid, base } = sim;
	const open = state.land.flatMap((plot) => SIDES.filter((s) => !owns(state, { x: plot.x + s.x, y: plot.y + s.y })).map((out) => ({ plot, out })));
	for (let tries = 0; tries < 12; tries++) {
		const { plot, out } = pick(sim.random, open);
		const along = 1.5 + Math.floor(sim.random() * (PLOT - 2));
		const across = (side: number) => (side > 0 ? PLOT - 0.5 : side < 0 ? 0.5 : along);
		const at = { x: plot.x * PLOT + across(out.x), y: plot.y * PLOT + across(out.y) };
		if (grid.wet(at.x, at.y) || (grid.blocker(at.x, at.y) && tries < 8)) continue;
		return { at, out, biome: biomeOf(base.save.seed, { x: plot.x + out.x, y: plot.y + out.y }) };
	}
	return null;
}

function raid(sim: Sim, budget: number, rank: number) {
	const way = wayIn(sim);
	if (!way) return;
	const { at, out, biome } = way;
	const types: UnitId[] = [];
	for (let next = raiderFrom(sim.random, biome, budget) ?? raiderFrom(sim.random, 'meadow', 1); next; next = raiderFrom(sim.random, biome, budget)) {
		types.push(next.type);
		budget -= next.cost;
	}
	types.forEach((type, i) => {
		// In a loose bunch, some further back than others.
		const side = (i % 5) * 0.7 - 1.4;
		const back = OUTSIDE + Math.floor(i / 5) * 0.9 + sim.random() * 0.6;
		const from = { x: at.x + out.x * back + (out.x ? 0 : side), y: at.y + out.y * back + (out.y ? 0 : side) };
		sim.spawn(type, from, rank, { from, via: at, stays: STAY + i, outside: true });
	});
	sim.emit({ type: 'raid', ...at, biome });
}

/* ---- From nests ---- */

export function stepNests(sim: Sim, dt: number) {
	const { state } = sim;
	const peace = state.truce > 0;
	state.truce = Math.max(0, state.truce - dt);
	for (const n of state.nests) {
		const before = nestHp(n);
		n.age += dt;
		// Stronger with age.
		n.hp += nestHp(n) - before;
		const angry = !sim.calm(n);
		if (!angry) n.hp = Math.min(nestHp(n), n.hp + (nestHp(n) / 300) * dt);
		if (peace && !angry) continue;
		// Quicker when somebody is knocking the door down.
		n.timer -= dt * (angry ? 1.6 : 1);
		if (n.timer > 0) continue;
		n.timer = nestDef(n.type).every;
		if (sim.units.length < MOST_ABOUT && sim.units.filter((u) => u.nest === n.id).length < MOST_OUT) sendParty(sim, n);
	}
}

function sendParty(sim: Sim, n: Nest) {
	const types = party(sim.base.save.seed, n);
	const c = middleOfNest(n);
	const home = centerOf(sim.heart);
	const towards = Math.atan2(home.y - c.y, home.x - c.x);
	// They come out on the side of your House, in a loose half circle.
	types.forEach((type, i) => {
		const a = towards + ((i + 0.5) / types.length - 0.5) * 2.4;
		const r = nestDef(n.type).size / 2 + 0.5;
		const at = { x: c.x + Math.cos(a) * r, y: c.y + Math.sin(a) * r };
		// Never off the land: there'd be no way back.
		sim.spawn(type, sim.grid.owns(at.x, at.y) && !sim.grid.wet(at.x, at.y) ? at : c, rankOf(n), { nest: n.id });
	});
	n.sent++;
	sim.emit({ type: 'party', nest: n });
}

export function hurtNest(sim: Sim, n: Nest, amount: number) {
	if (n.hp <= 0) return;
	n.hp -= amount;
	sim.strike(n);
	if (n.hp > 0) return;
	sim.state.nests = sim.state.nests.filter((other) => other !== n);
	const bag = addBag(insideOf(n), n.stash);
	sim.gain(bag);
	sim.changed();
	sim.emit({ type: 'smashed', nest: n });
	sim.emit({ type: 'gained', ...middleOfNest(n), bag });
}
