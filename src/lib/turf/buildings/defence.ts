import type { BuildingDef } from '../buildings.ts';

/** What keeps enemies away. Every kind is good at something else. */
export const defence = {
	catapult: {
		about: 'Hits everyone who’s close together, but not very often, and nothing that flies.',
		category: 'defence',
		size: 2,
		levels: [
			{ name: 'Catapult', from: 1, cost: { coins: 6, food: 3, wood: 8, stone: 5 }, seconds: 300, builders: 1, hp: 320, weapon: { shot: 'stone', range: 6, damage: 24, every: 3, splash: 1.3, low: true } },
			{ name: 'Trebuchet', from: 3, cost: { coins: 65, food: 17, wood: 60, stone: 35 }, seconds: 1200, builders: 2, hp: 800, weapon: { shot: 'stone', range: 8.5, damage: 90, every: 3.6, splash: 1.7, low: true } },
			{ name: 'Mortar', from: 5, cost: { coins: 500, stone: 75, bricks: 30, steel: 45 }, seconds: 2700, builders: 3, hp: 2200, weapon: { shot: 'shell', range: 9.5, damage: 300, every: 3.4, splash: 2.1, low: true } }
		]
	},
	crossbow: {
		about: 'Hits one enemy at a time, hard, whether it walks or flies.',
		category: 'defence',
		size: 2,
		levels: [
			{ name: 'Giant crossbow', from: 2, cost: { coins: 28, food: 12, wood: 24, stone: 10 }, seconds: 540, builders: 1, hp: 420, weapon: { shot: 'bolt', range: 7, damage: 34, every: 1.5 } },
			{ name: 'Small cannon', from: 4, cost: { coins: 190, food: 30, stone: 50, steel: 11 }, seconds: 1700, builders: 2, hp: 1100, weapon: { shot: 'ball', range: 7.8, damage: 125, every: 1.5 } },
			{ name: 'Steel cannon', from: 5, cost: { coins: 650, stone: 110, steel: 75 }, seconds: 3000, builders: 3, hp: 2400, weapon: { shot: 'ball', range: 8.6, damage: 270, every: 1.4 } }
		]
	},
	kettle: {
		about: 'Pours hot tar over whoever comes close. It doesn’t do much harm, but they stick to the ground and go on at half the speed.',
		category: 'defence',
		size: 1,
		levels: [
			{ name: 'Tar kettle', from: 3, cost: { coins: 45, wood: 25, stone: 25, coal: 6 }, seconds: 700, builders: 1, hp: 600, weapon: { shot: 'tar', range: 3.8, damage: 14, every: 1.6, splash: 1.5, slows: 2, low: true } },
			{ name: 'Flamethrower', from: 6, cost: { coins: 1100, coal: 75, steel: 100, parts: 2 }, seconds: 3000, builders: 3, hp: 2600, weapon: { shot: 'flame', range: 4.4, damage: 60, every: 0.4, splash: 1.3, slows: 1.4 } }
		]
	},
	gatling: {
		about: 'Fires faster than anyone can count. The best there is against a crowd that comes from the air.',
		category: 'defence',
		size: 1,
		levels: [
			{ name: 'Machine gun', from: 6, cost: { coins: 2000, bricks: 40, steel: 170, parts: 4 }, seconds: 3000, builders: 3, hp: 2600, weapon: { shot: 'bullet', range: 8, damage: 62, every: 0.18 } }
		]
	},
	tesla: {
		about: 'Lightning that jumps from one to the next. Needs electricity.',
		category: 'defence',
		size: 2,
		levels: [
			{ name: 'Lightning coil', from: 7, cost: { coins: 5800, steel: 200, glass: 65, copper: 230, parts: 16 }, seconds: 4800, builders: 4, hp: 4200, weapon: { shot: 'spark', range: 7.5, damage: 700, every: 1.6, leaps: 5 }, draws: 10 }
		]
	},
	spikes: {
		about: 'Hurts whoever walks over it. Your own people know where to step.',
		category: 'defence',
		size: 1,
		flat: true,
		repeat: true,
		levels: [
			{ name: 'Spikes', from: 2, cost: { wood: 3 }, seconds: 20, builders: 1, hp: 60, spikes: 14 },
			{ name: 'Steel spikes', from: 5, cost: { steel: 3 }, seconds: 60, builders: 1, hp: 240, spikes: 90 }
		]
	},
	fence: {
		about: 'Keeps enemies out for a while: they go around it, or have to break through. Wolves are bad at that. Mole gnomes dig under it, ghosts go through it, and balloon gnomes and crows fly over it.',
		category: 'defence',
		size: 1,
		barrier: true,
		repeat: true,
		levels: [
			{ name: 'Stick fence', from: 1, cost: { wood: 1 }, seconds: 10, builders: 1, hp: 260 },
			{ name: 'Picket fence', from: 2, cost: { wood: 3 }, seconds: 25, builders: 1, hp: 750 },
			{ name: 'Stone wall', from: 3, cost: { stone: 5 }, seconds: 45, builders: 1, hp: 2400 },
			{ name: 'Steel railings', from: 5, cost: { bricks: 1, steel: 2 }, seconds: 80, builders: 1, hp: 8000 }
		]
	}
} satisfies Record<string, BuildingDef>;
