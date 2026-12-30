/**
 * Turf as text, for testers that can't see: the same rules as the real game, but waiting takes no time.
 * It tells no more than the screen does. Every command and comment is logged for report.ts.
 *
 *   node playtest/play.ts <name> new [seed]
 *   node playtest/play.ts <name> 'build vegetable patch; play 5m'
 */
import { Base } from '../src/lib/turf/base.ts';
import { BUILDING_IDS, buildable, buildingDef, CATEGORIES, levelDef, sizeAt, type BuildingId, type Category } from '../src/lib/turf/buildings.ts';
import { dayOf, untilTurn } from '../src/lib/turf/clock.ts';
import { PLOT } from '../src/lib/turf/config.ts';
import { alike, behind, build, callOff, canBuild, canPlace, canRemove, canUpgrade, clear, freeSeams, givesBack, hurry, move, moveTime, rebuild, rebuildAll, rebuildCost, refund, remove, rowOf, rowsThrough, rowThrough, rush, rushCost, spaceFor, stopClearing, taskOn, upgrade, upgradeAll } from '../src/lib/turf/construction.ts';
import { describe, direction, duration, tiles } from '../src/lib/turf/describe.ts';
import { centerOf, distanceTo, distanceToNest, isPlanned, sizeOf } from '../src/lib/turf/grid.ts';
import { call, canSpare, timeLeft } from '../src/lib/turf/labour.ts';
import { SEAMS } from '../src/lib/turf/land.ts';
import { insideOf, middleOfNest, nestDef, nestHp, rankOf } from '../src/lib/turf/nests.ts';
import { PROP_IDS, propDef } from '../src/lib/turf/props.ts';
import { addBag, entries, GOODS, isKnown, RESOURCE_IDS, RESOURCES, scaleBag, TRADED, type Bag, type GoodId, type ResourceId } from '../src/lib/turf/resources.ts';
import type { Sim } from '../src/lib/turf/sim.ts';
import { buy, keepBack, portions, putOut } from '../src/lib/turf/trade.ts';
import { isBuilding, isProp, type Building, type Prop, type SimEvent, type Thing, type Vec } from '../src/lib/turf/types.ts';
import { unitDef } from '../src/lib/turf/units.ts';
import { forSale, priceOf, surveyOf, WORLD_IDS, worldDef } from '../src/lib/turf/worlds/index.ts';
import { canSpend, hourOf, load, start, store, type Session } from './session.ts';

const STEP = 1 / 20;
/** Seconds between looks at the screen while playing, to measure. */
const GLANCE = 5;
/** Longest wait for something to happen, and how long to watch a base in which nothing moves any more. */
const PATIENCE = 3600;
const STILL = 600;

const HELP = `Commands (several at once: separate them with ";"):
  look                          your stores, buildings, jobs, and anyone about
  map                           the land as text
  shop                          the build menu, with prices
  about <building>              what a building is for (the "i" on its card)
  inspect <id>                  the panel of a building, tree, boulder or nest
  build <building> [at x,y | near id]       e.g. build vegetable patch near 12
  row <path|fence|gate|spikes> x,y to x,y [to x,y ...]    lay a row
  connect <id>                  lay the shortest path from a building to what's connected to storage, or to storage itself
  upgrade <id> | upgrade row <id> | upgrade all <id>      just this one, the row it's in, or all of its kind and level
  cancel <id>                   calls off the build, upgrade or move that's going on      remove <id> | remove row <id>
  rebuild <id> | rebuild all    move <id> to x,y
  clear <id> | clear tree | clear boulder | clear rubble | clear crystals         send a worker to clear one; stop <id> calls it off
  first <id>                    put a job at the front of the queue
  rush <id>                     pay for a job to go twice as fast, with one more worker (inspect it for the price)
  staff <id> from <id> [<id>]   take the worker of another building for one that has NO WORKER
  go <home|underground>         look at the other world, once there is one; all other commands are about the one you're looking at, and time goes on in both
  lift <resource> <up|stay>     whether something is sent up to the world above
  station <id> <sends|receives> whether a train station sends what's in it, or gets things
  sell <stall id|all> <resource|nothing> [keep n]
  buy <resource> [times n]      in the portions your best stall has
  land                          land for sale        open x,y    buys it
  play 10m                      stay at the screen that long
  play until done               ... until the next job is finished
  play until coins 20           ... until you have that much (or of any other resource)
  play until afford <building> | upgrade <id> | land
  leave 8h                      close the game and come back later: everything carries on, enemies stay home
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

/** Reads a building off the front of some words: by the name of its first version ("vegetable patch"), or by its line ("garden"). */
function readBuilding(words: string): { type: BuildingId; rest: string } {
	const text = words.trim().toLowerCase();
	const names = BUILDING_IDS.flatMap((type) => [type, levelDef(type, 1)!.name].map((name) => ({ type, name: name.toLowerCase() })));
	const named = names.filter((b) => text.startsWith(b.name)).sort((a, b) => b.name.length - a.name.length)[0];
	return named ? { type: named.type, rest: text.slice(named.name.length).trim() } : refuse(`There's no "${words}" to build. See "shop"; better versions are upgrades.`);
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

