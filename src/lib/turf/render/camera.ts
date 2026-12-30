import type { Vec } from '../types.ts';
import { project, unproject } from './iso.ts';

const MIN_ZOOM = 0.2;
const MAX_ZOOM = 2.2;

/** What part of the map is on screen. Screen coordinates are CSS pixels. */
export class Camera {
	/** Point in the middle of the screen, in projected (zoom-1) pixels. */
	center: Vec = { x: 0, y: 0 };
	zoom = 1;
	width = 1;
	height = 1;
	/** The part of the map worth looking at: the middle of the screen stays inside it. */
	bounds = { x1: 0, y1: 0, x2: 1, y2: 1 };

	resize(width: number, height: number) {
		this.width = width;
		this.height = height;
	}

	toScreen(x: number, y: number, z = 0): Vec {
		const p = project(x, y, z);
		return { x: (p.x - this.center.x) * this.zoom + this.width / 2, y: (p.y - this.center.y) * this.zoom + this.height / 2 };
	}

	/** Whether something that stands there could be on screen. */
	sees({ x, y }: Vec): boolean {
		const p = this.toScreen(x, y);
		const margin = 160 * this.zoom;
		return p.x > -margin && p.y > -margin && p.x < this.width + margin && p.y < this.height + margin * 1.8;
	}

	/** Projected (zoom-1) position of a point on screen. */
	toWorld(sx: number, sy: number): Vec {
		return { x: (sx - this.width / 2) / this.zoom + this.center.x, y: (sy - this.height / 2) / this.zoom + this.center.y };
	}

	toMap(sx: number, sy: number): Vec {
		const p = this.toWorld(sx, sy);
		return unproject(p.x, p.y);
	}

	pan(dx: number, dy: number) {
		this.center = { x: this.center.x - dx / this.zoom, y: this.center.y - dy / this.zoom };
		this.#clamp();
	}

	/** Zooms by a factor, keeping what's under a point on screen where it is. */
	zoomAt(sx: number, sy: number, factor: number) {
		const before = this.toWorld(sx, sy);
		this.zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, this.zoom * factor));
		const after = this.toWorld(sx, sy);
		this.center = { x: this.center.x + before.x - after.x, y: this.center.y + before.y - after.y };
		this.#clamp();
	}

	/** Puts a point on the map in the middle of the screen, or `dy` pixels above it. */
	lookAt(x: number, y: number, dy = 0) {
		const p = project(x, y);
		this.center = { x: p.x, y: p.y + dy / this.zoom };
		this.#clamp();
	}

	/** Keeps the middle of the screen on the map. */
	#clamp() {
		const { x1, y1, x2, y2 } = this.bounds;
		const m = unproject(this.center.x, this.center.y);
		this.center = project(Math.min(x2, Math.max(x1, m.x)), Math.min(y2, Math.max(y1, m.y)));
	}
}
