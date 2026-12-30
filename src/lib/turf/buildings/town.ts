import type { BuildingDef } from '../buildings.ts';
import { roomFor } from './room.ts';

/** Where people live, trade, and see what they're doing. */
export const town = {
	house: {
		about: 'Your own house. A better one lets you build better things, and there’s light around it at night. Some of everything can be kept here. If it falls, whoever knocked it down carries off part of what you have.',
		category: 'town',
		size: 3,
		fixed: true,
		levels: [
			{ name: 'Shack', from: 1, cost: {}, seconds: 0, builders: 0, hp: 1500, houses: 3, stores: roomFor(40), light: { radius: 5 } },
			{ name: 'Cabin', from: 1, cost: { coins: 55, food: 16, wood: 28, stone: 14 }, seconds: 600, builders: 2, hp: 3000, houses: 5, stores: roomFor(120), light: { radius: 5.5 } },
			{ name: 'Farmhouse', from: 1, cost: { coins: 420, food: 100, wood: 150, stone: 100 }, seconds: 1800, builders: 3, hp: 6000, houses: 8, stores: roomFor(450), light: { radius: 6 } },
			{ name: 'Town house', from: 1, cost: { coins: 3000, food: 450, wood: 600, stone: 450, bricks: 80 }, seconds: 5400, builders: 4, hp: 12000, houses: 12, stores: roomFor(1400), light: { radius: 6.5 } },
			{ name: 'Mansion', from: 1, size: 4, cost: { coins: 13000, food: 1800, wood: 1800, stone: 1500, bricks: 350, steel: 220 }, seconds: 9000, builders: 5, hp: 24000, houses: 18, stores: roomFor(4000), light: { radius: 7.5 } },
			{ name: 'Town hall', from: 1, cost: { coins: 45000, food: 5000, wood: 4000, stone: 4500, bricks: 1300, steel: 1100, glass: 500 }, seconds: 10800, builders: 7, hp: 45000, houses: 26, stores: roomFor(10000), light: { radius: 8.5 } },
			{ name: 'Tower', from: 1, cost: { coins: 130000, food: 14000, wood: 9000, stone: 12000, bricks: 4000, steel: 3500, glass: 1800, parts: 120 }, seconds: 14400, builders: 10, hp: 80000, houses: 40, stores: roomFor(25000), light: { radius: 10 } }
		]
	},
	lodging: {
		about: 'Workers live here.',
		category: 'town',
		size: 2,
		spared: true,
		levels: [
			{ name: 'Garden shed', from: 1, cost: { coins: 4, food: 4, wood: 8 }, seconds: 240, builders: 1, hp: 140, houses: 2 },
			{ name: 'Round hut', from: 2, cost: { coins: 28, food: 15, wood: 25, stone: 12 }, seconds: 540, builders: 2, hp: 320, houses: 5 },
			{ name: 'Cottage', from: 3, size: 3, cost: { coins: 100, food: 60, wood: 70, stone: 30 }, seconds: 1100, builders: 2, hp: 700, houses: 10 },
			{ name: 'Row houses', from: 4, cost: { coins: 320, food: 120, wood: 120, bricks: 60 }, seconds: 2100, builders: 3, hp: 1500, houses: 20 },
			{ name: 'Tenement', from: 6, cost: { coins: 2200, food: 600, bricks: 380, steel: 110, glass: 80 }, seconds: 3600, builders: 4, hp: 3400, houses: 50 }
		]
	},
	stall: {
		about: 'Sells what you put out, to one customer at a time, and you can buy things here too. What’s for sale is fetched from storage, and the coins go there, so it needs a path.',
		category: 'town',
		size: 2,
		spared: true,
		levels: [
			// Only wood, so there's always a way to the first coin.
			{ name: 'Honesty box', from: 1, cost: { wood: 4 }, seconds: 100, builders: 1, hp: 100, crew: 1, haul: { carriers: 1, load: 4 }, trade: { every: 60, lots: 1, holds: 20, portion: 3 } },
			{ name: 'Market table', from: 2, cost: { coins: 24, food: 8, wood: 18, stone: 12 }, seconds: 360, builders: 1, hp: 240, crew: 1, haul: { carriers: 1, load: 6 }, trade: { every: 30, lots: 2, holds: 60, portion: 15 } },
			{ name: 'Market stall', from: 3, cost: { coins: 95, food: 25, wood: 60, stone: 30 }, seconds: 780, builders: 2, hp: 500, crew: 1, haul: { carriers: 1, load: 10 }, trade: { every: 20, lots: 5, holds: 200, portion: 60 } },
			{ name: 'Corner shop', from: 4, cost: { coins: 320, food: 60, wood: 100, bricks: 30 }, seconds: 1600, builders: 2, hp: 1100, crew: 2, haul: { carriers: 1, load: 20 }, trade: { every: 15, lots: 12, holds: 900, portion: 300 } },
			{ name: 'Trading house', from: 6, cost: { coins: 3000, bricks: 250, steel: 50, glass: 80 }, seconds: 3200, builders: 4, hp: 2600, crew: 3, haul: { carriers: 2, load: 40 }, trade: { every: 10, lots: 40, holds: 6000, portion: 1500 } }
		]
	},
	lamp: {
		about: 'Nobody can work in the dark. With a lamp close by they carry on all night. It burns coal from storage, and only when it’s dark.',
		category: 'town',
		size: 1,
		worlds: ['home', 'underground'],
		levels: [
			{ name: 'Lantern', from: 1, cost: { wood: 3, stone: 1 }, seconds: 60, builders: 1, hp: 90, light: { radius: 4.5, burns: 210 } },
			{ name: 'Gas lamp', from: 4, cost: { coins: 40, bricks: 3, steel: 3 }, seconds: 300, builders: 1, hp: 320, light: { radius: 7, burns: 150 } },
			{ name: 'Electric lamp', from: 7, cost: { coins: 200, steel: 4, glass: 6, copper: 8 }, seconds: 600, builders: 1, hp: 700, light: { radius: 10 }, draws: 1 }
		]
	},
	bunks: {
		about: 'Workers live here. Everybody works in the world they live in.',
		category: 'town',
		size: 2,
		worlds: ['underground'],
		levels: [
			{ name: 'Bunkhouse', from: 6, cost: { coins: 1300, food: 300, wood: 350, stone: 100 }, seconds: 1800, builders: 3, hp: 1400, houses: 16 }
		]
	}
} satisfies Record<string, BuildingDef>;
