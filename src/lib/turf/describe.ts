import { belongs, BUILDING_IDS, buildingDef, levelDef, type BuildingId, type Level } from './buildings.ts';
import type { IconId } from './icons.ts';
import { entries, RESOURCES, type Bag, type ResourceId } from './resources.ts';
import type { Vec } from './types.ts';

/** Tiles, e.g. "2 × 2". */
export const tiles = (size: number) => `${size} × ${size}`;
export const count = (n: number) => n.toLocaleString('en');

/** Minutes and seconds, e.g. "3:05", with the hours in front if it takes that long. */
export function duration(seconds: number) {
	const s = Math.ceil(seconds);
	const two = (n: number) => String(n).padStart(2, '0');
	const [hours, minutes] = [Math.floor(s / 3600), Math.floor(s / 60) % 60];
	return `${hours ? `${hours}:${two(minutes)}` : minutes}:${two(s % 60)}`;
}

/** Which way something is on screen, seen from somewhere else, as on a map: up is north. */
export function direction(from: Vec, to: Vec): string {
	const [dx, dy] = [to.x - from.x, to.y - from.y];
	const eighth = Math.round(Math.atan2((dx + dy) / 2, dx - dy) / (Math.PI / 4));
	return ['east', 'south-east', 'south', 'south-west', 'west', 'north-west', 'north', 'north-east'][(eighth + 8) % 8];
}

const round = (n: number) => String(Math.round(n * 10) / 10);
const percent = (share: number) => `+${Math.round(share * 100)}%`;
export const nameOf = (id: ResourceId) => RESOURCES[id].name.toLowerCase();
const list = (bag: Bag) => entries(bag).map(([id, n]) => `${n} ${nameOf(id)}`).join(', ');

/**
 * What a level does, as label and value. Every part of `Level` that the player should know about has a line here.
 * `speed` is how fast one particular building goes, where it stands, if that's known.
 */
export function describe(level: Level, speed = 1): Record<string, string> {
	const lines: Record<string, string> = {};
	const { produces, runs, boost, weapon, stores, trade, haul, lift, train, way, light, wires } = level;
	if (produces) {
		const rate = (60 / produces.every) * speed;
		lines[`${RESOURCES[produces.resource].name} a minute`] = rate < 10 ? round(rate) : count(Math.round(rate));
		if (produces.uses) lines['Uses for each'] = list(produces.uses);
		lines['Holds'] = count(produces.holds);
	}
	if (runs) lines['Uses'] = `${list(runs.on)} every ${duration(runs.every)}`;
	if (lift) {
		lines['Goes up every'] = duration(lift.seconds * 2);
		lines['Brings up'] = count(lift.load);
		lines['Holds of each'] = count(lift.holds);
	}
	if (haul) lines['Carriers'] = `${haul.carriers} × ${haul.load}`;
	if (train) lines['Fits in a train'] = count(train.load);
	if (way) {
		lines['Carriers take'] = `×${way.load}`;
		lines['Tiles a second'] = round(way.speed);
	}
	if (trade) {
		lines['A customer every'] = duration(trade.every);
		lines['Per customer'] = `×${trade.lots}`;
		lines['Room for coins'] = count(trade.holds);
		lines['Buy at a time'] = count(trade.portion);
	}
	if (level.houses) lines['Workers'] = String(level.houses);
	if (level.crew) lines['Workers needed'] = String(level.crew);
	if (stores) lines['Room for each'] = count(Math.max(...entries(stores).map(([, n]) => n)));
	if (boost) lines[`${RESOURCES[boost.resource].name} nearby`] = percent(boost.amount);
	if (light) {
		lines['Gives light within'] = `${round(light.radius)} tiles`;
		if (light.burns) lines['1 coal at night every'] = duration(light.burns);
	}
	if (level.makes) lines['Makes electricity'] = String(level.makes);
	if (level.draws) lines['Uses electricity'] = String(level.draws);
	if (wires) lines['Reaches'] = `${wires.radius} tiles`;
	if (weapon) {
		lines['Damage a second'] = round(weapon.damage / weapon.every);
		lines['Range'] = round(weapon.range);
		if (weapon.splash) lines['Hits within'] = `${weapon.splash} tiles`;
		if (weapon.leaps) lines['Jumps on to'] = `${weapon.leaps} more`;
		if (weapon.slows) lines['Slows down'] = `×${weapon.slows}`;
		lines['Against what flies'] = weapon.low ? 'No' : 'Yes';
	}
	if (level.spikes) lines['Damage a second'] = String(level.spikes);
	lines['Strength'] = count(level.hp);
	return lines;
}

/** The same in one or two icons: what it's good for. */
export function purpose(type: BuildingId, level: number): IconId[] {
	const { produces, trade, houses, stores, boost, weapon, light, wires, train, way, spikes } = levelDef(type, level)!;
	const { opens, barrier } = buildingDef(type);
	if (opens) return madeIn(opens);
	if (produces) return [produces.resource];
	if (trade) return ['coins'];
	if (boost) return [boost.resource, 'faster'];
	if (weapon || spikes) return ['attack'];
	if (barrier) return ['shield'];
	if (train) return ['room', 'way'];
	if (way) return ['way', ...(way.rank > 1 ? (['faster'] as const) : [])];
	if (houses) return ['workers'];
	if (stores) return ['room'];
	if (wires) return ['power'];
	return light ? ['light'] : [];
}

/** Everything that's dug up or made in a world. */
export function madeIn(world: Parameters<typeof belongs>[1]) {
	const mines = BUILDING_IDS.filter((id) => buildingDef(id).on && belongs(id, world));
	return [...new Set(mines.flatMap((id) => levelDef(id, 1)!.produces?.resource ?? []))];
}
