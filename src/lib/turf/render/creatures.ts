import type { UnitId } from '../units.ts';
import { oval, shape, stroke, type Pose } from './ink.ts';
import { shade } from './iso.ts';
import type { GnomeId } from './units.ts';

/** Everybody who isn't a gnome. Drawn like them: upright at a point on screen, their feet, facing right. */
interface CreatureArt {
	/** Pixels from its feet to where its health bar goes. */
	tall: number;
	/** Pixels its health bar is wide. */
	bar?: number;
	/** What flies off when it's beaten. */
	bits: string[];
	draw(ctx: CanvasRenderingContext2D, pose: Pose): void;
}

const SHADOW = 'rgba(28,38,58,.24)';
const NIGHT = '#231f2c';

/** 1 right after a hit, and then quickly down to 0. */
const swingOf = ({ sinceHit }: Pose) => Math.max(0, 1 - sinceHit / 0.3);

interface BeastLook {
	fur: string;
	belly: string;
	/** Half as long and half as high as its body. */
	long: number;
	thick: number;
	/** How high its body is off the ground, and how thick its legs are. */
	up: number;
	leg: number;
	pace: number;
	head(ctx: CanvasRenderingContext2D, open: number): void;
	tail(ctx: CanvasRenderingContext2D, wag: number): void;
}

/** Anything on four legs. */
function beast(ctx: CanvasRenderingContext2D, pose: Pose, { fur, belly, long, thick, up, leg, pace, head, tail }: BeastLook) {
	const { time, moving } = pose;
	const swing = swingOf(pose);
	const step = (phase: number) => (moving ? Math.sin(time * pace + phase) * 4.5 : 0);
	const bob = moving ? Math.abs(Math.sin(time * pace)) * 1.6 : Math.sin(time * 2) * 0.3;
	oval(ctx, 1, 0, long + 3, 5, SHADOW);
	ctx.translate(swing * 5, 0);
	const foot = (x: number, phase: number, color: string) => {
		const s = step(phase);
		stroke(ctx, color, leg, [[x, -up], [x + s * 0.4, -up * 0.45], [x + s, -1.5 - Math.max(0, s) * 0.4]]);
	};
	const far = shade(fur, -0.32);
	foot(-long * 0.5, 2.2, far);
	foot(long * 0.72, 0.4, far);
	ctx.translate(0, -bob);
	ctx.rotate(-swing * 0.16);
	tail(ctx, Math.sin(time * (moving ? 9 : 3)));
	oval(ctx, 0, -up - thick * 0.6, long, thick, fur);
	oval(ctx, -long * 0.1, -up - thick * 0.1, long * 0.75, thick * 0.5, belly);
	oval(ctx, long * 0.55, -up - thick * 0.75, long * 0.52, thick * 1.12, shade(fur, 0.1));
	foot(-long * 0.68, 0, shade(fur, -0.1));
	foot(long * 0.55, 2.8, shade(fur, -0.1));
	head(ctx, swing);
}

const wolf: BeastLook = {
	fur: '#727a8a', belly: '#a9afba', long: 13, thick: 6, up: 9, leg: 3.2, pace: 15,
	head(ctx, open) {
		const fur = '#7c8494';
		shape(ctx, shade(fur, -0.3), [[15.500, -24], [18.500, -31.500], [20, -23.500]]);
		oval(ctx, 16, -20.500, 6, 5.200, fur);
		shape(ctx, '#d9dce2', [[16, -18], [27, -16.500 + open * 3], [25, -14.500 + open * 4], [15, -14.500]]);
		shape(ctx, fur, [[17, -24], [28, -19], [27.500, -16.500], [16, -17]]);
		oval(ctx, 27.500, -18.300, 1.700, 1.400, NIGHT);
		shape(ctx, fur, [[11.500, -23.500], [12.500, -32], [17.500, -24.500]]);
		shape(ctx, '#c99a98', [[12.700, -24.500], [13.200, -29], [15.700, -24.700]]);
		oval(ctx, 19.200, -21.300, 1.300, 1.100, '#f2c84b');
	},
	tail(ctx, wag) {
		stroke(ctx, '#5f6675', 5.500, [[-12, -14], [-18, -15 + wag], [-22, -12 + wag * 2]]);
		stroke(ctx, '#d9dce2', 3, [[-21.500, -12.500 + wag * 2], [-23, -11 + wag * 2]]);
	}
};

const bear: BeastLook = {
	fur: '#7b5236', belly: '#8f6545', long: 19, thick: 13, up: 10, leg: 8, pace: 8,
	head(ctx, open) {
		const fur = '#87593b';
		for (const x of [17, 26.500]) {
			oval(ctx, x, -39.500, 3.800, 3.800, shade(fur, -0.15));
			oval(ctx, x + 0.400, -39.200, 2, 2, '#c99a7a');
		}
		oval(ctx, 22, -32, 10, 9, fur);
		oval(ctx, 29, -27 + open * 3, 5.500, 3, '#5a2f2c');
		oval(ctx, 29.500, -29.500, 6, 4.200, '#d0a57c');
		oval(ctx, 33.800, -31, 2.300, 1.900, NIGHT);
		oval(ctx, 25, -34.500, 1.400, 1.600, NIGHT);
		oval(ctx, 19.500, -34, 1.300, 1.500, NIGHT);
	},
	tail(ctx) {
		oval(ctx, -18.500, -21, 3.500, 3.500, '#6a452c');
	}
};

