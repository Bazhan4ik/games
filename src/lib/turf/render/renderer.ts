import { buildingDef, levelDef, sizeAt, type BuildingId } from '../buildings.ts';
import { FLYING } from '../combat.ts';
import { PLOT, RIPE } from '../config.ts';
import { duration } from '../describe.ts';
import { centerOf, isPlanned, sizeOf } from '../grid.ts';
import { middleOfSeam, owns, plotOf, seamSize } from '../land.ts';
import { middleOfNest, nestDef, nestHp, rankOf } from '../nests.ts';
import type { IconId } from '../icons.ts';
import { clockOf, IDLE_ANGLE, type Sim } from '../sim.ts';
import { isBuilding, isNest, isProp, isSeam, type Building, type Job, type Nest, type Prop, type SimEvent, type Thing, type Vec } from '../types.ts';
import { unitDef } from '../units.ts';
import { canReach, forSale, priceOf } from '../worlds/index.ts';
import { artOf, type Look } from './buildings.ts';
import { Camera } from './camera.ts';
import { drawIcon, Effects } from './effects.ts';
import { Ground, groundOf, isPlotVisible } from './ground.ts';
import { circle, HALF_H, HALF_W, LIFT, Pen, project, unproject } from './iso.ts';
import { NEST_ART } from './nests.ts';
import { drawPlot, drawRuin, drawScaffold } from './parts.ts';
import { propDef } from '../props.ts';
import { drawProp, drawSeam, PROP_TALL } from './props.ts';
import { barWidth, drawUnit, drawVillager, headroom } from './units.ts';
import { Villagers, type Tool } from './villagers.ts';

/** What the player is pointing at or about to place; drawn on top of the map. */
export interface Overlay {
	selected: Thing | null;
	placing: { type: BuildingId; level: number; x: number; y: number; ok: boolean; moving: Building | null } | null;
	/** Choosing which buildings give up their crew for this one. */
	calling: { to: Building; from: Building[] } | null;
}

interface Sprite {
	canvas: HTMLCanvasElement;
	/** Offset of the picture from the projected top corner. */
	x: number;
	y: number;
	width: number;
	height: number;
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

/** A bubble or sign over the map, in projected pixels around its middle. */
interface Sign {
	thing: Thing;
	about: Hit['sign'];
	x: number;
	y: number;
	width: number;
	height: number;
}

/** What was clicked, and whether that was a sign over it that something can be done about: there's something to collect, or nobody works there. */
export interface Hit {
	thing: Thing | null;
	sign: 'ripe' | 'crew' | null;
}

/** Seconds it takes a new tree or boulder to come up. */
const SPRINGS = 0.9;
/** Clicks this many pixels off still count, when they hit nothing else. */
const NEAR = 8;
const AROUND = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => ({ x: Math.cos((i * Math.PI) / 4) * NEAR, y: Math.sin((i * Math.PI) / 4) * NEAR }));

export class Renderer {
	camera = new Camera();
	effects = new Effects();
	villagers = new Villagers();
	#canvas: HTMLCanvasElement;
	#ctx: CanvasRenderingContext2D;
	#pen: Pen;
	#ground = new Ground();
	/** Everything clickable in the last frame, back to front. */
	#pictures: Picture[] = [];
	#clickable: Sign[] = [];
	/** One pixel to draw on, to see what's under a click. */
	#probe = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
	/** The world that's on the map. */
	#sim: Sim | null = null;
	/** Where the camera was in the others. */
	#places = new WeakMap<Sim, Vec>();
	#sprites = new Map<string, Sprite>();
	/** Pixels per zoom-1 pixel the sprites are kept at. */
	#spriteScale = 0;
	#ratio = 1;
	#time = 0;

	constructor(canvas: HTMLCanvasElement) {
		this.#canvas = canvas;
		this.#ctx = canvas.getContext('2d', { alpha: false })!;
		this.#pen = new Pen(this.#ctx);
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
		const size = 'level' in thing ? sizeOf(thing) : 1;
		const colors = { axe: ['#ecd09a', '#a8733f', '#5a9e48'], pick: ['#c3c9d2', '#8d95a3'], hammer: ['#ecd09a', '#d9b98c'], hoe: ['#7d5b3d', '#5f4129'] }[tool];
		this.effects.chip(thing.x + size * 0.6, thing.y + size * 0.85, 0.35, colors);
		if (!('level' in thing)) this.#struck.set(thing.id, this.#time);
	}

