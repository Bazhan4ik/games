import type { Bag, ResourceId } from './resources.ts';
import type { Unit } from './types.ts';
import type { Sim } from './sim.ts';

/** What an enemy heads for. See `chooseTarget` in combat.ts. */
export type Taste = 'nearest' | 'loot' | 'farms' | 'guns' | 'house' | 'homes' | 'crops' | 'honey';

export interface UnitDef {
	name: string;
	hp: number;
	/** Tiles per second. */
	speed: number;
	/**
	 * `dig` goes underground in a straight line, out of reach, and comes up at its target. `float` goes straight
	 * through everything, but can be hit all the while.
	 */
	moves: 'ground' | 'air' | 'dig' | 'float';
	damage: number;
	/** Seconds between hits. */
	every: number;
	/** Damage multiplier against barriers. Default: 1. */
	breaks?: number;
	taste: Taste;
	/** Grabs this much and runs back to its nest with it. */
	steals?: number;
	/** What it takes when there's nothing lying ready and it has to go for your stores. Default: coins. */
	wants?: ResourceId;
	/** Gems a beaten one leaves behind, on average: 0.2 is one in five times. Everybody has some, whatever they are. */
	gems: number;
	/** What it may leave on top of that, and how likely that is (0–1). */
	drops?: { chance: number; bag: Bag };
	/** Anything special it does, called every step while it's up and about. */
	act?: (unit: Unit, sim: Sim, dt: number) => void;
	/** And once, when it's beaten. */
	falls?: (unit: Unit, sim: Sim) => void;
}

const SUMMON_EVERY = 9;
/** Hit points a troll gets back every second. */
const HEALS = 4;

/** Add an enemy: describe it here and draw it in render/units.ts if it's a gnome, or else in render/creatures.ts. */
export const UNITS = {
	grunt: {
		name: 'Gnome',
		hp: 45,
		speed: 1.25,
		moves: 'ground',
		damage: 9,
		every: 1,
		taste: 'nearest',
		gems: 0.12,
		drops: { chance: 0.12, bag: { hats: 1 } }
	},
	sneak: {
		name: 'Sneak',
		hp: 34,
		speed: 2.1,
		moves: 'ground',
		damage: 5,
		every: 0.8,
		taste: 'loot',
		gems: 0.18,
		steals: 3,
		drops: { chance: 0.18, bag: { hats: 1 } }
	},
	barrow: {
		name: 'Barrow gnome',
		hp: 190,
		speed: 1,
		moves: 'ground',
		damage: 24,
		every: 1.3,
		breaks: 4,
		taste: 'guns',
		gems: 0.35,
		drops: { chance: 0.5, bag: { hats: 1 } }
	},
	mole: {
		name: 'Mole gnome',
		hp: 70,
		speed: 1.1,
		moves: 'dig',
		damage: 13,
		every: 1,
		taste: 'farms',
		gems: 0.25,
		drops: { chance: 0.3, bag: { hats: 1 } }
	},
	balloon: {
		name: 'Balloon gnome',
		hp: 60,
		speed: 0.95,
		moves: 'air',
		damage: 24,
		every: 2,
		taste: 'nearest',
		gems: 0.35,
		drops: { chance: 0.45, bag: { hats: 1 } }
	},
	king: {
		name: 'Gnome King',
		hp: 420,
		speed: 0.7,
		moves: 'ground',
		damage: 45,
		every: 1.6,
		breaks: 2,
		taste: 'house',
		gems: 3,
		drops: { chance: 1, bag: { hats: 4 } },
		/** Calls for help every few seconds. */
		act(unit, sim, dt) {
			unit.timer += dt;
			if (unit.timer < SUMMON_EVERY) return;
			unit.timer = 0;
			sim.emit({ type: 'summon', x: unit.x, y: unit.y });
			for (const side of [-0.6, 0.6]) sim.spawn('grunt', unit.x + side, unit.y - side, sim.nest(unit.nest));
		}
	},
	/** Fast, and always with others, but no good at fences. */
	wolf: {
		name: 'Wolf',
		hp: 40,
		speed: 2,
		moves: 'ground',
		damage: 7,
		every: 0.7,
		breaks: 0.3,
		taste: 'nearest',
		gems: 0.15,
		drops: { chance: 0.15, bag: { food: 1 } }
	},
	bear: {
		name: 'Bear',
		hp: 210,
		speed: 1.05,
		moves: 'ground',
		damage: 25,
		every: 1.3,
		breaks: 3,
		taste: 'honey',
		gems: 0.4,
		drops: { chance: 0.5, bag: { food: 3 } }
	},
	crow: {
		name: 'Crow',
		hp: 22,
		speed: 2,
		moves: 'air',
		damage: 0,
		every: 0.8,
		taste: 'crops',
		gems: 0.1,
		steals: 2,
		wants: 'food'
	},
	/** Falls apart into two small ones. */
	slime: {
		name: 'Slime',
		hp: 80,
		speed: 0.85,
		moves: 'ground',
		damage: 12,
		every: 1.2,
		taste: 'nearest',
		gems: 0.15,
		drops: { chance: 0.15, bag: { hats: 1 } },
		falls(unit, sim) {
			for (const side of [-0.35, 0.35]) sim.spawn('blob', unit.x + side, unit.y - side, sim.nest(unit.nest));
		}
	},
	blob: {
		name: 'Small slime',
		hp: 24,
		speed: 1.3,
		moves: 'ground',
		damage: 5,
		every: 1,
		taste: 'nearest',
		gems: 0.05
	},
	/** Its wounds close by themselves: one weapon on its own takes forever. */
	troll: {
		name: 'Troll',
		hp: 240,
		speed: 0.75,
		moves: 'ground',
		damage: 34,
		every: 1.7,
		breaks: 2,
		taste: 'nearest',
		gems: 0.45,
		drops: { chance: 0.5, bag: { stone: 3 } },
		act(unit, _, dt) {
			unit.hp = Math.min(unit.maxHp, unit.hp + HEALS * dt);
		}
	},
	ghost: {
		name: 'Ghost',
		hp: 100,
		speed: 0.95,
		moves: 'float',
		damage: 11,
		every: 1,
		taste: 'homes',
		gems: 0.2
	}
} satisfies Record<string, UnitDef>;

export type UnitId = keyof typeof UNITS;
export const unitDef = (id: UnitId): UnitDef => UNITS[id];
