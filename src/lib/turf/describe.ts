import { buildingDef, levelDef, type BuildingId, type Level } from './buildings.ts';
import type { IconId } from './icons.ts';
import { entries, HAULED, RESOURCES } from './resources.ts';

/** Tiles, e.g. "2 × 2". */
export const tiles = (size: number) => `${size} × ${size}`;

/** Minutes and seconds, e.g. "3:05", with the hours in front if it takes that long. */
export function duration(seconds: number) {
	const s = Math.ceil(seconds);
	const two = (n: number) => String(n).padStart(2, '0');
	const [hours, minutes] = [Math.floor(s / 3600), Math.floor(s / 60) % 60];
	return `${hours ? `${hours}:${two(minutes)}` : minutes}:${two(s % 60)}`;
}

const round = (n: number) => String(Math.round(n * 10) / 10);
const percent = (share: number) => `+${Math.round(share * 100)}%`;

/**
 * What a level does, as label and value. Every part of `Level` that the player should know about has a line here.
 * `output` is what one particular building makes per second, if that's known.
 */
export function describe(level: Level, output?: number): Record<string, string> {
	const lines: Record<string, string> = {};
	const { produces, boost, weapon, stores, trade, haul, lift } = level;
	if (produces) {
		lines[`1 ${RESOURCES[produces.resource].name.toLowerCase()} every`] = duration(output ? 1 / output : produces.every);
		if (produces.uses) lines['Uses for each'] = entries(produces.uses).map(([id, n]) => `${n} ${RESOURCES[id].name.toLowerCase()}`).join(', ');
		lines['Holds'] = String(produces.holds);
	}
	if (lift) {
		lines['Goes up every'] = duration(lift.seconds * 2);
		lines['Brings up'] = String(lift.load);
		lines['Holds of each'] = String(lift.holds);
	}
	if (haul) lines['Carriers'] = `${haul.carriers} × ${haul.load}`;
	if (trade) {
		lines['A customer every'] = duration(trade.every);
		lines['Per customer'] = `×${trade.lots}`;
		lines['Room for coins'] = String(trade.holds);
	}
	if (level.houses) lines['Workers'] = String(level.houses);
	if (level.crew) lines['Workers needed'] = String(level.crew);
	if (stores) lines['Room for each'] = `+${Math.max(...entries(stores).map(([, n]) => n))}`;
	if (boost) lines[`${RESOURCES[boost.resource].name} nearby`] = percent(boost.amount);
	if (weapon) {
		lines['Damage a second'] = round(weapon.damage / weapon.every);
		lines['Range'] = String(weapon.range);
	}
	if (weapon?.splash) lines['Hits within'] = `${weapon.splash} tiles`;
	lines['Strength'] = String(level.hp);
	return lines;
}

/** The same in one or two icons: what it's good for. */
export function purpose(type: BuildingId, level: number): IconId[] {
	const { produces, trade, houses, stores, boost, weapon, lift } = levelDef(type, level)!;
	if (produces) return [produces.resource];
	if (lift) return HAULED.filter((id) => id !== 'steel');
	if (trade) return ['coins'];
	if (boost) return [boost.resource, 'faster'];
	if (weapon) return ['attack'];
	if (buildingDef(type).barrier) return ['shield'];
	if (buildingDef(type).flat) return ['workers', 'faster'];
	if (houses) return ['workers'];
	return stores ? ['room'] : [];
}
