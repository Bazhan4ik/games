import { LOADING } from '../config.ts';
import { centerOf, sizeOf, stands } from '../grid.ts';
import { progress, wayOf } from '../haul.ts';
import { findPath } from '../path.ts';
import { entries, type ResourceId } from '../resources.ts';
import type { Sim } from '../sim.ts';
import type { Building, Job, Prop, Trip, Vec } from '../types.ts';
import { along, lengthOf, onWheels } from '../ways.ts';
import { HIT, type Carrying, type Cart, type Tool } from './people.ts';

interface Villager {
	seed: number;
	x: number;
	y: number;
	path: Vec[];
	/** How far they've walked, which is what their legs go by. Null while they stand still. */
	steps: number | null;
	/** How much of them there is to see, 0–1: less on their way into a building. */
	shown: number;
	/** The building they came out of. */
	home: number;
	face: 1 | -1;
	/** The place it fills on a job or at a building, by its key in `#slots`. */
	slot: string | null;
	/** The building it belongs to, as the slot it had there. It goes back to it after a job. */
	post: string | null;
	/** Where it's heading, or standing. */
	spot: Spot | null;
	/** At a building: seconds until it moves on to another spot. */
	stay: number;
	/** Swinging its tool: how far into the swing, 0–1. */
	swing: number | null;
	tool: Tool;
	errand?: Errand;
	/** On a trip: what they've got with them, and the cart they ride on over rails. */
	carrying?: Carrying;
	cart?: Cart;
}

/**
 * A trip as they make it: all the way there and all the way back, at one pace. The simulation says when to set off
 * and what's in the basket. Whoever had to come from further away is a little behind it, and catches up while it loads.
 */
interface Errand {
	trip: Trip;
	points: Vec[];
	length: number;
	/** Tiles a second. */
	speed: number;
	/** Tiles they're from where it starts. Null until they've got there. */
	at: number | null;
	back: boolean;
	load: ResourceId | null;
}

/** A place to stand next to something, and which way to look from there. */
interface Spot extends Vec {
	face: 1 | -1;
}

interface Slot {
	thing: Building | Prop;
	place: number;
	/** Absent for whoever runs the building. */
	job?: Job;
	/** Which of the building's carriers this is. */
	carrier?: number;
}

/** Tiles a second, for everybody who isn't on a trip, wherever they walk. */
const SPEED = 1.9;
/** Swings per second, on a job, on one that was sped up, and at a building. */
const SWINGS = 1.1;
const HASTE = 1.9;
const EASY = 0.7;
const TOOLS: Partial<Record<string, Tool>> = { food: 'hoe', wood: 'axe', stone: 'pick', coal: 'pick', iron: 'pick', copper: 'pick', clay: 'hoe', sand: 'hoe', diamonds: 'pick' };
/** Tiles between the wheels of a cart on rails, and from the middle of it to where somebody can stand on the back. */
const AXLES = 0.44;
const REAR = 0.34;
/** Tiles inside a building's wall at which somebody has gone in. */
const INSIDE = 0.35;
/** A longer gap than this in the simulation's time means the game was away. */
const MISSED = 1;

const loadOf = (trip: Trip) => entries(trip.load)[0]?.[0] ?? null;

/**
 * People at work: on jobs, at the buildings they run, and on their way from one to the other. Only for
 * show: the simulation decides who works where and how fast, whether or not they've made it there yet.
 */
export class Villagers {
	all: Villager[] = [];
	/** Called when a tool comes down on a job. */
	onhit: (job: Job, tool: Tool) => void = () => {};
	#seed = 0;
	/** Nobody has to walk to where they already were when the game was opened, or while it was away. */
	#started = false;
	#sim: Sim | null = null;
	#time = 0;

	clear() {
		this.all = [];
		this.#started = false;
	}

