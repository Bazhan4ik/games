import { buildingDef, inRows, levelDef, sizeAt, type BuildingId } from '../buildings.ts';
import { FLYING } from '../combat.ts';
import { PLOT } from '../config.ts';
import { freeSeams } from '../construction.ts';
import { centerOf, isPlanned, sizeOf } from '../grid.ts';
import { whereabouts } from '../haul.ts';
import { middleOfSeam, owns, plotOf, seamSize } from '../land.ts';
import { shines } from '../light.ts';
import { middleOfNest, nestDef, rankOf } from '../nests.ts';
import { entries } from '../resources.ts';
import type { Sim } from '../sim.ts';
import { isBuilding, isNest, isProp, isSeam, type Building, type Job, type Nest, type Prop, type Shot, type SimEvent, type Thing, type Unit, type Vec } from '../types.ts';
import { unitDef } from '../units.ts';
import { canReach } from '../worlds/index.ts';
import { artOf } from './art/index.ts';
import { linksOf, paintMoving, paintStill, STILL } from './buildings.ts';
import { Camera } from './camera.ts';
import { Effects } from './effects.ts';
import { biomeAt, Ground, groundOf, isPlotVisible } from './ground.ts';
import { circle, HALF_H, HALF_W, LIFT, Pen, project, unproject } from './iso.ts';
import { NEST_ART } from './nests.ts';
import { Night } from './night.ts';
import { drawPlot, drawRuin, drawScaffold } from './parts.ts';
import { drawEngine, drawMineCart, drawVillager, drawWagon, STEP_UP, type Tool } from './people.ts';
import { drawProp, drawSeam, PROP_TALL } from './props.ts';
import { Signs, type Hit } from './signs.ts';
import { Sprites } from './sprites.ts';
import { drawUnit } from './units.ts';
import { Villagers } from './villagers.ts';

/** What the player is pointing at or about to place; drawn on top of the map. */
export interface Overlay {
	selected: Thing | null;
	/** What's selected along with it. */
	row: Building[];
	/** One building, or a row of them. */
	placing: { type: BuildingId; level: number; spots: (Vec & { ok: boolean })[]; moving: Building | null } | null;
	/** Choosing which buildings give up their crew for this one. */
	calling: { to: Building; from: Building[] } | null;
	/** Nothing but what's laid in rows, and enemies. Of the rest there's only a mark on the ground. */
	rowsOnly: boolean;
}

/** Something that can be clicked, as it was last drawn. */
interface Picture {
	thing: Thing;
	/** Roughly where it is, to skip what's nowhere near: top corner, tiles across and tiles high. */
	x: number;
	y: number;
	size: number;
	tall: number;
	/** How solid a pixel has to be to count, 0–255. Shadows don't. */
	solid: number;
	draw: () => void;
}

/** Seconds it takes a new tree or boulder to come up. */
const SPRINGS = 0.9;
/** Clicks this many pixels off still count, when they hit nothing else. */
const NEAR = 8;
const AROUND = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => ({ x: Math.cos((i * Math.PI) / 4) * NEAR, y: Math.sin((i * Math.PI) / 4) * NEAR }));
/** Tiles from one part of a train to the next, and how many wagons there are. */
const COUPLED = 0.98;
const WAGONS = 3;
/** How high shots go on their way, in tiles. The ones that aren't here can't be seen. */
const ARCS: Partial<Record<Shot['shot'], number>> = { stone: 2.8, shell: 3.6, tar: 1.1, ball: 0.25, bolt: 0.15, bullet: 0, pot: 0 };

