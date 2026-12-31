import { buildingDef, inRows } from '../buildings.ts';
import { FLYING } from '../combat.ts';
import { PLOT } from '../config.ts';
import { duration } from '../describe.ts';
import { centerOf, isPlanned, sizeOf } from '../grid.ts';
import type { IconId } from '../icons.ts';
import { canSpare, clockOf } from '../labour.ts';
import { middleOfNest, nestHp } from '../nests.ts';
import { propDef } from '../props.ts';
import type { Sim } from '../sim.ts';
import { isBuilding, isNest, isProp, isSeam, type Building, type Job, type Thing, type Trouble, type Vec } from '../types.ts';
import { unitDef } from '../units.ts';
import { forSale, priceOf } from '../worlds/index.ts';
import { artOf } from './art/index.ts';
import type { Camera } from './camera.ts';
import { drawIcon } from './effects.ts';
import { project } from './iso.ts';
import { NEST_ART } from './nests.ts';
import type { Overlay } from './renderer.ts';
import { barWidth, headroom } from './units.ts';

/** What was clicked, and whether that was a sign that something can be done about right away: nobody works there. */
export interface Hit {
	thing: Thing | null;
	sign: 'crew' | null;
}

/** A bubble or sign over the map, in projected pixels around its middle. */
interface Sign extends Hit {
	thing: Thing;
	x: number;
	y: number;
	width: number;
	height: number;
}

const TROUBLE: Record<Exclude<Trouble['is'], 'lacks'>, IconId | null> = { crew: 'workers', dark: 'dark', power: 'power', way: 'way', full: 'room', unsold: null };
const FONT = '"Helvetica Neue", Arial, sans-serif';
/** Pixels from the side of the screen to an arrow that points at somebody further on. */
const RIM = 30;

/** Health bars, bubbles, prices and progress: over everything on the map, so they can be read. */
export class Signs {
	/** Everything that can be clicked, as it was last drawn. */
	#clickable: Sign[] = [];
	#ctx: CanvasRenderingContext2D;
	#camera: Camera;

	constructor(ctx: CanvasRenderingContext2D, camera: Camera) {
		this.#ctx = ctx;
		this.#camera = camera;
	}

	/** The one at a point, in projected pixels. */
	at = (x: number, y: number) => this.#clickable.findLast((s) => Math.abs(x - s.x) <= s.width / 2 && Math.abs(y - s.y) <= s.height / 2);

	draw(sim: Sim, { selected, calling, placing, rowsOnly }: Overlay, time: number) {
		this.#clickable = [];
		const seen = (at: Vec) => this.#camera.sees(at);
		for (const b of sim.state.buildings) {
			const c = centerOf(b);
			if (b.ruined || (rowsOnly && !inRows(b.type)) || !seen(c)) continue;
			const { hp } = sim.level(b);
			const top = project(c.x, c.y, artOf(b.type, b.level).tall * 0.82);
			if (b.hp < hp && !b.begun && !b.work && hp > 1) this.#bar(top.x, top.y - 6, 26 + sizeOf(b) * 8, b.hp / hp, b.hp < hp * 0.35 ? '#e5604d' : '#7ccf6a');
			const y = top.y - 12 + Math.sin(time * 2.4 + b.id) * 2;
			if (calling) {
				// Only who could come over.
				if (b === calling.to) this.#bubble(b, top.x, y, 'workers', '#ffd9d2', true);
				else if (canSpare(sim, b)) this.#bubble(b, top.x, y, 'workers', calling.from.includes(b) ? '#bfe3b4' : '#ffffff');
				continue;
			}
			if (b.work || b === selected || placing || inRows(b.type)) continue;
			const trouble = sim.trouble(b);
			if (!trouble) continue;
			if (trouble.is === 'dark') this.#moon(b, top.x, y);
			else if (trouble.is === 'unsold') this.#bubble(b, top.x, y, null, '#ffffff');
			else this.#bubble(b, top.x, y, trouble.is === 'lacks' ? trouble.what : TROUBLE[trouble.is], '#ffd9d2', true);
		}
		for (const n of rowsOnly ? [] : sim.state.nests) {
			const c = middleOfNest(n);
			if (n.hp > nestHp(n) - 1 || !seen(c)) continue;
			const top = project(c.x, c.y, NEST_ART[n.type].tall * 0.9);
			this.#bar(top.x, top.y - 6, 64, n.hp / nestHp(n), '#e5604d');
		}
		if (!rowsOnly) this.#prices(sim, selected);
		for (const job of sim.labour.jobs) if (!rowsOnly || ('level' in job.thing && inRows(job.thing.type))) this.#progress(job);
		for (const u of sim.units) {
			if (u.under || u.hp >= u.maxHp || !seen(u)) continue;
			const p = project(u.x, u.y, unitDef(u.type).moves === 'air' ? FLYING - 0.35 : 0);
			this.#bar(p.x, p.y - headroom(u.type), barWidth(u.type), u.hp / u.maxHp, '#e5604d');
		}
	}

