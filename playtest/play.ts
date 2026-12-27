/**
 * Turf as text, for testers that can't see: the same rules as the real game, but waiting takes no time.
 * It tells no more than the screen does. Every command and comment is logged for report.ts.
 *
 *   node playtest/play.ts <name> new [seed]
 *   node playtest/play.ts <name> 'build vegetable patch; play 5m'
 */
import { Base } from '../src/lib/turf/base.ts';
import { BUILDING_IDS, buildingDef, levelDef, newAt, sizeAt, TOP_LEVEL, type BuildingId } from '../src/lib/turf/buildings.ts';
import { PLOT, RIPE } from '../src/lib/turf/config.ts';
import { describe, duration, tiles } from '../src/lib/turf/describe.ts';
import { centerOf, distanceTo, distanceToNest, isPlanned, sizeOf } from '../src/lib/turf/grid.ts';
import { SEAMS } from '../src/lib/turf/land.ts';
import { insideOf, middleOfNest, nestDef, nestHp, rankOf } from '../src/lib/turf/nests.ts';
import { PROP_IDS, propDef } from '../src/lib/turf/props.ts';
import { addBag, entries, HAULED, isKnown, RESOURCE_IDS, RESOURCES, TRADED, type Bag, type ResourceId } from '../src/lib/turf/resources.ts';
import { timeLeft, type Sim } from '../src/lib/turf/sim.ts';
import { isBuilding, isProp, type Building, type Prop, type SimEvent, type Thing, type Vec } from '../src/lib/turf/types.ts';
import { unitDef } from '../src/lib/turf/units.ts';
import { forSale, priceOf, surveyOf, WORLD_IDS, worldDef } from '../src/lib/turf/worlds/index.ts';
import { canSpend, hourOf, load, start, store, type Session } from './session.ts';

const STEP = 1 / 20;
/** Seconds between looks at the screen while playing: to collect, and to measure. */
const GLANCE = 5;
/** Longest wait for something to happen, and how long to watch a base in which nothing moves any more. */
const PATIENCE = 3600;
const STILL = 600;

const HELP = `Commands (several at once: separate them with ";"):
  look                          your stores, buildings, jobs, and anyone about
  map                           the land as text
  shop [level]                  what can be built, with prices
  about <building> [level]      what a building is for (the "i" on its card)
  inspect <id>                  the panel of a building, tree, boulder or nest
  build <building> [level] [at x,y | near id]     e.g. build raised beds near 12
  pave x,y to x,y               lay a path in a straight line; pave <id> lays it along the way that building's carriers walk
  upgrade|cancel|remove|rebuild <id>    move <id> to x,y
  clear <id> | clear tree | clear boulder | clear rubble | clear crystals         send a worker to clear one; stop <id> calls it off
  first <id>                    put a job at the front of the queue
  rush <id>                     pay for a building site to go twice as fast, with one more worker (inspect it for the price)
  staff <id> from <id> [<id>]   take the worker of another building for one that has NO WORKER
  go <home|underground>         look at the other world, once there is one; all other commands are about the one you're looking at, and time goes on in both
  lift <resource> <up|stay>     whether something is sent up to the world above
  sell <stall id|all> <food|wood|stone|hats|copper|steel|nothing> [keep n]
  buy <food|wood|stone> <n>     at a market table or stall
  collect                       collect everything there is right now
  land                          land for sale        open x,y    buys it
  play 10m                      stay at the screen that long; ready things are collected as they show up
  play until done               ... until the next job is finished
  play until coins 20           ... until you have that much (also food, wood, stone, gems, hats, coal, iron, copper, steel)
  play until afford <building> [level] | upgrade <id> | land
  leave 8h                      close the game and come back later: workers carry on and bring in what doesn't fit in the buildings, enemies stay home
  say <anything>                a comment for the makers of the game (takes the rest of the line)`;

const [name, ...rest] = process.argv.slice(2);
if (!name) {
	console.log(HELP);
	process.exit(1);
}

let session: Session;
let base: Base;
/** The world that's being looked at. */
let sim: Sim;
const out: string[] = [];
const say = (text: string) => out.push(text);

