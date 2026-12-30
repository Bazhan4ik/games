import { buildingDef, type ShotId, type Weapon } from './buildings.ts';
import { centerOf, distanceTo, distanceToNest, sizeOf, stands } from './grid.ts';
import { middleOfNest, nestDef } from './nests.ts';
import { findPath } from './path.ts';
import { hurtNest } from './raids.ts';
import { addBag, entries, isGood } from './resources.ts';
import type { Sim } from './sim.ts';
import { might } from './strength.ts';
import type { Building, Nest, Shot, Unit, Vec } from './types.ts';
import { unitDef, type Taste } from './units.ts';

const REACH = 0.75;
/** Height at which things fly, in tiles. */
export const FLYING = 1.5;
/** Tiles per second. */
const SHOT_SPEED: Record<ShotId, number> = { stone: 6.5, bolt: 14, ball: 13, shell: 9, tar: 6, flame: 8, bullet: 24, spark: 60, pot: 2 };
/** Seconds somebody stays stuck in tar, how far lightning jumps, and how much of it is left each time. */
const STICKY = 3;
const LEAP = 2.6;
const FADES = 0.85;

export function stepFight(sim: Sim, dt: number) {
	for (const unit of [...sim.units]) if (unit.hp > 0) stepUnit(sim, unit, dt);
	for (const b of sim.state.buildings) {
		const { weapon } = sim.level(b);
		if (weapon && sim.works(b)) stepGun(sim, b, weapon, dt * sim.power.at(b));
	}
	for (const shot of sim.shots) stepShot(sim, shot, dt);
	sim.shots = sim.shots.filter((s) => s.t < s.flight);
	sim.units = sim.units.filter((u) => u.hp > 0);
}

/* ---- Units ---- */

const flies = (u: Unit) => unitDef(u.type).moves === 'air';
const between = (a: Vec, b: Vec) => Math.hypot(a.x - b.x, a.y - b.y);

function stepUnit(sim: Sim, u: Unit, dt: number) {
	const def = unitDef(u.type);
	u.sinceHit += dt;
	u.cooldown -= dt;
	u.moving = false;
	if (u.slow && (u.slow.left -= dt) <= 0) delete u.slow;
	def.act?.(u, sim, dt);
	tread(sim, u, dt);
	if (u.stays !== undefined && !u.outside && (u.stays -= dt) <= 0) u.leaving = true;

	if (u.from && u.via) {
		if (u.outside) {
			step(u, u.leaving ? u.from : u.via, dt);
			if (between(u, u.leaving ? u.from : u.via) > 0.1) return;
			if (u.leaving) u.hp = 0;
			else delete u.outside;
			return;
		}
		if (u.leaving) {
			// Back into the woods, with whatever they've got.
			if (def.moves === 'ground') walk(sim, u, { x: Math.floor(u.via.x), y: Math.floor(u.via.y), size: 1 }, 'out', dt);
			else step(u, u.via, dt);
			if (between(u, u.via) < 0.9) u.outside = true;
			return;
		}
	}
	if (u.leaving) {
		const nest = sim.nest(u.nest) ?? nearestNest(sim, u);
		// Nowhere to take it: it drops everything and is never seen again.
		if (!nest) return hurt(sim, u, Infinity);
		if (distanceToNest(nest, u.x, u.y) < 0.6) {
			addBag(nest.stash, u.loot);
			u.hp = 0;
			return;
		}
		if (def.moves === 'ground') walk(sim, u, { x: nest.x, y: nest.y, size: nestDef(nest.type).size }, `n${nest.id}`, dt);
		else step(u, middleOfNest(nest), dt);
		return;
	}

	u.rethink -= dt;
	let target = sim.find(u.target);
	if (!target || target.ruined || u.rethink <= 0) {
		target = chooseTarget(sim, u, def.taste);
		u.target = target?.id ?? null;
		u.rethink = 0.8;
	}
	if (!target) return;

	if (def.moves === 'ground') {
		if (distanceTo(target, u.x, u.y) < REACH - 0.1) attack(sim, u, target);
		else walk(sim, u, { x: target.x, y: target.y, size: sizeOf(target) }, `${target.id}`, dt);
		return;
	}
	// Over, under or through everything, in a straight line.
	const goal = centerOf(target);
	const arrived = def.moves === 'air' ? between(u, goal) < 0.35 : distanceTo(target, u.x, u.y) < REACH - 0.2;
	if (!arrived) {
		if (!u.under && def.moves === 'dig') {
			u.under = true;
			sim.emit({ type: 'surfaced', x: u.x, y: u.y });
		}
		return step(u, goal, dt);
	}
	if (u.under) {
		u.under = false;
		sim.emit({ type: 'surfaced', x: u.x, y: u.y });
	}
	attack(sim, u, target);
}