function slime(ctx: CanvasRenderingContext2D, pose: Pose, color: string, hat: boolean) {
	const { time, moving } = pose;
	const s = Math.sin(time * (moving ? 7 : 2.5)) * (moving ? 0.14 : 0.05) + swingOf(pose) * 0.25;
	const [w, h] = [15 * (1 - s * 0.7), 21 * (1 + s)];
	oval(ctx, 2, 0, w + 2, 5.500, SHADOW);
	const drop = (scale: number) => {
		ctx.beginPath();
		ctx.moveTo(-w * scale, -2);
		ctx.bezierCurveTo(-w * 1.05 * scale, -h * 0.75, -w * 0.55 * scale, -h * scale, 0, -h * scale);
		ctx.bezierCurveTo(w * 0.6 * scale, -h * scale, w * 1.08 * scale, -h * 0.7, w * scale, -2);
		ctx.bezierCurveTo(w * 0.6 * scale, 3.500, -w * 0.6 * scale, 3.500, -w * scale, -2);
	};
	drop(1);
	const light = ctx.createLinearGradient(-w, 0, w, 0);
	light.addColorStop(0, shade(color, 0.25));
	light.addColorStop(0.5, color);
	light.addColorStop(1, shade(color, -0.28));
	ctx.fillStyle = light;
	ctx.fill();
	// Somebody it had for lunch.
	if (hat) {
		ctx.save();
		ctx.globalAlpha *= 0.6;
		ctx.translate(-5, -4);
		ctx.rotate(-0.35);
		ctx.scale(0.62, 0.62);
		shape(ctx, '#c4372f', [[-8, 0], [-4, -9], [-1, -18], [4, -9], [8, 0], [0, 2.500]]);
		shape(ctx, '#f2e7d2', [[-8.500, 0], [0, 2.500], [8.500, 0], [8, 3], [0, 5.500], [-8, 3]]);
		ctx.restore();
	}
	oval(ctx, -w * 0.45, -h * 0.72, 3, 2, 'rgba(255,255,255,.65)', -0.5);
	for (const x of [3, 9.500]) {
		oval(ctx, x * (w / 15), -h * 0.5, 2.300, 2.900, '#ffffff');
		oval(ctx, x * (w / 15) + 0.700, -h * 0.49, 1.200, 1.700, NIGHT);
	}
	oval(ctx, 6.500 * (w / 15), -h * 0.24, 2.800, 1.100 + swingOf(pose) * 2, shade(color, -0.55));
}

