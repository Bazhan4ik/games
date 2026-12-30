import { HALF_H, HALF_W, LIFT, Pen, project } from './iso.ts';

interface Sprite {
	canvas: HTMLCanvasElement;
	/** Offset of the picture from the projected top corner. */
	x: number;
	y: number;
	width: number;
	height: number;
}

/** Pictures that are drawn once, kept, and stamped from then on. */
export class Sprites {
	#all = new Map<string, Sprite>();
	/** Pixels per zoom-1 pixel they're kept at. */
	#scale = 0;

	/** They're drawn again at steps of zoom, so they stay sharp without that happening all the time. */
	fit(scale: number) {
		const step = 1.3 ** Math.ceil(Math.log(scale) / Math.log(1.3));
		if (step === this.#scale) return;
		this.#scale = step;
		this.#all.clear();
	}

	/** Something of `size` × `size` tiles with its top corner at x, y. `key` has to say everything about how it looks. */
	stamp(ctx: CanvasRenderingContext2D, key: string, x: number, y: number, size: number, tall: number, paint: (pen: Pen) => void) {
		let sprite = this.#all.get(key);
		if (!sprite) this.#all.set(key, (sprite = render(size, tall, this.#scale, paint)));
		const p = project(x, y);
		ctx.drawImage(sprite.canvas, p.x + sprite.x, p.y + sprite.y, sprite.width, sprite.height);
	}
}

function render(size: number, tall: number, scale: number, paint: (pen: Pen) => void): Sprite {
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