const nearestNest = (sim: Sim, at: Vec) =>
	sim.state.nests.reduce<Nest | undefined>((best, n) => (!best || distanceToNest(n, at.x, at.y) < distanceToNest(best, at.x, at.y) ? n : best), undefined);

function chooseTarget(sim: Sim, u: Unit, taste: Taste): Building | undefined {
	// Building sites don't interest them: that leaves a chance to put up a weapon while they're around.
	const standing = sim.state.buildings.filter((b) => stands(b) && !buildingDef(b.type).barrier && !buildingDef(b.type).flat);
	const nearest = (from: Building[]) =>
		from.reduce<Building | undefined>((best, b) => (!best || distanceTo(b, u.x, u.y) < distanceTo(best, u.x, u.y) ? b : best), undefined);

	const favourites: Record<Taste, () => Building[]> = {
		nearest: () => standing,
		loot: () => {
			const tills = standing.filter((b) => sim.level(b).trade && b.stock >= 2);
			return tills.length ? tills : [sim.heart];
		},
		farms: () => standing.filter((b) => sim.level(b).produces),
		guns: () => standing.filter((b) => sim.level(b).weapon),
		house: () => [sim.heart],
		homes: () => standing.filter((b) => sim.level(b).houses),
		// What's ready to be picked, or else what's been put away.
		crops: () => {
			const ripe = standing.filter((b) => sim.level(b).produces?.resource === 'food' && b.stock >= 1);
			if (ripe.length) return ripe;
			const full = standing.filter((b) => sim.isDepot(b) && (b.goods?.food ?? 0) >= 1);
			return full.length ? full : [sim.heart];
		},
		honey: () => {
			const hives = standing.filter((b) => b.type === 'beehive');
			return hives.length ? hives : standing.filter((b) => sim.level(b).produces?.resource === 'food');
		}
	};
	return nearest(favourites[taste]()) ?? nearest(standing);
}

const speedOf = (u: Unit) => unitDef(u.type).speed / (u.slow?.by ?? 1);

/** Whoever walks over spikes gets hurt. */
function tread(sim: Sim, u: Unit, dt: number) {
	if (unitDef(u.type).moves !== 'ground' || u.outside) return;
	const b = sim.grid.building(u.x, u.y);
	const spikes = b && sim.works(b) && sim.level(b).spikes;
	if (spikes) hurt(sim, u, spikes * dt);
}

/** One straight step towards a point. */
function step(u: Unit, to: Vec, dt: number) {
	const distance = between(u, to);
	const move = Math.min(distance, speedOf(u) * dt);
	if (distance < 0.001) return;
	const dx = (to.x - u.x) / distance;
	const dy = (to.y - u.y) / distance;
	u.x += dx * move;
	u.y += dy * move;
	u.moving = true;
	if (Math.abs(dx - dy) > 0.1) u.face = dx > dy ? 1 : -1;
}

