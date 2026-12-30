import { buildingDef, levelDef, sizeAt, type BuildingId } from '../buildings.ts';
import { isPlanned } from '../grid.ts';
import { IDLE_ANGLE, type Sim } from '../sim.ts';
import type { Building } from '../types.ts';
import { artOf, type Look, type Moment } from './art/index.ts';
import { HALF_H, HALF_W, LIFT, Pen } from './iso.ts';

/** How to draw a building of any kind, with the pictures in art/. */

const BITS: [bit: number, dx: number, dy: number][] = [[1, 1, 0], [2, 0, 1], [4, -1, 0], [8, 0, -1]];
/** A way that has got no more than this many neighbours of its own ends there, and is drawn right up to the building next to it. */
const END = 1;

/** Which sides of a barrier or a way are joined to what's there. `planned` ones only count for each other. */
export function linksOf(sim: Sim, type: BuildingId, level: number, x: number, y: number, planned: boolean): number {
	const { barrier } = buildingDef(type);
	const { way } = levelDef(type, level)!;
	const beside = (dx: number, dy: number) => {
		const b = sim.grid.building(x + dx, y + dy);
		return b && !b.ruined && (planned || !isPlanned(b) || b.under) ? b : null;
	};
	const sum = (joins: (b: Building) => boolean) => BITS.reduce((links, [bit, dx, dy]) => {
		const b = beside(dx, dy);
		return links | (b && joins(b) ? bit : 0);
	}, 0);
	if (barrier) return sum((b) => !!buildingDef(b.type).barrier);
	if (!way) return 0;
	// Nobody can take a cart from the rails onto a path, but a path can lead to them.
	const RAILS = 3;
	const links = sum((b) => {
		const other = levelDef(b.type, b.level)!;
		return !!other.passes || (!!other.way && (way.rank < RAILS || other.way.rank >= RAILS));
	});
	const many = BITS.filter(([bit]) => links & bit).length;
	return many > END ? links : links | sum((b) => !!levelDef(b.type, b.level)!.haul || !!levelDef(b.type, b.level)!.stores);
}

/** Where in the tiles a building takes up its picture goes: there may be a yard around it, or it's from before it got bigger. */
export function standsAt(type: BuildingId, level: number, size: number) {
	const { yard } = artOf(type, level);
	const own = yard ? buildingDef(type).size : sizeAt(type, level);
	if (size <= own) return { dx: 0, dy: 0 };
	return yard ? { dx: yard.x, dy: yard.y, yard } : { dx: (size - own) / 2, dy: (size - own) / 2 };
}

/** The part that doesn't move. */
export function paintStill(pen: Pen, type: BuildingId, level: number, look: Look, size: number) {
	const { dx, dy, yard } = standsAt(type, level, size);
	yard?.back(pen);
	pen.at(dx, dy, 0, () => artOf(type, level).draw(pen, look));
	yard?.front?.(pen);
}

/** And the rest. */
export function paintMoving(pen: Pen, type: BuildingId, level: number, moment: Moment, size: number) {
	const { animate } = artOf(type, level);
	if (!animate) return;
	const { dx, dy } = standsAt(type, level, size);
	pen.at(dx, dy, 0, () => animate(pen, moment));
}

/** One that isn't doing anything. */
export const STILL: Moment = { time: 0, working: false, angle: IDLE_ANGLE, sinceShot: 9, full: 0, cage: 0, lit: false };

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
	paintMoving(pen, type, level, { ...STILL, time: 1, working: true, lit: true }, tiles);
}
