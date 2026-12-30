import type { defence } from '../../buildings/defence.ts';
import { shade, type Pen } from '../iso.ts';
import { boulder } from '../props.ts';
import { bricks, DARK_WOOD, glow, recoil, smoke, STONE, turned, wheel, WOOD } from '../parts.ts';
import type { ArtFor } from './art.ts';

/** Both arms and the post of a piece of fence, in the order they have to be drawn. */
function fence(pen: Pen, links: number, post: () => void, arm: (x1: number, y1: number, x2: number, y2: number, alongX: boolean) => void) {
	pen.roundShadow(0.52, 0.5, 0.2);
	if (links & 4) arm(0, 0.5, 0.5, 0.5, true);
	if (links & 8) arm(0.5, 0, 0.5, 0.5, false);
	post();
	if (links & 1) arm(0.5, 0.5, 1, 0.5, true);
	if (links & 2) arm(0.5, 0.5, 0.5, 1, false);
}

export const defenceArt: ArtFor<typeof defence> = {
	catapult: [
		{
			tall: 1.4,
			draw(pen) {
				pen.face([[0.2, 0.4, 0], [1.4, 0.14, 0], [1.88, 1, 0], [1.5, 1.8, 0], [0.5, 1.84, 0], [0.12, 1.1, 0]], '#b99a68');
				pen.roundShadow(1.04, 0.98, 0.62);
				for (const [x, y, r] of [[0.3, 1.5, 0.12], [0.5, 1.68, 0.13], [0.42, 1.56, 0.1]]) pen.ball(x, y, r === 0.1 ? 0.26 : 0.1, r, '#9aa1ae');
			},
			animate(pen, { angle, sinceShot }) {
				const { at, dx, dy, near } = turned(angle);
				// The arm flings up, then is slowly wound back.
				const up = sinceShot < 0.1 ? sinceShot / 0.1 : Math.max(0, 1 - (sinceShot - 0.1) / 2);
				const side = (s: number) => {
					for (const d of [-0.52, 0.52]) {
						const [x, y] = at(d, s * 0.4, 0);
						wheel(pen, x, y, 0.2, 0.2, dx, dy);
					}
					pen.line([at(-0.74, s * 0.32, 0.26), at(0.74, s * 0.32, 0.26)], s === near ? WOOD : DARK_WOOD, 7, 'butt');
					pen.line([at(0.3, s * 0.32, 0.26), at(0.1, s * 0.32, 0.98)], s === near ? WOOD : DARK_WOOD, 5.5);
					pen.line([at(-0.3, s * 0.32, 0.26), at(0.1, s * 0.32, 0.92)], shade(DARK_WOOD, -0.1), 3.5);
				};
				const arm = () => {
					const a = 0.2 + up * 1.3;
					const tip = at(0.05 - Math.cos(a) * 0.92, 0, 0.32 + Math.sin(a) * 0.92);
					pen.line([at(0.05, 0, 0.32), tip], '#c08a50', 5.5);
					pen.ball(...tip, 0.13, DARK_WOOD, 0.7);
					if (up < 0.1) pen.ball(tip[0], tip[1], tip[2] + 0.11, 0.15, '#9aa1ae');
				};
				side(-near);
				for (const d of [-0.7, 0.7]) pen.line([at(d, -0.32, 0.26), at(d, 0.32, 0.26)], DARK_WOOD, 6, 'butt');
				pen.line([at(0.05, -0.32, 0.32), at(0.05, 0.32, 0.32)], '#e2cfa2', 8, 'butt');
				arm();
				pen.line([at(0.1, -0.36, 0.98), at(0.1, 0.36, 0.98)], DARK_WOOD, 6.5);
				side(near);
			}
		},
		{
			tall: 2.7,
			draw(pen) {
				pen.disc(1, 1, 0, 0.92, '#a88f66');
				pen.roundShadow(1.04, 0.98, 0.78);
				pen.drum(1, 1, 0, 0.8, 0.1, STONE);
				for (const [x, y, r] of [[0.24, 1.62, 0.16], [0.52, 1.8, 0.14], [0.42, 1.62, 0.12]]) boulder(pen, x, y, r, '#9aa1ae');
			},
			animate(pen, { angle, sinceShot }) {
				const { at, near } = turned(angle);
				// The weight drops and the long arm swings over; then it's winched down again.
				const up = sinceShot < 0.22 ? sinceShot / 0.22 : Math.max(0, 1 - (sinceShot - 0.22) / 2.6);
				const a = -0.62 + up * 2.3;
				const pivot = 1.42;
				const on = (d: number, side = 0, drop = 0) => at(-Math.cos(a) * d, side, pivot + Math.sin(a) * d - drop);
				const frame = (s: number) => {
					const color = s === near ? WOOD : DARK_WOOD;
					pen.line([at(-0.7, s * 0.3, 0.14), at(0.7, s * 0.3, 0.14)], color, 6.5, 'butt');
					pen.line([at(-0.5, s * 0.3, 0.14), at(0, s * 0.24, pivot)], color, 5);
					pen.line([at(0.5, s * 0.3, 0.14), at(0, s * 0.24, pivot)], shade(color, -0.12), 5);
					pen.line([at(-0.26, s * 0.3, 0.78), at(0.26, s * 0.3, 0.78)], shade(color, 0.12), 3);
				};
				frame(-near);
				for (const d of [-0.6, 0.6]) pen.line([at(d, -0.3, 0.14), at(d, 0.3, 0.14)], DARK_WOOD, 5, 'butt');
				pen.line([on(-0.42), on(1.36)], '#c08a50', 5);
				// The weight, and the sling.
				const [x, y, z] = on(-0.42, 0, 0.42);
				pen.line([on(-0.42), [x, y, z + 0.2]], '#4d4438', 2);
				pen.box(x - 0.2, y - 0.2, z - 0.16, 0.4, 0.4, 0.38, '#7b6a55', '#8d95a3');
				const tip = on(1.36);
				pen.line([tip, [tip[0], tip[1], Math.max(0.12, tip[2] - 0.22)]], '#e2cfa2', 1.6);
				if (up < 0.08) pen.ball(tip[0], tip[1], Math.max(0.16, tip[2] - 0.2), 0.16, '#9aa1ae');
				pen.line([at(0, -0.28, pivot), at(0, 0.28, pivot)], '#5d6474', 5);
				frame(near);
			}
		},
		{
			tall: 1.7,
			draw(pen) {
				pen.shadow(0.1, 0.1, 1.8, 1.8, 0.4);
				// A round wall of brick with the barrel in the middle.
				pen.drum(1, 1, 0, 0.94, 0.34, '#9c5743');
				pen.drum(1, 1, 0.34, 0.96, 0.07, '#d9cdbf');
				pen.disc(1, 1, 0.415, 0.76, '#5b5148');
				for (const [x, y] of [[0.42, 1.28], [0.6, 1.46], [1.52, 0.62]]) {
					pen.drum(x, y, 0.42, 0.09, 0.16, '#3d4252');
					pen.ball(x, y, 0.6, 0.09, '#4b5163');
				}
			},
			animate(pen, { time, angle, sinceShot }) {
				const { at, dx, dy, near } = turned(angle);
				const kick = recoil(sinceShot, 0.5) * 0.14;
				const steel = '#56637a';
				const on = (d: number): [number, number, number] => at(d * 0.62 - kick * 0.4, 0, 0.62 + d * 0.92 - kick);
				const cheek = (s: number) => pen.face([at(-0.34, s * 0.24, 0.42), at(0.36, s * 0.24, 0.42), at(0.16, s * 0.24, 0.92), at(-0.14, s * 0.24, 0.92)], s === near ? '#c98a1b' : '#8f6212');
				cheek(-near);
				pen.line([on(-0.1), on(0.74)], shade(steel, -0.3), 27, 'butt');
				pen.line([on(-0.1), on(0.74)], steel, 20, 'butt');
				pen.line([on(-0.06), on(0.72)], shade(steel, 0.32), 4, 'butt');
				pen.line([on(0.66), on(0.78)], shade(steel, -0.12), 30, 'butt');
				const [x, y, z] = on(0.8);
				pen.disc(x, y, z, 0.24, '#1d1f2b');
				cheek(near);
				if (sinceShot < 0.9) smoke(pen, x + dx * 0.1, y + dy * 0.1, z, time * 2);
			}
		}
	],
	crossbow: [
		{
			tall: 1.3,
			draw(pen) {
				pen.shadow(0.3, 0.3, 1.4, 1.4, 0.2);
				pen.drum(1, 1, 0, 0.8, 0.12, '#b39a74');
				pen.drum(1, 1, 0.12, 0.62, 0.08, WOOD);
				// Spare bolts in a barrel.
				pen.drum(0.34, 1.7, 0, 0.13, 0.28, '#8f5d34');
				for (const [x, y] of [[0.3, 1.68], [0.38, 1.72], [0.34, 1.64]]) pen.line([[x, y, 0.2], [x + 0.02, y, 0.62]], '#d9ad70', 2.2);
			},
			animate(pen, { angle, sinceShot }) {
				const { at, near } = turned(angle);
				const kick = recoil(sinceShot, 0.25) * 0.08;
				// The string snaps forward and is drawn back bit by bit.
				const drawn = Math.min(1, Math.max(0, (sinceShot - 0.2) / 1.1));
				const z = 0.82;
				for (const [d, s] of [[-0.4, 0], [0.3, -0.36], [0.3, 0.36]]) pen.line([at(d, s, 0.2), at(0, 0, z - 0.1)], DARK_WOOD, 5);
				const limb = (s: number) => {
					const bend = 0.12 + drawn * 0.1;
					const tip = at(0.48 - bend - kick, s * 0.78, z + 0.02);
					pen.line([at(0.55 - kick, 0, z), at(0.53 - kick, s * 0.42, z + 0.03), tip], '#6b4a30', 6.5);
					pen.line([at(0.55 - kick, 0, z + 0.03), at(0.53 - kick, s * 0.42, z + 0.06), tip], '#b07a48', 2.6);
					pen.line([tip, at(0.3 - drawn * 0.62 - kick, 0, z + 0.06)], '#f4ecd8', 1.5);
				};
				limb(-near);
				pen.line([at(-0.72 - kick, 0, z - 0.04), at(0.66 - kick, 0, z - 0.02)], DARK_WOOD, 9, 'butt');
				pen.line([at(-0.72 - kick, 0, z), at(0.66 - kick, 0, z + 0.02)], WOOD, 5.5, 'butt');
				if (drawn > 0.95) {
					pen.line([at(-0.3, 0, z + 0.08), at(0.78, 0, z + 0.08)], '#ecd09a', 3);
					pen.line([at(0.76, 0, z + 0.08), at(0.92, 0, z + 0.08)], '#8a92a0', 4.5);
				}
				limb(near);
			}
		},
		{
			tall: 1.2,
			draw(pen) {
				pen.shadow(0.15, 0.15, 1.7, 1.7, 0.3);
				pen.drum(1, 1, 0, 0.84, 0.16, STONE);
				pen.drum(1, 1, 0.16, 0.66, 0.1, '#8d95a3');
				for (const [x, y] of [[0.3, 1.62], [0.46, 1.74], [0.4, 1.66]]) pen.ball(x, y, x === 0.4 ? 0.22 : 0.09, 0.09, '#3d4252');
			},
			animate(pen, { angle, sinceShot }) {
				const metal = '#4b5163';
				const { at, dx, dy, near } = turned(angle);
				const kick = recoil(sinceShot) * 0.16;
				const on = (d: number, z: number) => at(d - kick, 0, z);
				const side = (s: number) => {
					const [x, y] = at(0, s * 0.27, 0);
					wheel(pen, x, y, 0.47, 0.25, dx, dy);
				};
				// Muzzle visible only when it points towards us.
				const muzzle = () => pen.ball(...on(0.76, 0.815), 0.17, '#1d1f2b');
				side(-near);
				if (dx + dy < 0) muzzle();
				pen.line([on(-0.34, 0.56), on(0.72, 0.8)], shade(metal, -0.3), 19, 'butt');
				pen.line([on(-0.34, 0.6), on(0.72, 0.84)], metal, 14, 'butt');
				pen.line([on(-0.3, 0.68), on(0.7, 0.92)], shade(metal, 0.3), 3.5, 'butt');
				pen.line([on(0.62, 0.785), on(0.76, 0.815)], shade(metal, -0.15), 22, 'butt');
				pen.ball(...on(-0.36, 0.56), 0.25, metal);
				if (dx + dy >= 0) muzzle();
				side(near);
			}
		},
		{
			tall: 1.5,
			draw(pen) {
				pen.shadow(0.08, 0.08, 1.84, 1.84, 0.35);
				pen.drum(1, 1, 0, 0.92, 0.14, '#8d95a3');
				pen.drum(1, 1, 0.14, 0.74, 0.12, '#5d6a80');
				for (let i = 0; i < 12; i++) pen.disc(1 + Math.cos((i / 12) * Math.PI * 2) * 0.66, 1 + Math.sin((i / 12) * Math.PI * 2) * 0.66, 0.265, 0.035, '#a9b8cc');
				// Shells, standing ready.
				for (const [x, y] of [[0.16, 1.72], [0.3, 1.84], [0.34, 1.68]]) {
					pen.drum(x, y, 0, 0.07, 0.24, '#d3a13c');
					pen.cone(x, y, 0.24, 0.07, 0.14, '#7b8aa0');
				}
			},
			animate(pen, { angle, sinceShot }) {
				const steel = '#7488a3';
				const { at, near, dx, dy } = turned(angle);
				const kick = recoil(sinceShot, 0.45) * 0.3;
				const cheek = (s: number) => {
					const color = s === near ? shade(steel, -0.08) : shade(steel, -0.35);
					pen.face([at(-0.5, s * 0.25, 0.26), at(0.36, s * 0.25, 0.26), at(0.2, s * 0.25, 0.86), at(-0.12, s * 0.25, 0.86)], color);
					pen.ball(...at(0.04, s * 0.27, 0.72), 0.07, '#c3d0e0');
				};
				const on = (d: number, side = 0): [number, number, number] => at(d - kick, side, 0.7 + d * 0.16);
				const muzzle = () => pen.ball(...on(1.13), 0.095, '#1d1f2b');
				cheek(-near);
				if (dx + dy < 0) muzzle();
				// A long barrel, thicker towards the back.
				pen.line([on(-0.45), on(0.35)], shade(steel, -0.32), 19, 'butt');
				pen.line([on(-0.45), on(0.35)], steel, 14, 'butt');
				pen.line([on(0.3), on(1.1)], shade(steel, -0.32), 12, 'butt');
				pen.line([on(0.3), on(1.1)], steel, 8, 'butt');
				pen.line([on(-0.4), on(1.06)], shade(steel, 0.45), 2, 'butt');
				pen.line([on(1), on(1.12)], shade(steel, -0.1), 14, 'butt');
				pen.ball(...on(-0.48), 0.2, shade(steel, -0.15));
				if (dx + dy >= 0) muzzle();
				cheek(near);
			}
		}
	],
	kettle: [
		{
			tall: 1.1,
			draw(pen) {
				pen.disc(0.5, 0.5, 0, 0.46, '#7d7264');
				pen.roundShadow(0.52, 0.5, 0.34);
				for (const [x, y] of [[0.24, 0.36], [0.4, 0.2], [0.68, 0.24], [0.8, 0.48], [0.68, 0.74], [0.4, 0.8], [0.22, 0.62]]) boulder(pen, x, y, 0.1, '#8d95a3');
				for (const [a, b] of [[0.3, 0.66], [0.66, 0.6]]) pen.line([[a, b, 0.05], [1 - a, 1 - b, 0.12]], DARK_WOOD, 4);
			},
			animate(pen, { time, angle, sinceShot }) {
				const { at } = turned(angle, 0.5);
				const tip = recoil(sinceShot, 0.7) * 0.16;
				const flicker = Math.sin(time * 9) * 0.03;
				pen.cone(0.5, 0.5, 0.08, 0.2, 0.3 + flicker, '#f0702a');
				pen.cone(0.46, 0.56, 0.08, 0.11, 0.2 - flicker, '#ffc04a');
				pen.line([at(0, -0.36, 0), at(0, -0.3, 0.78)], DARK_WOOD, 3.6);
				const [x, y] = at(tip, 0, 0);
				pen.ball(x, y, 0.52, 0.3, '#3d4252', 0.86);
				pen.disc(x + tip * 0.3, y, 0.7 - tip * 0.3, 0.2, '#5d6474');
				pen.disc(x + tip * 0.3, y, 0.7 - tip * 0.3, 0.16, '#17121b');
				for (let i = 0; i < 3; i++) {
					const t = (time * 0.7 + i / 3) % 1;
					pen.ball(x + Math.cos(i * 2.3) * 0.08, y + Math.sin(i * 2.3) * 0.08, 0.72, 0.03 + t * 0.03, '#3a2f3a');
				}
				pen.line([at(0, 0.36, 0), at(0, 0.3, 0.78)], WOOD, 3.6);
				pen.line([at(0, -0.32, 0.76), at(0, 0.32, 0.76)], '#5d6474', 3);
				smoke(pen, x, y, 0.8, time * 0.7);
			}
		},
		{
			tall: 1.4,
			draw(pen) {
				pen.roundShadow(0.52, 0.5, 0.42);
				pen.drum(0.5, 0.5, 0, 0.44, 0.12, '#8d95a3');
				for (const [x, y, c] of [[0.24, 0.56, '#c9512c'], [0.4, 0.76, '#c9512c']] as const) {
					pen.drum(x, y, 0.12, 0.12, 0.46, c);
					pen.ball(x, y, 0.58, 0.16, c, 0.5);
					pen.drum(x, y, 0.62, 0.03, 0.08, '#3d4252');
				}
			},
			animate(pen, { time, angle, sinceShot }) {
				const { at, dx, dy } = turned(angle, 0.5);
				pen.drum(0.54, 0.44, 0.12, 0.12, 0.5, '#5d6a80', 0.1);
				const back = dx + dy < 0;
				const barrel = () => {
					pen.line([at(-0.22, 0, 0.72), at(0.42, 0, 0.78)], '#3d4252', 10, 'butt');
					pen.line([at(-0.22, 0, 0.75), at(0.42, 0, 0.81)], '#7f8ea6', 4, 'butt');
					pen.line([at(0.4, 0, 0.78), at(0.56, 0, 0.8)], '#c98a1b', 12, 'butt');
				};
				const flame = () => {
					if (sinceShot > 0.6) return pen.ball(...at(0.6, 0, 0.8), 0.045 + Math.sin(time * 12) * 0.012, '#7fc4ff');
					for (let i = 0; i < 9; i++) {
						const t = (time * 2.6 + i / 9) % 1;
						pen.ctx.globalAlpha *= 1 - t * 0.8;
						pen.ball(...at(0.6 + t * 1.7, Math.sin(i * 2.7) * 0.16 * t, 0.8 - t * 0.3), 0.08 + t * 0.2, t < 0.35 ? '#fff0b8' : t < 0.65 ? '#ffb347' : '#e8622a');
						pen.ctx.globalAlpha /= 1 - t * 0.8;
					}
				};
				if (back) flame();
				barrel();
				pen.ball(...at(-0.06, 0, 0.76), 0.17, '#5d6a80');
				if (!back) flame();
			}
		}
	],
	gatling: [
		{
			tall: 1.5,
			draw(pen) {
				pen.shadow(0.06, 0.06, 0.88, 0.88, 0.4);
				bricks(pen, 0.08, 0.08, 0, 0.84, 0.84, 0.34, '#9c5743');
				pen.box(0.05, 0.05, 0.34, 0.9, 0.9, 0.07, '#d9cdbf');
				pen.drum(0.5, 0.5, 0.41, 0.3, 0.06, '#5d6a80');
				pen.box(0.62, 0.7, 0.41, 0.24, 0.18, 0.16, '#6a7a52');
			},
			animate(pen, { time, angle, sinceShot }) {
				const { at, dx, dy, near } = turned(angle, 0.5);
				const firing = sinceShot < 0.5;
				const spin = firing ? time * 22 : 0.4;
				pen.drum(0.5, 0.5, 0.47, 0.09, 0.24, '#3d4252');
				const shield = () => pen.face([at(0.04, -0.3, 0.6), at(0.04, 0.3, 0.6), at(-0.04, 0.24, 1.14), at(-0.04, -0.24, 1.14)], dx + dy > 0 ? '#7f8ea6' : '#5d6a80');
				const barrels = () => {
					for (let i = 0; i < 6; i++) {
						const a = spin + (i * Math.PI) / 3;
						const [s, z] = [Math.cos(a) * 0.065, Math.sin(a) * 0.065];
						pen.line([at(0.05, s, 0.86 + z), at(0.72, s, 0.88 + z)], i % 2 ? '#93a3ba' : '#4b5163', 3, 'butt');
					}
					pen.line([at(0.6, 0, 0.88), at(0.66, 0, 0.88)], '#3d4252', 11, 'butt');
					if (firing) glow(pen, ...at(0.86, 0, 0.88), 15, '255, 214, 120', 0.95);
				};
				if (dx + dy < 0) barrels();
				else shield();
				pen.line([at(-0.42, 0, 0.84), at(0.06, 0, 0.86)], '#c98a1b', 12, 'butt');
				pen.line([at(-0.42, 0, 0.9), at(0.06, 0, 0.92)], '#f0c25a', 3, 'butt');
				const [x, y, z] = at(-0.2, near * 0.12, 0.98);
				pen.box(x - 0.07, y - 0.07, z, 0.14, 0.14, 0.26, '#6a7a52');
				if (dx + dy < 0) shield();
				else barrels();
			}
		}
	],
	tesla: [
		{
			tall: 3,
			draw(pen) {
				pen.shadow(0.14, 0.14, 1.7, 1.7, 1.6);
				pen.drum(1, 1, 0, 0.88, 0.16, '#8d95a3');
				pen.drum(1, 1, 0.16, 0.66, 0.14, '#5d6a80');
				// Copper wire, wound round and round.
				pen.drum(1, 1, 0.3, 0.3, 1.5, '#c4763f', 0.22);
				for (let z = 0.38; z < 1.76; z += 0.1) pen.drum(1, 1, z, 0.31 - ((z - 0.3) / 1.5) * 0.08, 0.025, '#8a4a22');
				for (const [x, y] of [[0.42, 1.3], [1, 1.62], [1.5, 1.1]]) {
					pen.drum(x, y, 0.16, 0.08, 0.42, '#e8dfd0');
					for (const z of [0.26, 0.38, 0.5]) pen.drum(x, y, z, 0.105, 0.03, '#d3c6b0');
					pen.ball(x, y, 0.62, 0.08, '#c4763f');
				}
				pen.drum(1, 1, 1.8, 0.12, 0.22, '#e8dfd0');
				pen.drum(1, 1, 2.02, 0.5, 0.1, '#93a3ba', 0.56);
				pen.drum(1, 1, 2.12, 0.56, 0.1, '#a9b8cc', 0.48);
				pen.ball(1, 1, 2.42, 0.26, '#c3d0e0');
			},
			animate(pen, { time, working, sinceShot }) {
				if (!working) return;
				const hot = sinceShot < 0.3;
				glow(pen, 1, 1, 2.4, hot ? 58 : 30, '150, 205, 255', hot ? 0.95 : 0.4 + Math.sin(time * 5) * 0.1);
				// Small sparks crawl over it.
				for (let i = 0; i < (hot ? 6 : 2); i++) {
					const a = Math.floor(time * 9 + i * 3) * 2.4;
					const r = 0.5;
					pen.line([[1 + Math.cos(a) * 0.2, 1 + Math.sin(a) * 0.2, 2.42], [1 + Math.cos(a + 0.3) * r * 0.7, 1 + Math.sin(a + 0.3) * r * 0.7, 2.5 - (i % 2) * 0.2], [1 + Math.cos(a) * r, 1 + Math.sin(a) * r, 2.2]], '#e4f4ff', 1.6);
				}
			}
		}
	],
	spikes: [
		{
			tall: 0.5,
			draw(pen) {
				pen.face([[0.1, 0.16, 0], [0.86, 0.08, 0], [0.92, 0.86, 0], [0.16, 0.92, 0]], 'rgba(90, 62, 38, .5)');
				for (const [x, y] of [[0.24, 0.24], [0.56, 0.2], [0.82, 0.32], [0.32, 0.5], [0.64, 0.5], [0.2, 0.76], [0.5, 0.78], [0.8, 0.72]]) {
					pen.line([[x, y, 0], [x + 0.05, y - 0.07, 0.3]], '#8a5a34', 3.4);
					pen.line([[x + 0.035, y - 0.05, 0.22], [x + 0.055, y - 0.075, 0.36]], '#e2bb84', 1.8);
				}
			}
		},
		{
			tall: 0.5,
			draw(pen) {
				pen.box(0.07, 0.07, 0, 0.86, 0.86, 0.05, '#5d6a80');
				for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
					const [x, y] = [0.22 + i * 0.28, 0.22 + j * 0.28];
					pen.cone(x, y, 0.05, 0.075, 0.38, '#b9c6d6');
				}
			}
		}
	],
	fence: [
		{
			tall: 0.8,
			draw(pen, { links }) {
				const post = () => {
					pen.line([[0.5, 0.5, 0], [0.5, 0.5, 0.58]], '#7a5230', 6.5);
					pen.line([[0.485, 0.5, 0.04], [0.485, 0.5, 0.56]], '#a67a4c', 2.4);
				};
				fence(pen, links, post, (x1, y1, x2, y2) => {
					const at = (t: number, z: number): [number, number, number] => [x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, z];
					for (const [t, h, lean] of [[0.2, 0.5, 0.05], [0.5, 0.42, -0.06], [0.8, 0.52, 0.04]]) pen.line([at(t, 0), at(t + lean, h)], '#9b6f43', 3.4);
					pen.line([at(0, 0.32), at(0.5, 0.28), at(1, 0.33)], '#c79a63', 2.6);
				});
			}
		},
		{
			tall: 0.9,
			draw(pen, { links }) {
				const post = () => {
					pen.box(0.42, 0.42, 0, 0.16, 0.16, 0.66, '#f6efe0');
					pen.pyramid(0.4, 0.4, 0.66, 0.2, 0.2, 0.12, '#f6efe0');
				};
				fence(pen, links, post, (x1, y1, x2, y2) => {
					for (const z of [0.18, 0.42]) pen.line([[x1, y1, z], [x2, y2, z]], '#d8cdb8', 3, 'butt');
					for (const t of [0.28, 0.72]) {
						const [x, y] = [x1 + (x2 - x1) * t, y1 + (y2 - y1) * t];
						pen.line([[x, y, 0.02], [x, y, 0.56]], '#fdf8ec', 4.4, 'butt');
						pen.line([[x, y, 0.54], [x, y, 0.6]], '#fdf8ec', 2.2);
					}
				});
			}
		},
		{
			tall: 0.9,
			draw(pen, { links }) {
				const color = '#a7adb9';
				const post = () => {
					pen.box(0.33, 0.33, 0, 0.34, 0.34, 0.68, '#9aa1ae');
					pen.box(0.3, 0.3, 0.68, 0.4, 0.4, 0.08, '#b9bfca');
				};
				fence(pen, links, post, (x1, y1, x2, y2, alongX) => {
					const t = 0.13;
					if (alongX) pen.box(x1, y1 - t, 0, x2 - x1, 2 * t, 0.52, color);
					else pen.box(x1 - t, y1, 0, 2 * t, y2 - y1, 0.52, color);
					if (alongX) pen.line([[x1, y1 + t, 0.26], [x2, y1 + t, 0.26]], shade(color, -0.2), 1, 'butt');
					else pen.line([[x1 + t, y1, 0.26], [x1 + t, y2, 0.26]], shade(color, -0.4), 1, 'butt');
				});
			}
		},
		{
			tall: 1.1,
			draw(pen, { links }) {
				const steel = '#5d6a80';
				const post = () => {
					pen.box(0.4, 0.4, 0, 0.2, 0.2, 0.84, steel);
					pen.pyramid(0.38, 0.38, 0.84, 0.24, 0.24, 0.16, '#8fa0b8');
				};
				fence(pen, links, post, (x1, y1, x2, y2) => {
					for (const t of [0.2, 0.5, 0.8]) {
						const [x, y] = [x1 + (x2 - x1) * t, y1 + (y2 - y1) * t];
						pen.line([[x, y, 0], [x, y, 0.74]], shade(steel, 0.12), 3, 'butt');
						pen.line([[x, y, 0.72], [x, y, 0.86]], '#a9b8cc', 1.8, 'butt');
					}
					for (const z of [0.16, 0.6]) pen.line([[x1, y1, z], [x2, y2, z]], '#8fa0b8', 3.4, 'butt');
				});
			}
		}
	]
};
