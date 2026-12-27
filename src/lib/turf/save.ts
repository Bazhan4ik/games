import { belongs, BUILDINGS, buildingDef, levelDef, sizeAt } from './buildings.ts';
import { owns, plotOf } from './land.ts';
import { NESTS } from './nests.ts';
import { PROPS } from './props.ts';
import { emptyStores, type Stores } from './resources.ts';
import type { Save, World } from './types.ts';
import { UNITS } from './units.ts';
import { newWorld, WORLD_IDS, worldDef } from './worlds/index.ts';
import type { Player } from '#lib/players.ts';

/** Where the base is kept: this browser, one per player. Swap these three for an API to sync it. */
const key = (player: Player) => `turf:${player}`;

function write(key: string, text: string) {
	try {
		localStorage.setItem(key, text);
		return true;
	} catch {
		return false;
	}
}

/** `old`: there was a base, but one this version of the game can't go on with. */
export function loadGame(player: Player): { save: Save | null; old: boolean } {
	const text = localStorage.getItem(key(player));
	if (!text) return { save: null, old: false };
	const save = parseSave(text);
	// What another version saved is set aside as it was, even when this one can go on with it.
	if (!save || !text.includes(`"version":${save.version}`)) write(`${key(player)}:old`, text);
	return { save, old: !save };
}

/** `at` is the time of day (epoch ms) up to which it has been played. */
export function storeGame(player: Player, save: Save, at: number) {
	const worlds = save.worlds.map((w) => ({ ...w, units: w.units.map((u) => ({ ...u, path: [], pathFor: '' })) }));
	return write(key(player), JSON.stringify({ ...save, worlds, savedAt: at }));
}

export const clearGame = (player: Player) => localStorage.removeItem(key(player));

/** There was only one world in version 3, and buildings had the same size at every level. */
type Version3 = Omit<Save, 'version' | 'worlds'> & Omit<World, 'type'> & { version: 3 };

function fromVersion3({ seed, stores, nextId, savedAt, land, home, nests, units, truce, buildings, props }: Version3): Save {
	for (const b of buildings) {
		if (!(b.type in BUILDINGS)) continue;
		// Whatever takes more room these days doesn't get that by itself: something else may be standing there.
		const { size } = buildingDef(b.type);
		if (sizeAt(b.type, b.next ?? b.level) !== size) b.size = size;
	}
	return { version: 4, seed, stores, nextId, savedAt, worlds: [{ type: 'home', land, home, nests, units, truce, buildings, props }] };
}

/**
 * Null when it can't be read. That goes for versions 1 and 2 too: money was worth so much less in those, and
 * so many of their buildings are gone, that carrying one over would skip the start of the game.
 */
export function parseSave(text: string): Save | null {
	try {
		const read = JSON.parse(text) as Save | Version3;
		const save = read?.version === 3 ? fromVersion3(read) : read;
		if (save?.version !== 4 || save.worlds[0]?.type !== 'home') return null;
		for (const world of save.worlds) {
			if (!WORLD_IDS.includes(world.type)) return null;
			// Drop anything that no longer exists in the game, or isn't on your land.
			const onLand = (at: { x: number; y: number }) => owns(world, plotOf(at.x, at.y));
			world.buildings = world.buildings.filter((b) => b.type in BUILDINGS && levelDef(b.type, b.level) && belongs(b.type, world.type) && onLand(b));
			world.props = world.props.filter((p) => p.type in PROPS && onLand(p));
			world.nests = world.nests.filter((n) => n.type in NESTS && onLand(n));
			world.units = world.units.filter((u) => u.type in UNITS);
			if (!world.buildings.some((b) => b.type === worldDef(world.type).heart)) return null;
		}
		// Hats used to pay for what gems do now, so whoever saved those up has as many gems.
		save.stores = { ...emptyStores(), gems: save.stores.hats ?? 0, ...(save.stores as Partial<Stores>) };
		return save;
	} catch {
		return null;
	}
}

/** A fresh start. */
export function newGame(seed = Math.floor(Math.random() * 2 ** 31)): Save {
	let nextId = 1;
	const worlds = [newWorld('home', seed, () => nextId++)];
	// Enough for one vegetable patch and an honesty box. The rest has to be earned.
	return { version: 4, seed, stores: { ...emptyStores(), coins: 6, food: 4, wood: 8 }, worlds, nextId, savedAt: Date.now() };
}