/** The free place closest to a point, as somebody would pick on the map: with room to walk around it if possible. */
function place(type: BuildingId, near: Vec): Vec {
	const size = sizeAt(type, 1);
	const { on, repeat } = buildingDef(type);
	const far = (at: Vec) => Math.hypot(at.x + size / 2 - near.x, at.y + size / 2 - near.y);
	if (on) return freeSeams(sim, type).sort((a, b) => far(a) - far(b))[0] ?? refuse(`There's no free ${SEAMS[on].name.toLowerCase()} on your land.`);
	const { x0, y0, width, height } = sim.grid;
	const spots = Array.from({ length: width * height }, (_, i) => ({ x: x0 + (i % width), y: y0 + Math.floor(i / width) })).filter(({ x, y }) => canPlace(sim, type, x, y));
	const roomy = ({ x, y }: Vec) => {
		for (let dy = -1; dy <= size; dy++) for (let dx = -1; dx <= size; dx++) {
			const there = sim.grid.building(x + dx, y + dy);
			if (there && !buildingDef(there.type).repeat) return false;
		}
		return true;
	};
	const good = repeat ? spots : spots.filter(roomy);
	return (good.length ? good : spots).sort((a, b) => far(a) - far(b))[0] ?? refuse('There is no room left. Clear some trees or boulders, or open more land.');
}

/** The tiles for a path from a building to the closest storage or path that leads there. Null if there's no way around what's there. */
function wayOut(b: Building): Vec[] | null {
	const size = sizeOf(b);
	const key = (p: Vec) => `${p.x},${p.y}`;
	const around = Array.from({ length: size }, (_, i) => [{ x: b.x + i, y: b.y - 1 }, { x: b.x + i, y: b.y + size }, { x: b.x - 1, y: b.y + i }, { x: b.x + size, y: b.y + i }]).flat();
	const from = new Map<string, Vec | null>(around.map((p) => [key(p), null]));
	const queue = [...around];
	for (const p of queue) {
		const way = sim.grid.rank(p.x, p.y) > 0;
		if (!way && !canPlace(sim, 'path', p.x, p.y)) continue;
		const sides = [{ x: p.x + 1, y: p.y }, { x: p.x - 1, y: p.y }, { x: p.x, y: p.y + 1 }, { x: p.x, y: p.y - 1 }];
		if (sides.some((s) => ((o) => o && o !== b && sim.isDepot(o))(sim.grid.building(s.x, s.y)))) {
			const tiles: Vec[] = [];
			for (let at: Vec | null = p; at; at = from.get(key(at))!) tiles.push(at);
			return tiles.filter((t) => !sim.grid.rank(t.x, t.y));
		}
		for (const s of sides) if (!from.has(key(s))) (from.set(key(s), p), queue.push(s));
	}
	return null;
}

/* ---- Showing things ---- */

/** What the top of the screen shows. */
const known = () => RESOURCE_IDS.filter((id) => {
	const { found } = RESOURCES[id];
	return (isKnown(id, base.level) && (!found || base.at(found))) || base.sims.some((s) => s.stores[id] >= 1);
});