	/** When each new tree or boulder came up. */
	#sprung = new Map<number, number>();

	play(event: SimEvent) {
		if (event.type === 'sprouted') this.#sprung.set(event.prop.id, this.#time);
		if (this.#sim) this.effects.play(event, groundOf(this.#sim).dust);
	}

	/** As far as the camera can go: your land and the plots around it. */
	#frame(sim: Sim) {
		const { grid } = sim;
		this.camera.bounds = { x1: grid.x0 - PLOT, y1: grid.y0 - PLOT, x2: grid.x0 + grid.width + PLOT, y2: grid.y0 + grid.height + PLOT };
		if (sim === this.#sim) return;
		if (this.#sim) this.#places.set(this.#sim, this.camera.center);
		this.#sim = sim;
		this.effects.clear();
		this.villagers.clear();
		const before = this.#places.get(sim);
		if (before) this.camera.center = before;
		else {
			const { x, y } = centerOf(sim.heart);
			this.camera.lookAt(x, y);
		}
	}

	draw(sim: Sim, overlay: Overlay, dt: number) {
		this.#frame(sim);
		this.#time += dt;
		this.effects.step(dt);
		this.villagers.step(sim, dt);

		const { camera } = this;
		const ctx = this.#ctx;
		const scale = camera.zoom * this.#ratio;
		// Sprites are redrawn at steps of zoom, so they stay sharp without being redrawn all the time.
		const step = 1.3 ** Math.ceil(Math.log(scale) / Math.log(1.3));
		if (step !== this.#spriteScale) {
			this.#spriteScale = step;
			this.#sprites.clear();
		}

		const shake = this.effects.shake;
		const offset = { x: (Math.random() - 0.5) * shake, y: (Math.random() - 0.5) * shake };

		ctx.setTransform(1, 0, 0, 1, 0, 0);
		ctx.fillStyle = groundOf(sim).color;
		ctx.fillRect(0, 0, this.#canvas.width, this.#canvas.height);
		ctx.setTransform(scale, 0, 0, scale, (camera.width / 2 - camera.center.x * camera.zoom + offset.x) * this.#ratio, (camera.height / 2 - camera.center.y * camera.zoom + offset.y) * this.#ratio);
		this.#ground.draw(ctx, sim, camera, this.#ratio);
		this.#lying(sim, overlay);

		this.#underlay(sim, overlay);
		this.#things(sim, overlay);
		this.effects.draw(ctx, false);
		this.#signs(sim, overlay);
		this.effects.draw(ctx, true);
	}

	/**
	 * What a click at a point on screen is meant for: the sign or picture that can be seen there. On the bare
	 * ground it's whatever stands on that tile, or else something very close by, or a plot that could be opened.
	 */
	pick(sim: Sim, sx: number, sy: number): Hit {
		const at = this.camera.toWorld(sx, sy);
		const sign = this.#clickable.findLast((s) => Math.abs(at.x - s.x) <= s.width / 2 && Math.abs(at.y - s.y) <= s.height / 2);
		if (sign) return { thing: sign.thing, sign: sign.about };

		const { x, y } = unproject(at.x, at.y);
		let thing = this.#seen(at.x, at.y) ?? sim.grid.building(x, y) ?? sim.grid.prop(x, y) ?? sim.grid.nest(x, y) ?? sim.grid.seam(x, y) ?? null;
		for (const d of AROUND) thing ??= this.#seen(at.x + d.x / this.camera.zoom, at.y + d.y / this.camera.zoom);
		if (!thing) {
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

	/** What lies flat on the ground: seams that nobody has built on yet, and paths. */
	#lying(sim: Sim, { placing }: Overlay) {
		for (const s of sim.grid.seams) {
			const covered = sim.grid.building(s.x, s.y);
			if ((covered && !covered.ruined && !isPlanned(covered)) || !this.#visible(middleOfSeam(s))) continue;
			this.#sprite(`seam${s.seam}`, s.x, s.y, seamSize(s), 1, (own) => drawSeam(own, s.seam));
		}
		for (const b of sim.state.buildings) {
			if (!buildingDef(b.type).flat || b.ruined || !this.#visible(b)) continue;
			// Fades in as it's being laid.
			this.#ctx.globalAlpha = placing?.moving === b ? 0.35 : isPlanned(b) ? 0.4 : b.work ? 0.7 : 1;
			this.#still(b.type, b.level, { stage: 0, links: this.#links(sim, b) }, b.x, b.y, 1);
			this.#ctx.globalAlpha = 1;
		}
	}

	/** Which neighbours it's joined to: pieces of a fence that stand, or of a path. */
	#links(sim: Sim, b: Building) {
		const link = (dx: number, dy: number) => {
			const other = sim.grid.building(b.x + dx, b.y + dy);
			return other?.type === b.type && !other.ruined && (!isPlanned(other) || isPlanned(b));
		};
		const links = (link(1, 0) ? 1 : 0) | (link(0, 1) ? 2 : 0) | (link(-1, 0) ? 4 : 0) | (link(0, -1) ? 8 : 0);
		if (!buildingDef(b.type).flat) return links;
		const corner = (dx: number, dy: number) => link(dx, dy) && !link(dx, 0) && !link(0, dy);
		return links | (corner(1, 1) ? 16 : 0) | (corner(-1, 1) ? 32 : 0) | (corner(-1, -1) ? 64 : 0) | (corner(1, -1) ? 128 : 0);
	}

	/** On the grass, under everything: ranges, the outline of what's selected or being placed. */
	#underlay(sim: Sim, { selected, placing, calling }: Overlay) {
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
		const reach = (type: BuildingId, level: number, x: number, y: number, size: number) => {
			const at = { x: x + size / 2, y: y + size / 2 };
			const { weapon, boost } = levelDef(type, level)!;
			if (boost) ring(at, boost.radius, '#f3c94c', [6, 5]);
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
			const size = placing.moving ? sizeOf(placing.moving) : sizeAt(placing.type, placing.level);
			reach(placing.type, placing.level, placing.x, placing.y, size);
			// Where a mine can go.
			if (buildingDef(placing.type).on) for (const s of sim.freeSeams(placing.type)) ring(middleOfSeam(s), seamSize(s) / 2 + 0.25, '#ffffff', [6, 5]);
			pen.flat(placing.x, placing.y, size, size, placing.ok ? 'rgba(255, 255, 255, .55)' : 'rgba(217, 60, 50, .6)');
		} else if (selected) {
			if (isBuilding(selected) && !selected.ruined) {
				reach(selected.type, selected.level, selected.x, selected.y, sizeOf(selected));
				this.#route(sim, selected);
			}
			const plot = !isBuilding(selected) && !isNest(selected) && !isProp(selected) && !isSeam(selected);
			const size = isBuilding(selected) ? sizeOf(selected) : isNest(selected) ? nestDef(selected.type).size : plot ? PLOT : isSeam(selected) ? seamSize(selected) : 1;
			const [x, y] = plot ? [selected.x * PLOT, selected.y * PLOT] : [selected.x, selected.y];
			if (plot) pen.flat(x, y, size, size, 'rgba(255, 255, 255, .16)');
			outline(x, y, size, '#ffffff', plot ? 4 : 3);
		}
	}

	/** The way its carriers take to storage. */
	#route(sim: Sim, b: Building) {
		const depot = sim.level(b).haul && sim.depotOf(b);
		if (!depot) return;
		const ctx = this.#ctx;
		ctx.setLineDash([2, 9]);
		this.#pen.line(sim.route(b, depot).points.map(({ x, y }): [number, number, number] => [x, y, 0]), '#ffffff', 4);
		ctx.setLineDash([]);
	}

	/** Buildings, props, units and shots, back to front. */
	#things(sim: Sim, { placing }: Overlay) {
		const ctx = this.#ctx;
		const pen = this.#pen;
		const time = this.#time;
		const list: { depth: number; draw: () => void; picture?: Picture }[] = [];
		const add = (depth: number, draw: () => void) => list.push({ depth, draw });
		const addThing = (depth: number, thing: Building | Nest | Prop, size: number, tall: number, solid: number, draw: () => void) =>
			list.push({ depth, draw, picture: { thing, x: thing.x, y: thing.y, size, tall, solid, draw } });

		for (const b of sim.state.buildings) {
			const c = centerOf(b);
			if (buildingDef(b.type).flat || !this.#visible(c)) continue;
			// One that's only planned is see-through.
			addThing(c.x + c.y, b, sizeOf(b), artOf(b.type, b.level).tall, isPlanned(b) ? 60 : 128, () => {
				if (placing?.moving === b) this.#ctx.globalAlpha = 0.35;
				this.#building(sim, b);
				this.#ctx.globalAlpha = 1;
			});
		}
		for (const n of sim.state.nests) {
			const c = middleOfNest(n);
			if (this.#visible(c)) addThing(c.x + c.y, n, nestDef(n.type).size, NEST_ART[n.type].tall, 128, () => this.#nest(n));
		}
		for (const p of sim.state.props) {
			if (this.#visible({ x: p.x, y: p.y })) addThing(p.x + p.y + 1, p, 1, PROP_TALL, 128, () => {
				const since = time - (this.#struck.get(p.id) ?? -9);
				const shudder = since < 0.4 ? Math.sin(since * 45) * 0.03 * (1 - since / 0.4) : 0;
				const grown = (time - (this.#sprung.get(p.id) ?? -9)) / SPRINGS;
				if (grown < 1) return this.#growing(p, grown);
				this.#sprite(`${p.type}${p.variant}${p.was ?? ''}`, p.x + shudder, p.y - shudder, 1, PROP_TALL, (own) => drawProp(own, p));
			});
		}
		for (const u of sim.units) {
			if (!this.#visible(u)) continue;
			const air = unitDef(u.type).moves === 'air';
			add(u.x + u.y + (air ? 2 : 0), () => {
				if (air) pen.disc(u.x, u.y, 0, 0.25, 'rgba(28,38,58,.2)');
				pen.at(u.x, u.y, air ? FLYING - 0.35 + Math.sin(time * 2 + u.id) * 0.08 : 0, () =>
					drawUnit(ctx, u.type, { time: time + u.id, moving: u.moving && !air, face: u.face, sinceHit: u.sinceHit, loaded: u.leaving, under: u.under }));
			});
		}
		for (const v of this.villagers.all) add(v.x + v.y, () => pen.at(v.x, v.y, 0, () => drawVillager(ctx, v.seed, time, v.moving, v.face, v.tool, v.swing, v.barrow)));
		for (const s of sim.shots) {
			const t = Math.min(1, s.t / s.flight);
			const [x, y] = [s.from.x + (s.to.x - s.from.x) * t, s.from.y + (s.to.y - s.from.y) * t];
			const arc = { stone: 2.8, ball: 0.25, bolt: 0.15, pot: 0 }[s.shot];
			const z = s.from.z + (s.to.z - s.from.z) * t + Math.sin(t * Math.PI) * arc;
			add(x + y + 0.5, () => {
				if (s.shot === 'ball') pen.ball(x, y, z, 0.13, '#3d4252');
				else if (s.shot === 'pot') pen.drum(x, y, z - 0.1, 0.09, 0.2, '#c66e45', 0.13);
				else if (s.shot === 'stone') {
					pen.disc(x, y, 0, 0.18, 'rgba(28,38,58,.25)');
					pen.ball(x, y, z, 0.17, '#9aa1ae');
				} else {
					const length = Math.max(0.01, Math.hypot(s.to.x - s.from.x, s.to.y - s.from.y));
					const [dx, dy] = [(s.to.x - s.from.x) / length, (s.to.y - s.from.y) / length];
					pen.line([[x - dx * 0.45, y - dy * 0.45, z], [x, y, z]], '#e2bb84', 3);
					pen.line([[x, y, z], [x + dx * 0.14, y + dy * 0.14, z]], '#8a92a0', 4);
				}
			});
		}

		list.sort((a, b) => a.depth - b.depth);
		for (const { draw } of list) draw();
		this.#pictures = list.flatMap((l) => l.picture ?? []);

		if (placing) {
			ctx.globalAlpha = placing.ok ? 0.85 : 0.5;
			const { type, level, x, y, moving } = placing;
			const size = moving ? sizeOf(moving) : sizeAt(type, level);
			this.#still(type, level, { stage: 0, links: 0, goods: moving?.sells }, x, y, size);
			const { dx, dy } = standsAt(type, level, size);
			pen.at(x + dx, y + dy, 0, () => artOf(type, level).animate?.(pen, { time: 0, working: false, angle: IDLE_ANGLE, sinceShot: 9, full: 0, cage: 0 }));
			ctx.globalAlpha = 1;
		}
	}

	/** A new tree or boulder on its way up: a bit too big, and then as it should be. */
	#growing(p: Prop, t: number) {
		const s = 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2;
		const pen = this.#pen;
		pen.at(p.x + 0.5, p.y + 0.5, 0, () => {
			pen.ctx.scale(s, s);
			pen.at(-0.5, -0.5, 0, () => drawProp(pen, p));
		});
	}

	#nest(n: Nest) {
		const { size } = nestDef(n.type);
		const art = NEST_ART[n.type];
		const rank = Math.min(4, rankOf(n));
		this.#sprite(`${n.type}/${rank}`, n.x, n.y, size, art.tall, (own) => art.draw(own, rank));
		this.#pen.at(n.x, n.y, 0, () => art.animate(this.#pen, this.#time + n.id));
	}

	#building(sim: Sim, b: Building) {
		const pen = this.#pen;
		const size = sizeOf(b);
		if (b.ruined) return this.#sprite(`ruin${size}`, b.x, b.y, size, 1, (own) => drawRuin(own, size));

		const art = artOf(b.type, b.level);
		const { produces, weapon } = sim.level(b);
		const full = produces ? b.stock / produces.holds : 0;
		const planned = isPlanned(b);
		const building = b.work > 0 && !!b.begun;
		// One that's getting bigger stays where it was until that's done.
		const at = b.was ?? { x: b.x, y: b.y, size };
		if (planned || b.was) pen.at(b.x, b.y, 0, () => drawPlot(pen, size));
		if (planned) this.#ctx.globalAlpha *= 0.32;
		if (building) pen.at(b.x, b.y, 0, () => drawScaffold(pen, size, art.tall, 'back'));

		this.#still(b.type, b.level, {
			stage: art.stages ? Math.min(4, Math.floor(full * 4.5)) : 0,
			links: buildingDef(b.type).barrier ? this.#links(sim, b) : 0,
			goods: b.sells
		}, at.x, at.y, at.size);
		if (art.animate) {
			const gun = weapon && sim.gun(b);
			const { dx, dy } = standsAt(b.type, b.level, at.size);
			pen.at(at.x + dx, at.y + dy, 0, () =>
				art.animate!(pen, { time: this.#time + b.id, working: !building && !planned && sim.staffed(b) && !sim.isEmpty(b), angle: gun?.angle ?? 0, sinceShot: gun?.sinceShot ?? 9, full, cage: sim.base.cageAt(sim, b) }));
		}
		if (building) pen.at(b.x, b.y, 0, () => drawScaffold(pen, size, art.tall, 'front'));
	}

	#still(type: BuildingId, level: number, look: Look, x: number, y: number, size: number) {
		this.#sprite(`${type}${level}/${size}/${look.stage}/${look.links}/${look.goods}`, x, y, size, artOf(type, level).tall, (pen) => paintStill(pen, type, level, look, size));
	}

	/** Draws a picture once, keeps it, and stamps it from then on. */
	#sprite(key: string, x: number, y: number, size: number, tall: number, paint: (pen: Pen) => void) {
		let sprite = this.#sprites.get(key);
		if (!sprite) {
			sprite = renderSprite(size, tall, this.#spriteScale, paint);
			this.#sprites.set(key, sprite);
		}
		const p = project(x, y);
		this.#ctx.drawImage(sprite.canvas, p.x + sprite.x, p.y + sprite.y, sprite.width, sprite.height);
	}

	#visible({ x, y }: Vec) {
		const p = this.camera.toScreen(x, y);
		const margin = 160 * this.camera.zoom;
		return p.x > -margin && p.y > -margin && p.x < this.camera.width + margin && p.y < this.camera.height + margin * 1.5;
	}

	/** Health bars, bubbles, prices and progress: over everything, so they can be read. */
	#signs(sim: Sim, { selected, calling }: Overlay) {
		const ctx = this.#ctx;
		this.#clickable = [];
		const bar = (x: number, y: number, width: number, share: number, color: string) => {
			ctx.fillStyle = 'rgba(26, 26, 27, .7)';
			ctx.fillRect(x - width / 2 - 1.5, y - 1.5, width + 3, 7);
			ctx.fillStyle = color;
			ctx.fillRect(x - width / 2, y, width * Math.max(0, share), 4);
		};
		for (const b of sim.state.buildings) {
			const c = centerOf(b);
			if (b.ruined || !this.#visible(c)) continue;
			const { hp, produces, trade, haul } = sim.level(b);
			const top = project(c.x, c.y, artOf(b.type, b.level).tall * 0.82);
			if (b.hp < hp && !b.begun && !b.work && hp > 1) bar(top.x, top.y - 6, 26 + sizeOf(b) * 8, b.hp / hp, b.hp < hp * 0.35 ? '#e5604d' : '#7ccf6a');
			const y = top.y - 12 + Math.sin(this.#time * 2.4 + b.id) * 2;
			if (calling) {
				// Only who could come over.
				if (b === calling.to) this.#bubble(b, top.x, y, 'workers', '#ffd9d2', true);
				else if (sim.canSpare(b)) this.#bubble(b, top.x, y, 'workers', calling.from.includes(b) ? '#bfe3b4' : '#ffffff');
				continue;
			}
			if (!sim.works(b) || b.work || b === selected) continue;
			// Every single coin is worth a tap; a third of a harvest is, too.
			const ripe = trade ? b.stock >= 1 : produces && !haul && b.stock >= Math.max(1, produces.holds * RIPE);
			const empty = !sim.staffed(b);
			if (ripe) this.#bubble(b, top.x, y, trade ? 'coins' : produces!.resource, b.stock >= (trade ?? produces!).holds ? '#ffe9a8' : '#ffffff', false, empty ? -1 : 0);
			if (empty) this.#bubble(b, top.x, y, 'workers', '#ffd9d2', true, ripe ? 1 : 0);
			if (ripe || empty) continue;
			if (trade && !b.sells) this.#bubble(b, top.x, y, null, '#ffffff');
			else if (haul) {
				// What it's waiting for: something to use, or room to put what it makes.
				const missing = sim.lacks(b) ?? (sim.isStuck(b) ? 'room' : null);
				if (missing) this.#bubble(b, top.x, y, missing, '#ffd9d2', true);
			}
		}
		for (const n of sim.state.nests) {
			const c = middleOfNest(n);
			if (n.hp > nestHp(n) - 1 || !this.#visible(c)) continue;
			const top = project(c.x, c.y, NEST_ART[n.type].tall * 0.9);
			bar(top.x, top.y - 6, 64, n.hp / nestHp(n), '#e5604d');
		}
		this.#prices(sim, selected);
		for (const job of sim.labour.jobs) this.#progress(job);
		for (const u of sim.units) {
			if (u.under || u.hp >= u.maxHp || !this.#visible(u)) continue;
			const p = project(u.x, u.y, unitDef(u.type).moves === 'air' ? FLYING - 0.35 : 0);
			bar(p.x, p.y - headroom(u.type), barWidth(u.type), u.hp / u.maxHp, '#e5604d');
		}
	}

	/** What the land next to yours costs, on a sign just past the edge. */
	#prices(sim: Sim, selected: Thing | null) {
		const ctx = this.#ctx;
		for (const { plot, side: d } of forSale(sim.state)) {
			// On the side it was first found from, so it can be seen without looking for it.
			const at = { x: (plot.x + 0.5 - d.x * 0.5) * PLOT + d.x * 1.4, y: (plot.y + 0.5 - d.y * 0.5) * PLOT + d.y * 1.4 };
			if (!this.#visible(at)) continue;
			const price = priceOf(sim.state, plot);
			const enough = sim.stores.coins >= price;
			const chosen = !!selected && !('id' in selected) && !isSeam(selected) && selected.x === plot.x && selected.y === plot.y;
			const p = project(at.x, at.y, 0);
			const s = Math.min(1.7, Math.max(0.85, 0.85 / this.camera.zoom));
			const text = `${price}`;
			ctx.save();
			ctx.translate(p.x, p.y);
			ctx.scale(s, s);
			ctx.font = '700 15px "Helvetica Neue", Arial, sans-serif';
			const width = ctx.measureText(text).width + 38;
			this.#clickable.push({ thing: plot, about: null, x: p.x, y: p.y - 22 * s, width: width * s, height: 44 * s });
			ctx.fillStyle = '#6b4a30';
			ctx.fillRect(-2.5, -18, 5, 20);
			ctx.beginPath();
			ctx.roundRect(-width / 2, -44, width, 28, 5);
			ctx.fillStyle = chosen ? '#ffffff' : enough ? '#fff3cf' : '#e6d9bd';
			ctx.fill();
			ctx.strokeStyle = '#6b4a30';
			ctx.lineWidth = 2.5;
			ctx.stroke();
			drawIcon(ctx, 'coins', -width / 2 + 16, -30, 18);
			ctx.fillStyle = enough ? '#1a1a1b' : '#7d6a52';
			ctx.textAlign = 'left';
			ctx.textBaseline = 'middle';
			ctx.fillText(text, -width / 2 + 28, -29.5);
			ctx.restore();
		}
	}

	/** How far along a job is, or an hourglass while it waits for workers. */
	#progress(job: Job) {
		const { thing, hands } = job;
		const building = 'level' in thing;
		const c = building ? centerOf(thing) : { x: thing.x + 0.5, y: thing.y + 0.5 };
		if (!this.#visible(c)) return;
		const tall = !building ? 1.75 : thing.ruined || isPlanned(thing) ? 0.5 : artOf(thing.type, thing.level).tall * 0.82;
		const at = project(c.x, c.y, tall);
		const minor = building && !!buildingDef(thing.type).repeat;
		// A row of planned fences or path doesn't need a sign on every post.
		if (!hands && minor) return;

		const ctx = this.#ctx;
		const s = Math.min(1.6, Math.max(0.85, 0.9 / this.camera.zoom)) * (minor ? 0.6 : 1);
		// One that was sped up has a mark next to the time.
		const fast = !minor && 'rush' in thing;
		const half = fast ? 31 : 24;
		ctx.save();
		ctx.translate(at.x, at.y - 10);
		ctx.scale(s, s);
		this.#clickable.push({ thing, about: null, x: at.x, y: at.y - 10 - (minor ? 0 : 7) * s, width: (hands ? half * 2 + 2 : 22) * s, height: (hands && minor ? 10 : 23) * s });
		if (hands) {
			const span = building ? (thing.span ?? thing.work) : propDef(thing.type).seconds;
			const share = 1 - (thing.work ?? 0) / Math.max(1, span);
			ctx.fillStyle = 'rgba(26, 26, 27, .78)';
			ctx.beginPath();
			ctx.roundRect(-half, minor ? -4 : -17, half * 2, minor ? 8 : 21, 4);
			ctx.fill();
			ctx.fillStyle = '#6b6f73';
			ctx.fillRect(4 - half, -2.5, (half - 4) * 2, 4);
			ctx.fillStyle = '#f4bf3a';
			ctx.fillRect(4 - half, -2.5, (half - 4) * 2 * share, 4);
			if (!minor) {
				ctx.fillStyle = '#ffffff';
				ctx.font = '700 10px "Helvetica Neue", Arial, sans-serif';
				ctx.textAlign = 'center';
				ctx.textBaseline = 'middle';
				ctx.fillText(duration(clockOf(job)), fast ? -6 : 0, -9);
				ctx.fillStyle = '#f4bf3a';
				for (const x of fast ? [15, 20.5] : []) {
					ctx.beginPath();
					ctx.moveTo(x, -13);
					ctx.lineTo(x + 5.5, -9.5);
					ctx.lineTo(x, -6);
					ctx.fill();
				}
			}
		} else {
			ctx.beginPath();
			ctx.arc(0, -8, 10, 0, Math.PI * 2);
			ctx.fillStyle = 'rgba(26, 26, 27, .78)';
			ctx.fill();
			ctx.fillStyle = '#ffffff';
			for (const flip of [1, -1]) {
				ctx.beginPath();
				ctx.moveTo(-4.5, -8 - 6 * flip);
				ctx.lineTo(4.5, -8 - 6 * flip);
				ctx.lineTo(0, -8);
				ctx.fill();
			}
		}
		ctx.restore();
	}

	/** Null asks a question: there's something to choose here. `none` strikes the icon through: that's what's missing. `side` makes room for a second one next to it. */
	#bubble(b: Building, x: number, y: number, icon: IconId | null, color: string, none = false, side: -1 | 0 | 1 = 0) {
		const ctx = this.#ctx;
		// Same size on screen however far out the camera is.
		const s = Math.min(1.5, Math.max(0.8, 0.85 / this.camera.zoom));
		x += side * 17 * s;
		this.#clickable.push({ thing: b, about: icon === 'workers' ? 'crew' : icon && !none ? 'ripe' : null, x, y: y - 11 * s, width: (side ? 34 : 38) * s, height: 42 * s });
		ctx.save();
		ctx.translate(x, y);
		ctx.scale(s, s);
		ctx.beginPath();
		ctx.arc(0, -14, 14, Math.PI * 0.62, Math.PI * 0.38);
		ctx.lineTo(0, 6);
		ctx.closePath();
		ctx.fillStyle = 'rgba(26, 26, 27, .22)';
		ctx.translate(0, 1.5);
		ctx.fill();
		ctx.translate(0, -1.5);
		ctx.fillStyle = color;
		ctx.fill();
		if (icon) drawIcon(ctx, icon, 0, -14, 18);
		else {
			ctx.fillStyle = '#1a1a1b';
			ctx.font = '700 18px Georgia, serif';
			ctx.textAlign = 'center';
			ctx.textBaseline = 'middle';
			ctx.fillText('?', 0, -13);
		}
		if (none) {
			ctx.beginPath();
			ctx.moveTo(-8, -6);
			ctx.lineTo(8, -22);
			ctx.strokeStyle = '#c0392f';
			ctx.lineWidth = 3;
			ctx.lineCap = 'round';
			ctx.stroke();
		}
		ctx.restore();
	}
}

/** Where in the tiles a building takes up its picture goes: there may be a yard around it. */
function standsAt(type: BuildingId, level: number, size: number) {
	const { yard } = artOf(type, level);
	return yard && size > buildingDef(type).size ? { dx: yard.x, dy: yard.y, yard } : { dx: 0, dy: 0 };
}

function paintStill(pen: Pen, type: BuildingId, level: number, look: Look, size: number) {
	const { dx, dy, yard } = standsAt(type, level, size);
	yard?.back(pen);
	pen.at(dx, dy, 0, () => artOf(type, level).draw(pen, look));
	yard?.front?.(pen);
}

function renderSprite(size: number, tall: number, scale: number, paint: (pen: Pen) => void): Sprite {
	const side = 40;
	const width = size * HALF_W * 2 + side * 2;
	const height = size * HALF_H * 2 + tall * LIFT + side;
	const x = -size * HALF_W - side;
	const y = -tall * LIFT - side / 2;
	const canvas = document.createElement('canvas');
	canvas.width = Math.ceil(width * scale);
	canvas.height = Math.ceil(height * scale);
	const ctx = canvas.getContext('2d')!;
	ctx.scale(scale, scale);
	ctx.translate(-x, -y);
	paint(new Pen(ctx));
	return { canvas, x, y, width, height };
}

/** Draws one building to fill a small canvas, for the catalogue. */
export function drawThumbnail(canvas: HTMLCanvasElement, type: BuildingId, level: number, size: number) {
	const ratio = Math.min(3, window.devicePixelRatio || 1);
	canvas.width = canvas.height = Math.round(size * ratio);
	const art = artOf(type, level);
	const tiles = sizeAt(type, level);
	const width = tiles * HALF_W * 2;
	const height = tiles * HALF_H * 2 + art.tall * LIFT * 0.85;
	const fit = Math.min((size * 0.94) / width, (size * 0.94) / height, 1.25);
	const ctx = canvas.getContext('2d')!;
	ctx.scale(ratio, ratio);
	ctx.translate(size / 2, size / 2 + (height / 2 - tiles * HALF_H * 2) * fit);
	ctx.scale(fit, fit);
	const pen = new Pen(ctx);
	paintStill(pen, type, level, { stage: 4, links: buildingDef(type).repeat ? 5 : 0, goods: 'food' }, tiles);
	const { dx, dy } = standsAt(type, level, tiles);
	pen.at(dx, dy, 0, () => art.animate?.(pen, { time: 1, working: true, angle: IDLE_ANGLE, sinceShot: 9, full: 0, cage: 0 }));
}