	/** Arrows at the side of the screen, towards enemies that are somewhere else. In screen pixels. */
	drawArrows(sim: Sim, time: number) {
		const camera = this.#camera;
		const ctx = this.#ctx;
		const [cx, cy] = [camera.width / 2, camera.height / 2];
		const ways = new Map<number, { x: number; y: number }>();
		for (const u of sim.units) {
			if (u.leaving) continue;
			const p = camera.toScreen(u.x, u.y);
			if (p.x > 0 && p.y > 0 && p.x < camera.width && p.y < camera.height) continue;
			// One arrow for everybody in about the same direction.
			const angle = Math.atan2(p.y - cy, p.x - cx);
			const way = Math.round(angle / (Math.PI / 8));
			if (!ways.has(way)) ways.set(way, { x: Math.cos(angle), y: Math.sin(angle) });
		}
		for (const { x, y } of ways.values()) {
			const far = Math.min((cx - RIM) / Math.max(0.001, Math.abs(x)), (cy - RIM) / Math.max(0.001, Math.abs(y)));
			ctx.save();
			ctx.translate(cx + x * far, cy + y * far);
			ctx.rotate(Math.atan2(y, x));
			ctx.translate(Math.sin(time * 5) * 3, 0);
			ctx.beginPath();
			for (const [px, py] of [[13, 0], [-8, -11], [-3, 0], [-8, 11]]) ctx.lineTo(px, py);
			ctx.closePath();
			ctx.fillStyle = '#d9402f';
			ctx.fill();
			ctx.strokeStyle = '#ffffff';
			ctx.lineWidth = 2;
			ctx.lineJoin = 'round';
			ctx.stroke();
			ctx.restore();
		}
	}

	#bar(x: number, y: number, width: number, share: number, color: string) {
		const ctx = this.#ctx;
		ctx.fillStyle = 'rgba(26, 26, 27, .7)';
		ctx.fillRect(x - width / 2 - 1.5, y - 1.5, width + 3, 7);
		ctx.fillStyle = color;
		ctx.fillRect(x - width / 2, y, width * Math.max(0, share), 4);
	}

	/** What the land next to yours costs, on a sign just past the edge. */
	#prices(sim: Sim, selected: Thing | null) {
		const ctx = this.#ctx;
		for (const { plot, side: d } of forSale(sim.state)) {
			// On the side it was first found from, so it can be seen without looking for it.
			const at = { x: (plot.x + 0.5 - d.x * 0.5) * PLOT + d.x * 1.4, y: (plot.y + 0.5 - d.y * 0.5) * PLOT + d.y * 1.4 };
			if (!this.#camera.sees(at)) continue;
			const price = priceOf(sim.state, plot);
			const enough = sim.stores.coins >= price;
			const chosen = !!selected && !isBuilding(selected) && !isNest(selected) && !isProp(selected) && !isSeam(selected) && selected.x === plot.x && selected.y === plot.y;
			const p = project(at.x, at.y, 0);
			const s = Math.min(1.7, Math.max(0.85, 0.85 / this.#camera.zoom));
			const text = price.toLocaleString('en');
			ctx.save();
			ctx.translate(p.x, p.y);
			ctx.scale(s, s);
			ctx.font = `700 15px ${FONT}`;
			const width = ctx.measureText(text).width + 38;
			this.#clickable.push({ thing: plot, sign: null, x: p.x, y: p.y - 22 * s, width: width * s, height: 44 * s });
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
		if (!this.#camera.sees(c)) return;
		const tall = !building ? 1.75 : thing.ruined || isPlanned(thing) ? 0.5 : artOf(thing.type, thing.level).tall * 0.82;
		const at = project(c.x, c.y, tall);
		const minor = building && inRows(thing.type);
		// A row of planned fences or path doesn't need a sign on every post.
		if (!hands && minor) return;

		const ctx = this.#ctx;
		const s = Math.min(1.6, Math.max(0.85, 0.9 / this.#camera.zoom)) * (minor ? 0.6 : 1);
		// One that was sped up has a mark next to the time.
		const fast = !minor && 'rush' in thing;
		const half = fast ? 31 : 24;
		ctx.save();
		ctx.translate(at.x, at.y - 10);
		ctx.scale(s, s);
		this.#clickable.push({ thing, sign: null, x: at.x, y: at.y - 10 - (minor ? 0 : 7) * s, width: (hands ? half * 2 + 2 : 22) * s, height: (hands && minor ? 10 : 23) * s });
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
				ctx.font = `700 10px ${FONT}`;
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

	/** Everybody has gone home, because there's no light. That's no reason for a big sign: it goes for half of the base every night. */
	#moon(b: Building, x: number, y: number) {
		const s = Math.min(1.5, Math.max(0.8, 0.85 / this.#camera.zoom));
		this.#clickable.push({ thing: b, sign: null, x, y: y - 6 * s, width: 24 * s, height: 24 * s });
		drawIcon(this.#ctx, 'dark', x, y - 6 * s, 20 * s);
	}

	/** Null asks a question: there's something to choose here. `none` strikes the icon through: that's what's missing. */
	#bubble(b: Building, x: number, y: number, icon: IconId | null, color: string, none = false) {
		const ctx = this.#ctx;
		// Same size on screen however far out the camera is.
		const s = Math.min(1.5, Math.max(0.8, 0.85 / this.#camera.zoom));
		this.#clickable.push({ thing: b, sign: icon === 'workers' ? 'crew' : null, x, y: y - 11 * s, width: 38 * s, height: 42 * s });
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