/** One entry for everybody who isn't a gnome; the compiler complains about a missing one. */
export const CREATURES: Record<Exclude<UnitId, GnomeId>, CreatureArt> = {
	wolf: {
		tall: 42,
		bits: ['#727a8a', '#a9afba'],
		draw: (ctx, pose) => beast(ctx, pose, wolf)
	},
	bear: {
		tall: 56,
		bar: 34,
		bits: ['#7b5236', '#d0a57c'],
		draw: (ctx, pose) => beast(ctx, pose, bear)
	},
	crow: {
		tall: 36,
		bits: ['#2d2c3b', '#4a4a60', '#2d2c3b'],
		draw(ctx, { time, loaded }) {
			const [body, wing] = ['#33323f', '#474658'];
			const flap = Math.sin(time * 12);
			const feather = (dx: number, color: string) =>
				shape(ctx, color, [[4 + dx, -14], [-6 + dx, -13], [-15 + dx, -13 - flap * 15], [-10 + dx, -14 - flap * 19], [-3 + dx, -15 - flap * 17], [2 + dx, -15 - flap * 9]]);
			feather(5, shade(wing, -0.35));
			shape(ctx, body, [[-6, -14.500], [-18, -11.500], [-17.500, -8.500], [-14, -9], [-5, -8.500]]);
			oval(ctx, 0, -12, 9.500, 5.300, body, -0.12);
			oval(ctx, 9, -16, 5, 4.700, body);
			shape(ctx, '#d99a2b', [[12.500, -18], [19.500, -15], [12.500, -13.500]]);
			oval(ctx, 10.500, -17, 1.500, 1.500, '#ffffff');
			oval(ctx, 11, -17, 0.800, 0.900, NIGHT);
			if (loaded) {
				stroke(ctx, '#5a9e48', 2, [[17, -14], [15, -18]]);
				shape(ctx, '#e8792b', [[15, -15], [19.500, -14], [20, -4.500]]);
			}
			feather(0, wing);
		}
	},
	slime: {
		tall: 36,
		bits: ['#86c550', '#a7dc72', '#5f9c36'],
		draw: (ctx, pose) => slime(ctx, pose, '#86c550', true)
	},
	blob: {
		tall: 24,
		bits: ['#a7dc72', '#86c550'],
		draw(ctx, pose) {
			ctx.scale(0.62, 0.62);
			slime(ctx, pose, '#9ad05c', false);
		}
	},
	troll: {
		tall: 82,
		bar: 42,
		bits: ['#7d8c6c', '#6d5138', '#9aa1ae'],
		draw(ctx, pose) {
			const { time, moving } = pose;
			const [skin, dark, light] = ['#8a9a76', '#6c7b5b', '#a6b490'];
			const swing = swingOf(pose);
			const stride = moving ? Math.sin(time * 6) : 0;
			const bob = moving ? Math.abs(Math.cos(time * 6)) * 2 : Math.sin(time * 1.6) * 0.6;
			ctx.scale(1.55, 1.55);
			oval(ctx, 2, 0, 15, 5.500, SHADOW);
			for (const [x, s, color] of [[5, -stride, dark], [-6, stride, skin]] as const) {
				stroke(ctx, color, 8, [[x, -11], [x + s * 4, -3]]);
				oval(ctx, x + 2 + s * 4, -2 - Math.max(0, s) * 1.500, 6, 2.700, shade(color, -0.12));
			}
			ctx.translate(0, -bob);
			// The arm that only hangs there.
			stroke(ctx, dark, 6, [[9, -30], [15, -20], [14 - stride * 3, -11]]);
			oval(ctx, 0, -22, 13.500, 14, skin);
			oval(ctx, 3, -18, 9.500, 9.500, light);
			shape(ctx, '#7a5234', [[-13, -14], [13, -14], [11, -7], [6, -9.500], [1, -5.500], [-5, -9], [-11, -6]]);
			stroke(ctx, '#4b3423', 2.200, [[-13, -14], [0, -12.500], [13, -14]]);
			// Head, low between the shoulders.
			shape(ctx, dark, [[1, -38], [-9, -42], [0, -33]]);
			oval(ctx, 8, -37, 9.500, 8.500, skin);
			for (const [x, y] of [[2, -45], [5.500, -47], [9, -46]]) stroke(ctx, '#4a3a2c', 2.200, [[6, -43], [x, y]]);
			stroke(ctx, dark, 3, [[7, -41], [16, -40]]);
			oval(ctx, 9.500, -38, 1.500, 1.300, '#f2c84b');
			oval(ctx, 15, -38, 1.300, 1.200, '#f2c84b');
			oval(ctx, 14, -34.500, 5, 3.800, '#b08d74');
			stroke(ctx, '#4a3a2c', 1.600, [[5, -31], [13, -30]]);
			shape(ctx, '#f3ecd8', [[6, -31], [7.500, -35], [9, -31]]);
			// The other arm, with a club.
			ctx.translate(-9, -30);
			ctx.rotate(swing > 0 ? -1.7 + (1 - swing) * 2.3 : 0.1 + stride * 0.18);
			shape(ctx, '#6d4a2c', [[6, 14], [28, -4], [35, 4], [9, 19]]);
			shape(ctx, '#8a6240', [[6, 14], [28, -4], [30.500, -1], [7.500, 16]]);
			for (const [x, y] of [[27, 1], [31, 3]]) oval(ctx, x, y, 1.500, 1.500, '#c0c7d1');
			stroke(ctx, skin, 7, [[0, 0], [1, 9], [8, 15]]);
			oval(ctx, 8.500, 15.500, 4.200, 4, light);
		}
	},
	ghost: {
		tall: 52,
		bits: ['#eef2ff', '#cfd8f2'],
		draw(ctx, pose) {
			const { time } = pose;
			const swing = swingOf(pose);
			oval(ctx, 1, 0, 9, 3.800, 'rgba(28,38,58,.14)');
			ctx.translate(swing * 5, -5 + Math.sin(time * 2.2) * 2.5);
			ctx.rotate(pose.moving ? 0.1 : 0);
			ctx.globalAlpha *= 0.86;
			ctx.beginPath();
			ctx.moveTo(-10, -28);
			ctx.bezierCurveTo(-10, -44, 11, -44, 11, -28);
			ctx.lineTo(12, -4);
			// A hem that waves.
			for (let i = 0; i < 4; i++) {
				const x = 12 - (i + 1) * 6;
				ctx.quadraticCurveTo(x + 4.500, (i % 2 ? 0 : -9) + Math.sin(time * 6 + i) * 2, x, -4 + Math.sin(time * 5 + i * 1.7) * 1.500);
			}
			ctx.closePath();
			const light = ctx.createLinearGradient(-12, 0, 12, 0);
			light.addColorStop(0, '#ffffff');
			light.addColorStop(0.55, '#e6ebfb');
			light.addColorStop(1, '#b3bfe0');
			ctx.fillStyle = light;
			ctx.fill();
			for (const [x, y] of [[-9, -20], [11, -21]]) oval(ctx, x + swing * 4, y - swing * 7, 3.800, 2.800, '#e6ebfb', x < 0 ? 0.6 : -0.6);
			for (const x of [1, 7.500]) oval(ctx, x, -30, 2, 3, NIGHT);
			oval(ctx, 4.500, -23, 1.800, 2 + swing * 2.500, NIGHT);
		}
	}
};