	step(sim: Sim, dt: number) {
		if (sim === this.#sim && sim.time - this.#time > MISSED) this.clear();
		this.#sim = sim;
		this.#time = sim.time;
		const slots = this.#slots(sim);
		for (const v of this.all) {
			if (v.slot && !slots.has(v.slot)) Object.assign(v, { slot: null, spot: null, swing: null, path: [], errand: undefined });
		}

		const homes = sim.state.buildings.filter((b) => stands(b) && sim.level(b).houses);
		const taken = new Set(this.all.map((v) => v.slot));
		for (const [key, slot] of slots) {
			if (taken.has(key)) continue;
			const near = (v: Villager) => Math.hypot(v.x - slot.thing.x, v.y - slot.thing.y);
			const free = this.all.filter((v) => !v.slot).sort((a, b) => near(a) - near(b));
			const v = free.find((v) => v.post === key) ?? free[0] ?? this.#arrive(sim, homes, slot.thing);
			if (!v) break;
			Object.assign(v, { slot: key, spot: null, path: [] });
			if (!slot.job) v.post = key;
			if (!this.#started) {
				v.spot = this.#spot(sim, slot);
				Object.assign(v, { x: v.spot.x, y: v.spot.y });
				const trip = tripOf(slot);
				if (trip) v.errand = this.#errand(sim, slot.thing as Building, trip, true);
			}
		}
		this.#started = true;

		this.all = this.all.filter((v) => {
			const slot = v.slot ? slots.get(v.slot) : undefined;
			v.shown = this.#seen(sim, v);
			v.carrying = v.cart = undefined;
			if (!slot) return !this.#leave(sim, v, homes, dt);
			if (slot.job) this.#work(sim, v, slot, slot.job, dt);
			else if (v.errand || tripOf(slot)) this.#carry(sim, v, slot, dt);
			else this.#run(sim, v, slot, dt);
			return true;
		});
	}

	/** Every place that should have someone in it, jobs first. */
	#slots(sim: Sim) {
		const slots = new Map<string, Slot>();
		for (const job of sim.labour.jobs) for (let place = 0; place < job.hands; place++) slots.set(`job${job.thing.id}:${place}`, { thing: job.thing, place, job });
		for (const thing of sim.state.buildings) {
			const { crew = 0, haul } = sim.level(thing);
			// Where it's dark, everybody goes home.
			const here = sim.labour.staffed.has(thing) && sim.attended(thing);
			for (let place = 0; place < crew; place++) {
				// The last ones of the crew do the carrying. They finish their trip, even when the rest was called away.
				const carrier = haul && place >= crew - haul.carriers ? place - crew + haul.carriers : undefined;
				if (here || (carrier !== undefined && thing.trips?.[carrier])) slots.set(`post${thing.id}:${place}`, { thing, place, carrier });
			}
		}
		return slots;
	}

	/** Somebody comes out of the closest home with anybody left in it. */
	#arrive(sim: Sim, homes: Building[], to: Vec): Villager | null {
		const full = (b: Building) => this.all.filter((v) => v.home === b.id).length >= sim.level(b).houses!;
		const far = (b: Building) => Math.hypot(b.x - to.x, b.y - to.y) + (full(b) ? 1e6 : 0);
		if (!homes.length) return null;
		const home = homes.reduce((a, b) => (far(b) < far(a) ? b : a));
		const v: Villager = { seed: this.#seed++, ...this.#hall(home), path: [], steps: null, shown: 0, home: home.id, slot: null, post: null, spot: null, stay: 0, swing: null, tool: 'hammer' };
		this.all.push(v);
		return v;
	}

	/** Just inside a building, behind the front of it. */
	#hall = (b: Building): Spot => ({ x: centerOf(b).x, y: b.y + sizeOf(b) - INSIDE, face: 1 });

