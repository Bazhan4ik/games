import type { UnitId } from '../units.ts';
import { CREATURES } from './creatures.ts';
import { oval, shape, stroke, type Pose } from './ink.ts';
import { shade } from './iso.ts';

/** Gnomes are drawn upright at a point on screen (their feet), in zoom-1 pixels, about 38 tall. */
interface GnomeLook {
	hat: string;
	coat: string;
	beard: string;
	skin: string;
	scale: number;
	/** What it holds or rides. */
	gear?: 'pick' | 'sack' | 'barrow' | 'claws' | 'balloons' | 'mace';
	crown?: true;
}

export type GnomeId = 'grunt' | 'sneak' | 'barrow' | 'mole' | 'balloon' | 'king';

export const LOOKS: Record<GnomeId, GnomeLook> = {
	grunt: { hat: '#d8392f', coat: '#3f6fa8', beard: '#f5f1e8', skin: '#f0b48c', scale: 1, gear: 'pick' },
	sneak: { hat: '#3a3650', coat: '#5b4a72', beard: '#b9a48a', skin: '#e9ab84', scale: 0.88, gear: 'sack' },
	barrow: { hat: '#e0862a', coat: '#6b4a34', beard: '#8b5a33', skin: '#eba67c', scale: 1.2, gear: 'barrow' },
	mole: { hat: '#8a6238', coat: '#4f4438', beard: '#d8cfc0', skin: '#e5a57f', scale: 1, gear: 'claws' },
	balloon: { hat: '#d8392f', coat: '#4c8f6b', beard: '#f5f1e8', skin: '#f0b48c', scale: 0.95, gear: 'balloons' },
	king: { hat: '#b01f3a', coat: '#6a2c70', beard: '#ffffff', skin: '#f0b48c', scale: 1.85, gear: 'mace', crown: true }
};

/** The tall pointed hat. */
function drawHat(ctx: CanvasRenderingContext2D, color: string, crown = false) {
	ctx.beginPath();
	ctx.moveTo(-8.500, 1);
	ctx.quadraticCurveTo(-5, -10, -2.500, -19);
	ctx.quadraticCurveTo(4, -11, 8.500, 1);
	ctx.quadraticCurveTo(0, 4.500, -8.500, 1);
	ctx.fillStyle = color;
	ctx.fill();
	ctx.beginPath();
	ctx.moveTo(-2.500, -19);
	ctx.quadraticCurveTo(4, -11, 8.500, 1);
	ctx.quadraticCurveTo(5.500, 2.600, 2.500, 2.700);
	ctx.quadraticCurveTo(2, -9, -2.500, -19);
	ctx.fillStyle = shade(color, -0.25);
	ctx.fill();
	if (crown) {
		shape(ctx, '#f4bf3a', [[-8.500, 2], [-9.500, -6], [-5.500, -2.500], [-3, -8], [0, -2.500], [3, -8], [5.500, -2.500], [9.500, -6], [8.500, 2], [0, 4]]);
		oval(ctx, 0, 0.4, 1.4, 1.4, '#d8392f');
	}
}

export const isGnome = (type: UnitId): type is GnomeId => type in LOOKS;

/** Anybody who's after your look. */
export function drawUnit(ctx: CanvasRenderingContext2D, type: UnitId, pose: Pose) {
	if (isGnome(type)) return drawGnome(ctx, type, pose);
	ctx.save();
	ctx.scale(pose.face, 1);
	CREATURES[type].draw(ctx, pose);
	ctx.restore();
}

