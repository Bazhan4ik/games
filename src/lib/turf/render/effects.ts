import type { BiomeId } from '../biomes.ts';
import { entries, type ResourceId } from '../resources.ts';
import { ICONS, type IconId } from '../icons.ts';
import type { SimEvent, Vec } from '../types.ts';
import { PLOT } from '../config.ts';
import { centerOf, sizeOf } from '../grid.ts';
import { middleOfPlot } from '../land.ts';
import { middleOfNest } from '../nests.ts';
import { FLYING } from '../combat.ts';
import { unitDef } from '../units.ts';
import { Pen, project } from './iso.ts';
import { drawTree } from './props.ts';
import { CREATURES } from './creatures.ts';
import { isGnome, LOOKS } from './units.ts';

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

	/** Lightning, along a line that's never the same. */
	#bolt(way: (Vec & { z: number })[]) {
		const crooked = way.slice(1).flatMap((to, i) => {
			const from = way[i];
			return Array.from({ length: 7 }, (_, k) => {
				const t = k / 6;
				const off = k % 6 ? 0.34 : 0;
				return project(from.x + (to.x - from.x) * t + (Math.random() - 0.5) * off, from.y + (to.y - from.y) * t + (Math.random() - 0.5) * off, from.z + (to.z - from.z) * t + (Math.random() - 0.5) * off);
			});
		});
		this.#add({
			x: 0, y: 0, life: 0.28,
			draw(ctx, t) {
				ctx.lineJoin = 'round';
				for (const [width, color] of [[7, 'rgba(120, 190, 255, .45)'], [2.4, '#f2fbff']] as const) {
					ctx.globalAlpha = 1 - t;
					ctx.beginPath();
					for (const p of crooked) ctx.lineTo(p.x, p.y);
					ctx.strokeStyle = color;
					ctx.lineWidth = width;
					ctx.stroke();
				}
			}
		});
	}

	/** Something flat on the ground that slowly goes away. */
	#stain(x: number, y: number, r: number, color: string, life: number) {
		this.#add({
			x, y, life,
			draw(ctx, t) {
				ctx.globalAlpha = 0.6 * (1 - t);
				ctx.beginPath();
				ctx.ellipse(0, 0, r * 45, r * 22, 0, 0, Math.PI * 2);
				ctx.fillStyle = color;
				ctx.fill();
			}
		});
	}

	/** What was brought to storage. Only one at a time: with a lot going on it would be nothing but numbers. */
	#told = new Map<number, number>();
	#stored({ building, bag }: Extract<SimEvent, { type: 'stored' }>) {
		const now = performance.now();
		const [first] = entries(bag);
		if (!first || now - (this.#told.get(building.id) ?? -Infinity) < 900) return;
		this.#told.set(building.id, now);
		const c = centerOf(building);
		this.#label(c.x, c.y, `+${Math.round(first[1])}`, first[0]);
	}

	/** `dust` is what flies up from the ground in this world, and `biome` tells what kind of country a tile is in. */
	play(event: SimEvent, dust: string[], biome: (x: number, y: number) => BiomeId | undefined) {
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
			case 'stored':
				this.#stored(event);
				break;
			case 'gained':
				entries(event.bag).forEach(([id, n], i) => this.#label(event.x, event.y, `+${n}`, id, '#ffffff', i));
				break;
			case 'stole':
				entries(event.bag).forEach(([id, n]) => this.#label(event.x, event.y, `−${n}`, id, '#ff9d8f'));
				break;
			case 'fired':
				if (event.shot === 'ball' || event.shot === 'shell') this.#puff(event.x, event.y, event.z, event.shot === 'shell' ? 9 : 4, '#f4f1ea', event.shot === 'shell' ? 9 : 6, 0.5);
				break;
			case 'landed':
				if (event.shot === 'ball') this.#burst(event.x, event.y, event.z, 5, ['#4b5163', '#d9cdbf'], 0.8);
				if (event.shot === 'bolt') this.#burst(event.x, event.y, event.z, 4, ['#e2bb84', '#a8733f'], 0.7);
				if (event.shot === 'bullet') this.#burst(event.x, event.y, event.z, 1, ['#ffe7a1'], 0.7, 2.4);
				if (event.shot === 'stone') {
					this.#burst(event.x, event.y, 0.1, 12, ['#9aa1ae', '#7c8492', '#8a6240'], 1.2, 5);
					this.#puff(event.x, event.y, 0, 5, '#d9c7a8', 8, 0.8);
					this.shake = Math.max(this.shake, 1.5);
				}
				if (event.shot === 'shell') {
					this.#burst(event.x, event.y, 0.2, 22, ['#ffb347', '#f0702a', '#4b5163', '#8a6240'], 1.8, 5);
					this.#puff(event.x, event.y, 0.2, 12, '#6d6560', 15, 1.4);
					this.#stain(event.x, event.y, 0.8, '#2a2226', 6);
					this.shake = Math.max(this.shake, 3);
				}
				if (event.shot === 'tar') {
					this.#stain(event.x, event.y, 1.1, '#1d171f', 3.5);
					this.#burst(event.x, event.y, 0.1, 7, ['#2a2029', '#3d3240'], 0.8, 4);
				}
				if (event.shot === 'pot') this.#burst(event.x, event.y, event.z, 12, ['#c66e45', '#5d3d2b', '#70b355'], 1, 4);
				break;
			case 'zapped': {
				// From the ball on top.
				const [first, ...rest] = event.way;
				this.#bolt([{ ...first, z: 2.45 }, ...rest]);
				for (const { x, y, z } of rest) this.#burst(x, y, z, 5, ['#cfeaff', '#7fc4ff'], 1, 3);
				break;
			}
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
				if (isGnome(unit.type)) {
					const look = LOOKS[unit.type];
					this.#puff(unit.x, unit.y, z + 0.3, 9, '#f4f1ea', 8 * look.scale);
					this.#burst(unit.x, unit.y, z + 0.6, 12, [look.hat, look.coat, look.beard], 1.2, 5);
				} else {
					this.#puff(unit.x, unit.y, z + 0.3, 7, '#f4f1ea', 7);
					this.#burst(unit.x, unit.y, z + 0.6, 14, CREATURES[unit.type].bits, 1.1, 5);
				}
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
				const colors = { tree: ['#5a9e48', '#80562f'], rock: ['#9aa1ae', '#7c8492'], rubble: ['#96837f', '#7d6c70'], crystal: ['#e6fbff', '#7fd3ec', '#3f93b8'] }[event.prop.type];
				const { x, y, type, variant } = event.prop;
				const where = biome(x, y);
				if (type === 'tree') {
					this.#add({
						x: x + 0.5, y: y + 0.5, life: 1.1,
						draw(ctx, t) {
							ctx.globalAlpha = Math.min(1, 4 - t * 4);
							ctx.rotate(Math.min(1, t * 1.5) ** 2 * 1.45);
							drawTree(new Pen(ctx), 0, 0, variant, 1, false, where);
						}
					});
				}
				this.#burst(x + 0.5, y + 0.5, 0.6, 18, colors, 1.3, 5);
				break;
			}
		}
	}
}