/** Follows a path to a square of tiles, working it out again when the map changed. Attacks what's in the way. */
function walk(sim: Sim, u: Unit, goal: Vec & { size: number }, name: string, dt: number) {
	const pathFor = `${name}:${sim.grid.version}`;
	if (u.pathFor !== pathFor) {
		// When too many want to know at once, the rest keep to their old way for now, if it still leads there.
		if (sim.searches > 0) {
			sim.searches--;
			u.path = findPath(sim.grid, u, goal);
			u.pathFor = pathFor;
		} else if (!u.pathFor.startsWith(`${name}:`)) return;
	}
	const next = u.path[0];
	if (!next) return;

	const blocker = sim.grid.blocker(next.x, next.y);
	if (blocker && distanceTo(blocker, u.x, u.y) < REACH - 0.25) return attack(sim, u, blocker);
	// Everyone keeps their own line, so a crowd doesn't walk on one spot.
	const wobble = ((u.id * 37) % 10) / 10 - 0.45;
	const spot = blocker ? next : { x: next.x + wobble * 0.5, y: next.y - wobble * 0.5 };
	step(u, spot, dt);
	if (between(u, spot) < 0.12) u.path.shift();
}

function attack(sim: Sim, u: Unit, b: Building) {
	const def = unitDef(u.type);
	const c = centerOf(b);
	if (Math.abs(c.x - c.y - u.x + u.y) > 0.2) u.face = c.x - c.y > u.x - u.y ? 1 : -1;
	if (u.cooldown > 0) return;
	u.cooldown = def.every;
	u.sinceHit = 0;
	const damage = def.damage * might(u.rank);

	if (def.moves === 'air' && !def.steals) {
		sim.shots.push({
			shot: 'pot', from: { x: u.x, y: u.y, z: FLYING }, to: { x: u.x, y: u.y, z: 0.5 },
			unit: null, flight: 0.5, t: 0, damage, building: b.id
		});
		return;
	}
	sim.emit({ type: 'whacked', x: (u.x + c.x) / 2, y: (u.y + c.y) / 2 });
	if (def.steals && !buildingDef(b.type).barrier && b.id === u.target) return steal(sim, u, b, def.steals);
	sim.hurtBuilding(b, damage * (buildingDef(b.type).barrier ? (def.breaks ?? 1) : 1));
	// Those who came out of the woods have had their fun once something is in ruins.
	if (b.ruined && b.id === u.target && u.stays !== undefined) u.leaving = true;
}

/** Takes what it can carry, more if it's a strong one, and makes for home. */
function steal(sim: Sim, u: Unit, b: Building, most: number) {
	const resource = sim.stockOf(b);
	const { wants = 'coins' } = unitDef(u.type);
	const carries = Math.round(most * might(u.rank) ** 1.5);
	if (resource) {
		const amount = Math.floor(Math.min(carries, b.stock));
		b.stock -= amount;
		if (amount) u.loot[resource] = amount;
	} else {
		// Out of storage: whatever there is in this building, or your purse.
		const amount = Math.floor(Math.min(carries, (isGood(wants) ? (b.goods?.[wants] ?? 0) : sim.stores[wants]) * 0.2));
		if (isGood(wants)) sim.shift(b, wants, -amount);
		else sim.stores[wants] -= amount;
		if (amount) u.loot[wants] = amount;
	}
	u.leaving = true;
	sim.emit({ type: 'stole', x: u.x, y: u.y, bag: u.loot });
}

export function hurt(sim: Sim, u: Unit, amount: number) {
	if (u.hp <= 0) return;
	u.hp -= amount;
	if (u.hp > 0) return;
	sim.emit({ type: 'beaten', unit: u });
	// What it stole is yours again. Of its own it leaves a few coins, now and then.
	const { coins, falls } = unitDef(u.type);
	const bag = addBag({ ...u.loot }, { coins: Math.floor(coins * might(u.rank) + sim.random()) });
	sim.gain(bag);
	falls?.(u, sim);
	if (entries(bag).length) sim.emit({ type: 'gained', x: u.x, y: u.y, bag });
}

/* ---- Weapons ---- */