function drawGnome(ctx: CanvasRenderingContext2D, type: GnomeId, pose: Pose) {
	const look = LOOKS[type];
	const { time, moving, face, sinceHit } = pose;
	const boots = '#3a2a20';

	ctx.save();
	ctx.scale(look.scale, look.scale);
	oval(ctx, 2, 0, 10, 4.6, 'rgba(28,38,58,.24)');

	if (pose.under) {
		const wiggle = Math.sin(time * 14) * 0.8;
		oval(ctx, 0, -2, 13, 6.5, '#6b4a30');
		oval(ctx, -2, -4 + wiggle, 9, 5, '#8a6240');
		for (const [x, y] of [[-8, -6], [6, -7], [1, -9]]) oval(ctx, x, y - wiggle, 2.2, 1.8, '#9c7450');
		ctx.restore();
		return;
	}

	ctx.scale(face, 1);
	const swing = Math.max(0, 1 - sinceHit / 0.3);
	const stride = moving ? Math.sin(time * 11) : 0;
	const bob = moving ? Math.abs(Math.cos(time * 11)) * 1.8 : Math.sin(time * 2.2) * 0.35;
	const flying = look.gear === 'balloons';

	if (flying) {
		for (const [i, color] of ['#f3c94c', '#e56b8b', '#5fa8d8'].entries()) {
			const x = -9 + i * 9 + Math.sin(time * 1.6 + i) * 1.5;
			const y = -66 - (i === 1 ? 9 : 0) + Math.cos(time * 1.8 + i) * 1.4;
			stroke(ctx, 'rgba(255,255,255,.8)', 0.9, [[0, -26], [x, y + 10]]);
			oval(ctx, x, y, 8, 10, color);
			oval(ctx, x - 2.500, y - 3.500, 2, 3, 'rgba(255,255,255,.6)', 0.4);
		}
	}
	if (look.gear === 'barrow') {
		const push = swing * 4;
		stroke(ctx, '#7a4e2c', 2.4, [[3, -9], [14 + push, -7]]);
		shape(ctx, '#7b8798', [[9 + push, -15], [28 + push, -15], [24 + push, -4], [13 + push, -4]]);
		shape(ctx, '#9aa6b6', [[9 + push, -15], [28 + push, -15], [26.500 + push, -12], [11 + push, -12]]);
		for (const [x, y] of [[13, -16], [18, -18], [23, -16]]) oval(ctx, x + push, y, 3.6, 3.2, '#8a6240');
		oval(ctx, 24 + push, -2.500, 4, 4, '#3a2a20');
		oval(ctx, 24 + push, -2.500, 1.5, 1.5, '#c0c7d1');
	}
	// The sack, over the shoulder; fat once it's full.
	if (look.gear === 'sack') {
		const fat = pose.loaded ? 1.5 : 0.9;
		oval(ctx, -8, -14 - bob, 5.500 * fat, 6.500 * fat, '#c2a06a', 0.3);
		if (pose.loaded) oval(ctx, -9, -20 - bob, 2.4, 1.8, '#8a6a3c');
	}

	const dangle = flying ? Math.sin(time * 2) * 1.5 : 0;
	oval(ctx, -4 + stride * 3.4 + dangle, -1.6 - Math.max(0, stride) * 2, 4.2, 2.7, boots);
	oval(ctx, 4 - stride * 3.4 + dangle, -1.6 - Math.max(0, -stride) * 2, 4.2, 2.7, boots);

	ctx.translate(0, -bob);
	// Body.
	ctx.beginPath();
	ctx.moveTo(-8, -3);
	ctx.quadraticCurveTo(-9.500, -15, -4, -17);
	ctx.lineTo(4, -17);
	ctx.quadraticCurveTo(9.500, -15, 8, -3);
	ctx.quadraticCurveTo(0, 0, -8, -3);
	ctx.fillStyle = look.coat;
	ctx.fill();
	ctx.beginPath();
	ctx.moveTo(3, -17);
	ctx.lineTo(4, -17);
	ctx.quadraticCurveTo(9.500, -15, 8, -3);
	ctx.quadraticCurveTo(5.500, -2, 3, -1.700);
	ctx.fillStyle = shade(look.coat, -0.22);
	ctx.fill();
	ctx.fillStyle = '#4a3322';
	ctx.fillRect(-8.300, -7.400, 16.600, 2.300);
	ctx.fillStyle = '#f0c24a';
	ctx.fillRect(-0.500, -7.900, 3.300, 3.300);

	// Face, beard, nose.
	oval(ctx, 1, -18.500, 6.800, 5.800, look.skin);
	ctx.beginPath();
	ctx.moveTo(-6, -18);
	ctx.quadraticCurveTo(-6, -8, 1.500, -6.500);
	ctx.quadraticCurveTo(8.500, -8, 8, -18);
	ctx.quadraticCurveTo(1.500, -14, -6, -18);
	ctx.fillStyle = look.beard;
	ctx.fill();
	if (type === 'sneak') {
		ctx.fillStyle = '#26232f';
		ctx.fillRect(-5, -21.500, 12.500, 3.200);
		ctx.fillStyle = '#ffffff';
		ctx.fillRect(1, -20.600, 1.700, 1.500);
		ctx.fillRect(5, -20.600, 1.700, 1.500);
	} else {
		ctx.fillStyle = '#2b2430';
		ctx.fillRect(1, -20.400, 1.500, 1.900);
		ctx.fillRect(5, -20.400, 1.500, 1.900);
	}
	oval(ctx, 4, -17, 2.6, 2.2, '#e58f6c');
	ctx.save();
	ctx.translate(0.500, -22);
	if (type === 'mole') {
		// Miner's helmet with a lamp.
		oval(ctx, 0, 0, 8.500, 6.500, look.hat);
		ctx.fillStyle = shade(look.hat, -0.25);
		ctx.fillRect(-9, 0.500, 19, 2);
		oval(ctx, 6, -2.500, 2.6, 2.6, '#fff2a8');
	} else drawHat(ctx, look.hat, look.crown);
	ctx.restore();

	// Arm and tool.
	const lift = swing > 0 ? -0.9 + (1 - swing) * 2 : moving ? stride * 0.25 : 0;
	ctx.save();
	ctx.translate(6, -13);
	ctx.rotate(lift);
	stroke(ctx, shade(look.coat, -0.1), 4, [[0, 0], [5, 3]]);
	if (look.gear === 'pick') {
		stroke(ctx, '#8a5a34', 2, [[4, 7], [9, -9]]);
		stroke(ctx, '#c0c7d1', 2.6, [[3.500, -9], [9, -10], [14, -6]]);
	} else if (look.gear === 'mace') {
		stroke(ctx, '#7a4e2c', 2.4, [[4, 7], [10, -9]]);
		oval(ctx, 10.500, -11, 4.600, 4.600, '#f4bf3a');
		oval(ctx, 9.500, -12, 1.600, 1.600, '#fff0b8');
	} else if (look.gear === 'claws') {
		for (const a of [-3, 0, 3]) stroke(ctx, '#e8e2d2', 1.700, [[6, 3], [11, 3 + a]]);
	}
	oval(ctx, 5.500, 3.200, 2.300, 2.200, look.skin);
	ctx.restore();

	ctx.restore();
}

/** Height above its feet where a unit's health bar goes, in zoom-1 pixels. */
export const headroom = (type: UnitId) => (isGnome(type) ? (LOOKS[type].gear === 'balloons' ? 88 : 46) * LOOKS[type].scale : CREATURES[type].tall);
/** And how wide that is. */
export const barWidth = (type: UnitId) => (type === 'king' ? 54 : isGnome(type) ? 24 : (CREATURES[type].bar ?? 24));
