import type { BuildingDef } from '../buildings.ts';
import { roomFor } from './room.ts';

/** How things get from one place to another, and where they're kept. */
export const transport = {
	path: {
		about: 'Everything that’s made has to be carried to storage, along a path all the way. It has to touch both buildings. A road is good for handcarts, and rails for mine carts and trains: they hold more and go faster, but only if it’s road or rails all the way. Drag to lay a row.',
		category: 'transport',
		size: 1,
		worlds: ['home', 'underground'],
		flat: true,
		repeat: true,
		levels: [
			{ name: 'Path', from: 1, cost: {}, seconds: 5, builders: 1, hp: 60, way: { rank: 1, speed: 1.3, load: 1 } },
			{ name: 'Road', from: 3, cost: { stone: 2 }, seconds: 10, builders: 1, hp: 120, way: { rank: 2, speed: 2.2, load: 3 } },
			{ name: 'Rails', from: 5, cost: { wood: 2, steel: 1 }, seconds: 15, builders: 1, hp: 240, way: { rank: 3, speed: 4, load: 8 } }
		]
	},
	gate: {
		about: 'A piece of fence that your own people can go through, with whatever they’re carrying. Can be put in a fence or on a path.',
		category: 'defence',
		size: 1,
		barrier: true,
		repeat: true,
		over: ['path', 'fence'],
		levels: [
			{ name: 'Gate', from: 2, cost: { wood: 8, stone: 2 }, seconds: 60, builders: 1, hp: 900, passes: true },
			{ name: 'Iron gate', from: 4, cost: { steel: 5 }, seconds: 150, builders: 1, hp: 4500, passes: true }
		]
	},
	storage: {
		about: 'Keeps some of everything. What’s made is brought here, and whoever needs something fetches it here, so it matters where it stands.',
		category: 'transport',
		size: 2,
		levels: [
			{ name: 'Crates', from: 1, cost: { wood: 6 }, seconds: 150, builders: 1, hp: 120, stores: roomFor(40) },
			{ name: 'Storehouse', from: 2, cost: { food: 8, wood: 30, stone: 16 }, seconds: 420, builders: 2, hp: 320, stores: roomFor(160) },
			{ name: 'Barn', from: 3, cost: { coins: 30, food: 30, wood: 90, stone: 40 }, seconds: 900, builders: 2, hp: 700, stores: roomFor(600) },
			{ name: 'Warehouse', from: 5, size: 3, cost: { coins: 300, food: 100, wood: 250, bricks: 80, steel: 30 }, seconds: 2000, builders: 3, hp: 2000, stores: roomFor(2500) },
			{ name: 'Goods depot', from: 7, cost: { coins: 3000, bricks: 500, steel: 300, glass: 100 }, seconds: 3600, builders: 4, hp: 4000, stores: roomFor(9000) }
		]
	},
	station: {
		about: 'Trains take what’s in this one to another, over rails. You choose which ones send and which receive. Good for whatever is far away.',
		category: 'transport',
		size: 3,
		levels: [
			{ name: 'Train station', from: 6, cost: { coins: 2500, wood: 400, bricks: 300, steel: 220, glass: 40 }, seconds: 3000, builders: 4, hp: 2600, crew: 2, stores: roomFor(1500), train: { load: 80, speed: 7 } },
			{ name: 'Main station', from: 7, cost: { coins: 14000, bricks: 900, steel: 700, glass: 400, parts: 30 }, seconds: 5400, builders: 6, hp: 5000, crew: 3, stores: roomFor(5000), train: { load: 300, speed: 10 } }
		]
	},
	orestore: {
		about: 'Keeps what the elevator can’t take yet.',
		category: 'transport',
		size: 2,
		worlds: ['underground'],
		levels: [{ name: 'Ore store', from: 6, cost: { coins: 1000, wood: 350, stone: 250 }, seconds: 1500, builders: 2, hp: 1500, stores: roomFor(1500) }]
	}
} satisfies Record<string, BuildingDef>;