	/** Nothing to do: goes in at the nearest home. True once it's inside. */
	#leave(sim: Sim, v: Villager, homes: Building[], dt: number) {
		if (!homes.length) return true;
		const far = (b: Building) => Math.hypot(centerOf(b).x - v.x, centerOf(b).y - v.y);
		v.spot ??= this.#hall(homes.reduce((a, b) => (far(b) < far(a) ? b : a)));
		return this.#walk(sim, v, v.spot, dt);
	}

	/** People go into homes and storage buildings, and out again on another side. */
	#seen(sim: Sim, { x, y }: Vec) {
		const b = sim.grid.blocker(x, y);
		if (!b || !(sim.level(b).houses || sim.isDepot(b))) return 1;
		const size = sizeOf(b);
		return Math.max(0, 1 - Math.min(x - b.x, y - b.y, b.x + size - x, b.y + size - y) / INSIDE);
	}

	/** Walks to its place next to the job, then swings away. */
	#work(sim: Sim, v: Villager, slot: Slot, job: Job, dt: number) {
		v.spot ??= this.#spot(sim, slot);
		if (!this.#walk(sim, v, v.spot, dt)) return;
		v.tool = 'level' in job.thing ? 'hammer' : job.thing.type === 'tree' ? 'axe' : 'pick';
		const before = v.swing ?? 0;
		this.#swing(v, 'rush' in job.thing ? HASTE : SWINGS, dt);
		if (before < HIT && v.swing! >= HIT) this.onhit(job, v.tool);
	}

	/** Goes about its work at a building: a while in one spot, then on to another. */
	#run(sim: Sim, v: Villager, slot: Slot, dt: number) {
		if (!v.spot) {
			v.spot = this.#spot(sim, slot);
			v.stay = 4 + Math.random() * 6;
		}
		if (!this.#walk(sim, v, v.spot, dt)) return;
		v.stay -= dt;
		if (v.stay <= 0) v.spot = null;
		const tool = TOOLS[sim.level(slot.thing as Building).produces?.resource ?? ''];
		// Stops for breath before moving on.
		if (!tool || (v.stay < 1.5 && (v.swing ?? 0) < 0.05)) v.swing = null;
		else {
			v.tool = tool;
			this.#swing(v, EASY, dt);
		}
	}

	/** Off to storage, or to get something from there. */
	#errand(sim: Sim, b: Building, trip: Trip, underway: boolean): Errand {
		const { points, speed } = wayOf(sim, b, trip);
		const length = lengthOf(points);
		return { trip, points, length, speed, load: loadOf(trip), back: underway && !!trip.back, at: underway ? progress(trip, length, speed) : null };
	}

	/** To storage and back, one way after the other. */
	#carry(sim: Sim, v: Villager, slot: Slot, dt: number) {
		const now = tripOf(slot);
		if (!v.errand) Object.assign(v, { errand: this.#errand(sim, slot.thing as Building, now!, false), path: [], spot: null });
		const e = v.errand!;
		const { trip } = e;
		const rides = trip.rank > 2;
		const place = (at: number): Vec => (rides ? along(e.points, at - REAR) : along(e.points, at));
		if (e.at === null) {
			const start = place(0);
			const face = this.#facing(start, along(e.points, 0.5)) ?? 1;
			if (!this.#walk(sim, v, { ...start, face }, dt)) return;
			e.at = 0;
		}

		// The simulation may be done with it already: then there's nothing to wait for.
		const over = now !== trip;
		if (!e.back && e.at === e.length && (over || trip.back)) Object.assign(e, { back: true, load: loadOf(trip) });
		const loaded = over || trip.back || trip.left <= trip.seconds - LOADING;
		const to = e.back ? 0 : loaded ? e.length : e.at;
		const move = Math.min(Math.abs(to - e.at), e.speed * dt);
		e.at += Math.sign(to - e.at) * move;

		const at = place(e.at);
		const face = move ? this.#facing(v, at) : null;
		Object.assign(v, { ...at, swing: null, face: face ?? v.face, steps: move && !rides ? (v.steps ?? 0) + move : null });
		if (rides) v.cart = { ...onWheels(e.points, e.at, AXLES), what: e.load };
		v.carrying = { what: e.load, on: trip.rank };
		// Catches their breath at the door, unless there's more to do right away.
		if (e.back && !e.at && over) Object.assign(v, { errand: undefined, spot: { ...at, face: v.face }, stay: 2 });
	}

	/** Which way somebody looks who goes from one point to another. Null if that's straight at us or away from us. */
	#facing(from: Vec, to: Vec): 1 | -1 | null {
		const [dx, dy] = [to.x - from.x, to.y - from.y];
		return Math.abs(dx - dy) > 0.1 * Math.hypot(dx, dy) ? (dx > dy ? 1 : -1) : null;
	}

	#swing(v: Villager, pace: number, dt: number) {
		v.swing = ((v.swing ?? 0) + dt * pace * (0.9 + (v.seed % 5) * 0.05)) % 1;
	}

	/** Somewhere to stand: on a job everyone has their own place, at a building it's anywhere along the front that's free. */
	#spot(sim: Sim, { thing, place, job }: Slot): Spot {
		const building = 'level' in thing;
		const size = building ? sizeOf(thing) : 1;
		const side = (right: boolean, along: number, gap: number): Spot =>
			right ? { x: thing.x + size + gap, y: thing.y + along, face: -1 } : { x: thing.x + along, y: thing.y + size + gap, face: 1 };
		if (job) return side(place % 2 === 1, size / 2 + [size > 1 ? 0.25 : 0, -0.55, 1.05][place >> 1], building ? 0.22 : 0.05);

		const { grid } = sim;
		const free = [0.35, size / 2, size - 0.35].flatMap((along) => [side(false, along, 0.25), side(true, along, 0.25)]).filter(({ x, y }) => grid.owns(x, y) && !grid.blocker(x, y) && !grid.prop(x, y) && !grid.nest(x, y) && !grid.wet(x, y));
		return free.length ? free[Math.floor(Math.random() * free.length)] : side(false, size / 2, 0.25);
	}

	/** Gets on with the way there. True once they've arrived. */
	#walk(sim: Sim, v: Villager, to: Spot, dt: number) {
		if (!v.path.length && (v.x !== to.x || v.y !== to.y)) v.path = [...this.#way(sim, v, to), to];
		if (!v.path.length) {
			Object.assign(v, { steps: null, face: to.face });
			return true;
		}
		v.swing = null;
		v.steps = (v.steps ?? 0) + SPEED * dt;
		for (let left = SPEED * dt; left > 0 && v.path.length; ) {
			const next = v.path[0];
			const far = Math.hypot(next.x - v.x, next.y - v.y);
			v.face = this.#facing(v, next) ?? v.face;
			if (far > left) {
				v.x += ((next.x - v.x) / far) * left;
				v.y += ((next.y - v.y) / far) * left;
			} else Object.assign(v, { x: next.x, y: next.y, path: v.path.slice(1) });
			left -= far;
		}
		return false;
	}

	/** The tiles in between. The last one is left out, as they're headed for a certain spot on it. */
	#way = (sim: Sim, from: Vec, to: Vec) =>
		(sim.grid.owns(to.x, to.y) ? findPath(sim.grid, from, { x: Math.floor(to.x), y: Math.floor(to.y), size: 1 }) : []).slice(0, -1).filter((p) => !sim.grid.blocker(p.x, p.y));
}

/** The trip that whoever has this place should be on. */
const tripOf = ({ thing, carrier }: Slot): Trip | null => (carrier === undefined ? null : ((thing as Building).trips?.[carrier] ?? null));
