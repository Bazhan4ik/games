import { buildingDef, type Level } from './buildings.ts';
import { isNight, untilTurn } from './clock.ts';
import { addBag, entries, type Bag } from './resources.ts';
import { Sim } from './sim.ts';
import { threatOf } from './strength.ts';
import type { Building, Save, SimEvent } from './types.ts';
import { newWorld, type WorldId } from './worlds/index.ts';

type Lift = NonNullable<Level['lift']>;

/** Time you were away is caught up on in steps of at most this many seconds. */
const ROUND = 15;
/** Weeks go in bigger steps, no more than about this many, or it would take too long to work out. */
const ROUNDS = 6000;

/**
 * Everything a player has: a simulation for every world they've been to, and what those have in common, which is
 * the coins, the time of day, the level, and the lifts between them.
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

	at = (world: WorldId): Sim | undefined => this.sims.find((s) => s.state.type === world);

	/** The House's: it decides what can be built, everywhere. */
	get level(): number {
		return this.home?.heart.level ?? 1;
	}

	/** How strong the enemies are that come out of the woods. */
	get threat(): number {
		return threatOf(this.level, this.save.played);
	}

	/** A number nothing else has. */
	id = () => this.save.nextId++;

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
		const before = isNight(this.save.time);
		this.save.time += dt;
		this.save.played += dt;
		if (isNight(this.save.time) !== before) this.home.emit({ type: before ? 'dawn' : 'dusk' });
		for (const sim of this.sims) sim.step(dt);
		this.#stepLifts(dt);
	}

	/**
	 * Catches up on time the game wasn't running. Everything goes on at its usual pace, day and night, but no enemy stirs,
	 * and stalls only sell what was there when you left. Returns what there's more of, or less.
	 */
	away(seconds: number): Bag {
		const before = this.#wealth();
		this.leave();
		this.pass(seconds);
		for (const sim of this.sims) sim.back();
		this.quiet = false;
		return Object.fromEntries(entries(addBag(this.#wealth(), before, -1)).map(([id, n]) => [id, Math.round(n)]));
	}

	/** From here on nobody is playing. */
	leave() {
		this.quiet = true;
		for (const sim of this.sims) sim.leave();
	}

	/** Time goes by without anybody playing. */
	pass(seconds: number) {
		const every = Math.max(ROUND, seconds / ROUNDS);
		while (seconds > 0) {
			// From one finished job to the next, as each one frees workers for those still waiting. And it's never night and day in one step.
			const next = Math.min(untilTurn(this.save.time), ...this.sims.map((s) => s.nextDone));
			const dt = Math.min(seconds, every, Math.max(next, 0.01));
			this.save.time += dt;
			for (const sim of this.sims) sim.pass(dt);
			this.#stepLifts(dt);
			seconds -= dt;
		}
	}

	/** Everything in storage, everywhere. */
	#wealth = (): Bag => this.sims.reduce<Bag>((sum, s) => addBag(sum, { ...s.stores, coins: 0 }), { coins: this.save.coins });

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
			if (below && top.attended(b)) this.#hoist(b, lift, below, dt);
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
				shaft.goods = addBag({ ...shaft.goods }, cage.load);
				shaft.cage = { load: null, left: seconds };
			} else delete shaft.cage;
		}
	}
}