export class Renderer {
	camera = new Camera();
	effects = new Effects();
	villagers = new Villagers();
	#canvas: HTMLCanvasElement;
	#ctx: CanvasRenderingContext2D;
	#pen: Pen;
	#ground = new Ground();
	#night = new Night();
	#sprites = new Sprites();
	#signs: Signs;
	/** Everything clickable in the last frame, back to front. */
	#pictures: Picture[] = [];
	/** One pixel to draw on, to see what's under a click. */
	#probe = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
	/** The world that's on the map. */
	#sim: Sim | null = null;
	#where = '';
	/** Where the camera was in the others. */
	#places = new Map<string, Vec>();
	#ratio = 1;
	#time = 0;
	/** In the last frame there was only what's laid in rows. */
	#rowsOnly = false;

	constructor(canvas: HTMLCanvasElement) {
		this.#canvas = canvas;
		this.#ctx = canvas.getContext('2d', { alpha: false })!;
		this.#pen = new Pen(this.#ctx);
		this.#signs = new Signs(this.#ctx, this.camera);
		this.#probe.canvas.width = this.#probe.canvas.height = 1;
		this.villagers.onhit = (job, tool) => this.#hit(job, tool);
	}

	resize(width: number, height: number) {
		const first = this.camera.width === 1;
		this.#ratio = Math.min(3, window.devicePixelRatio || 1);
		this.#canvas.width = Math.round(width * this.#ratio);
		this.#canvas.height = Math.round(height * this.#ratio);
		this.camera.resize(width, height);
		if (first) this.camera.zoom = Math.min(1.1, Math.max(0.55, Math.min(width / 1250, height / 700)));
	}

	/** When each prop was last struck, for the shudder that goes through it. */
	#struck = new Map<number, number>();

	#hit({ thing }: Job, tool: Tool) {
		if (this.#hides(thing)) return;
		const size = 'level' in thing ? sizeOf(thing) : 1;
		const colors = { axe: ['#ecd09a', '#a8733f', '#5a9e48'], pick: ['#c3c9d2', '#8d95a3'], hammer: ['#ecd09a', '#d9b98c'], hoe: ['#7d5b3d', '#5f4129'] }[tool];
		this.effects.chip(thing.x + size * 0.6, thing.y + size * 0.85, 0.35, colors);
		if (!('level' in thing)) this.#struck.set(thing.id, this.#time);
	}

	#hides = (thing: Building | Prop) => this.#rowsOnly && !(isBuilding(thing) && inRows(thing.type));

	/** When each new tree or boulder came up. */
	#sprung = new Map<number, number>();