function stepGun(sim: Sim, b: Building, weapon: Weapon, dt: number) {
	const gun = sim.gun(b);
	gun.cooldown -= dt;
	gun.sinceShot += dt;
	const c = centerOf(b);
	const inRange = (u: Unit) => u.hp > 0 && !u.under && !(weapon.low && flies(u)) && between(u, c) <= weapon.range;
	const target = sim.units.reduce<Unit | null>((best, u) => (inRange(u) && (!best || between(u, c) < between(best, c)) ? u : best), null);
	// Nobody coming: time to do something about where they come from.
	const nest = target ? undefined : nearestNest(sim, c);
	const siege = nest && distanceToNest(nest, c.x, c.y) <= weapon.range ? nest : undefined;
	const aim = target ?? (siege && middleOfNest(siege));
	if (!aim) return;
	gun.angle = Math.atan2(aim.y - c.y, aim.x - c.x);
	if (gun.cooldown > 0) return;

	gun.cooldown = weapon.every;
	gun.sinceShot = 0;
	const from = { ...c, z: 0.8 };
	sim.emit({ type: 'fired', shot: weapon.shot, ...from });

	const flight = Math.max(0.05, between(aim, c) / SHOT_SPEED[weapon.shot]);
	const { shot, damage, splash, low, slows, leaps } = weapon;
	const what = { shot, damage, splash, low, slows, leaps, from, flight, t: 0 };
	if (!target) {
		sim.shots.push({ ...what, to: { ...aim, z: 0.7 }, unit: null, nest: siege!.id });
		return;
	}
	// What's thrown comes down where the target will be by then, as far as anyone can tell.
	const at = splash ? ahead(sim, target, flight) : target;
	sim.shots.push({ ...what, to: { x: at.x, y: at.y, z: heightOf(target) }, unit: splash ? null : target });
}

/** Where an enemy will be if it keeps going the way it's going. */
function ahead(sim: Sim, u: Unit, seconds: number): Vec {
	if (!u.moving) return u;
	const goal = u.outside ? undefined : sim.find(u.target);
	// The last step of a path is inside what it leads to.
	const way = u.outside && u.via ? [u.via] : u.path.length ? u.path.slice(0, -1) : goal ? [centerOf(goal)] : [];
	let left = speedOf(u) * seconds;
	let at: Vec = u;
	for (const next of way) {
		const length = between(at, next);
		if (length > left) return { x: at.x + ((next.x - at.x) * left) / length, y: at.y + ((next.y - at.y) * left) / length };
		left -= length;
		at = next;
	}
	return at;
}

const heightOf = (u: Unit) => (flies(u) ? FLYING : 0.35);

function stepShot(sim: Sim, shot: Shot, dt: number) {
	if (shot.unit && shot.unit.hp > 0) shot.to = { x: shot.unit.x, y: shot.unit.y, z: heightOf(shot.unit) };
	shot.t += dt;
	if (shot.t < shot.flight) return;
	sim.emit({ type: 'landed', shot: shot.shot, ...shot.to });
	const nest = sim.nest(shot.nest);
	if (nest) hurtNest(sim, nest, shot.damage);
	if (shot.building !== undefined) {
		const b = sim.find(shot.building);
		if (b) sim.hurtBuilding(b, shot.damage);
	} else if (shot.splash) {
		// Not those that only come out of what's hit now.
		for (const u of [...sim.units]) {
			if (u.under || (shot.low && flies(u)) || between(u, shot.to) > shot.splash) continue;
			if (shot.slows) u.slow = { by: shot.slows, left: STICKY };
			hurt(sim, u, shot.damage);
		}
	} else if (shot.unit) {
		if (shot.leaps) leap(sim, shot, shot.unit, shot.leaps);
		else hurt(sim, shot.unit, shot.damage);
	}
}

/** Lightning goes from one to the next that's close enough, and gets weaker on the way. */
function leap(sim: Sim, shot: Shot, first: Unit, leaps: number) {
	const hit = [first];
	while (hit.length <= leaps) {
		const from = hit[hit.length - 1];
		const next = sim.units.filter((u) => u.hp > 0 && !u.under && !hit.includes(u) && between(u, from) <= LEAP).sort((a, b) => between(a, from) - between(b, from))[0];
		if (!next) break;
		hit.push(next);
	}
	sim.emit({ type: 'zapped', way: [shot.from, ...hit.map((u) => ({ x: u.x, y: u.y, z: heightOf(u) }))] });
	hit.forEach((u, i) => hurt(sim, u, shot.damage * FADES ** i));
}
