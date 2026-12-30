import { darkness } from '../clock.ts';
import { centerOf, sizeOf } from '../grid.ts';
import { shines } from '../light.ts';
import type { Sim } from '../sim.ts';
import { worldDef } from '../worlds/index.ts';
import { artOf } from './art/index.ts';
import type { Camera } from './camera.ts';
import { circle, HALF_W, LIFT } from './iso.ts';

/** How dark it gets, 0–1: at night, and where the sun never shines. */
const NIGHT = 0.6;
const BELOW = 0.42;
/** Screen pixels for each pixel of the shadow: it's all soft anyway. */
const COARSE = 4;

/** Everything that no light falls on is dark. */
export class Night {
	#canvas = document.createElement('canvas');

	/** Over everything on the map, in screen pixels. */
	draw(ctx: CanvasRenderingContext2D, sim: Sim, camera: Camera, ratio: number, time: number) {
		const below = !!worldDef(sim.state.type).dark;
		const dark = below ? BELOW : darkness(sim.base.save.time) * NIGHT;
		if (dark < 0.01) return;
		const canvas = this.#canvas;
		const [width, height] = [Math.ceil(camera.width / COARSE), Math.ceil(camera.height / COARSE)];
		if (canvas.width !== width || canvas.height !== height) [canvas.width, canvas.height] = [width, height];
		const own = canvas.getContext('2d')!;
		own.setTransform(1, 0, 0, 1, 0, 0);
		own.globalCompositeOperation = 'source-over';
		own.clearRect(0, 0, width, height);
		own.fillStyle = below ? `rgba(14, 9, 22, ${dark})` : `rgba(12, 20, 52, ${dark})`;
		own.fillRect(0, 0, width, height);

		const lit = sim.lights.filter((b) => shines(sim, b)).flatMap((b) => {
			const c = centerOf(b);
			const at = camera.toScreen(c.x, c.y);
			// It's enough for a building to be touched by it, so it looks a little bigger than it says.
			const { rx, ry } = circle((sim.level(b).light!.radius + 0.6) * camera.zoom);
			const flicker = 1 + Math.sin(time * 5 + b.id) * 0.008;
			// What's tall is lit up to the top.
			const high = artOf(b.type, b.level).tall * LIFT * camera.zoom;
			const wide = sizeOf(b) * HALF_W * camera.zoom;
			const around = { ...at, rx: rx * flicker, ry };
			return [around, { x: at.x, y: at.y - high * 0.45, rx: wide * 1.5, ry: high * 0.85 }].filter((l) => l.x > -l.rx && l.x < camera.width + l.rx && l.y > -l.ry && l.y < camera.height + l.ry);
		});
		const spots = (to: CanvasRenderingContext2D, scale: number, stops: [number, string][]) => {
			for (const { x, y, rx, ry } of lit) {
				to.setTransform(rx * scale, 0, 0, ry * scale, x * scale, y * scale);
				const light = to.createRadialGradient(0, 0, 0, 0, 0, 1);
				for (const [t, color] of stops) light.addColorStop(t, color);
				to.fillStyle = light;
				to.fillRect(-1, -1, 2, 2);
			}
		};
		own.globalCompositeOperation = 'destination-out';
		spots(own, 1 / COARSE, [[0, 'rgba(0, 0, 0, .96)'], [0.6, 'rgba(0, 0, 0, .8)'], [1, 'rgba(0, 0, 0, 0)']]);

		ctx.save();
		ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
		ctx.imageSmoothingEnabled = true;
		ctx.drawImage(canvas, 0, 0, camera.width, camera.height);
		spots(ctx, ratio, [[0, `rgba(255, 196, 104, ${dark * 0.32})`], [0.5, `rgba(255, 184, 96, ${dark * 0.16})`], [1, 'rgba(255, 184, 96, 0)']]);
		ctx.restore();
	}
}