/** Hours, minutes and seconds since the start of the game. */
const clock = (s: number) => `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const price = (bag: Bag) => entries(bag).map(([id, n]) => `${n} ${RESOURCES[id].name.toLowerCase()}`).join(', ') || 'free';
const log = (kind: 'did' | 'said' | 'event', text: string) => session.log.push({ t: Math.round(session.time), kind, text });
const nameOf = (b: Building) => levelDef(b.type, b.level)!.name;

class Refused extends Error {}
const refuse = (why: string): never => {
	throw new Refused(why);
};

/* ---- Finding what the tester means ---- */

/** Reads a building off the front of some words: by its name at a level ("raised beds"), or by its line and a level ("garden 2"). */
function readBuilding(words: string): { type: BuildingId; level: number; rest: string } {
	const text = words.trim().toLowerCase();
	const named = BUILDING_IDS.flatMap((type) => Object.entries(buildingDef(type).levels).map(([level, l]) => ({ type, level: +level, name: l.name.toLowerCase() })))
		.filter((b) => text.startsWith(b.name)).sort((a, b) => b.name.length - a.name.length)[0];
	if (named) return { ...named, rest: text.slice(named.name.length).replace(/^\s+\d\b(?!,)/, '').trim() };
	const [, line, level, more] = text.match(/^(\w+)(?:\s+(?:level\s+)?(\d)\b(?!,))?(.*)$/) ?? [];
	const type = BUILDING_IDS.find((id) => id === line);
	if (!type) return refuse(`There's no "${words}". See "shop".`);
	const first = Math.min(...Object.keys(buildingDef(type).levels).map(Number));
	return { type, level: level ? +level : first, rest: more.trim() };
}

const all = (): Thing[] => [...sim.state.buildings, ...sim.state.props, ...sim.state.nests];
function find(text: string): Building | Prop | (Thing & { id: number }) {
	const id = Number(text.replace('#', ''));
	return (all().find((t) => 'id' in t && t.id === id) as Building) ?? refuse(`There's nothing with id ${text}.`);
}
function building(text: string): Building {
	const b = find(text);
	return isBuilding(b) ? b : refuse(`#${text} isn't a building.`);
}
const spot = (text: string): Vec | null => {
	const m = text.match(/(-?\d+)\s*[, ]\s*(-?\d+)/);
	return m && { x: +m[1], y: +m[2] };
};
const middle = (t: Thing): Vec => (isBuilding(t) ? centerOf(t) : isProp(t) ? { x: t.x + 0.5, y: t.y + 0.5 } : middleOfNest(t as never));

/** The free place closest to a point, as somebody would pick on the map. */
function place(type: BuildingId, level: number, near: Vec): Vec {
	const size = sizeAt(type, level);
	const { x0, y0, width, height } = sim.grid;
	let best: (Vec & { d: number }) | null = null;
	for (let y = y0; y < y0 + height; y++) for (let x = x0; x < x0 + width; x++) {
		const d = Math.hypot(x + size / 2 - near.x, y + size / 2 - near.y);
		if ((!best || d < best.d) && sim.canPlace(type, level, x, y)) best = { x, y, d };
	}
	const { on } = buildingDef(type);
	if (!best && on) refuse(`There's no free ${SEAMS[on].name.toLowerCase()} with room around it on your land.`);
	return best ?? refuse('There is no room left. Clear some trees or boulders, or open more land.');
}

/* ---- Showing things ---- */

/** What the top of the screen shows: coal, iron and steel only from the level they matter, copper from where it's found. */
const known = () => RESOURCE_IDS.filter((id) => {
	const { found } = RESOURCES[id];
	return (isKnown(id, base.level) && (!found || base.at(found))) || base.sims.some((s) => s.stores[id] >= 1);
});

function status() {
	const { stores } = sim;
	const { total, crew, building, jobs } = sim.labour;
	const has = known().map((id) => `${id} ${Math.floor(stores[id])}${RESOURCES[id].capped ? `/${sim.capacity(id)}` : ''}`).join('  ');
	const work = jobs.map((j) => `${jobName(j.thing)} ${j.hands ? duration(timeLeft(j)) : 'waiting for a worker'}`);
	return `[${clock(session.time)}]${base.sims.length > 1 ? ` ${worldDef(sim.state.type).name}:` : ''} ${has}  workers busy ${crew + building}/${total}${work.length ? `\n  work: ${work.slice(0, 8).join(' | ')}${work.length > 8 ? ` | ${work.length - 8} more` : ''}` : ''}`;
}

const jobName = (t: Building | Prop) => (isBuilding(t) ? `${t.next ? 'upgrade to ' : t.ruined ? 'rebuild ' : t.moved ? 'move ' : 'build '}${levelDef(t.type, t.next ?? t.level)!.name} #${t.id}` : `${propDef(t.type).clear.toLowerCase()} ${propDef(t.type).name.toLowerCase()} #${t.id}`);