function status() {
	const { stores } = sim;
	const { total, crew, building, jobs } = sim.labour;
	const has = known().map((id) => `${id} ${Math.floor(stores[id])}${id === 'coins' ? '' : `/${sim.capacity(id)}`}`).join('  ');
	const work = jobs.map((j) => `${jobName(j.thing)} ${j.hands ? duration(timeLeft(j)) : 'waiting for a worker'}`);
	const { time } = base.save;
	return `[${clock(session.time)}, day ${dayOf(time)}, ${sim.dark ? 'NIGHT' : 'light'} for ${duration(untilTurn(time))} more]${base.sims.length > 1 ? ` ${worldDef(sim.state.type).name}:` : ''} ${has}  workers busy ${crew + building}/${total}${work.length ? `\n  work: ${work.slice(0, 8).join(' | ')}${work.length > 8 ? ` | ${work.length - 8} more` : ''}` : ''}`;
}

const jobName = (t: Building | Prop) => (isBuilding(t) ? `${t.next ? 'upgrade to ' : t.ruined ? 'rebuild ' : t.moved ? 'move ' : 'build '}${levelDef(t.type, t.next ?? t.level)!.name} #${t.id}` : `${propDef(t.type).clear.toLowerCase()} ${propDef(t.type).name.toLowerCase()} #${t.id}`);

/** What the sign over a building says. */
function troubleWith(b: Building): string | null {
	const trouble = sim.trouble(b);
	if (!trouble) return null;
	if (trouble.is === 'lacks') return trouble.apart ? `NO PATH TO THE ${trouble.what.toUpperCase()}` : `OUT OF ${trouble.what.toUpperCase()}`;
	return { crew: sim.manned(b) ? 'worker is away' : 'NO WORKER', dark: 'TOO DARK TO WORK', power: 'NO ELECTRICITY', way: 'NO PATH TO STORAGE', full: 'NO ROOM IN STORAGE', unsold: 'NOTHING FOR SALE' }[trouble.is];
}

