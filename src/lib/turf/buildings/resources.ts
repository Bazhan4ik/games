import type { BuildingDef } from '../buildings.ts';

/** What grows, and what helps it grow. */
export const resources = {
	garden: {
		about: 'Grows food. It’s taken to storage from here, so it needs a path. Not much grows in snow or sand.',
		category: 'resources',
		size: 2,
		spared: true,
		levels: [
			// Costs no food, unlike most things: a base that ran out could never start again.
			{ name: 'Vegetable patch', from: 1, cost: { coins: 5, wood: 3 }, seconds: 200, builders: 1, hp: 120, crew: 1, produces: { resource: 'food', every: 60, holds: 12 }, haul: { carriers: 1, load: 2 } },
			{ name: 'Raised beds', from: 2, cost: { coins: 28, wood: 16, stone: 14 }, seconds: 480, builders: 1, hp: 260, crew: 1, produces: { resource: 'food', every: 15, holds: 30 }, haul: { carriers: 1, load: 3 } },
			{ name: 'Kitchen garden', from: 3, cost: { coins: 90, wood: 60, stone: 50 }, seconds: 1000, builders: 2, hp: 540, crew: 1, produces: { resource: 'food', every: 5, holds: 80 }, haul: { carriers: 1, load: 4 } },
			{ name: 'Glasshouse', from: 5, cost: { coins: 320, wood: 110, bricks: 60, glass: 65 }, seconds: 2400, builders: 3, hp: 1300, crew: 2, produces: { resource: 'food', every: 60 / 45, holds: 260 }, haul: { carriers: 2, load: 4 } },
			{ name: 'Electric glasshouse', from: 7, cost: { coins: 1700, glass: 190, steel: 80, copper: 110, parts: 11 }, seconds: 4800, builders: 5, hp: 2600, crew: 3, produces: { resource: 'food', every: 60 / 150, holds: 900 }, haul: { carriers: 3, load: 6 }, draws: 8 }
		]
	},
	timber: {
		about: 'Cuts wood. It’s taken to storage from here, so it needs a path.',
		category: 'resources',
		size: 2,
		spared: true,
		levels: [
			// And this one costs no wood.
			{ name: 'Chopping block', from: 1, cost: { coins: 4, food: 2 }, seconds: 200, builders: 1, hp: 130, crew: 1, produces: { resource: 'wood', every: 70, holds: 12 }, haul: { carriers: 1, load: 2 } },
			{ name: 'Saw bench', from: 2, cost: { coins: 24, food: 14, stone: 18 }, seconds: 480, builders: 1, hp: 280, crew: 1, produces: { resource: 'wood', every: 17.5, holds: 30 }, haul: { carriers: 1, load: 3 } },
			{ name: 'Sawmill', from: 3, cost: { coins: 85, food: 50, stone: 60 }, seconds: 1000, builders: 2, hp: 580, crew: 1, produces: { resource: 'wood', every: 6, holds: 70 }, haul: { carriers: 1, load: 4 } },
			{ name: 'Timber works', from: 5, size: 3, cost: { coins: 370, food: 120, bricks: 65, steel: 30 }, seconds: 2400, builders: 3, hp: 1400, crew: 2, produces: { resource: 'wood', every: 60 / 38, holds: 240 }, haul: { carriers: 2, load: 4 } }
		]
	},
	beehive: {
		about: 'Its bees make the gardens close by grow faster.',
		category: 'resources',
		size: 1,
		levels: [
			{ name: 'Straw hive', from: 2, cost: { coins: 20, food: 12, wood: 12 }, seconds: 240, builders: 1, hp: 110, boost: { resource: 'food', radius: 2, amount: 0.2 } },
			{ name: 'Bee boxes', from: 3, cost: { coins: 60, food: 25, wood: 40 }, seconds: 600, builders: 1, hp: 240, boost: { resource: 'food', radius: 2.5, amount: 0.3 } },
			{ name: 'Bee house', from: 5, cost: { coins: 320, food: 100, wood: 100, glass: 20 }, seconds: 1400, builders: 1, hp: 520, boost: { resource: 'food', radius: 3, amount: 0.45 } }
		]
	},
	sprinkler: {
		about: 'Waters the gardens close by, so they grow a lot faster. The water has to be brought here from storage.',
		category: 'resources',
		size: 1,
		levels: [
			{ name: 'Sprinkler', from: 3, cost: { coins: 60, wood: 20, stone: 30 }, seconds: 600, builders: 1, hp: 240, crew: 1, boost: { resource: 'food', radius: 2.5, amount: 0.5 }, runs: { on: { water: 1 }, every: 20 }, haul: { carriers: 1, load: 3 } },
			{ name: 'Water pump', from: 5, cost: { coins: 380, stone: 80, steel: 20 }, seconds: 1400, builders: 1, hp: 520, crew: 1, boost: { resource: 'food', radius: 3.5, amount: 0.8 }, runs: { on: { water: 1 }, every: 6 }, haul: { carriers: 1, load: 4 } }
		]
	}
} satisfies Record<string, BuildingDef>;
