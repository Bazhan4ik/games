import type { ResourceId } from '../resources.ts';
import { entries } from '../resources.ts';
import { ICONS, type IconId } from '../icons.ts';
import type { SimEvent } from '../types.ts';
import { PLOT } from '../config.ts';
import { centerOf, sizeOf } from '../grid.ts';
import { middleOfPlot } from '../land.ts';
import { middleOfNest } from '../nests.ts';
import { FLYING } from '../combat.ts';
import { unitDef } from '../units.ts';
import { Pen, project } from './iso.ts';
import { drawTree } from './props.ts';
import { CREATURES } from './creatures.ts';
import { drawHat, isGnome, LOOKS } from './units.ts';

/** A bit of something thrown in the air, a floating label, or a flash. Purely for show. */
interface Effect {
	x: number;
	y: number;
	z: number;
	vx: number;
	vy: number;
	vz: number;
	gravity: number;
	age: number;
	life: number;
	draw: (ctx: CanvasRenderingContext2D, t: number) => void;
	/** Drawn above everything, so it stays readable. */
	bright?: boolean;
}

const icons = new Map<IconId, { path: Path2D; fill: string }[]>();
export function drawIcon(ctx: CanvasRenderingContext2D, id: IconId, x: number, y: number, size: number) {
	let shapes = icons.get(id);
	if (!shapes) icons.set(id, (shapes = ICONS[id].map(({ d, fill }) => ({ path: new Path2D(d), fill }))));
	ctx.save();
	ctx.translate(x - size / 2, y - size / 2);
	ctx.scale(size / 24, size / 24);
	for (const { path, fill } of shapes) {
		ctx.fillStyle = fill;
		ctx.fill(path);
	}
	ctx.restore();
}

export class Effects {
	#all: Effect[] = [];
	/** How hard the ground shakes, in pixels; wears off by itself. */
	shake = 0;

	clear() {
		this.#all = [];
	}

	step(dt: number) {
		this.shake = Math.max(0, this.shake - dt * 14);
		for (const e of this.#all) {
			e.age += dt;
			e.x += e.vx * dt;
			e.y += e.vy * dt;
			e.vz -= e.gravity * dt;
			e.z = Math.max(0, e.z + e.vz * dt);
		}
		this.#all = this.#all.filter((e) => e.age < e.life);
	}

	draw(ctx: CanvasRenderingContext2D, bright: boolean) {
		for (const e of this.#all) {
			if (!!e.bright !== bright) continue;
			const p = project(e.x, e.y, e.z);
			ctx.save();
			ctx.translate(p.x, p.y);
			e.draw(ctx, e.age / e.life);
			ctx.restore();
		}
	}

