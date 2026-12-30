import type { BuildingDef } from '../buildings.ts';

/** What makes one thing out of others, and what drives the machines. */
export const workshops = {
	kiln: {
		about: 'Bakes bricks out of clay, over a coal fire. Its carriers fetch those from storage, and take the bricks there.',
		category: 'workshops',
		size: 2,
		levels: [
			{ name: 'Brick kiln', from: 3, cost: { coins: 110, food: 20, wood: 40, stone: 80 }, seconds: 900, builders: 2, hp: 600, crew: 2, produces: { resource: 'bricks', every: 32, holds: 20, uses: { clay: 2, coal: 1 } }, haul: { carriers: 1, load: 4 } },
			{ name: 'Ring kiln', from: 5, size: 3, cost: { coins: 500, stone: 160, bricks: 120, steel: 30 }, seconds: 2700, builders: 3, hp: 1700, crew: 3, produces: { resource: 'bricks', every: 5, holds: 120, uses: { clay: 2, coal: 1 } }, haul: { carriers: 2, load: 6 } }
		]
	},
	steelworks: {
		about: 'Makes steel out of iron, with a lot of coal. Its carriers fetch those from storage, and take the steel there.',
		category: 'workshops',
		size: 3,
		worlds: ['home', 'underground'],
		levels: [
			{ name: 'Steelworks', from: 4, cost: { coins: 640, food: 140, wood: 140, stone: 190, bricks: 75 }, seconds: 2700, builders: 3, hp: 1700, crew: 3, produces: { resource: 'steel', every: 20, holds: 24, uses: { coal: 2, iron: 1 } }, haul: { carriers: 2, load: 4 } },
			{ name: 'Blast furnace', from: 5, cost: { coins: 1800, stone: 330, bricks: 230, steel: 75 }, seconds: 4200, builders: 4, hp: 3200, crew: 4, produces: { resource: 'steel', every: 5, holds: 100, uses: { coal: 2, iron: 1 } }, haul: { carriers: 3, load: 6 } }
		]
	},
	glassworks: {
		about: 'Melts sand into glass, over a coal fire. Its carriers fetch those from storage, and take the glass there.',
		category: 'workshops',
		size: 3,
		levels: [
			{ name: 'Glassworks', from: 5, cost: { coins: 660, wood: 150, bricks: 110, steel: 25 }, seconds: 2700, builders: 3, hp: 1700, crew: 3, produces: { resource: 'glass', every: 12, holds: 50, uses: { sand: 2, coal: 1 } }, haul: { carriers: 2, load: 5 } },
			{ name: 'Glass foundry', from: 6, cost: { coins: 2200, bricks: 240, steel: 120, parts: 2 }, seconds: 4200, builders: 4, hp: 3200, crew: 4, produces: { resource: 'glass', every: 3, holds: 160, uses: { sand: 2, coal: 1 } }, haul: { carriers: 3, load: 7 } }
		]
	},
	works: {
		about: 'Makes machine parts out of steel and copper. Bigger machines can’t do without.',
		category: 'workshops',
		size: 3,
		levels: [
			{ name: 'Machine shop', from: 6, cost: { coins: 2400, wood: 300, bricks: 300, steel: 180, glass: 70 }, seconds: 3600, builders: 4, hp: 2400, crew: 4, produces: { resource: 'parts', every: 40, holds: 16, uses: { steel: 2, copper: 1 } }, haul: { carriers: 2, load: 4 } },
			{ name: 'Assembly hall', from: 7, cost: { coins: 8100, bricks: 540, steel: 540, glass: 220, copper: 180, parts: 25 }, seconds: 6000, builders: 6, hp: 4500, crew: 6, produces: { resource: 'parts', every: 10, holds: 60, uses: { steel: 2, copper: 1 } }, haul: { carriers: 3, load: 6 }, draws: 15 }
		]
	},
	dynamo: {
		about: 'Burns coal under a boiler full of water, and makes electricity. Pylons take that to where it’s needed. When it’s short, everything on it slows down.',
		category: 'workshops',
		size: 3,
		levels: [
			{ name: 'Power station', from: 7, cost: { coins: 12000, bricks: 1200, steel: 800, copper: 400, parts: 40 }, seconds: 6000, builders: 6, hp: 4000, crew: 4, makes: 60, runs: { on: { coal: 2, water: 1 }, every: 6 }, haul: { carriers: 2, load: 6 }, wires: { radius: 5, reach: 9 }, light: { radius: 4 } }
		]
	},
	pylon: {
		about: 'Carries electricity on to the next pylon, if that’s close enough, and to everything around it.',
		category: 'workshops',
		size: 1,
		repeat: true,
		levels: [
			{ name: 'Pylon', from: 7, cost: { wood: 10, steel: 5, copper: 4 }, seconds: 180, builders: 2, hp: 700, wires: { radius: 5, reach: 9 } }
		]
	}
} satisfies Record<string, BuildingDef>;