function line(b: Building) {
	const { produces, trade, lift, hp } = sim.level(b);
	const parts = [`#${b.id} ${nameOf(b)} (level ${b.level}) at ${b.x},${b.y}`];
	if (b.ruined) parts.push('WRECKED');
	else if (isPlanned(b)) parts.push('planned');
	else if (b.work) parts.push('being worked on');
	else {
		if (produces) parts.push(`${Math.floor(b.stock)}/${produces.holds} ${produces.resource} ready`);
		if (trade) parts.push(`${Math.floor(b.stock)}/${trade.holds} coins inside`, b.sells ? `sells ${b.sells}${b.keep ? ` above ${b.keep}` : ''}` : 'sells nothing (?)');
		const inside = HAULED.filter((id) => (b.goods?.[id] ?? 0) >= 1).map((id) => `${Math.floor(b.goods![id]!)} ${id}`);
		if (inside.length) parts.push(`${inside.join(' and ')} inside`);
		if (lift) parts.push(b.cage ? (b.cage.load ? `lift on its way up with ${price(b.cage.load)}` : 'lift on its way down') : 'lift waiting at the bottom');
		if (!sim.staffed(b)) parts.push(sim.manned(b) ? 'worker is away' : 'NO WORKER');
		else if (sim.lacks(b)) parts.push(`NO ${sim.lacks(b)!.toUpperCase()} IN STORAGE`);
		else if (sim.isStuck(b)) parts.push('FULL, NO ROOM IN STORAGE');
		if (b.hp < hp - 1) parts.push(`strength ${Math.ceil(b.hp)} of ${hp}`);
	}
	return parts.join(', ');
}