	#add(e: Partial<Effect> & Pick<Effect, 'x' | 'y' | 'life' | 'draw'>) {
		this.#all.push({ z: 0, vx: 0, vy: 0, vz: 0, gravity: 0, age: 0, ...e });
	}

	/** Chips flying off in all directions. */
	#burst(x: number, y: number, z: number, count: number, colors: string[], power = 1, size = 3) {
		for (let i = 0; i < count; i++) {
			const a = Math.random() * Math.PI * 2;
			const v = (0.5 + Math.random()) * power;
			const color = colors[i % colors.length];
			const s = size * (0.6 + Math.random() * 0.8);
			this.#add({
				x, y, z, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: (1 + Math.random() * 2) * power, gravity: 7, life: 0.5 + Math.random() * 0.4,
				draw(ctx, t) {
					ctx.globalAlpha = 1 - t * t;
					ctx.rotate(t * 5 + i);
					ctx.fillStyle = color;
					ctx.fillRect(-s / 2, -s / 2, s, s);
				}
			});
		}
	}

	#puff(x: number, y: number, z: number, count: number, color: string, size = 8, spread = 0.4) {
		for (let i = 0; i < count; i++) {
			const a = (i / count) * Math.PI * 2 + Math.random();
			const s = size * (0.6 + Math.random() * 0.6);
			this.#add({
				x: x + Math.cos(a) * spread * 0.5, y: y + Math.sin(a) * spread * 0.5, z: z + Math.random() * 0.2,
				vx: Math.cos(a) * spread, vy: Math.sin(a) * spread, vz: 0.4, life: 0.5 + Math.random() * 0.3,
				draw(ctx, t) {
					ctx.globalAlpha = 0.75 * (1 - t);
					ctx.beginPath();
					ctx.arc(0, 0, s * (0.5 + t), 0, Math.PI * 2);
					ctx.fillStyle = color;
					ctx.fill();
				}
			});
		}
	}

	#label(x: number, y: number, text: string, icon: ResourceId | null, color = '#ffffff', delay = 0) {
		this.#add({
			x, y, z: 1.2 - delay * 0.55, vz: 0.75, life: 1.3, bright: true,
			draw(ctx, t) {
				ctx.globalAlpha = Math.min(1, 3 - t * 3);
				ctx.font = '700 15px "Helvetica Neue", Arial, sans-serif';
				ctx.textAlign = 'left';
				ctx.textBaseline = 'middle';
				const width = ctx.measureText(text).width + (icon ? 20 : 0);
				if (icon) drawIcon(ctx, icon, -width / 2 + 8, 0, 17);
				ctx.lineWidth = 4;
				ctx.lineJoin = 'round';
				ctx.strokeStyle = 'rgba(26, 26, 27, .75)';
				ctx.strokeText(text, -width / 2 + (icon ? 20 : 0), 0);
				ctx.fillStyle = color;
				ctx.fillText(text, -width / 2 + (icon ? 20 : 0), 0);
			}
		});
	}

	/** A tool coming down: splinters, stone chips or dust. */
	chip(x: number, y: number, z: number, colors: string[]) {
		this.#burst(x, y, z, 3, colors, 0.7, 2.6);
	}

	/** `dust` is what flies up from the ground in this world. */
	play(event: SimEvent, dust: string[]) {
		switch (event.type) {
			case 'placed':
			case 'started':
			case 'rushed':
			case 'removed': {
				const c = centerOf(event.building);
				this.#puff(c.x, c.y, 0, 6 + sizeOf(event.building) * 3, '#e9dfc8', 7, sizeOf(event.building) * 0.8);
				break;
			}
			case 'finished': {
				const c = centerOf(event.building);
				this.#burst(c.x, c.y, 0.8, 18, ['#f4bf3a', '#ffffff', '#e56b8b', '#6fbf73'], 1.3, 4);
				break;
			}
			case 'wrecked': {
				const c = centerOf(event.building);
				const size = sizeOf(event.building);
				this.#puff(c.x, c.y, 0.3, 8 + size * 5, '#a59a8c', 12, size * 0.9);
				this.#burst(c.x, c.y, 0.5, 10 * size, ['#a8733f', '#8f96a4', '#7a4e2c'], 1.2 + size * 0.3, 5);
				this.shake = Math.max(this.shake, size * 3);
				break;
			}
			case 'collected':
				this.#label(event.x, event.y, `+${event.amount}`, event.resource);
				break;
			case 'full':
				this.#label(event.x, event.y, 'Full', event.resource, '#ffd9d2');
				break;
			case 'gained':
				entries(event.bag).forEach(([id, n], i) => this.#label(event.x, event.y, `+${n}`, id, '#ffffff', i));
				break;
			case 'stole':
				entries(event.bag).forEach(([id, n]) => this.#label(event.x, event.y, `−${n}`, id, '#ff9d8f'));
				break;
			case 'fired':
				if (event.shot === 'ball') this.#puff(event.x, event.y, event.z, 4, '#f4f1ea', 6, 0.5);
				break;
			case 'landed':
				if (event.shot === 'ball') this.#burst(event.x, event.y, event.z, 5, ['#4b5163', '#d9cdbf'], 0.8);
				if (event.shot === 'bolt') this.#burst(event.x, event.y, event.z, 4, ['#e2bb84', '#a8733f'], 0.7);
				if (event.shot === 'stone') {
					this.#burst(event.x, event.y, 0.1, 12, ['#9aa1ae', '#7c8492', '#8a6240'], 1.2, 5);
					this.#puff(event.x, event.y, 0, 5, '#d9c7a8', 8, 0.8);
					this.shake = Math.max(this.shake, 1.5);
				}
				if (event.shot === 'pot') this.#burst(event.x, event.y, event.z, 12, ['#c66e45', '#5d3d2b', '#70b355'], 1, 4);
				break;
			case 'whacked':
				this.#burst(event.x, event.y, 0.4, 2, ['#fff6dc', '#c08a50'], 0.7);
				break;
			case 'sold': {
				const c = centerOf(event.building);
				this.#label(c.x, c.y, `−${event.amount}`, event.resource, '#e8eaee');
				break;
			}
			case 'beaten': {
				const { unit } = event;
				const z = unitDef(unit.type).moves === 'air' ? FLYING : 0;
				if (!isGnome(unit.type)) {
					this.#puff(unit.x, unit.y, z + 0.3, 7, '#f4f1ea', 7);
					this.#burst(unit.x, unit.y, z + 0.6, 14, CREATURES[unit.type].bits, 1.1, 5);
					break;
				}
				const look = LOOKS[unit.type];
				this.#puff(unit.x, unit.y, z + 0.3, 7, '#f4f1ea', 7 * look.scale);
				const spin = Math.random() < 0.5 ? -1 : 1;
				this.#add({
					x: unit.x, y: unit.y, z: z + 0.8, vx: spin * 0.7, vy: -spin * 0.7, vz: 3.4, gravity: 6.5, life: 1.5,
					draw(ctx, t) {
						ctx.globalAlpha = Math.min(1, 4 - t * 4);
						ctx.scale(look.scale, look.scale);
						ctx.rotate(spin * Math.min(1, t * 1.4) * 7.2);
						drawHat(ctx, look.hat, look.crown);
					}
				});
				if (unit.type === 'king') this.shake = 9;
				break;
			}
			case 'smashed': {
				const { x, y } = middleOfNest(event.nest);
				this.#puff(x, y, 0.4, 26, '#b9a48a', 18, 1.9);
				this.#burst(x, y, 0.8, 46, ['#7d5a3a', '#6aa04a', '#d8392f', '#e2bb84'], 2.2, 7);
				this.shake = 11;
				break;
			}
			case 'settled': {
				const { x, y } = middleOfNest(event.nest);
				this.#puff(x, y, 0, 18, '#b9a48a', 14, 1.8);
				this.#burst(x, y, 0.2, 24, ['#7d5a3a', '#6aa04a'], 1.8, 6);
				break;
			}
			case 'sprouted':
				this.#burst(event.prop.x + 0.5, event.prop.y + 0.5, 0, 10, ['#7d5a3a', '#6aa04a'], 0.9, 4);
				break;
			case 'party': {
				const { x, y } = middleOfNest(event.nest);
				this.#puff(x, y, 0.2, 8, '#d9c7a8', 8, 1.4);
				break;
			}
			case 'opened': {
				// Whatever grew there comes down along the way.
				const { x, y } = middleOfPlot(event.plot);
				for (let i = 0; i < 26; i++) this.#puff(x + (Math.random() - 0.5) * PLOT, y + (Math.random() - 0.5) * PLOT, 0.4, 2, dust[i % dust.length], 16, 0.9);
				this.shake = 5;
				break;
			}
			case 'surfaced':
				this.#burst(event.x, event.y, 0, 14, ['#6b4a30', '#8a6240', '#70b355'], 1.1, 5);
				break;
			case 'summon':
				this.#label(event.x, event.y, 'To me!', null, '#ffd2e0');
				break;
			case 'cleared': {
				const colors = { tree: ['#5a9e48', '#80562f'], rock: ['#9aa1ae', '#7c8492'], statue: ['#adb4c0', '#7c8492', '#d8392f'], rubble: ['#96837f', '#7d6c70'], crystal: ['#d9b6f2', '#b27be0', '#7a42b0'] }[event.prop.type];
				const { x, y, type, variant } = event.prop;
				if (type === 'tree') {
					this.#add({
						x: x + 0.5, y: y + 0.5, life: 1.1,
						draw(ctx, t) {
							ctx.globalAlpha = Math.min(1, 4 - t * 4);
							ctx.rotate(Math.min(1, t * 1.5) ** 2 * 1.45);
							drawTree(new Pen(ctx), 0, 0, variant, 1, false);
						}
					});
				}
				this.#burst(x + 0.5, y + 0.5, 0.6, 18, colors, 1.3, 5);
				break;
			}
		}
	}
}
