import { levelDef } from './buildings.ts';
import { RUSH_SPEED, RUSH_WORKERS } from './config.ts';
import { stands } from './grid.ts';
import type { Refusal, Sim } from './sim.ts';
import type { Building, Job, Labour } from './types.ts';

/** Seconds of work that get done in a second, with this many workers on it. */
export const paceOf = ({ thing, needs }: Job, hands: number) => (hands / needs) * ('rush' in thing ? RUSH_SPEED : 1);
/** Seconds until a job is done, at the speed it's going. */
export const timeLeft = (job: Job) => (job.thing.work ?? 0) / paceOf(job, Math.max(1, job.hands));
/** The time to show on a job. Speeding one up doesn't take anything off: its clock just runs that much faster. */
export const clockOf = (job: Job) => timeLeft(job) * ('rush' in job.thing ? RUSH_SPEED : 1);

const crewOf = (b: Building) => levelDef(b.type, b.level)!.crew ?? 0;
/** Its place in the line for a crew: as they were built, or as the player changed it. */
const inLine = (x: Building, y: Building) => (x.post ?? x.id) - (y.post ?? y.id);

/**
 * Divides up the workers. Jobs come first: they take whoever has nothing to do, and after that people
 * leave their buildings for them, starting at the end of the line. When the job is done they go back. If
 * a big crew is short of somebody meanwhile, the rest of it helps out where there's nobody.
 */
export function divide(sim: Sim): Labour {
	let total = 0;
	let posts = 0;
	const jobs: Job[] = [];
	for (const b of sim.state.buildings) {
		if (stands(b)) total += sim.level(b).houses ?? 0;
		if (sim.works(b)) posts += crewOf(b);
		if (b.work > 0) jobs.push({ thing: b, needs: levelDef(b.type, b.next ?? b.level)!.builders + (b.rush ? RUSH_WORKERS : 0), hands: 0 });
	}
	for (const p of sim.state.props) if (p.turn !== undefined) jobs.push({ thing: p, needs: 1, hands: 0 });
	jobs.sort((x, y) => (x.thing.turn ?? 0) - (y.thing.turn ?? 0));

	let left = total;
	for (const job of jobs) {
		job.hands = Math.min(job.needs, left);
		left -= job.hands;
	}
	const line = sim.state.buildings.filter((b) => crewOf(b) && sim.works(b)).sort(inLine);
	const own = crews(line, total);
	const now = left === total ? own : crews([...line.filter((b) => own.at.has(b)), ...line.filter((b) => !own.at.has(b))], left);
	return { total, posts, manned: own.at, staffed: now.at, crew: now.crew, jobs, building: total - left, spare: total - own.crew };
}

/** Which buildings can be run with this many workers. */
function crews(line: Building[], workers: number) {
	const at = new Set<Building>();
	let crew = 0;
	for (const b of line) {
		if (crew + crewOf(b) > workers) continue;
		at.add(b);
		crew += crewOf(b);
	}
	return { at, crew };
}

/** Has nobody there, whether they're off on a job or there never was anyone, but could get somebody from another building. */
export const canCall = (sim: Sim, b: Building) =>
	sim.find(b.id) === b && sim.works(b) && !sim.staffed(b) && crewOf(b) <= sim.labour.total - sim.labour.building;

/** Has a crew there that could go and work somewhere else. */
export const canSpare = (sim: Sim, b: Building) => !!crewOf(b) && sim.labour.staffed.has(b);

/** How many of the workers it needs would be there, with whoever has nothing to do and the crews of some other buildings. */
export function called(sim: Sim, to: Building, from: Building[]) {
	const { total, building, crew, spare, manned } = sim.labour;
	const count = (of: Building[]) => of.reduce((sum, b) => sum + crewOf(b), 0);
	const now = total - building - crew + count(from);
	// If it's to keep them, they can't be people who are needed elsewhere once the jobs are done.
	return manned.has(to) || helping(sim, from) ? now : Math.min(now, spare + count(from.filter((b) => manned.has(b))));
}

/** All of these are only run by people from elsewhere, until a job is done. */
const helping = (sim: Sim, from: Building[]) => from.length > 0 && !from.some((b) => sim.labour.manned.has(b));

/**
 * Brings the crews of some buildings to one that has nobody there. Everyone else stays where they are.
 * If its own crew is only off on a job, they'll go to the buildings that gave theirs up when they're
 * done. If it had none, this one is its own now, and those buildings are next when there's somebody new.
 */
export function call(sim: Sim, to: Building, from: Building[]): Refusal {
	if (!canCall(sim, to) || !from.length || !from.every((b) => canSpare(sim, b))) return "Can't be done";
	if (called(sim, to, from) < crewOf(to)) return 'Needs more workers';
	const { manned, staffed } = sim.labour;
	const line = sim.state.buildings.filter((b) => b !== to).sort(inLine);
	// It takes over the place of the first one that gives up its crew.
	line[line.findIndex((b) => from.includes(b))] = to;
	// The new line: at work now, off on a job, helped out by others, giving up their crew, and those without.
	const groups: Building[][] = [[], [], [], [], []];
	let group = 0;
	for (const b of line) {
		if (from.includes(b)) continue;
		if (b === to) group = !manned.has(to) && helping(sim, from) ? 2 : 0;
		// What's being worked on, or needs nobody yet, stays behind whoever it was behind.
		else if (sim.works(b) && crewOf(b)) group = manned.has(b) ? (staffed.has(b) ? 0 : 1) : staffed.has(b) ? 2 : 4;
		groups[group].push(b);
	}
	for (const b of from) groups[manned.has(to) && manned.has(b) ? 1 : 3].push(b);
	groups.flat().forEach((b, i) => (b.post = i));
	sim.assign();
	return null;
}
