import type { Vec } from '../types.ts';

/** Screen size of a tile at zoom 1, halved, and how far one tile of height lifts things up. */
export const HALF_W = 32;
export const HALF_H = 16;
export const LIFT = 34;

export const project = (x: number, y: number, z = 0): Vec => ({ x: (x - y) * HALF_W, y: (x + y) * HALF_H - z * LIFT });
export const unproject = (sx: number, sy: number): Vec => ({ x: (sx / HALF_W + sy / HALF_H) / 2, y: (sy / HALF_H - sx / HALF_W) / 2 });

/** Half-axes on screen of a circle lying on the ground. */
export const circle = (radius: number) => ({ rx: radius * HALF_W * Math.SQRT2, ry: radius * HALF_H * Math.SQRT2 });

const shades = new Map<string, string>();
const channel = (hex: string, i: number) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);

/** Mixes two #rrggbb colours. */
export function mix(a: string, b: string, t: number): string {
	const key = `${a}${b}${t}`;
	let out = shades.get(key);
	if (!out) {
		out = `#${[0, 1, 2].map((i) => Math.round(channel(a, i) + (channel(b, i) - channel(a, i)) * t).toString(16).padStart(2, '0')).join('')}`;
		shades.set(key, out);
	}
	return out;
}

/** Lighter towards sunlight, darker towards a cool shadow, −1 to 1. */
export const shade = (color: string, by: number) => (by >= 0 ? mix(color, '#fff3cf', by) : mix(color, '#231a3d', -by));

type Point = [x: number, y: number, z: number];

/**
 * Draws simple solids in tile units. The light comes from the left: tops are bright, faces towards +y
 * (lower left on screen) are lit, faces towards +x (lower right) are in shade.
 */
export class Pen {
	ctx: CanvasRenderingContext2D;

	constructor(ctx: CanvasRenderingContext2D) {
		this.ctx = ctx;
	}

	face(points: Point[], color: string) {
		const { ctx } = this;
		ctx.beginPath();
		for (const [x, y, z] of points) {
			const p = project(x, y, z);
			ctx.lineTo(p.x, p.y);
		}
		ctx.closePath();
		ctx.fillStyle = color;
		ctx.fill();
		// A hairline in the same colour hides the seams between neighbouring faces.
		ctx.strokeStyle = color;
		ctx.lineWidth = 0.5;
		ctx.stroke();
	}

	line(points: Point[], color: string, width: number, cap: CanvasLineCap = 'round') {
		const { ctx } = this;
		ctx.beginPath();
		for (const [x, y, z] of points) {
			const p = project(x, y, z);
			ctx.lineTo(p.x, p.y);
		}
		ctx.strokeStyle = color;
		ctx.lineWidth = width;
		ctx.lineCap = cap;
		ctx.lineJoin = 'round';
		ctx.stroke();
	}

	box(x: number, y: number, z: number, w: number, d: number, h: number, color: string, top = shade(color, 0.22)) {
		this.face([[x, y, z + h], [x + w, y, z + h], [x + w, y + d, z + h], [x, y + d, z + h]], top);
		this.wallY(y + d, x, x + w, z, z + h, color);
		this.wallX(x + w, y, y + d, z, z + h, shade(color, -0.24));
	}

	/** Upright rectangle facing lower left. */
	wallY(y: number, x1: number, x2: number, z1: number, z2: number, color: string) {
		this.face([[x1, y, z1], [x2, y, z1], [x2, y, z2], [x1, y, z2]], color);
	}

	/** Upright rectangle facing lower right. */
	wallX(x: number, y1: number, y2: number, z1: number, z2: number, color: string) {
		this.face([[x, y1, z1], [x, y2, z1], [x, y2, z2], [x, y1, z2]], color);
	}

	/** Flat rectangle on the ground (or at a height). */
	flat(x: number, y: number, w: number, d: number, color: string, z = 0) {
		this.face([[x, y, z], [x + w, y, z], [x + w, y + d, z], [x, y + d, z]], color);
	}

	/** Pitched roof with its ridge along x or y; `wall` fills the triangle under it. */
	gable(x: number, y: number, z: number, w: number, d: number, h: number, ridge: 'x' | 'y', color: string, wall: string, over = 0.12) {
		const drop = over * 0.7;
		if (ridge === 'x') {
			const m = y + d / 2;
			const [a, b] = [x - over, x + w + over];
			this.face([[a, y - over, z - drop], [b, y - over, z - drop], [b, m, z + h], [a, m, z + h]], shade(color, -0.1));
			this.face([[x + w, y, z], [x + w, y + d, z], [x + w, m, z + h - 0.03]], shade(wall, -0.24));
			this.face([[a, y + d + over, z - drop], [b, y + d + over, z - drop], [b, m, z + h], [a, m, z + h]], shade(color, 0.08));
			this.rows([a, y + d + over, z - drop], [b, y + d + over, z - drop], [b, m, z + h], [a, m, z + h], shade(color, -0.1));
			this.face([[b, y + d + over, z - drop], [b, m, z + h], [b, m, z + h - 0.1], [b, y + d + over, z - drop - 0.1]], shade(color, -0.35));
			this.face([[b, y - over, z - drop], [b, m, z + h], [b, m, z + h - 0.1], [b, y - over, z - drop - 0.1]], shade(color, -0.35));
		} else {
			const m = x + w / 2;
			const [a, b] = [y - over, y + d + over];
			this.face([[x - over, a, z - drop], [x - over, b, z - drop], [m, b, z + h], [m, a, z + h]], shade(color, 0.16));
			this.face([[x, y + d, z], [x + w, y + d, z], [m, y + d, z + h - 0.03]], wall);
			this.face([[x + w + over, a, z - drop], [x + w + over, b, z - drop], [m, b, z + h], [m, a, z + h]], shade(color, -0.2));
			this.rows([x + w + over, a, z - drop], [x + w + over, b, z - drop], [m, b, z + h], [m, a, z + h], shade(color, -0.34));
			this.face([[x + w + over, b, z - drop], [m, b, z + h], [m, b, z + h - 0.1], [x + w + over, b, z - drop - 0.1]], shade(color, -0.12));
			this.face([[x - over, b, z - drop], [m, b, z + h], [m, b, z + h - 0.1], [x - over, b, z - drop - 0.1]], shade(color, -0.12));
		}
	}

