import type { BuildingDef } from '../buildings.ts';
import { roomFor } from './room.ts';

/** What comes out of the ground, here and underground. */
export const mining = {
	quarry: {
		about: 'Digs up stone. It can stand anywhere, but needs a path to storage.',
		category: 'resources',
		size: 2,
		levels: [
			{ name: 'Stone pit', from: 1, cost: { coins: 5, food: 3, wood: 4 }, seconds: 240, builders: 1, hp: 150, crew: 1, produces: { resource: 'stone', every: 110, holds: 10 }, haul: { carriers: 1, load: 2 } },
			{ name: 'Winch pit', from: 2, cost: { coins: 28, food: 15, wood: 24 }, seconds: 540, builders: 2, hp: 330, crew: 1, produces: { resource: 'stone', every: 28, holds: 24 }, haul: { carriers: 1, load: 3 } },
			{ name: 'Quarry', from: 4, cost: { coins: 150, food: 60, wood: 90, bricks: 12 }, seconds: 1200, builders: 2, hp: 700, crew: 1, produces: { resource: 'stone', every: 8, holds: 60 }, haul: { carriers: 1, load: 4 } },
			{ name: 'Crane quarry', from: 4, cost: { coins: 380, food: 120, wood: 180, steel: 24 }, seconds: 2000, builders: 3, hp: 1300, crew: 2, produces: { resource: 'stone', every: 60 / 22, holds: 150 }, haul: { carriers: 1, load: 5 } },
			{ name: 'Blasting quarry', from: 6, cost: { coins: 1700, coal: 140, bricks: 140, steel: 85, parts: 2 }, seconds: 3600, builders: 4, hp: 2600, crew: 3, produces: { resource: 'stone', every: 60 / 75, holds: 480 }, haul: { carriers: 2, load: 6 } }
		]
	},
	coal: {
		about: 'Digs up coal, for lamps and ovens. It has to be where the coal is. Somebody with a pick gets some out, a real mine a lot more.',
		category: 'resources',
		size: 2,
		on: 'coal',
		levels: [
			{ name: 'Coal dig', from: 1, cost: { food: 2, wood: 2 }, seconds: 90, builders: 1, hp: 120, crew: 1, produces: { resource: 'coal', every: 120, holds: 8 }, haul: { carriers: 1, load: 2 } },
			{ name: 'Coal mine', from: 3, cost: { coins: 90, food: 40, wood: 90, stone: 50 }, seconds: 1200, builders: 2, hp: 600, crew: 2, produces: { resource: 'coal', every: 14, holds: 40 }, haul: { carriers: 1, load: 4 } },
			{ name: 'Winding tower', from: 4, cost: { coins: 340, food: 110, wood: 140, bricks: 45 }, seconds: 2000, builders: 3, hp: 1200, crew: 2, produces: { resource: 'coal', every: 4, holds: 100 }, haul: { carriers: 1, load: 5 } },
			{ name: 'Steam coal mine', from: 5, cost: { coins: 1100, food: 180, bricks: 120, steel: 80 }, seconds: 3000, builders: 4, hp: 2400, crew: 3, produces: { resource: 'coal', every: 60 / 45, holds: 300 }, haul: { carriers: 2, load: 5 } }
		]
	},
	clay: {
		about: 'Digs up clay, for bricks. It has to be where the clay is.',
		category: 'resources',
		size: 2,
		on: 'clay',
		levels: [
			{ name: 'Clay pit', from: 3, cost: { coins: 40, food: 15, wood: 30 }, seconds: 480, builders: 1, hp: 320, crew: 1, produces: { resource: 'clay', every: 18, holds: 30 }, haul: { carriers: 1, load: 4 } },
			{ name: 'Clay works', from: 4, cost: { coins: 260, food: 80, wood: 120, stone: 90 }, seconds: 1600, builders: 2, hp: 900, crew: 2, produces: { resource: 'clay', every: 5, holds: 90 }, haul: { carriers: 1, load: 5 } },
			{ name: 'Clay digger', from: 6, cost: { coins: 1100, bricks: 95, steel: 80, parts: 1 }, seconds: 3200, builders: 4, hp: 2400, crew: 3, produces: { resource: 'clay', every: 60 / 50, holds: 300 }, runs: { on: { coal: 1 }, every: 20 }, haul: { carriers: 2, load: 6 } }
		]
	},
	well: {
		about: 'Brings up water. It has to be on a spring: there are some by the lakes, and under the snow.',
		category: 'resources',
		size: 2,
		on: 'spring',
		levels: [
			{ name: 'Well', from: 3, cost: { coins: 50, wood: 20, stone: 45 }, seconds: 600, builders: 1, hp: 360, crew: 1, produces: { resource: 'water', every: 10, holds: 40 }, haul: { carriers: 1, load: 4 } },
			{ name: 'Steam pump', from: 5, cost: { coins: 700, bricks: 90, steel: 60 }, seconds: 2400, builders: 3, hp: 1300, crew: 2, produces: { resource: 'water', every: 1.5, holds: 300 }, runs: { on: { coal: 1 }, every: 30 }, haul: { carriers: 2, load: 6 } }
		]
	},
	iron: {
		about: 'Digs up iron. It has to be where the iron is: mostly in the hills.',
		category: 'resources',
		size: 2,
		on: 'iron',
		levels: [
			{ name: 'Iron dig', from: 4, cost: { coins: 100, food: 35, wood: 50 }, seconds: 600, builders: 2, hp: 400, crew: 1, produces: { resource: 'iron', every: 30, holds: 20 }, haul: { carriers: 1, load: 3 } },
			{ name: 'Iron mine', from: 4, cost: { coins: 290, food: 75, wood: 110, bricks: 30 }, seconds: 2000, builders: 3, hp: 1200, crew: 2, produces: { resource: 'iron', every: 8, holds: 60 }, haul: { carriers: 1, load: 5 } },
			{ name: 'Steam iron mine', from: 5, cost: { coins: 1000, food: 170, bricks: 110, steel: 75 }, seconds: 3000, builders: 4, hp: 2400, crew: 3, produces: { resource: 'iron', every: 2, holds: 200 }, runs: { on: { coal: 1 }, every: 20 }, haul: { carriers: 2, load: 5 } }
		]
	},
	sand: {
		about: 'Digs up sand, for glass. It has to be where the sand is: by a lake, or in the desert.',
		category: 'resources',
		size: 2,
		on: 'sand',
		levels: [
			{ name: 'Sand pit', from: 5, cost: { coins: 300, food: 100, wood: 120 }, seconds: 1200, builders: 2, hp: 700, crew: 1, produces: { resource: 'sand', every: 5, holds: 90 }, haul: { carriers: 1, load: 5 } },
			{ name: 'Sand dredger', from: 6, cost: { coins: 1100, bricks: 95, steel: 80, parts: 1 }, seconds: 3200, builders: 4, hp: 2400, crew: 3, produces: { resource: 'sand', every: 60 / 50, holds: 300 }, runs: { on: { coal: 1 }, every: 20 }, haul: { carriers: 2, load: 6 } }
		]
	},
	copper: {
		about: 'Digs up copper. It has to be where the copper is: under snow or sand, far from here, or deep underground.',
		category: 'resources',
		size: 2,
		on: 'copper',
		levels: [
			{ name: 'Copper mine', from: 6, cost: { coins: 1300, food: 240, wood: 240, bricks: 90 }, seconds: 2400, builders: 3, hp: 1300, crew: 2, produces: { resource: 'copper', every: 10, holds: 60 }, haul: { carriers: 1, load: 5 } },
			{ name: 'Steam copper mine', from: 6, cost: { coins: 2800, food: 280, bricks: 190, steel: 140 }, seconds: 3600, builders: 4, hp: 2600, crew: 3, produces: { resource: 'copper', every: 60 / 22, holds: 180 }, runs: { on: { coal: 1 }, every: 20 }, haul: { carriers: 2, load: 5 } }
		]
	},

	shaft: {
		about: 'Goes down through a crack in the ground, to a world with much more coal, iron and copper than there is up here, and diamonds. An elevator brings up what you find, and people take it to storage from here.',
		category: 'transport',
		size: 4,
		on: 'crack',
		opens: 'underground',
		rooted: true,
		levels: [
			{ name: 'Mine shaft', from: 6, cost: { coins: 40000, food: 3000, wood: 3000, stone: 4000, bricks: 900, steel: 900 }, seconds: 14400, builders: 8, hp: 6000, crew: 5, haul: { carriers: 4, load: 8 }, lift: { load: 60, seconds: 8, holds: 400 }, light: { radius: 6 } }
		]
	},
	elevator: {
		about: 'Takes up whatever is brought here, if there’s room for it at home. You choose what goes up and what stays. Its carriers also fetch what’s in the ore stores.',
		category: 'transport',
		size: 3,
		worlds: ['underground'],
		fixed: true,
		rooted: true,
		levels: [
			{ name: 'Elevator', from: 6, cost: {}, seconds: 0, builders: 0, hp: 6000, houses: 10, crew: 2, stores: roomFor(400), haul: { carriers: 2, load: 8 }, light: { radius: 7 } }
		]
	},
	deepcoal: {
		about: 'Digs up coal, faster than a mine at home. It has to be where the coal is, and needs a path to the elevator or an ore store.',
		category: 'resources',
		size: 2,
		worlds: ['underground'],
		on: 'coal',
		levels: [
			{ name: 'Deep coal mine', from: 6, cost: { coins: 4000, food: 400, wood: 600, steel: 150 }, seconds: 3000, builders: 3, hp: 1800, crew: 3, produces: { resource: 'coal', every: 1, holds: 300 }, haul: { carriers: 2, load: 6 } },
			{ name: 'Diamond coal drill', from: 7, cost: { coins: 10000, steel: 390, parts: 25, diamonds: 5 }, seconds: 5400, builders: 5, hp: 3600, crew: 4, produces: { resource: 'coal', every: 0.33, holds: 900 }, haul: { carriers: 3, load: 8 } }
		]
	},
	deepiron: {
		about: 'Digs up iron, faster than a mine at home. It has to be where the iron is, and needs a path to the elevator or an ore store.',
		category: 'resources',
		size: 2,
		worlds: ['underground'],
		on: 'iron',
		levels: [
			{ name: 'Deep iron mine', from: 6, cost: { coins: 4400, food: 400, wood: 600, steel: 150 }, seconds: 3000, builders: 3, hp: 1800, crew: 3, produces: { resource: 'iron', every: 1.25, holds: 300 }, haul: { carriers: 2, load: 6 } },
			{ name: 'Diamond iron drill', from: 7, cost: { coins: 11000, steel: 390, parts: 25, diamonds: 5 }, seconds: 5400, builders: 5, hp: 3600, crew: 4, produces: { resource: 'iron', every: 0.42, holds: 900 }, haul: { carriers: 3, load: 8 } }
		]
	},
	deepcopper: {
		about: 'Digs up copper, faster than a mine at home. It has to be where the copper is, and needs a path to the elevator or an ore store.',
		category: 'resources',
		size: 2,
		worlds: ['underground'],
		on: 'copper',
		levels: [
			{ name: 'Deep copper mine', from: 6, cost: { coins: 5000, food: 450, wood: 650, steel: 180 }, seconds: 3300, builders: 3, hp: 1800, crew: 3, produces: { resource: 'copper', every: 2, holds: 240 }, haul: { carriers: 2, load: 6 } },
			{ name: 'Diamond copper drill', from: 7, cost: { coins: 13000, steel: 450, parts: 30, diamonds: 6 }, seconds: 5400, builders: 5, hp: 3600, crew: 4, produces: { resource: 'copper', every: 0.66, holds: 700 }, haul: { carriers: 3, load: 8 } }
		]
	},
	diamond: {
		about: 'Finds diamonds, a few at a time. They’re hard enough to drill through anything.',
		category: 'resources',
		size: 2,
		worlds: ['underground'],
		on: 'diamond',
		levels: [
			{ name: 'Diamond mine', from: 6, cost: { coins: 12000, food: 800, wood: 800, steel: 400 }, seconds: 4800, builders: 4, hp: 2200, crew: 4, produces: { resource: 'diamonds', every: 240, holds: 12 }, haul: { carriers: 1, load: 2 } }
		]
	}
} satisfies Record<string, BuildingDef>;