	play(event: SimEvent) {
		if (event.type === 'sprouted') this.#sprung.set(event.prop.id, this.#time);
		if (this.#rowsOnly && ('prop' in event || 'nest' in event || ('building' in event && !inRows(event.building.type)))) return;
		const sim = this.#sim;
		if (sim) this.effects.play(event, groundOf(sim).dust, (x, y) => biomeAt(sim, x, y));
	}

	/** As far as the camera can go: your land and the plots around it. */
	#frame(sim: Sim) {
		const { grid } = sim;
		this.camera.bounds = { x1: grid.x0 - PLOT, y1: grid.y0 - PLOT, x2: grid.x0 + grid.width + PLOT, y2: grid.y0 + grid.height + PLOT };
		if (sim === this.#sim) return;
		this.#sim = sim;
		// It may just be fresh news of what's on the map already.
		const where = `${sim.base.save.seed}:${sim.state.type}`;
		if (where === this.#where) return;
		if (this.#where) this.#places.set(this.#where, this.camera.center);
		this.#where = where;
		this.effects.clear();
		this.villagers.clear();
		const before = this.#places.get(where);
		if (before) this.camera.center = before;
		else {
			const { x, y } = centerOf(sim.heart);
			this.camera.lookAt(x, y);
		}
	}

	draw(sim: Sim, overlay: Overlay, dt: number) {
		this.#frame(sim);
		if (overlay.rowsOnly && !this.#rowsOnly) this.effects.clear();
		this.#rowsOnly = overlay.rowsOnly;
		this.#time += dt;
		this.effects.step(dt);
		this.villagers.step(sim, dt);

		const { camera } = this;
		const ctx = this.#ctx;
		const scale = camera.zoom * this.#ratio;
		this.#sprites.fit(scale);

		const shake = this.effects.shake;
		const offset = { x: (Math.random() - 0.5) * shake, y: (Math.random() - 0.5) * shake };

		ctx.setTransform(1, 0, 0, 1, 0, 0);
		ctx.fillStyle = groundOf(sim).color;
		ctx.fillRect(0, 0, this.#canvas.width, this.#canvas.height);
		ctx.setTransform(scale, 0, 0, scale, (camera.width / 2 - camera.center.x * camera.zoom + offset.x) * this.#ratio, (camera.height / 2 - camera.center.y * camera.zoom + offset.y) * this.#ratio);
		this.#ground.draw(ctx, sim, camera, this.#ratio, this.#time);
		this.#lying(sim, overlay);

		this.#underlay(sim, overlay);
		this.#things(sim, overlay);
		this.#wires(sim);
		this.effects.draw(ctx, false);
		// With only the rows to see, they can be seen at night as well.
		if (!overlay.rowsOnly) this.#night.draw(ctx, sim, camera, this.#ratio, this.#time);
		this.#ghosts(sim, overlay);
		this.#signs.draw(sim, overlay, this.#time);
		this.effects.draw(ctx, true);
		ctx.setTransform(this.#ratio, 0, 0, this.#ratio, 0, 0);
		this.#signs.drawArrows(sim, this.#time);
	}

	/**
	 * What a click at a point on screen is meant for: the sign or picture that can be seen there. On the bare
	 * ground it's whatever stands on that tile, or else something very close by, or a plot that could be opened.
	 */
	pick(sim: Sim, sx: number, sy: number): Hit {
		const at = this.camera.toWorld(sx, sy);
		const found = this.#signs.at(at.x, at.y);
		if (found) return { thing: found.thing, sign: found.sign };

		const { x, y } = unproject(at.x, at.y);
		const there = sim.grid.building(x, y);
		let thing = this.#seen(at.x, at.y) ?? (there && this.#hides(there) ? null : there);
		if (!this.#rowsOnly) thing ??= sim.grid.prop(x, y) ?? sim.grid.nest(x, y) ?? sim.grid.seam(x, y);
		for (const d of AROUND) thing ??= this.#seen(at.x + d.x / this.camera.zoom, at.y + d.y / this.camera.zoom);
		if (!thing && !this.#rowsOnly) {
			const plot = plotOf(x, y);
			if (!owns(sim.state, plot) && canReach(sim.state, plot)) thing = plot;
		}
		return { thing, sign: null };
	}

	/** The frontmost thing with a solid pixel at a point. Draws them once more, so that what you see is what you click. */
	#seen(x: number, y: number): Thing | null {
		const probe = this.#probe;
		const { zoom } = this.camera;
		const [ctx, pen] = [this.#ctx, this.#pen];
		[this.#ctx, this.#pen] = [probe, new Pen(probe)];
		try {
			return this.#pictures.findLast((p) => {
				const top = project(p.x, p.y);
				if (Math.abs(x - top.x) > (p.size + 1) * HALF_W || y < top.y - (p.tall + 1) * LIFT || y > top.y + (p.size + 0.5) * HALF_H * 2) return false;
				probe.setTransform(1, 0, 0, 1, 0, 0);
				probe.clearRect(0, 0, 1, 1);
				probe.setTransform(zoom, 0, 0, zoom, 0.5 - x * zoom, 0.5 - y * zoom);
				p.draw();
				return probe.getImageData(0, 0, 1, 1).data[3] >= p.solid;
			})?.thing ?? null;
		} finally {
			[this.#ctx, this.#pen] = [ctx, pen];
		}
	}

	/* ---- Layers ---- */

	/** What lies flat on the ground: seams that nobody has built on yet, and everything that can be walked on. */
	#lying(sim: Sim, { placing, rowsOnly }: Overlay) {
		if (rowsOnly) this.#marks(sim);
		for (const s of sim.grid.seams) {
			const covered = sim.grid.building(s.x, s.y);
			if ((covered && !covered.ruined && !isPlanned(covered)) || !this.camera.sees(middleOfSeam(s))) continue;
			this.#sprites.stamp(this.#ctx, `seam${s.seam}`, s.x, s.y, seamSize(s), 1, (own) => drawSeam(own, s.seam));
		}
		for (const b of sim.state.buildings) {
			if (b.ruined || !this.camera.sees(b)) continue;
			// What it will replace is still there.
			const { under } = b;
			if (under && b.work > 0 && buildingDef(under.type).flat) this.#flat(sim, under.type, under.level, b, false);
			if (!buildingDef(b.type).flat) continue;
			// Fades in as it's being laid.
			this.#ctx.globalAlpha = placing?.moving === b ? 0.35 : isPlanned(b) ? 0.4 : b.work && !b.next ? 0.7 : 1;
			this.#flat(sim, b.type, b.level, b, isPlanned(b));
			if (b.next && b.begun) {
				this.#ctx.globalAlpha = 1 - b.work / (b.span || 1);
				this.#flat(sim, b.type, b.next, b, false);
			}
			this.#ctx.globalAlpha = 1;
		}
	}

	/** Where something stands that isn't shown now. */
	#marks(sim: Sim) {
		const mark = ({ x, y }: Vec, size: number, color: string) => this.camera.sees({ x, y }) && this.#pen.flat(x + 0.08, y + 0.08, size - 0.16, size - 0.16, color);
		for (const b of sim.state.buildings) if (!inRows(b.type)) mark(b, sizeOf(b), 'rgba(24, 34, 28, .26)');
		for (const p of sim.state.props) if (sim.grid.owns(p.x, p.y)) mark(p, 1, 'rgba(24, 34, 28, .1)');
	}

	#flat(sim: Sim, type: BuildingId, level: number, { x, y }: Vec, planned: boolean) {
		this.#still(type, level, { stage: 0, links: linksOf(sim, type, level, x, y, planned) }, x, y, 1);
	}

	/** On the grass, under everything: ranges, the outline of what's selected or being placed. */
	#underlay(sim: Sim, { selected, row, placing, calling }: Overlay) {
		const pen = this.#pen;
		const ring = (at: Vec, radius: number, color: string, dash: number[] = []) => {
			const p = project(at.x, at.y);
			const { rx, ry } = circle(radius);
			const ctx = this.#ctx;
			ctx.beginPath();
			ctx.ellipse(p.x, p.y, rx, ry, 0, 0, Math.PI * 2);
			ctx.fillStyle = `${color}22`;
			ctx.fill();
			ctx.strokeStyle = color;
			ctx.lineWidth = 2;
			ctx.setLineDash(dash);
			ctx.stroke();
			ctx.setLineDash([]);
		};
		const reach = (type: BuildingId, level: number, at: Vec) => {
			const { weapon, boost, light, wires } = levelDef(type, level)!;
			if (boost) ring(at, boost.radius, '#f3c94c', [6, 5]);
			if (light) ring(at, light.radius, '#ffd76a', [6, 5]);
			if (wires) ring(at, wires.radius, '#7fc4ff', [6, 5]);
			if (weapon) ring(at, weapon.range, '#ffffff');
		};

		const outline = (x: number, y: number, size: number, color: string, width: number) =>
			pen.line([[x, y, 0], [x + size, y, 0], [x + size, y + size, 0], [x, y + size, 0], [x, y, 0]], color, width);

		if (calling) {
			for (const b of [calling.to, ...calling.from]) outline(b.x, b.y, sizeOf(b), '#ffffff', 3);
		} else if (placing) {
			// The building grid, only while it matters.
			const ctx = this.#ctx;
			ctx.globalAlpha = 0.16;
			for (const p of sim.state.land) {
				if (!isPlotVisible(this.camera, p)) continue;
				const [x, y] = [p.x * PLOT, p.y * PLOT];
				for (let i = 0; i <= PLOT; i++) {
					pen.line([[x + i, y, 0], [x + i, y + PLOT, 0]], '#ffffff', 1);
					pen.line([[x, y + i, 0], [x + PLOT, y + i, 0]], '#ffffff', 1);
				}
			}
			ctx.globalAlpha = 1;
			const { type, level, spots, moving } = placing;
			const size = moving ? sizeOf(moving) : sizeAt(type, level);
			// Lamps and pylons: how far the ones that are there already reach.
			const { light, wires } = levelDef(type, level)!;
			for (const b of sim.state.buildings) if (b !== moving && !b.ruined && ((light && sim.level(b).light) || (wires && sim.level(b).wires))) reach(b.type, b.level, centerOf(b));
			if (spots.length === 1) reach(type, level, { x: spots[0].x + size / 2, y: spots[0].y + size / 2 });
			// Where a mine can go.
			if (buildingDef(type).on) for (const s of freeSeams(sim, type)) ring(middleOfSeam(s), seamSize(s) / 2 + 0.25, '#ffffff', [6, 5]);
			for (const { x, y, ok } of spots) pen.flat(x, y, size, size, ok ? 'rgba(255, 255, 255, .5)' : 'rgba(217, 60, 50, .6)');
		} else if (selected) {
			if (isBuilding(selected) && !selected.ruined) {
				reach(selected.type, selected.level, centerOf(selected));
				this.#route(sim, selected);
			}
			const plot = !isBuilding(selected) && !isNest(selected) && !isProp(selected) && !isSeam(selected);
			const size = isBuilding(selected) ? sizeOf(selected) : isNest(selected) ? nestDef(selected.type).size : plot ? PLOT : isSeam(selected) ? seamSize(selected) : 1;
			const [x, y] = plot ? [selected.x * PLOT, selected.y * PLOT] : [selected.x, selected.y];
			if (plot) pen.flat(x, y, size, size, 'rgba(255, 255, 255, .16)');
			if (row.length > 1) for (const b of row) pen.flat(b.x, b.y, 1, 1, 'rgba(255, 255, 255, .4)');
			outline(x, y, size, '#ffffff', plot ? 4 : 3);
		}
	}

	/** The way its carriers or trains take. */
	#route(sim: Sim, b: Building) {
		const { haul, train } = sim.level(b);
		const route = haul || train ? sim.ways.from(b).find((r) => !train || (!!sim.level(r.to).train && r.way.rank > 2)) : undefined;
		if (!route) return;
		const ctx = this.#ctx;
		ctx.setLineDash([2, 9]);
		this.#pen.line(route.points.map(({ x, y }): [number, number, number] => [x, y, 0]), '#ffffff', 4);
		ctx.setLineDash([]);
	}

	/** Buildings, props, units and shots, back to front. */
	#things(sim: Sim, { placing, rowsOnly }: Overlay) {
		const ctx = this.#ctx;
		const pen = this.#pen;
		const time = this.#time;
		const list: { depth: number; draw: () => void; picture?: Picture }[] = [];
		const add = (depth: number, draw: () => void) => list.push({ depth, draw });
		const addThing = (depth: number, thing: Building | Nest | Prop, size: number, tall: number, solid: number, draw: () => void) =>
			list.push({ depth, draw, picture: { thing, x: thing.x, y: thing.y, size, tall, solid, draw } });

		for (const b of sim.state.buildings) {
			const c = centerOf(b);
			if (buildingDef(b.type).flat || (rowsOnly && !inRows(b.type)) || !this.camera.sees(c)) continue;
			// One that's only planned is see-through.
			addThing(c.x + c.y, b, sizeOf(b), artOf(b.type, b.level).tall, isPlanned(b) ? 60 : 128, () => {
				if (placing?.moving === b) this.#ctx.globalAlpha = 0.35;
				this.#building(sim, b);
				this.#ctx.globalAlpha = 1;
			});
		}
		for (const n of rowsOnly ? [] : sim.state.nests) {
			const c = middleOfNest(n);
			if (this.camera.sees(c)) addThing(c.x + c.y, n, nestDef(n.type).size, NEST_ART[n.type].tall, 128, () => this.#nest(n));
		}
		for (const p of rowsOnly ? [] : sim.state.props) {
			if (this.camera.sees(p)) addThing(p.x + p.y + 1, p, 1, PROP_TALL, 128, () => {
				const since = time - (this.#struck.get(p.id) ?? -9);
				const shudder = since < 0.4 ? Math.sin(since * 45) * 0.03 * (1 - since / 0.4) : 0;
				const grown = (time - (this.#sprung.get(p.id) ?? -9)) / SPRINGS;
				const biome = biomeAt(sim, p.x, p.y);
				if (grown < 1) return this.#growing(p, grown, (own) => drawProp(own, p, biome));
				this.#sprites.stamp(this.#ctx, `${p.type}${p.variant}${biome}`, p.x + shudder, p.y - shudder, 1, PROP_TALL, (own) => drawProp(own, p, biome));
			});
		}
		for (const u of sim.units) if (this.camera.sees(u)) add(u.x + u.y + (unitDef(u.type).moves === 'air' ? 2 : 0), () => this.#unit(u));
		for (const v of rowsOnly ? [] : this.villagers.all) {
			const { cart, shown } = v;
			if (!shown) continue;
			const seen = (draw: () => void) => () => {
				ctx.globalAlpha = shown;
				draw();
				ctx.globalAlpha = 1;
			};
			if (cart && this.camera.sees(cart)) add(cart.x + cart.y, seen(() => drawMineCart(pen, cart)));
			if (this.camera.sees(v)) add(v.x + v.y, seen(() => pen.at(v.x, v.y, cart ? STEP_UP : 0, () => drawVillager(ctx, v.seed, v.steps, v.face, v.tool, v.swing, v.carrying))));
		}
		if (!rowsOnly) for (const b of sim.state.buildings) if (sim.level(b).train) this.#train(sim, b, add);
		for (const s of sim.shots) this.#shot(s, add);

		list.sort((a, b) => a.depth - b.depth);
		for (const { draw } of list) draw();
		this.#pictures = list.flatMap((l) => l.picture ?? []);
	}

	#unit(u: Unit) {
		const pen = this.#pen;
		const ctx = this.#ctx;
		const air = unitDef(u.type).moves === 'air';
		// Comes out of the woods, or goes back in.
		if (u.outside && u.from) ctx.globalAlpha = Math.min(1, Math.hypot(u.x - u.from.x, u.y - u.from.y) / 1.4);
		if (air) pen.disc(u.x, u.y, 0, 0.25, 'rgba(28,38,58,.2)');
		if (u.slow) pen.disc(u.x, u.y, 0, 0.34, 'rgba(29, 23, 31, .8)');
		const time = this.#time + u.id;
		pen.at(u.x, u.y, air ? FLYING - 0.35 + Math.sin(this.#time * 2 + u.id) * 0.08 : 0, () =>
			drawUnit(ctx, u.type, { time, moving: u.moving && !air, face: u.face, sinceHit: u.sinceHit, loaded: u.leaving && !!entries(u.loot).length, under: u.under }));
		ctx.globalAlpha = 1;
	}

	/** An engine with wagons behind it, or one that waits at its station. */
	#train(sim: Sim, b: Building, add: (depth: number, draw: () => void) => void) {
		for (const trip of b.trips ?? []) {
			if (!trip) continue;
			const { load, fast } = { load: entries(trip.load).map(([id]) => id), fast: b.level > 1 };
			let before: Vec | null = null;
			for (let i = 0; i <= WAGONS; i++) {
				const at = whereabouts(sim, b, trip, i * COUPLED);
				// The last ones only show once they've left the station.
				if (before && Math.hypot(at.x - before.x, at.y - before.y) < COUPLED * 0.5) break;
				before = at;
				if (!this.camera.sees(at)) continue;
				add(at.x + at.y + 0.1, () => (i ? drawWagon(this.#pen, at, load[(i - 1) % load.length] ?? null) : drawEngine(this.#pen, at, this.#time, fast)));
			}
		}
	}

	#shot(s: Shot, add: (depth: number, draw: () => void) => void) {
		const arc = ARCS[s.shot];
		if (arc === undefined) return;
		const pen = this.#pen;
		const t = Math.min(1, s.t / s.flight);
		const [x, y] = [s.from.x + (s.to.x - s.from.x) * t, s.from.y + (s.to.y - s.from.y) * t];
		const z = s.from.z + (s.to.z - s.from.z) * t + Math.sin(t * Math.PI) * arc;
		const length = Math.max(0.01, Math.hypot(s.to.x - s.from.x, s.to.y - s.from.y));
		const [dx, dy] = [(s.to.x - s.from.x) / length, (s.to.y - s.from.y) / length];
		add(x + y + 0.5, () => {
			if (s.shot === 'stone' || s.shot === 'shell') pen.disc(x, y, 0, 0.18, 'rgba(28,38,58,.25)');
			if (s.shot === 'stone') pen.ball(x, y, z, 0.17, '#9aa1ae');
			if (s.shot === 'shell') pen.ball(x, y, z, 0.2, '#3d4252');
			if (s.shot === 'ball') pen.ball(x, y, z, 0.13, '#3d4252');
			if (s.shot === 'tar') pen.ball(x, y, z, 0.16, '#2a2029');
			if (s.shot === 'pot') pen.drum(x, y, z - 0.1, 0.09, 0.2, '#c66e45', 0.13);
			if (s.shot === 'bullet') pen.line([[x - dx * 0.5, y - dy * 0.5, z], [x, y, z]], '#ffe7a1', 2);
			if (s.shot === 'bolt') {
				pen.line([[x - dx * 0.45, y - dy * 0.45, z], [x, y, z]], '#e2bb84', 3);
				pen.line([[x, y, z], [x + dx * 0.14, y + dy * 0.14, z]], '#8a92a0', 4);
			}
		});
	}

	/** Electricity, from one thing to the next. */
	#wires(sim: Sim) {
		const top = (b: Building) => {
			const c = centerOf(b);
			return b.type === 'dynamo' ? { x: b.x + 2.52, y: b.y + 2.4, z: 1.74 } : { ...c, z: sim.level(b).wires ? 2.1 : artOf(b.type, b.level).tall * 0.62 };
		};
		for (const { spans } of sim.power.nets) for (const [a, b] of spans) {
			if ((!this.camera.sees(a) && !this.camera.sees(b)) || this.#hides(a) || this.#hides(b)) continue;
			const [p, q] = [top(a), top(b)];
			const sag = Math.hypot(p.x - q.x, p.y - q.y) * 0.05;
			const points = [0, 1, 2, 3, 4, 5, 6].map((i): [number, number, number] => {
				const t = i / 6;
				return [p.x + (q.x - p.x) * t, p.y + (q.y - p.y) * t, p.z + (q.z - p.z) * t - Math.sin(t * Math.PI) * sag];
			});
			this.#pen.line(points, 'rgba(30, 32, 42, .8)', 1.3);
		}
	}

	/** What's about to be placed. */
	#ghosts(sim: Sim, { placing }: Overlay) {
		if (!placing) return;
		const { type, level, spots, moving } = placing;
		const ctx = this.#ctx;
		const size = moving ? sizeOf(moving) : sizeAt(type, level);
		const row = new Set(spots.map(({ x, y }) => `${x},${y}`));
		const beside = (x: number, y: number) => (row.has(`${x + 1},${y}`) ? 1 : 0) | (row.has(`${x},${y + 1}`) ? 2 : 0) | (row.has(`${x - 1},${y}`) ? 4 : 0) | (row.has(`${x},${y - 1}`) ? 8 : 0);
		for (const { x, y, ok } of spots) {
			ctx.globalAlpha = ok ? 0.85 : 0.5;
			this.#still(type, level, { stage: 0, links: beside(x, y) | linksOf(sim, type, level, x, y, true), goods: moving?.sells }, x, y, size);
			this.#pen.at(x, y, 0, () => paintMoving(this.#pen, type, level, STILL, size));
		}
		ctx.globalAlpha = 1;
	}

	/** A new tree or boulder on its way up: a bit too big, and then as it should be. */
	#growing(p: Prop, t: number, paint: (pen: Pen) => void) {
		const s = 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2;
		const pen = this.#pen;
		pen.at(p.x + 0.5, p.y + 0.5, 0, () => {
			pen.ctx.scale(s, s);
			pen.at(-0.5, -0.5, 0, () => paint(pen));
		});
	}

	#nest(n: Nest) {
		const { size } = nestDef(n.type);
		const art = NEST_ART[n.type];
		const rank = Math.min(4, rankOf(n));
		this.#sprites.stamp(this.#ctx, `${n.type}/${rank}`, n.x, n.y, size, art.tall, (own) => art.draw(own, rank));
		this.#pen.at(n.x, n.y, 0, () => art.animate(this.#pen, this.#time + n.id));
	}

	#building(sim: Sim, b: Building) {
		const pen = this.#pen;
		const size = sizeOf(b);
		if (b.ruined) return this.#sprites.stamp(this.#ctx, `ruin${size}`, b.x, b.y, size, 1, (own) => drawRuin(own, size));

		const art = artOf(b.type, b.level);
		const { produces, trade, weapon, barrier } = { ...sim.level(b), ...buildingDef(b.type) };
		const holds = produces?.holds ?? trade?.holds;
		const full = holds ? Math.min(1, b.stock / holds) : 0;
		const planned = isPlanned(b);
		const building = b.work > 0 && !!b.begun;
		// One that's getting bigger stays where it was until that's done.
		const at = b.was ?? { x: b.x, y: b.y, size };
		const { under } = b;
		if (under && b.work > 0 && !buildingDef(under.type).flat) this.#still(under.type, under.level, { stage: 0, links: linksOf(sim, under.type, under.level, b.x, b.y, false) }, b.x, b.y, 1);
		if (planned || b.was) pen.at(b.x, b.y, 0, () => drawPlot(pen, size));
		if (planned) this.#ctx.globalAlpha *= 0.32;
		if (building) pen.at(b.x, b.y, 0, () => drawScaffold(pen, size, art.tall, 'back'));

		this.#still(b.type, b.level, { stage: art.stages ? Math.min(4, Math.floor(full * 4.5)) : 0, links: barrier ? linksOf(sim, b.type, b.level, b.x, b.y, planned) : 0, goods: b.sells }, at.x, at.y, at.size);
		if (art.animate) {
			const gun = weapon && sim.gun(b);
			const working = !building && !planned && sim.runs(b) && !sim.lacks(b);
			pen.at(at.x, at.y, 0, () =>
				paintMoving(pen, b.type, b.level, { time: this.#time + b.id, working, angle: gun?.angle ?? 0, sinceShot: gun?.sinceShot ?? 9, full, cage: sim.base.cageAt(sim, b), lit: sim.dark && shines(sim, b) }, at.size));
		}
		if (building) pen.at(b.x, b.y, 0, () => drawScaffold(pen, size, art.tall, 'front'));
	}

	#still(type: BuildingId, level: number, look: Parameters<typeof paintStill>[3], x: number, y: number, size: number) {
		this.#sprites.stamp(this.#ctx, `${type}${level}/${size}/${look.stage}/${look.links}/${look.goods}`, x, y, size, artOf(type, level).tall, (pen) => paintStill(pen, type, level, look, size));
	}
}
