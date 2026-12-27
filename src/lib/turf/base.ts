import { buildingDef, type Level } from './buildings.ts';
import { HAULED, type Bag, type ResourceId } from './resources.ts';
import { Sim } from './sim.ts';
import type { Building, Save, SimEvent } from './types.ts';
import { newWorld, type WorldId } from './worlds/index.ts';

type Lift = NonNullable<Level['lift']>;

/** Time you were away is caught up on in steps of at most this many seconds. */
const ROUND = 60;

/**
 * Everything a player has: a simulation for every world they've been to, and what those have in common, which is
 * most of the stores, the level, and the lifts between them.
 */
export class Base {
	save: Save;
	/** One for each world, the one you started in first. */
	sims: Sim[] = [];
	/** Nobody is playing, see `away`. */
	quiet = false;

	constructor(save: Save) {
		this.save = save;
		for (const world of save.worlds) this.sims.push(new Sim(this, world));
	}

	get home(): Sim {
		return this.sims[0];
	}

	at(world: WorldId): Sim | undefined {
		return this.sims.find((s) => s.state.type === world);
	}

	/** The House's: it decides what can be built, everywhere. */
	get level(): number {
		return this.home.heart.level;
	}

	/** A number nothing else has. */
	id = () => this.save.nextId++;

	/** Room for something that's yours in every world, in all of them together. */
	capacity = (resource: ResourceId) => this.sims.reduce((sum, s) => sum + s.roomFor(resource), 0);

	/** There's a way down, or up: from now on there's another world. */
	discover(world: WorldId) {
		if (this.at(world)) return;
		const state = newWorld(world, this.save.seed, this.id);
		this.save.worlds.push(state);
		const sim = new Sim(this, state);
		if (this.quiet) sim.leave();
		this.sims.push(sim);
		this.home.emit({ type: 'discovered', world });
	}

	/** Everything that happened since the last call, and where. */
	drain(): { sim: Sim; event: SimEvent }[] {
		return this.sims.flatMap((sim) => sim.drain().map((event) => ({ sim, event })));
	}

	step(dt: number) {
		for (const sim of this.sims) sim.step(dt);
		this.#stepLifts(dt);
	}

	/**
	 * Catches up on time the game wasn't running. Everything goes on at its usual pace, and the workers bring in
	 * what doesn't fit in the buildings any more. Stalls only sell what was there when you left, and no enemy stirs. Returns the coins that came in.
	 */
	away(seconds: number): number {
		const coins = () => this.sims.reduce((sum, s) => sum + s.takings, this.save.stores.coins);
		const before = coins();
		this.quiet = true;
		for (const sim of this.sims) sim.leave();
		// Weeks go in bigger steps, or it would take too long to work out.
		const every = Math.max(ROUND, seconds / 20000);
		while (seconds > 0) {
			// From one finished job to the next, as each one frees workers for those still waiting.
			const next = Math.min(...this.sims.map((s) => s.nextDone));
			// Where things are carried around, in smaller steps: everybody waits for each other there.
			const dt = Math.min(seconds, this.sims.some((s) => s.hauls) ? every / 4 : every, Math.max(next, 0.01));
			for (const sim of this.sims) sim.pass(dt);
			this.#stepLifts(dt);
			seconds -= dt;
		}
		for (const sim of this.sims) sim.back();
		this.quiet = false;
		return coins() - before;
	}

	/* ---- Between worlds ---- */

	/** The building that leads to a world, and the one it stands in. */
	wayTo(world: WorldId): { sim: Sim; shaft: Building } | undefined {
		for (const sim of this.sims) {
			const shaft = sim.state.buildings.find((b) => buildingDef(b.type).opens === world);
			if (shaft) return { sim, shaft };
		}
	}

	/** The other end of a lift, if this building is one of its two. */
	otherEnd(sim: Sim, b: Building): { sim: Sim; building: Building } | undefined {
		const { opens } = buildingDef(b.type);
		const below = opens && this.at(opens);
		if (below) return { sim: below, building: below.heart };
		const way = b === sim.heart ? this.wayTo(sim.state.type) : undefined;
		return way && { sim: way.sim, building: way.shaft };
	}

	/** How far up the lift is that this building is the top or bottom of, 0–1. Null if it isn't, or not yet. */
	cageAt(sim: Sim, b: Building): number | null {
		const end = this.otherEnd(sim, b);
		if (!end) return null;
		const [top, shaft] = buildingDef(b.type).opens ? [sim, b] : [end.sim, end.building];
		const { cage } = shaft;
		if (!cage) return 0;
		const gone = 1 - cage.left / top.level(shaft).lift!.seconds;
		return cage.load ? gone : 1 - gone;
	}

	#stepLifts(dt: number) {
		for (const top of this.sims) for (const b of top.state.buildings) {
			const { lift } = top.level(b);
			const below = lift && this.otherEnd(top, b)?.sim;
			if (below && top.works(b) && top.staffed(b)) this.#hoist(b, lift, below, dt);
		}
	}

	/** Up with whatever there is, down again empty. It waits at the bottom for something to take. */
	#hoist(shaft: Building, { load, seconds, holds }: Lift, below: Sim, dt: number) {
		for (;;) {
			if (!shaft.cage) {
				const taken = below.takeUp(load, (id) => holds - (shaft.goods?.[id] ?? 0));
				if (!taken) return;
				shaft.cage = { load: taken, left: seconds };
			}
			const { cage } = shaft;
			if (cage.left > dt) {
				cage.left -= dt;
				return;
			}
			dt -= cage.left;
			if (cage.load) {
				shaft.goods = sum(shaft.goods, cage.load);
				shaft.cage = { load: null, left: seconds };
			} else delete shaft.cage;
		}
	}
}

const sum = (a: Bag = {}, b: Bag): Bag => Object.fromEntries(HAULED.flatMap((id) => ((a[id] ?? 0) + (b[id] ?? 0) ? [[id, (a[id] ?? 0) + (b[id] ?? 0)]] : [])));