function look() {
	const { buildings, props, nests } = sim.state;
	const home = centerOf(sim.heart);
	say('Buildings:');
	for (const b of buildings.filter((b) => !buildingDef(b.type).repeat)) say(`  ${line(b)}`);
	const fences = buildings.filter((b) => buildingDef(b.type).barrier);
	if (fences.length) say(`  ${fences.length} pieces of fence, ${fences.filter((b) => b.ruined).length} of them wrecked`);
	const paths = buildings.filter((b) => buildingDef(b.type).flat);
	if (paths.length) say(`  ${paths.length} pieces of path, ${paths.filter((b) => b.work).length} of them not laid yet`);
	for (const s of sim.grid.seams) if (!sim.grid.building(s.x, s.y)) say(`${SEAMS[s.seam].name} at ${s.x},${s.y}`);
	for (const type of PROP_IDS) {
		const some = props.filter((p) => p.type === type).sort((a, b) => Math.hypot(a.x - home.x, a.y - home.y) - Math.hypot(b.x - home.x, b.y - home.y));
		if (some.length) say(`${propDef(type).many ?? `${propDef(type).name}s`}: ${some.length}, closest ${some.slice(0, 5).map((p) => `#${p.id} at ${p.x},${p.y}`).join('; ')}`);
	}
	for (const n of nests) say(`${nestDef(n.type).name} #${n.id} at ${n.x},${n.y}: rank ${rankOf(n)}, strength ${Math.ceil(n.hp)} of ${nestHp(n)}`);
	const about = sim.units.filter((u) => !u.under);
	if (about.length) say(`Enemies about: ${about.slice(0, 12).map((u) => `${unitDef(u.type).name} at ${Math.round(u.x)},${Math.round(u.y)}`).join('; ')}${about.length > 12 ? ` and ${about.length - 12} more` : ''}`);
}

const SIGNS: Record<BuildingId, string> = { house: 'H', garden: 'g', lodging: 'l', timber: 't', quarry: 'q', stall: '$', storage: 'c', beehive: 'b', sprinkler: 's', weapon: 'W', fence: '#', coalmine: 'K', ironmine: 'I', steelworks: 'S', path: '=', shaft: 'M', elevator: 'E', bunks: 'l', deepcoal: 'K', deepiron: 'I', coppermine: 'C', orestore: 'c' };
const THINGS = { tree: 'T', rock: 'o', statue: 'G', rubble: 'r', crystal: '*' };
const GROUND = { coal: 'k', iron: 'i', copper: 'u', crack: 'x', none: '.' };
function map() {
	const { grid } = sim;
	say('H house, g garden, l lodging, t timber, q quarry, $ stall, c storage, b bees, s sprinkler, W weapon, # fence, K coal mine, I iron mine, C copper mine, S steelworks, M mine shaft, E elevator, = path, k coal seam, i iron seam, u copper seam, x crack, T tree, o boulder, r rubble, * crystals, G garden gnome, N nest, . free. y down the side, x along the top.');
	const columns = Array.from({ length: grid.width }, (_, i) => grid.x0 + i);
	say(`     ${columns.map((x) => (x % 5 ? ' ' : String(x).padEnd(5))).join('').replace(/(.{5}) {4}/g, '$1')}`);
	for (let y = grid.y0; y < grid.y0 + grid.height; y++) {
		say(`${String(y).padStart(4)} ${columns.map((x) => {
			if (!grid.owns(x, y)) return ' ';
			const b = grid.building(x, y);
			const p = grid.prop(x, y);
			return b ? SIGNS[b.type] : grid.nest(x, y) ? 'N' : p ? THINGS[p.type] : GROUND[grid.seam(x, y)?.seam ?? 'none'];
		}).join('')}`);
	}
}

const stats = (type: BuildingId, level: number, output?: number) => Object.entries({ ...describe(levelDef(type, level)!, output), Size: tiles(sizeAt(type, level)) }).map(([k, v]) => `${k}: ${v}`).join('; ');

function shop(level: number) {
	say(`Level ${level}${level > base.level ? ` (greyed out: your house is level ${base.level})` : ''}:`);
	for (const type of newAt(level, sim.state.type)) {
		const def = levelDef(type, level)!;
		const have = sim.state.buildings.filter((b) => b.type === type && b.level === level).length;
		say(`  ${def.name} [${type} ${level}]: ${price(sim.cost(type, level))}; takes ${duration(def.seconds)} with ${def.builders} worker${def.builders > 1 ? 's' : ''}${have ? `; you have ${have}` : ''}${sim.canBuild(type, level) ? '' : '  <- can pay for it'}`);
	}
}

function inspect(t: Thing) {
	if (isBuilding(t)) {
		const def = levelDef(t.type, t.level)!;
		say(`${line(t)}\n  ${stats(t.type, t.level, sim.output(t) || undefined)}`);
		const next = levelDef(t.type, t.level + 1);
		if (next) say(`  Upgrade to ${next.name}: ${t.type !== 'house' && t.level >= base.level ? `level ${t.level + 1}` : `${price(sim.upgradeCost(t))}; takes ${duration(next.seconds)} with ${next.builders}`}${sim.spaceFor(t) ? '' : '; NO ROOM AROUND IT'}\n    ${stats(t.type, t.level + 1)}`);
		if (t.work > 0 && !t.rush) say(`  Twice as fast: ${price(sim.rushCost(t))} and one more worker`);
		if (def.weapon) say(`  Nests within range: ${sim.state.nests.filter((n) => distanceToNest(n, centerOf(t).x, centerOf(t).y) <= def.weapon!.range).map((n) => `#${n.id}`).join(', ') || 'none'}`);
		const depot = def.haul && sim.depotOf(t);
		if (depot) say(`  Walk to storage: ${duration(Math.round(sim.route(t, depot).seconds))}, to #${depot.id}`);
		if (def.trade) say(`  Prices: ${TRADED.filter((id) => known().includes(id)).map((id) => `${RESOURCES[id].lot!.amount} ${id} for ${RESOURCES[id].lot!.coins}`).join(', ')}${def.trade.buys ? `. Sells to you: ${TRADED.filter((id) => RESOURCES[id].buy).map((id) => `1 ${id} for ${RESOURCES[id].buy}`).join(', ')}` : ''}`);
		if (base.otherEnd(sim, t)) {
			const { stays = [] } = (def.lift ? base.otherEnd(sim, t)!.sim : sim).heart;
			say(`  Sent up: ${HAULED.filter((id) => !stays.includes(id)).join(', ') || 'nothing'}${stays.length ? `. Stays below: ${stays.join(', ')}` : ''}`);
		}
		if (!sim.canRemove(t)) say(`  Removing it gives ${price(sim.refund(t))}`);
	} else if (isProp(t)) say(`${propDef(t.type).name} #${t.id} at ${t.x},${t.y}: ${propDef(t.type).clear.toLowerCase()} takes ${duration(t.work ?? propDef(t.type).seconds)} with 1 worker, gives ${price(addBag({ ...propDef(t.type).yields }, t.loot ?? {}))}`);
	else if ('rank' in t) say(`${nestDef(t.type).name} #${t.id}: rank ${rankOf(t)}, strength ${Math.ceil(t.hp)} of ${nestHp(t)}, inside ${price(insideOf(t))}, stolen from you: ${entries(t.stash).length ? price(t.stash) : 'nothing'}`);
}

/* ---- Time ---- */

/** An icon over a building says there's something to collect, just like on the map. */
function collectReady() {
	for (const b of sim.state.buildings) {
		if (!sim.works(b)) continue;
		const { produces } = sim.level(b);
		const resource = sim.stockOf(b);
		if (!resource || b.stock < (produces ? Math.max(1, produces.holds * RIPE) : 1) || sim.capacity(resource) - sim.stores[resource] < 1) continue;
		sim.collect(b);
		session.clicks++;
	}
}

function measure() {
	const hour = hourOf(session);
	const { total, crew, building, posts } = sim.labour;
	const dry = !canSpend(base);
	hour.samples++;
	if (dry) hour.dry++;
	if (crew + building < total) hour.idle++;
	if (posts > total) hour.short++;
	if (dry) session.since ??= session.time;
	else if (session.since !== null) {
		session.dry.push({ from: session.since, seconds: session.time - session.since });
		session.since = null;
	}
}

/** What happened that a player would notice. */
class Watch {
	sold: Bag = {};
	coins = 0;
	stolen: Bag = {};
	beaten = 0;
	news: string[] = [];
	/** Something that makes anyone sit up. */
	alarm: string | null = null;
	done = false;

	take(events: SimEvent[]) {
		for (const e of events) {
			if (e.type === 'sold') {
				addBag(this.sold, { [e.resource]: e.amount });
				this.coins += e.coins;
				hourOf(session).earned += e.coins;
			} else if (e.type === 'finished') {
				this.done = true;
				this.tell(`${nameOf(e.building)} #${e.building.id} is ready`);
				if (e.building.type === 'house') log('event', `HOUSE LEVEL ${e.building.level}`);
			} else if (e.type === 'cleared') {
				this.done = true;
				this.tell(`${propDef(e.prop.type).name.toLowerCase()} #${e.prop.id} is gone`);
			} else if (e.type === 'discovered') {
				this.alarm = `There's a way to another world: ${worldDef(e.world).name.toLowerCase()} ("go ${e.world}")`;
				log('event', `WORLD ${e.world}`);
				this.tell(this.alarm);
			} else if (e.type === 'settled') {
				this.tell('the ground rumbles somewhere');
				log('event', `turned up: ${nestDef(e.nest.type).name} rank ${rankOf(e.nest)}`);
			} else if (e.type === 'party') {
				if (!this.alarm && sim.units.length <= 6) this.alarm = `Somebody comes out of ${nestDef(e.nest.type).name} #${e.nest.id}`;
			} else if (e.type === 'wrecked') {
				this.alarm = `${nameOf(e.building)} #${e.building.id} was wrecked`;
				log('event', `wrecked: ${nameOf(e.building)}`);
				this.tell(this.alarm);
			} else if (e.type === 'smashed') {
				this.alarm = `${nestDef(e.nest.type).name} #${e.nest.id} is destroyed`;
				log('event', `nest destroyed: ${nestDef(e.nest.type).name} rank ${rankOf(e.nest)}`);
				this.tell(this.alarm);
			} else if (e.type === 'fell') {
				this.alarm = `YOUR HOUSE FELL. Carried off: ${price(e.fall.lost)}`;
				log('event', `HOUSE FELL, lost ${price(e.fall.lost)}`);
				this.tell(this.alarm);
			} else if (e.type === 'stole') addBag(this.stolen, e.bag);
			else if (e.type === 'beaten') this.beaten++;
		}
	}

	tell(text: string) {
		this.news.push(`${clock(session.time)} ${text}`);
	}

	report() {
		for (const n of this.news.slice(0, 14)) say(`  ${n}`);
		if (this.news.length > 14) say(`  ... and ${this.news.length - 14} more things`);
		if (this.coins) say(`  sold ${entries(this.sold).length ? `${price(this.sold)} ` : ''}for ${this.coins} coins`);
		if (entries(this.stolen).length) say(`  stolen: ${price(this.stolen)}`);
		if (this.beaten) say(`  enemies beaten: ${this.beaten}`);
	}
}

/** Stays at the screen until something is so, or something alarming happens. */
function play(seconds: number, enough: ((w: Watch) => boolean) | null) {
	const watch = new Watch();
	const from = session.time;
	let glance = 0;
	// Enemies only come as a surprise when none were about.
	const units = () => base.sims.some((s) => s.units.length);
	const calm = !units();
	let moved = { at: from, stores: '' };
	while (session.time - from < seconds) {
		base.step(STEP);
		session.time += STEP;
		watch.take(base.drain().map((e) => e.event));
		if ((glance += STEP) >= GLANCE) {
			glance = 0;
			collectReady();
			measure();
			if (enough?.(watch)) break;
			const stores = JSON.stringify(base.sims.map((s) => s.stores));
			if (stores !== moved.stores || base.sims.some((s) => s.labour.building) || units()) moved = { at: session.time, stores };
			else if (session.time - moved.at > STILL) watch.alarm = 'nothing has changed for ten minutes';
		}
		if (watch.alarm && !calm && watch.alarm.startsWith('Somebody')) watch.alarm = null;
		if (watch.alarm) break;
	}
	watch.take(base.drain().map((e) => e.event));
	watch.report();
	if (watch.alarm) say(`  STOPPED after ${clock(session.time - from)}: ${watch.alarm}`);
	else if (enough) say(session.time - from >= seconds ? `  Gave up after ${clock(seconds)}: it still isn't so` : `  That took ${clock(session.time - from)}`);
}

function readTime(text: string): number {
	const m = [...text.matchAll(/(\d+(?:\.\d+)?)\s*(h|m|s)/g)];
	if (!m.length) refuse(`How long? For example "10m" or "1h30m", not "${text}".`);
	return m.reduce((sum, [, n, unit]) => sum + +n * { h: 3600, m: 60, s: 1 }[unit as 'h' | 'm' | 's'], 0);
}

function readGoal(text: string): (w: Watch) => boolean {
	if (text === 'done') {
		if (!sim.labour.jobs.length) refuse('Nobody is working on anything.');
		return (w) => w.done;
	}
	const amount = text.match(new RegExp(`^(${RESOURCE_IDS.join('|')})\\s+(\\d+)$`));
	if (amount) return () => sim.stores[amount[1] as ResourceId] >= +amount[2];
	if (text === 'land' || text === 'afford land') return () => forSale(sim.state).some(({ plot }) => !sim.canOpen(plot));
	const upgrade = text.match(/^(?:afford\s+)?upgrade\s+#?(\d+)$/);
	if (upgrade) {
		const b = building(upgrade[1]);
		return () => !sim.canUpgrade(b);
	}
	if (text.startsWith('afford ')) {
		const { type, level } = readBuilding(text.slice(7));
		return () => !sim.canBuild(type, level);
	}
	return refuse(`Until what? "done", "coins 20", "afford <building>", "upgrade <id>" or "land".`);
}

/* ---- Commands ---- */

const done = (refusal: string | null, text: string) => (refusal ? refuse(refusal) : say(text));

const COMMANDS: Record<string, (args: string) => void> = {
	help: () => say(HELP),
	look,
	map,
	shop: (args) => shop(Math.min(TOP_LEVEL, Number(args.replace(/\D/g, '')) || base.level)),
	about(args) {
		const { type, level } = readBuilding(args);
		say(`${levelDef(type, level)?.name ?? type}: ${buildingDef(type).about}${levelDef(type, level) ? `\n  ${stats(type, level)}` : ''}`);
	},
	inspect: (args) => inspect(find(args)),
	build(args) {
		const { type, level, rest } = readBuilding(args);
		const cost = sim.cost(type, level);
		const refusal = sim.canBuild(type, level);
		if (refusal) refuse(`${refusal}: ${levelDef(type, level)?.name ?? type} costs ${price(cost)}`);
		const near = rest.match(/near\s+(?:\w+\s+)*#?(\d+)$/);
		const at = !near && spot(rest);
		const { x, y } = at || place(type, level, near ? middle(find(near[1])) : centerOf(sim.heart));
		done(sim.build(type, level, x, y), `Ordered ${levelDef(type, level)!.name} at ${x},${y} for ${price(cost)}`);
		// On the map a ring shows how far it reaches.
		const { boost } = levelDef(type, level)!;
		if (boost) say(`  ${sim.state.buildings.filter((b) => sim.level(b).produces?.resource === boost.resource && distanceTo(b, x + 0.5, y + 0.5) <= boost.radius).length} gardens within its reach`);
	},
	pave(args) {
		const [from, to] = [...args.matchAll(/(-?\d+)\s*,\s*(-?\d+)/g)].map((m) => ({ x: +m[1], y: +m[2] }));
		let tiles: Vec[];
		if (from && to) {
			const n = Math.max(Math.abs(to.x - from.x), Math.abs(to.y - from.y), 1);
			tiles = Array.from({ length: n + 1 }, (_, i) => ({ x: Math.round(from.x + ((to.x - from.x) * i) / n), y: Math.round(from.y + ((to.y - from.y) * i) / n) }));
		} else {
			const b = building(args);
			const depot = sim.level(b).haul ? sim.depotOf(b) : refuse('Nobody carries anything from there.');
			if (!depot) return void refuse("There's no storage for it to go to.");
			tiles = sim.route(b, depot).points.map((p) => ({ x: Math.floor(p.x), y: Math.floor(p.y) }));
		}
		const level = Math.min(...Object.keys(buildingDef('path').levels).map(Number));
		const refusal = sim.canBuild('path', level);
		if (refusal) refuse(refusal);
		const laid = tiles.filter((t) => !sim.build('path', level, t.x, t.y)).length;
		say(`Ordered ${laid} pieces of path on ${tiles.length} tiles`);
	},
	upgrade(args) {
		const b = building(args);
		const cost = sim.upgradeCost(b);
		const refusal = sim.upgrade(b);
		done(refusal === 'Too expensive' ? `Too expensive: ${price(cost)}` : refusal, `Upgrading #${b.id} to ${levelDef(b.type, b.level + 1)?.name} for ${price(cost)}`);
	},
	cancel(args) {
		const b = building(args);
		if (!b.next) refuse('It is not being upgraded.');
		sim.cancelUpgrade(b);
		say('Upgrade called off.');
	},
	remove(args) {
		const b = building(args);
		const back = sim.refund(b);
		done(sim.remove(b), `Removed ${nameOf(b)}, got back ${price(back)}`);
	},
	rebuild(args) {
		if (args === 'all') return say(`Rebuilding ${sim.rebuildAll()}`);
		const b = building(args);
		if (!b.ruined) refuse("It isn't wrecked.");
		const cost = price(sim.rebuildCost(b));
		const refusal = sim.rebuild(b);
		done(refusal === 'Too expensive' ? `Too expensive: ${cost}` : refusal, `Rebuilding it for ${cost}`);
	},
	move(args) {
		const b = building(args.split(/\s/)[0]);
		const to = spot(args.replace(/^\S+\s+(to\s+)?/, '')) ?? refuse('Where to? For example "move 12 to 4,7".');
		done(sim.move(b, to.x, to.y), `Moving it takes ${duration(sim.moveTime(b))}`);
	},
	clear(args) {
		const kind = { tree: 'tree', boulder: 'rock', rock: 'rock', stone: 'rock', gnome: 'statue', statue: 'statue', rubble: 'rubble', crystal: 'crystal', crystals: 'crystal' }[args];
		const home = centerOf(sim.heart);
		const free = sim.state.props.filter((p) => p.type === kind && p.turn === undefined).sort((a, b) => Math.hypot(a.x - home.x, a.y - home.y) - Math.hypot(b.x - home.x, b.y - home.y));
		const p = kind ? (free[0] ?? refuse('There are none left.')) : find(args);
		if (!isProp(p)) return void refuse("That can't be cleared.");
		sim.clear(p);
		say(`A worker goes to ${propDef(p.type).clear.toLowerCase()} #${p.id}`);
	},
	stop(args) {
		const p = find(args);
		if (!isProp(p)) return void refuse('That is not being cleared.');
		sim.stopClearing(p);
		say('Called off.');
	},
	first(args) {
		sim.hurry(find(args) as Building);
		say('Moved to the front.');
	},
	rush(args) {
		const b = building(args);
		const cost = price(sim.rushCost(b));
		const refusal = sim.rush(b);
		done(refusal === 'Too expensive' ? `Too expensive: ${cost}` : refusal, `Twice as fast, for ${cost}`);
	},
	staff(args) {
		const [to, ...from] = [...args.matchAll(/\d+/g)].map(([id]) => building(id));
		if (!to || !from.length) return void refuse('For example "staff 12 from 7".');
		if (sim.staffed(to)) refuse('It has a worker.');
		const none = from.find((b) => !sim.canSpare(b));
		if (none) refuse(`#${none.id} has no worker to give.`);
		done(sim.call(to, from), `Now at #${to.id}: the crew of ${from.map((b) => `#${b.id}`).join(' and ')}`);
	},
	go(args) {
		const world = WORLD_IDS.find((id) => id === args) ?? refuse(`Where to? ${base.sims.map((s) => s.state.type).join(' or ')}.`);
		sim = base.at(world) ?? refuse("There's no way there yet.");
		session.at = world;
		look();
	},
	lift(args) {
		const [, what, way] = args.match(/^(\w+)\s+(up|stay)$/) ?? refuse('For example "lift coal stay".');
		const id = HAULED.find((id) => id === what) ?? refuse(`${what} doesn't go in the lift.`);
		const below = base.sims.find((s) => base.wayTo(s.state.type)) ?? refuse("There's no lift.");
		below.letUp(id, way === 'up');
		say(`${RESOURCES[id].name} ${way === 'up' ? 'goes up' : 'stays below'}`);
	},
	sell(args) {
		const [, which, what, keep] = args.match(/^#?(\w+)\s+(\w+)(?:\s+keep\s+(\d+))?$/) ?? refuse('For example "sell 12 food keep 4".');
		if (what !== 'nothing' && !TRADED.includes(what as ResourceId)) refuse(`Nobody buys ${what}.`);
		const stalls = which === 'all' ? sim.state.buildings.filter((b) => sim.level(b).trade) : [building(which)];
		if (!stalls.length || !sim.level(stalls[0]).trade) refuse("That's not a stall.");
		for (const b of stalls) {
			sim.putOut(b, what === 'nothing' ? null : (what as ResourceId));
			if (keep !== undefined) sim.keepBack(b, +keep);
		}
		say(`${stalls.map((b) => `#${b.id}`).join(', ')} now ${stalls.length > 1 ? 'sell' : 'sells'} ${what}${stalls[0].keep ? `, down to ${stalls[0].keep}` : ''}`);
	},
	buy(args) {
		const [, what, n] = args.match(/^(\w+)\s+(\d+)$/) ?? args.match(/^(\d+)\s+(\w+)$/)?.map((v, i, m) => (i === 1 ? m[2] : i === 2 ? m[1] : v)) ?? refuse('For example "buy wood 5".');
		if (!RESOURCES[what as ResourceId]) refuse(`Nobody sells ${what}.`);
		done(sim.buy(what as ResourceId, +n), `Bought ${n} ${what}`);
	},
	collect() {
		const before = { ...sim.stores };
		sim.collectAll();
		session.clicks++;
		const got = Object.fromEntries(entries(sim.stores).map(([id, n]) => [id, Math.floor(n - before[id])]));
		say(`Collected ${price(got) === 'free' ? 'nothing' : price(got)}`);
	},
	land() {
		for (const { plot: p } of forSale(sim.state)) {
			const { name, props, nests, seams } = surveyOf(sim.state, base.save.seed, p);
			const grown = PROP_IDS.flatMap((id) => (propDef(id).many ? [`${propDef(id).many!.toLowerCase()} ${props.filter((o) => o.type === id).length}`] : [])).filter((text) => !text.endsWith(' 0'));
			say(`  ${p.x},${p.y}: ${name}, ${priceOf(sim.state, p)} coins; ${[...grown, ...(nests.length ? [`nests ${nests.length}`] : [])].join(', ')}; in the ground: ${seams.map((s) => SEAMS[s.seam].what.toLowerCase()).join(', ')}`);
		}
		say(`  Each is ${PLOT} by ${PLOT} tiles; yours: ${sim.state.land.map((p) => `${p.x},${p.y}`).join(' ')}`);
	},
	open(args) {
		const at = spot(args) ?? refuse('Which one? For example "open 1,0".');
		done(sim.openLand(at), `The land at ${at.x},${at.y} is yours`);
	},
	play(args) {
		if (args.startsWith('until ')) play(PATIENCE, readGoal(args.slice(6).trim()));
		else play(readTime(args), null);
	},
	leave(args) {
		const seconds = readTime(args);
		const watch = new Watch();
		watch.coins = Math.floor(base.away(seconds));
		hourOf(session).earned += watch.coins;
		session.time += seconds;
		session.away += seconds;
		session.since = null;
		watch.take(base.drain().map((e) => e.event));
		watch.report();
		say(`  You were away for ${clock(seconds)}`);
	}
};
COMMANDS.wait = COMMANDS.play;

function run(text: string) {
	const [, word, args] = text.trim().match(/^(\S+)\s*([\s\S]*)$/) ?? [];
	if (!word) return true;
	if (word === 'say') {
		log('said', args);
		say('Noted.');
		return true;
	}
	const command = COMMANDS[word.toLowerCase()];
	try {
		if (!command) refuse(`I don't know "${word}". Try "help".`);
		if (!['look', 'map', 'shop', 'about', 'inspect', 'land', 'go', 'help'].includes(word)) {
			log('did', text.trim());
			session.commands++;
		}
		command(args.trim());
		base.drain();
		return true;
	} catch (e) {
		if (!(e instanceof Refused)) throw e;
		say(`NO: ${e.message}`);
		return false;
	}
}

const text = rest.join(' ').trim();
if (text.startsWith('new')) {
	session = start(name, Number(text.slice(3)) || 3);
	base = new Base(session.save);
	sim = base.home;
	say(`A new game. ${HELP}`);
	look();
} else {
	const saved = load(name);
	if (!saved) {
		console.log(`There's no game called "${name}" yet: start with "new".`);
		process.exit(1);
	}
	session = saved;
	base = new Base(session.save);
	sim = base.at(session.at ?? 'home') ?? base.home;
	for (const s of base.sims) s.time = session.time;
	// A comment may contain anything, so it runs to the end.
	const comment = text.search(/(^|;)\s*say\s/);
	const commands = (comment < 0 ? text : text.slice(0, comment)).split(';').filter((c) => c.trim());
	if (comment >= 0) commands.push(text.slice(comment).replace(/^;\s*/, ''));
	for (const command of commands.length ? commands : ['look']) {
		say(`> ${command.trim()}`);
		if (run(command) || commands.length === 1) continue;
		// What comes after may count on it, except for a comment.
		say('(the commands after it were skipped)');
		if (comment >= 0) run(commands[commands.length - 1]);
		break;
	}
}
say(status());
session.save = base.save;
store(session);
console.log(out.join('\n'));