	/** Shingle lines across a roof, from its lower edge a–b to its upper edge d–c. */
	rows(a: Point, b: Point, c: Point, d: Point, color: string, count = 4) {
		const at = (p: Point, q: Point, t: number): Point => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t];
		for (let i = 1; i < count; i++) this.line([at(a, d, i / count), at(b, c, i / count)], color, 1, 'butt');
	}

	/** Four-sided roof coming to a point. */
	pyramid(x: number, y: number, z: number, w: number, d: number, h: number, color: string) {
		const tip: Point = [x + w / 2, y + d / 2, z + h];
		this.face([[x, y, z], [x + w, y, z], tip], shade(color, -0.05));
		this.face([[x, y, z], [x, y + d, z], tip], shade(color, 0.2));
		this.face([[x, y + d, z], [x + w, y + d, z], tip], shade(color, 0.06));
		this.face([[x + w, y, z], [x + w, y + d, z], tip], shade(color, -0.24));
	}

	/** Upright cylinder, or a cone frustum when the radii differ. */
	drum(cx: number, cy: number, z: number, r: number, h: number, color: string, topR = r, top = shade(color, 0.22)) {
		const { ctx } = this;
		const a = project(cx, cy, z);
		const b = project(cx, cy, z + h);
		const low = circle(r);
		const high = circle(topR);
		const side = ctx.createLinearGradient(a.x - low.rx, 0, a.x + low.rx, 0);
		side.addColorStop(0, shade(color, 0.12));
		side.addColorStop(0.45, color);
		side.addColorStop(1, shade(color, -0.34));
		ctx.beginPath();
		ctx.ellipse(a.x, a.y, low.rx, low.ry, 0, 0, Math.PI);
		ctx.lineTo(b.x - high.rx, b.y);
		ctx.ellipse(b.x, b.y, high.rx, high.ry, 0, Math.PI, 0, true);
		ctx.closePath();
		ctx.fillStyle = side;
		ctx.fill();
		ctx.beginPath();
		ctx.ellipse(b.x, b.y, high.rx, high.ry, 0, 0, Math.PI * 2);
		ctx.fillStyle = top;
		ctx.fill();
	}

	/** Cone standing on its base. */
	cone(cx: number, cy: number, z: number, r: number, h: number, color: string) {
		this.drum(cx, cy, z, r, h, color, 0.001);
	}

	/** Lit ball; `r` in tiles, `squash` flattens it. */
	ball(cx: number, cy: number, z: number, r: number, color: string, squash = 1) {
		const { ctx } = this;
		const p = project(cx, cy, z);
		const px = r * LIFT;
		const light = ctx.createRadialGradient(p.x - px * 0.4, p.y - px * 0.5 * squash, px * 0.1, p.x, p.y, px * 1.05);
		light.addColorStop(0, shade(color, 0.32));
		light.addColorStop(0.5, color);
		light.addColorStop(1, shade(color, -0.32));
		ctx.beginPath();
		ctx.ellipse(p.x, p.y, px, px * squash, 0, 0, Math.PI * 2);
		ctx.fillStyle = light;
		ctx.fill();
	}

	/** Upright disc facing sideways on a vehicle that points along dx, dy. */
	wheel(cx: number, cy: number, z: number, r: number, dx: number, dy: number, color: string) {
		const rim = Array.from({ length: 18 }, (_, i): Point => {
			const a = (i / 18) * Math.PI * 2;
			return [cx + Math.cos(a) * r * dx, cy + Math.cos(a) * r * dy, z + Math.sin(a) * r];
		});
		this.face(rim, color);
	}

	disc(cx: number, cy: number, z: number, r: number, color: string) {
		const p = project(cx, cy, z);
		const { rx, ry } = circle(r);
		this.ctx.beginPath();
		this.ctx.ellipse(p.x, p.y, rx, ry, 0, 0, Math.PI * 2);
		this.ctx.fillStyle = color;
		this.ctx.fill();
	}

	/** Shadow of something `h` high standing on a rectangle, falling to the right. */
	shadow(x: number, y: number, w: number, d: number, h: number) {
		const [sx, sy] = [h * 0.42, -h * 0.3];
		this.face([[x, y, 0], [x + w, y, 0], [x + w + sx, y + sy, 0], [x + w + sx, y + d + sy, 0], [x + w, y + d, 0], [x, y + d, 0]], SHADOW);
	}

	roundShadow(cx: number, cy: number, r: number) {
		this.disc(cx + r * 0.25, cy - r * 0.15, 0, r, SHADOW);
	}

	/** Runs `draw` with the origin moved to a point on the map. */
	at(x: number, y: number, z: number, draw: () => void) {
		const p = project(x, y, z);
		this.ctx.save();
		this.ctx.translate(p.x, p.y);
		draw();
		this.ctx.restore();
	}
}

const SHADOW = 'rgba(28, 38, 58, 0.2)';
