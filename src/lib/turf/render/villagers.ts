import { centerOf, sizeOf } from '../grid.ts';
import { findPath } from '../path.ts';
import { entries, type ResourceId } from '../resources.ts';
import type { Sim } from '../sim.ts';
import type { Building, Job, Prop, Trip, Vec } from '../types.ts';

export type Tool = 'axe' | 'pick' | 'hammer' | 'hoe';

interface Villager {
	seed: number;
	x: number;
	y: number;
	path: Vec[];
	moving: boolean;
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
	/** Pushing a barrow: what's in it, or null when it's empty. */
	barrow?: ResourceId | null;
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

const SPEED = 1.9;
/** Swings per second, on a job, on one that was sped up, and at a building. */
const SWINGS = 1.1;
const HASTE = 1.9;
const EASY = 0.7;
const TOOLS: Partial<Record<string, Tool>> = { food: 'hoe', wood: 'axe', stone: 'pick' };

/**
 * People at work: on jobs, at the buildings they run, and on their way from one to the other. Only for
 * show: the simulation decides who works where and how fast, whether or not they've made it there yet.
 */
export class Villagers {
	all: Villager[] = [];
	/** Called when a tool comes down on a job. */
	onhit: (job: Job, tool: Tool) => void = () => {};
	#seed = 0;
	/** Nobody has to walk to where they already were when the game was opened. */
	#started = false;

	clear() {
		this.all = [];
		this.#started = false;
	}

	step(sim: Sim, dt: number) {
		const slots = this.#slots(sim);
		for (const v of this.all) {
			if (v.slot && !slots.has(v.slot)) Object.assign(v, { slot: null, spot: null, swing: null, path: [] });
		}

		const homes = sim.state.buildings.filter((b) => sim.stands(b) && sim.level(b).houses);
		const taken = new Set(this.all.map((v) => v.slot));
		for (const [key, slot] of slots) {
			if (taken.has(key)) continue;
			const near = (v: Villager) => Math.hypot(v.x - slot.thing.x, v.y - slot.thing.y);
			const free = this.all.filter((v) => !v.slot).sort((a, b) => near(a) - near(b));
			const v = free.find((v) => v.post === key) ?? free[0] ?? this.#arrive(homes);
			if (!v) break;
			Object.assign(v, { slot: key, spot: null, path: [] });
			if (!slot.job) v.post = key;
			if (!this.#started) {
				v.spot = this.#spot(sim, slot);
				Object.assign(v, { x: v.spot.x, y: v.spot.y });
			}
		}
		this.#started = true;

		this.all = this.all.filter((v) => {
			const slot = v.slot ? slots.get(v.slot) : undefined;
			const trip = slot?.carrier === undefined ? null : (slot.thing as Building).trips?.[slot.carrier];
			if (slot && trip) {
				this.#carry(sim, v, slot.thing as Building, trip, dt);
				return true;
			}
			v.barrow = undefined;
			if (!slot) return !this.#leave(sim, v, homes, dt);
			if (slot.job) this.#work(sim, v, slot, slot.job, dt);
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
			const here = sim.labour.staffed.has(thing);
			for (let place = 0; place < crew; place++) {
				// The last ones of the crew do the carrying. They finish their trip, even when the rest was called away.
				const carrier = haul && place >= crew - haul.carriers ? place - crew + haul.carriers : undefined;
				if (here || (carrier !== undefined && thing.trips?.[carrier])) slots.set(`post${thing.id}:${place}`, { thing, place, carrier });
			}
		}
		return slots;
	}

	#arrive(homes: Building[]): Villager | null {
		if (!homes.length) return null;
		const home = homes[this.#seed % homes.length];
		const v: Villager = { seed: this.#seed++, ...this.#door(home), path: [], moving: false, face: 1, slot: null, post: null, spot: null, stay: 0, swing: null, tool: 'hammer' };
		this.all.push(v);
		return v;
	}

	/** Just in front of a building, on its lower left side. */
	#door = (b: Building): Spot => ({ x: centerOf(b).x, y: b.y + sizeOf(b) + 0.35, face: 1 });

	/** Nothing to do: goes in at the nearest home. True once it's inside. */
	#leave(sim: Sim, v: Villager, homes: Building[], dt: number) {
		if (!homes.length) return true;
		const far = (b: Building) => Math.hypot(centerOf(b).x - v.x, centerOf(b).y - v.y);
		v.spot ??= this.#door(homes.reduce((a, b) => (far(b) < far(a) ? b : a)));
		return this.#walk(sim, v, v.spot, dt);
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

	/** With a barrow, on the way to storage or back. The simulation knows where: this only catches up with it. */
	#carry(sim: Sim, v: Villager, b: Building, trip: Trip, dt: number) {
		const at = sim.whereabouts(b, trip);
		const far = Math.hypot(at.x - v.x, at.y - v.y);
		const share = far ? Math.min(1, (SPEED * 2.5 * dt) / far) : 0;
		if (far * share > 0.002) {
			const [dx, dy] = far > 0.5 ? [at.x - v.x, at.y - v.y] : [at.dx, at.dy];
			if (Math.abs(dx - dy) > 0.1) v.face = dx > dy ? 1 : -1;
		}
		Object.assign(v, { x: v.x + (at.x - v.x) * share, y: v.y + (at.y - v.y) * share, moving: far * share > 0.002, swing: null, spot: null, path: [], barrow: entries(trip.load)[0]?.[0] ?? null });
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
		const free = [0.35, size / 2, size - 0.35].flatMap((along) => [side(false, along, 0.25), side(true, along, 0.25)]).filter(({ x, y }) => grid.owns(x, y) && !grid.blocker(x, y) && !grid.prop(x, y) && !grid.nest(x, y));
		return free.length ? free[Math.floor(Math.random() * free.length)] : side(false, size / 2, 0.25);
	}

	/** One step on the way. True once it's there. */
	#walk(sim: Sim, v: Villager, to: Spot, dt: number) {
		if (Math.hypot(to.x - v.x, to.y - v.y) <= 0.08) {
			Object.assign(v, { moving: false, path: [], face: to.face });
			return true;
		}
		v.swing = null;
		v.moving = true;
		if (!v.path.length) v.path = [...this.#way(sim, v, to), to];
		this.#follow(v, dt * (sim.grid.paved(v.x, v.y) ? 1.5 : 1));
		return false;
	}

	#way = (sim: Sim, from: Vec, to: Vec) =>
		(sim.grid.owns(to.x, to.y) ? findPath(sim.grid, from, { x: Math.floor(to.x), y: Math.floor(to.y), size: 1 }, true) : []).filter((p) => !sim.grid.blocker(p.x, p.y));

	#follow(v: Villager, dt: number) {
		const next = v.path[0];
		const distance = Math.hypot(next.x - v.x, next.y - v.y);
		const move = Math.min(distance, SPEED * dt);
		if (distance > 0.01) {
			const [dx, dy] = [(next.x - v.x) / distance, (next.y - v.y) / distance];
			v.x += dx * move;
			v.y += dy * move;
			if (Math.abs(dx - dy) > 0.1) v.face = dx > dy ? 1 : -1;
		}
		if (distance - move < 0.05) v.path.shift();
	}
}

/** Point in a swing at which the tool comes down. */
export const HIT = 0.55;
