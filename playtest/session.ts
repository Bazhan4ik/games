import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import type { Base } from '../src/lib/turf/base.ts';
import { buildingDef, newAt } from '../src/lib/turf/buildings.ts';
import { newGame, parseSave } from '../src/lib/turf/save.ts';
import type { Save } from '../src/lib/turf/types.ts';
import { forSale, type WorldId } from '../src/lib/turf/worlds/index.ts';

export interface Entry {
	/** Seconds of game time. */
	t: number;
	kind: 'did' | 'said' | 'event';
	text: string;
}

/** Counted every few seconds while the tester is at the screen. */
export interface Hour {
	earned: number;
	samples: number;
	/** Nothing could be paid for (fences and paths don't count), somebody had nothing to do, or a building had nobody of its own. */
	dry: number;
	idle: number;
	short: number;
}

/** One game played by one tester, kept in a file between commands. */
export interface Session {
	name: string;
	time: number;
	save: Save;
	/** The world the tester is looking at. */
	at?: WorldId;
	log: Entry[];
	hours: Hour[];
	/** Stretches in which nothing could be paid for. `since`: when the one going on now began. */
	dry: { from: number; seconds: number }[];
	since: number | null;
	/** Clicks to collect things, commands given, and seconds with the game closed. */
	clicks: number;
	commands: number;
	away: number;
}

const file = (name: string) => `${import.meta.dirname}/runs/${name}.json`;

export const start = (name: string, seed: number): Session =>
	({ name, time: 0, save: newGame(seed), log: [], hours: [], dry: [], since: null, clicks: 0, commands: 0, away: 0 });

export function load(name: string): Session | null {
	if (!existsSync(file(name))) return null;
	const session = JSON.parse(readFileSync(file(name), 'utf8')) as Session;
	const save = parseSave(JSON.stringify(session.save));
	if (!save) throw new Error(`The save of "${name}" can't be read any more. Start again with "new".`);
	return { ...session, save };
}

export const store = (session: Session) => writeFileSync(file(session.name), JSON.stringify(session));

export function hourOf(session: Session): Hour {
	const i = Math.floor(session.time / 3600);
	while (session.hours.length <= i) session.hours.push({ earned: 0, samples: 0, dry: 0, idle: 0, short: 0 });
	return session.hours[i];
}

/** Whether there's anything to spend on, in any world: a building, an upgrade or land. */
export const canSpend = (base: Base) => {
	const levels = Array.from({ length: base.level }, (_, i) => i + 1);
	return base.sims.some((sim) =>
		levels.some((level) => newAt(level, sim.state.type).some((type) => !buildingDef(type).repeat && !sim.canBuild(type, level))) ||
		sim.state.buildings.some((b) => !b.ruined && !buildingDef(b.type).repeat && !sim.canUpgrade(b)) ||
		forSale(sim.state).some(({ plot }) => !sim.canOpen(plot)));
};
