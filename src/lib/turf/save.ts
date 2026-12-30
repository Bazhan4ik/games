import { belongs, BUILDINGS, levelDef } from './buildings.ts';
import { NIGHT, DAY } from './clock.ts';
import { owns, plotOf } from './land.ts';
import { NESTS } from './nests.ts';
import { PROPS } from './props.ts';
import type { Save } from './types.ts';
import { UNITS } from './units.ts';
import { newWorld, WORLD_IDS, worldDef } from './worlds/index.ts';

/** Raised when a base saved by an older version of the game can't be played on with. */
export const VERSION = 5;

/** What's worth keeping: enemies work out their way again. */
export function packSave(save: Save, savedAt: number): Save {
	const worlds = save.worlds.map((w) => ({ ...w, units: w.units.map((u) => ({ ...u, path: [], pathFor: '' })) }));
	return { ...save, worlds, savedAt };
}

const isNumber = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n);

/**
 * Checks a base that comes from somewhere else: the browser, the database, or whoever sends one there. Null when it
 * can't be played. That goes for everything before version 5, too: goods weren't anywhere in particular then, and half
 * of the buildings are gone.
 */
export function parseSave(read: unknown): Save | null {
	try {
		const save = read as Save;
		if (save?.version !== VERSION || !Array.isArray(save.worlds) || save.worlds[0]?.type !== 'home') return null;
		if (![save.seed, save.coins, save.time, save.played, save.nextId, save.savedAt].every(isNumber)) return null;
		for (const world of save.worlds) {
			if (!WORLD_IDS.includes(world.type) || !isNumber(world.raids?.next)) return null;
			// Drop anything that no longer exists in the game, or isn't on your land.
			const onLand = (at: { x: number; y: number }) => isNumber(at.x) && isNumber(at.y) && owns(world, plotOf(at.x, at.y));
			world.buildings = world.buildings.filter((b) => b.type in BUILDINGS && levelDef(b.type, b.level) && belongs(b.type, world.type) && onLand(b));
			world.props = world.props.filter((p) => p.type in PROPS && onLand(p));
			world.nests = world.nests.filter((n) => n.type in NESTS && onLand(n));
			world.units = world.units.filter((u) => u.type in UNITS);
			if (!world.buildings.some((b) => b.type === worldDef(world.type).heart)) return null;
		}
		return save;
	} catch {
		return null;
	}
}

/** A fresh start, early on a sunny morning. */
export function newGame(seed = Math.floor(Math.random() * 2 ** 31)): Save {
	let nextId = 1;
	const worlds = [newWorld('home', seed, () => nextId++)];
	return { version: VERSION, seed, coins: 14, time: DAY * NIGHT * 0.12, played: 0, worlds, nextId, savedAt: Date.now() };
}