function line(b: Building) {
	const { produces, trade, lift, hp } = sim.level(b);
	const parts = [`#${b.id} ${nameOf(b)} (${b.type} ${b.level}) at ${b.x},${b.y}`];
	if (b.ruined) parts.push('WRECKED');
	else if (isPlanned(b)) parts.push('planned');
	else if (b.work) parts.push('being worked on');
	else {
		if (produces) parts.push(`${Math.floor(b.stock)}/${produces.holds} ${produces.resource} waiting`);
		if (trade) parts.push(b.sells ? `sells ${b.sells}${b.keep ? ` above ${b.keep}` : ''}` : 'sells nothing');
		const inside = GOODS.filter((id) => (b.goods?.[id] ?? 0) >= 1).map((id) => `${Math.floor(b.goods![id]!)} ${id}`);
		if (inside.length) parts.push(`${inside.join(', ')} inside`);
		if (lift) parts.push(b.cage ? (b.cage.load ? `lift on its way up with ${price(b.cage.load)}` : 'lift on its way down') : 'lift waiting at the bottom');
		const trouble = troubleWith(b);
		if (trouble) parts.push(trouble);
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
	if (paths.length) say(`  ${paths.length} pieces of path and spikes, ${paths.filter((b) => b.work).length} of them being worked on`);
	for (const s of sim.grid.seams) if (!sim.grid.building(s.x, s.y)) say(`${SEAMS[s.seam].name} at ${s.x},${s.y}`);
	for (const type of PROP_IDS) {
		const some = props.filter((p) => p.type === type).sort((a, b) => Math.hypot(a.x - home.x, a.y - home.y) - Math.hypot(b.x - home.x, b.y - home.y));
		if (some.length) say(`${propDef(type).many ?? `${propDef(type).name}s`}: ${some.length}, closest ${some.slice(0, 5).map((p) => `#${p.id} at ${p.x},${p.y}`).join('; ')}`);
	}
	for (const n of nests) say(`${nestDef(n.type).name} #${n.id} at ${n.x},${n.y}: rank ${rankOf(n)}, strength ${Math.ceil(n.hp)} of ${nestHp(n)}`);
	const about = sim.units.filter((u) => !u.under);
	if (about.length) say(`Enemies about: ${about.slice(0, 12).map((u) => `${unitDef(u.type).name} at ${Math.round(u.x)},${Math.round(u.y)}`).join('; ')}${about.length > 12 ? ` and ${about.length - 12} more` : ''}`);
}

const SIGNS: Partial<Record<BuildingId, string>> = { house: 'H', garden: 'g', lodging: 'l', timber: 't', quarry: 'q', stall: '$', storage: 'c', fence: '#', gate: '/', path: '=', spikes: '^', lamp: '!' };
const THINGS: Record<Prop['type'], string> = Object.fromEntries(PROP_IDS.map((id) => [id, id === 'tree' ? 'T' : 'o'])) as never;
function map() {
	const { grid } = sim;
	say('H house, g garden, l lodging, t timber, q quarry, $ stall, c storage, = path, # fence, / gate, ^ spikes, ! lamp, W weapon, B any other building, ~ water, T tree, o anything else to clear, N nest, * something in the ground (see look), . free. y down the side, x along the top.');
	const columns = Array.from({ length: grid.width }, (_, i) => grid.x0 + i);
	say(`     ${columns.map((x) => (x % 5 ? ' ' : String(x).padEnd(5))).join('').replace(/(.{5}) {4}/g, '$1')}`);
	for (let y = grid.y0; y < grid.y0 + grid.height; y++) {
		say(`${String(y).padStart(4)} ${columns.map((x) => {
			if (!grid.owns(x, y)) return ' ';
			const b = grid.building(x, y);
			const p = grid.prop(x, y);
			return b ? (SIGNS[b.type] ?? (sim.level(b).weapon ? 'W' : 'B')) : grid.wet(x, y) ? '~' : grid.nest(x, y) ? 'N' : p ? THINGS[p.type] : grid.seam(x, y) ? '*' : '.';
		}).join('')}`);
	}
}

const stats = (type: BuildingId, level: number, speed?: number) => Object.entries({ ...describe(levelDef(type, level)!, speed), Size: tiles(sizeAt(type, level)) }).map(([k, v]) => `${k}: ${v}`).join('; ');

function shop() {
	for (const category of Object.keys(CATEGORIES) as Category[]) {
		const types = buildable(sim.state.type).filter((type) => buildingDef(type).category === category && levelDef(type, 1)!.from <= base.level + 1);
		if (types.length) say(`${CATEGORIES[category]}:`);
		for (const type of types) {
			const def = levelDef(type, 1)!;
			const have = sim.state.buildings.filter((b) => b.type === type).length;
			const refusal = canBuild(sim, type);
			say(`  ${def.name} [${type}]: ${price(def.cost)}; takes ${duration(def.seconds)} with ${def.builders} worker${def.builders > 1 ? 's' : ''}${have ? `; you have ${have}` : ''}${def.from > base.level ? `; from level ${def.from}` : refusal ? '' : '  <- can pay for it'}`);
		}
	}
}

function inspect(t: Thing) {
	if (isBuilding(t)) {
		const def = sim.level(t);
		say(`${line(t)}\n  ${stats(t.type, t.level, sim.best(t))}`);
		const next = levelDef(t.type, t.level + 1);
		if (next) say(`  Upgrade to ${next.name}: ${next.from > base.level ? `from level ${next.from}` : `${price(next.cost)}; takes ${duration(next.seconds)} with ${next.builders}`}${spaceFor(sim, t) ? '' : '; NO ROOM AROUND IT'}\n    ${stats(t.type, t.level + 1)}`);
		if (t.work > 0 && !t.rush) say(`  Twice as fast: ${price(rushCost(sim, t))} and one more worker`);
		const [axis] = rowsThrough(sim, t);
		if (axis) say(`  In a row of ${rowThrough(sim, t, axis).length}`);
		if (def.weapon) say(`  Nests within range: ${sim.state.nests.filter((n) => distanceToNest(n, centerOf(t).x, centerOf(t).y) <= def.weapon!.range).map((n) => `#${n.id}`).join(', ') || 'none'}`);
		if (def.haul) {
			const route = sim.ways.from(t).sort((a, b) => a.seconds - b.seconds)[0];
			if (route) say(`  Walk to storage: ${duration(Math.round(route.seconds))}, to #${route.to.id}`);
		}
		if (def.trade) {
			const sold = TRADED.filter((id) => known().includes(id));
			say(`  Pays: ${sold.map((id) => `${RESOURCES[id].lot!.coins} for ${RESOURCES[id].lot!.amount} ${id}`).join(', ')}. Sells in portions of ${portions(sim).join(' or ') || '-'}: ${sold.filter((id) => RESOURCES[id].buy).map((id) => `${id} ${RESOURCES[id].buy} each`).join(', ')}`);
		}
		if (base.otherEnd(sim, t)) {
			const { stays = [] } = (def.lift ? base.otherEnd(sim, t)!.sim : sim).heart;
			say(`  Sent up: everything${stays.length ? ` except ${stays.join(', ')}` : ''}`);
		}
		if (!canRemove(sim, t)) say(`  Removing it gives ${entries(refund(t)).length ? price(refund(t)) : 'nothing'}`);
	} else if (isProp(t)) say(`${propDef(t.type).name} #${t.id} at ${t.x},${t.y}: ${propDef(t.type).clear.toLowerCase()} takes ${duration(t.work ?? propDef(t.type).seconds)} with 1 worker, gives ${price(propDef(t.type).yields)}`);
	else if ('rank' in t) say(`${nestDef(t.type).name} #${t.id}: rank ${rankOf(t)}, strength ${Math.ceil(t.hp)} of ${nestHp(t)}, inside ${price(insideOf(t))}, stolen from you: ${entries(t.stash).length ? price(t.stash) : 'nothing'}`);
}

/* ---- Time ---- */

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
			if (e.type === 'raid') {
				if (!this.alarm) this.alarm = `Enemies from the ${direction(centerOf(sim.heart), e)}`;
				log('event', 'raid');
			} else if (e.type === 'dusk') this.tell('it is getting dark');
			else if (e.type === 'sold') {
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
			measure();
			if (enough?.(watch)) break;
			const stores = JSON.stringify(base.sims.map((s) => s.stores));
			if (stores !== moved.stores || base.sims.some((s) => s.labour.building) || units()) moved = { at: session.time, stores };
			else if (session.time - moved.at > STILL) watch.alarm = 'nothing has changed for ten minutes';
		}
		if (watch.alarm && !calm && /^(Somebody|Enemies)/.test(watch.alarm)) watch.alarm = null;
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
		return () => !canUpgrade(sim, b);
	}
	if (text.startsWith('afford ')) {
		const { type } = readBuilding(text.slice(7));
		return () => !canBuild(sim, type);
	}
	return refuse(`Until what? "done", "coins 20", "afford <building>", "upgrade <id>" or "land".`);
}

/* ---- Commands ---- */

/** The longest row a piece of path or fence is in. */
const rowOfIt = (b: Building) => ((axis) => (axis ? rowThrough(sim, b, axis) : [b]))(rowsThrough(sim, b)[0]);
const done = (refusal: string | null, text: string) => (refusal ? refuse(refusal) : say(text));

const COMMANDS: Record<string, (args: string) => void> = {
	help: () => say(HELP),
	look,
	map,
	shop,
	about(args) {
		const { type } = readBuilding(args);
		say(`${levelDef(type, 1)!.name}: ${buildingDef(type).about}\n  ${stats(type, 1)}`);
	},
	inspect: (args) => inspect(find(args)),
	build(args) {
		const { type, rest } = readBuilding(args);
		const { name, cost, boost, light } = levelDef(type, 1)!;
		const refusal = canBuild(sim, type);
		if (refusal) refuse(`${refusal}: ${name} costs ${price(cost)}`);
		const near = rest.match(/near\s+(?:\w+\s+)*#?(\d+)$/);
		const at = (!near && spot(rest)) || place(type, near ? middle(find(near[1])) : centerOf(sim.heart));
		if (!build(sim, type, [at])) refuse('No room there');
		const b = sim.state.buildings.at(-1)!;
		say(`Ordered ${name} #${b.id} at ${at.x},${at.y} for ${price(cost)}`);
		// On the map a ring shows how far it reaches.
		const reach = boost ?? light;
		if (reach) say(`  Within its reach: ${sim.state.buildings.filter((o) => o !== b && !buildingDef(o.type).repeat && distanceTo(o, b.x + 0.5, b.y + 0.5) <= reach.radius).map((o) => `${nameOf(o)} #${o.id}`).join(', ') || 'nothing'}`);
	},
	row(args) {
		const { type, rest } = readBuilding(args);
		const ends = [...rest.matchAll(/(-?\d+)\s*,\s*(-?\d+)/g)].map((m) => ({ x: +m[1], y: +m[2] }));
		if (!buildingDef(type).repeat || ends.length < 2) refuse('For example "row fence 2,3 to 9,3".');
		const refusal = canBuild(sim, type);
		if (refusal) refuse(refusal);
		const tiles = ends.slice(1).flatMap((to, i) => rowOf(ends[i], to));
		say(`Ordered ${build(sim, type, tiles)} pieces on ${tiles.length} tiles`);
	},
	connect(args) {
		const b = building(args);
		const tiles = wayOut(b) ?? refuse("There's no way around what's there. Clear something, or lay a row by hand.");
		say(tiles.length ? `Ordered ${build(sim, 'path', tiles)} pieces of path` : 'It is connected already.');
	},
	upgrade(args) {
		const [, which, id] = args.match(/^(row|all)?\s*#?(\d+)$/) ?? refuse('For example "upgrade 12", "upgrade row 12" or "upgrade all 12".');
		const b = building(id);
		if (which) {
			const some = which === 'all' ? alike(sim, b) : behind(rowOfIt(b));
			const next = some.length ? levelDef(b.type, some[0].level + 1) : undefined;
			if (!next) return void refuse('There is nothing to upgrade.');
			if (next.from > base.level) refuse(`Needs level ${next.from}`);
			const n = upgradeAll(sim, some);
			return n ? say(`Upgrading ${n} of ${some.length} to ${next.name} for ${price(scaleBag(next.cost, n))}`) : void refuse(`Too expensive: ${price(next.cost)} each`);
		}
		const next = levelDef(b.type, b.level + 1);
		const refusal = upgrade(sim, b);
		done(refusal === 'Too expensive' ? `Too expensive: ${price(next!.cost)}` : refusal, `Upgrading #${b.id} to ${next?.name} for ${price(next?.cost ?? {})}`);
	},
	cancel(args) {
		const b = building(args);
		const task = taskOn(b) ?? refuse('Nothing is being done to it that can be called off.');
		const back = givesBack(b, task);
		done(callOff(sim, b, task), `Called off the ${task}, got back ${entries(back).length ? price(back) : 'nothing'}`);
	},
	remove(args) {
		const [, row, id] = args.match(/^(row)?\s*#?(\d+)$/) ?? refuse('For example "remove 12" or "remove row 12".');
		const b = building(id);
		if (row) return say(`Removed ${rowOfIt(b).filter((o) => !remove(sim, o)).length}`);
		const back = refund(b);
		done(remove(sim, b), `Removed ${nameOf(b)}, got back ${entries(back).length ? price(back) : 'nothing'}`);
	},
	rebuild(args) {
		if (args === 'all') return say(`Rebuilding ${rebuildAll(sim)}`);
		const b = building(args);
		if (!b.ruined) refuse("It isn't wrecked.");
		const cost = price(rebuildCost(sim, b));
		const refusal = rebuild(sim, b);
		done(refusal === 'Too expensive' ? `Too expensive: ${cost}` : refusal, `Rebuilding it for ${cost}`);
	},
	move(args) {
		const b = building(args.split(/\s/)[0]);
		const to = spot(args.replace(/^\S+\s+(to\s+)?/, '')) ?? refuse('Where to? For example "move 12 to 4,7".');
		const time = moveTime(sim, b);
		done(move(sim, b, to.x, to.y), `Moving it takes ${duration(time)}`);
	},
	clear(args) {
		const kind = { ...Object.fromEntries(PROP_IDS.map((id) => [id, id])), boulder: 'rock', stone: 'rock', crystals: 'crystal' }[args];
		const home = centerOf(sim.heart);
		const free = sim.state.props.filter((p) => p.type === kind && p.turn === undefined).sort((a, b) => Math.hypot(a.x - home.x, a.y - home.y) - Math.hypot(b.x - home.x, b.y - home.y));
		const p = kind ? (free[0] ?? refuse('There are none left.')) : find(args);
		if (!isProp(p)) return void refuse("That can't be cleared.");
		clear(sim, p);
		say(`A worker goes to ${propDef(p.type).clear.toLowerCase()} #${p.id}`);
	},
	stop(args) {
		const p = find(args);
		if (!isProp(p)) return void refuse('That is not being cleared.');
		stopClearing(sim, p);
		say('Called off.');
	},
	first(args) {
		hurry(sim, find(args) as Building);
		say('Moved to the front.');
	},
	rush(args) {
		const b = building(args);
		const cost = price(rushCost(sim, b));
		const refusal = rush(sim, b);
		done(refusal === 'Too expensive' ? `Too expensive: ${cost}` : refusal, `Twice as fast, for ${cost}`);
	},
	staff(args) {
		const [to, ...from] = [...args.matchAll(/\d+/g)].map(([id]) => building(id));
		if (!to || !from.length) return void refuse('For example "staff 12 from 7".');
		if (sim.staffed(to)) refuse('It has a worker.');
		const none = from.find((b) => !canSpare(sim, b));
		if (none) refuse(`#${none.id} has no worker to give.`);
		done(call(sim, to, from), `Now at #${to.id}: the crew of ${from.map((b) => `#${b.id}`).join(' and ')}`);
	},
	go(args) {
		const world = WORLD_IDS.find((id) => id === args) ?? refuse(`Where to? ${base.sims.map((s) => s.state.type).join(' or ')}.`);
		sim = base.at(world) ?? refuse("There's no way there yet.");
		session.at = world;
		look();
	},
	lift(args) {
		const [, what, way] = args.match(/^(\w+)\s+(up|stay)$/) ?? refuse('For example "lift coal stay".');
		const id = GOODS.find((id) => id === what) ?? refuse(`${what} doesn't go in the lift.`);
		const below = base.sims.find((s) => base.wayTo(s.state.type)) ?? refuse("There's no lift.");
		below.letUp(id, way === 'up');
		say(`${RESOURCES[id].name} ${way === 'up' ? 'goes up' : 'stays below'}`);
	},
	station(args) {
		const [, id, way] = args.match(/^#?(\d+)\s+(sends|receives)$/) ?? refuse('For example "station 40 sends".');
		const b = building(id);
		if (!sim.level(b).train) refuse("That's not a station.");
		if (way === 'sends') b.sends = true;
		else delete b.sends;
		say(`#${b.id} ${way}`);
	},
	sell(args) {
		const [, which, what, keep] = args.match(/^#?(\w+)\s+(\w+)(?:\s+keep\s+(\d+))?$/) ?? refuse('For example "sell 12 food keep 4".');
		if (what !== 'nothing' && !TRADED.includes(what as GoodId)) refuse(`Nobody buys ${what}.`);
		const stalls = which === 'all' ? sim.state.buildings.filter((b) => sim.level(b).trade) : [building(which)];
		if (!stalls.length || !sim.level(stalls[0]).trade) refuse("That's not a stall.");
		for (const b of stalls) {
			putOut(b, what === 'nothing' ? null : (what as GoodId));
			if (keep !== undefined) keepBack(b, +keep);
		}
		say(`${stalls.map((b) => `#${b.id}`).join(', ')} now ${stalls.length > 1 ? 'sell' : 'sells'} ${what}${stalls[0].keep ? `, down to ${stalls[0].keep}` : ''}`);
	},
	buy(args) {
		const [, what, times] = args.match(/^(\w+)(?:\s+times\s+(\d+))?$/) ?? refuse('For example "buy wood" or "buy wood times 3".');
		const portion = portions(sim).at(-1) ?? refuse('You have no stall that is open.');
		let n = 0;
		while (n < (Number(times) || 1) && RESOURCES[what as ResourceId] && !buy(sim, what as GoodId, portion)) n++;
		if (!n) refuse(`You can't buy ${portion} ${what} now: too expensive, no room, or nobody sells it.`);
		say(`Bought ${n * portion} ${what}`);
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
		watch.coins = Math.max(0, Math.floor(base.away(seconds).coins ?? 0));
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
