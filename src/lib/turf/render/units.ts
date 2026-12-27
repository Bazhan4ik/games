import type { ResourceId } from '../resources.ts';
import type { UnitId } from '../units.ts';
import { CREATURES } from './creatures.ts';
import { oval, shape, stroke, type Pose } from './ink.ts';
import { shade } from './iso.ts';
import { HIT, type Tool } from './villagers.ts';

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

/** The tall pointed hat; also flies off on its own when its gnome is beaten. */
export function drawHat(ctx: CanvasRenderingContext2D, color: string, crown = false) {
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

/** Anybody who's after your base. */
export function drawUnit(ctx: CanvasRenderingContext2D, type: UnitId, pose: Pose) {
	if (isGnome(type)) return drawGnome(ctx, type, pose);
	ctx.save();
	ctx.scale(pose.face, 1);
	CREATURES[type].draw(ctx, pose);
	ctx.restore();
}

function drawGnome(ctx: CanvasRenderingContext2D, type: GnomeId, pose: Pose) {
	const base = LOOKS[type];
	const { time, moving, face, sinceHit, stone } = pose;
	const grey = (color: string, tone: string) => (stone ? tone : color);
	const look = { hat: grey(base.hat, '#8f97a5'), coat: grey(base.coat, '#7c8492'), beard: grey(base.beard, '#c9ced7'), skin: grey(base.skin, '#adb4c0') };
	const boots = grey('#3a2a20', '#69707e');

	ctx.save();
	ctx.scale(base.scale, base.scale);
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
	const flying = base.gear === 'balloons' && !stone;

	if (flying) {
		for (const [i, color] of ['#f3c94c', '#e56b8b', '#5fa8d8'].entries()) {
			const x = -9 + i * 9 + Math.sin(time * 1.6 + i) * 1.5;
			const y = -66 - (i === 1 ? 9 : 0) + Math.cos(time * 1.8 + i) * 1.4;
			stroke(ctx, 'rgba(255,255,255,.8)', 0.9, [[0, -26], [x, y + 10]]);
			oval(ctx, x, y, 8, 10, color);
			oval(ctx, x - 2.500, y - 3.500, 2, 3, 'rgba(255,255,255,.6)', 0.4);
		}
	}
	if (base.gear === 'barrow') {
		const push = swing * 4;
		stroke(ctx, grey('#7a4e2c', '#767d8b'), 2.4, [[3, -9], [14 + push, -7]]);
		shape(ctx, grey('#7b8798', '#8f97a5'), [[9 + push, -15], [28 + push, -15], [24 + push, -4], [13 + push, -4]]);
		shape(ctx, grey('#9aa6b6', '#a8afbb'), [[9 + push, -15], [28 + push, -15], [26.500 + push, -12], [11 + push, -12]]);
		for (const [x, y] of [[13, -16], [18, -18], [23, -16]]) oval(ctx, x + push, y, 3.6, 3.2, grey('#8a6240', '#9aa1ae'));
		oval(ctx, 24 + push, -2.500, 4, 4, grey('#3a2a20', '#69707e'));
		oval(ctx, 24 + push, -2.500, 1.5, 1.5, grey('#c0c7d1', '#adb4c0'));
	}
	// The sack, over the shoulder; fat once it's full.
	if (base.gear === 'sack') {
		const fat = pose.loaded ? 1.5 : 0.9;
		oval(ctx, -8, -14 - bob, 5.500 * fat, 6.500 * fat, grey('#c2a06a', '#a1a8b4'), 0.3);
		if (pose.loaded) oval(ctx, -9, -20 - bob, 2.4, 1.8, grey('#8a6a3c', '#8f97a5'));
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
	ctx.fillStyle = grey('#4a3322', '#6d7483');
	ctx.fillRect(-8.300, -7.400, 16.600, 2.300);
	ctx.fillStyle = grey('#f0c24a', '#a8afbb');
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
	if (type === 'sneak' && !stone) {
		ctx.fillStyle = '#26232f';
		ctx.fillRect(-5, -21.500, 12.500, 3.200);
		ctx.fillStyle = '#ffffff';
		ctx.fillRect(1, -20.600, 1.700, 1.500);
		ctx.fillRect(5, -20.600, 1.700, 1.500);
	} else {
		ctx.fillStyle = grey('#2b2430', '#6d7483');
		ctx.fillRect(1, -20.400, 1.500, 1.900);
		ctx.fillRect(5, -20.400, 1.500, 1.900);
	}
	oval(ctx, 4, -17, 2.6, 2.2, grey('#e58f6c', '#b9bfca'));
	ctx.save();
	ctx.translate(0.500, -22);
	if (type === 'mole') {
		// Miner's helmet with a lamp.
		oval(ctx, 0, 0, 8.500, 6.500, look.hat);
		ctx.fillStyle = shade(look.hat, -0.25);
		ctx.fillRect(-9, 0.500, 19, 2);
		oval(ctx, 6, -2.500, 2.6, 2.6, grey('#fff2a8', '#c9ced7'));
	} else drawHat(ctx, look.hat, base.crown && !stone);
	ctx.restore();

	// Arm and tool.
	const lift = swing > 0 ? -0.9 + (1 - swing) * 2 : moving ? stride * 0.25 : 0;
	ctx.save();
	ctx.translate(6, -13);
	ctx.rotate(lift);
	stroke(ctx, shade(look.coat, -0.1), 4, [[0, 0], [5, 3]]);
	if (base.gear === 'pick') {
		stroke(ctx, grey('#8a5a34', '#7c8492'), 2, [[4, 7], [9, -9]]);
		stroke(ctx, grey('#c0c7d1', '#adb4c0'), 2.6, [[3.500, -9], [9, -10], [14, -6]]);
	} else if (base.gear === 'mace') {
		stroke(ctx, grey('#7a4e2c', '#7c8492'), 2.4, [[4, 7], [10, -9]]);
		oval(ctx, 10.500, -11, 4.600, 4.600, grey('#f4bf3a', '#adb4c0'));
		oval(ctx, 9.500, -12, 1.600, 1.600, grey('#fff0b8', '#c9ced7'));
	} else if (base.gear === 'claws') {
		for (const a of [-3, 0, 3]) stroke(ctx, grey('#e8e2d2', '#c9ced7'), 1.700, [[6, 3], [11, 3 + a]]);
	}
	oval(ctx, 5.500, 3.200, 2.300, 2.200, look.skin);
	ctx.restore();

	ctx.restore();
}

/** Height above its feet where a unit's health bar goes, in zoom-1 pixels. */
export const headroom = (type: UnitId) => (isGnome(type) ? (LOOKS[type].gear === 'balloons' ? 88 : 46) * LOOKS[type].scale : CREATURES[type].tall);
/** And how wide that is. */
export const barWidth = (type: UnitId) => (type === 'king' ? 54 : isGnome(type) ? 24 : (CREATURES[type].bar ?? 24));

const LOADS: Partial<Record<ResourceId, string[]>> = { coal: ['#33323c', '#23222a', '#474857'], iron: ['#b0563a', '#8f4029', '#d27a55'], steel: ['#a9b8cc', '#8296ae', '#c9d6e6'] };

/** A villager, on its way somewhere, with `swing` (0–1) using a tool, or behind a `barrow` with something in it (or null). */
export function drawVillager(ctx: CanvasRenderingContext2D, seed: number, time: number, moving: boolean, face: 1 | -1, tool: Tool, swing: number | null, barrow?: ResourceId | null) {
	const shirt = ['#c9604a', '#4c7fa8', '#d0a13d', '#6a9a55', '#8d6aa0'][seed % 5];
	const skin = ['#efb98d', '#c98d62', '#8c5a3c'][seed % 3];
	const stride = moving ? Math.sin(time * 9 + seed) : 0;
	ctx.save();
	ctx.scale(face, 1);
	oval(ctx, 1.500, 0, 7, 3.200, 'rgba(28,38,58,.22)');
	stroke(ctx, '#4d4a5c', 3.200, [[-1.500, -10], [-2 + stride * 3, -1]]);
	stroke(ctx, '#3d3a4a', 3.200, [[1.500, -10], [2 - stride * 3, -1]]);
	if (barrow !== undefined) {
		// Behind the arms, in front of the legs.
		oval(ctx, 17, 0, 9, 3, 'rgba(28,38,58,.2)');
		const jolt = moving ? Math.abs(Math.sin(time * 9 + seed)) * 0.8 : 0;
		const [body, dark, light] = LOADS[barrow ?? 'coins'] ?? [];
		if (body) {
			if (barrow === 'steel') for (const [i, color] of [dark, body, light].entries()) shape(ctx, color, [[10 + i, -13 - i * 1.800 - jolt], [25 - i, -13 - i * 1.800 - jolt], [25 - i, -11 - i * 1.800 - jolt], [10 + i, -11 - i * 1.800 - jolt]]);
			else for (const [x, y, r, color] of [[13, -13, 3.400, body], [21, -13, 3.200, dark], [17, -14.500, 3.800, body], [18.500, -16, 1.800, light]] as const) oval(ctx, x, y - jolt, r, r * 0.850, color);
		}
		shape(ctx, '#8a5a34', [[8, -13 - jolt], [27, -13 - jolt], [23.500, -5], [12, -5]]);
		shape(ctx, '#a97446', [[8, -13 - jolt], [27, -13 - jolt], [26, -10.500 - jolt], [9.500, -10.500 - jolt]]);
		stroke(ctx, '#6b4a30', 2, [[3, -11], [12, -7], [22, -4]]);
		oval(ctx, 23, -3, 3.200, 3.200, '#3a2a20');
		oval(ctx, 23, -3, 1.200, 1.200, '#c0c7d1');
	}
	shape(ctx, shirt, [[-5, -9], [-4, -20], [4, -20], [5, -9]]);
	shape(ctx, shade(shirt, -0.22), [[1.500, -9], [2, -20], [4, -20], [5, -9]]);
	oval(ctx, 0.500, -24, 4.600, 4.800, skin);
	oval(ctx, 0, -27.500, 7.500, 2.200, '#e0b95a');
	oval(ctx, 0, -29, 4, 2.800, '#e9c76c');
	if (barrow !== undefined) stroke(ctx, shade(shirt, -0.12), 3, [[1, -18], [4.500, -11.500]]);
	if (swing !== null) {
		// Slowly up over the shoulder, fast down on it, then a moment's rest.
		const up = swing < 0.42 ? swing / 0.42 : swing < HIT ? 1 - (swing - 0.42) / (HIT - 0.42) : 0;
		ctx.translate(2.500, -17);
		ctx.rotate(0.55 - up * 2.3);
		stroke(ctx, shade(shirt, -0.1), 3, [[0, 0], [6, 0]]);
		stroke(ctx, '#8a5a34', 1.900, [[4, 0], [17, 0]]);
		if (tool === 'axe') shape(ctx, '#c0c7d1', [[13.500, -0.500], [17.500, -0.500], [19, 6], [12, 6]]);
		else if (tool === 'pick') stroke(ctx, '#aab2be', 2.400, [[13, -6], [17, 0], [14, 7]]);
		else if (tool === 'hoe') stroke(ctx, '#aab2be', 2.8, [[16.5, 0], [16, 6.5]]);
		else {
			ctx.fillStyle = '#8d95a3';
			ctx.fillRect(14, -3.500, 4.500, 7.500);
		}
		oval(ctx, 6.500, 0, 2, 2, skin);
	}
	ctx.restore();
}
