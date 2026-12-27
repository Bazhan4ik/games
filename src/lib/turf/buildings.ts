import type { SeamId } from './land.ts';
import type { Bag, ResourceId } from './resources.ts';
import type { WorldId } from './worlds/index.ts';

/** How a weapon's shot looks and travels. A `pot` is what balloon gnomes drop. */
export type ShotId = 'stone' | 'bolt' | 'ball' | 'pot';

export interface Weapon {
	shot: ShotId;
	/** Tiles, measured from the middle of the building. */
	range: number;
	damage: number;
	/** Seconds between shots. */
	every: number;
	/** Thrown at a spot, hurting everything within this many tiles of it. Absent: follows one enemy. */
	splash?: number;
}

/** One building at one level. Every field after `hp` is an optional part, and it can have any mix of them. */
export interface Level {
	name: string;
	/** If it takes up more room than the levels before it. An upgrade to it needs that room around the building. */
	size?: Size;
	/** Price of the first one, see `Sim.cost`. Upgrading the level before it costs a bit less, see `Sim.upgradeCost`. */
	cost: Bag;
	/** Seconds of construction with every builder there. */
	seconds: number;
	/** Workers it takes to build. With fewer it goes on, but slower. */
	builders: number;
	hp: number;
	/** Workers it needs to run, once it's built. Without them it does nothing. */
	crew?: number;
	/** Workers who live here. */
	houses?: number;
	/** Extra room for each resource. */
	stores?: Bag;
	produces?: {
		resource: ResourceId;
		/** Seconds it takes to make one. */
		every: number;
		/** Stops when this many are waiting to be collected. */
		holds: number;
		/** What goes into one. It has to be brought from a storage building. */
		uses?: Bag;
	};
	/**
	 * People who carry what it makes to a storage building, and fetch what it uses from one, on foot. They're
	 * part of its crew. Nobody has to tap a building like this.
	 */
	haul?: { carriers: number; load: number };
	/**
	 * Brings up heavy things from the world it opens. That world's `heart` is the other end: it takes what's in
	 * there, as long as there's room at the top. Its carriers bring that to storage.
	 */
	lift?: {
		/** How much goes up at a time, and seconds one way. */
		load: number;
		seconds: number;
		/** Room at the top for each kind of thing, until somebody has carried it off. */
		holds: number;
	};
	/** Speeds up buildings nearby that produce `resource`. */
	boost?: { resource: ResourceId; radius: number; amount: number };
	/** Sells from your stores, one customer at a time. */
	trade?: {
		/** Seconds between customers, and how many lots each one takes at most. */
		every: number;
		lots: number;
		/** Stops when this many coins are waiting to be collected. */
		holds: number;
		/** Things can be bought here too. */
		buys?: true;
	};
	weapon?: Weapon;
}

export type Size = 1 | 2 | 3 | 4;

export interface BuildingDef {
	/** What it's for, for anyone who asks. */
	about: string;
	/** Occupies size × size tiles, unless a level says otherwise. */
	size: Size;
	/** Where it can be built. Default: only at home. */
	worlds?: WorldId[];
	/** Enemies only attack it when it's in their way. */
	barrier?: true;
	/** Lies on the ground: anyone can walk over it, and enemies don't care about it. */
	flat?: true;
	/** Can only be built on this, and nothing else can be. */
	on?: SeamId;
	/** Stay in build mode after placing one; dragging places a row. */
	repeat?: true;
	/** Not in the catalogue and can't be removed. */
	fixed?: true;
	/** Can't be moved. */
	rooted?: true;
	/** Finishing it opens this world. One is enough, and with people down there it has to stay. */
	opens?: WorldId;
	/** Put back up for free when the House falls: with these there's always a way to start again. */
	spared?: true;
	/** Every one you have makes the next this many times dearer. Upgrades keep their price. Default: 1. */
	dearer?: number;
	/** By level. It can start at any level, but has every one after that up to its last. */
	levels: Record<number, Level>;
}

/** The same room for everything that's stored. */
const roomFor = (n: number): Bag => ({ food: n, wood: n, stone: n, ...heavy(n) });
/** And only for what has to be carried. */
const heavy = (n: number): Bag => ({ coal: n, iron: n, copper: n, steel: n });

/**
 * Everything that can be built. Each line of buildings gets a little better with every level, and a level
 * is reached by upgrading the House. There's no limit to how many you can have, but see `dearer`.
 *
 * Add a level: add an entry with the next number, here and in render/buildings.ts (the compiler insists on
 * the art). Level 2 makes four times as much as level 1, and every level after that three times as much as the one
 * before, for six to eight times the price at first and less later on: an upgrade should earn itself back about as fast as yet another one of the old kind, or nobody buys it.
 * Much of the price is stone and wood, which take long to come in, so nobody can pay for a new level the moment they reach it.
 * Add a line: the same, starting at the level it first appears. A line that stops before the last level simply gets no better.
 */
export const BUILDINGS = {
	house: {
		about: 'Your own house. A better one lets you build better things. If it falls, whoever knocked it down carries off part of what you have.',
		size: 3,
		fixed: true,
		levels: {
			1: {
				name: 'Shack',
				cost: {}, seconds: 0, builders: 0, hp: 500, houses: 2, stores: { food: 20, wood: 20, stone: 20 }
			},
			2: {
				name: 'Cabin',
				cost: { coins: 75, food: 20, wood: 24, stone: 10 }, seconds: 720, builders: 2, hp: 1100, houses: 3, stores: { food: 60, wood: 60, stone: 60 }
			},
			3: {
				name: 'Farmhouse',
				cost: { coins: 600, food: 100, wood: 120, stone: 70, gems: 6 }, seconds: 2100, builders: 3, hp: 2400, houses: 5, stores: { food: 180, wood: 180, stone: 180 }
			},
			4: {
				name: 'Town house',
				cost: { coins: 4500, food: 500, wood: 600, stone: 350, gems: 15 }, seconds: 5400, builders: 4, hp: 5000, houses: 8, stores: { food: 540, wood: 540, stone: 540 }
			},
			5: {
				name: 'Mansion',
				size: 4,
				cost: { coins: 22000, food: 1800, wood: 1900, stone: 1400, gems: 30, steel: 300 }, seconds: 10800, builders: 5, hp: 9500, houses: 12, stores: { food: 1620, wood: 1620, stone: 1620 }
			}
		}
	},
	garden: {
		about: 'Grows food. Tap it to harvest.',
		size: 2,
		spared: true,
		dearer: 1.3,
		levels: {
			// Costs no food, unlike most things: a base that ran out could never start again.
			1: {
				name: 'Vegetable patch',
				cost: { coins: 6, wood: 3 }, seconds: 240, builders: 1, hp: 90, crew: 1, produces: { resource: 'food', every: 60, holds: 12 }
			},
			2: {
				name: 'Raised beds',
				cost: { coins: 70, wood: 28, stone: 36 }, seconds: 600, builders: 1, hp: 200, crew: 1, produces: { resource: 'food', every: 15, holds: 48 }
			},
			3: {
				name: 'Kitchen garden',
				cost: { coins: 300, wood: 75, stone: 75 }, seconds: 1200, builders: 2, hp: 420, crew: 1, produces: { resource: 'food', every: 5, holds: 144 }
			},
			4: {
				name: 'Glasshouse',
				cost: { coins: 950, wood: 120, stone: 120, steel: 45 }, seconds: 2400, builders: 2, hp: 800, crew: 1, produces: { resource: 'food', every: 5 / 3, holds: 432 }
			}
		}
	},
	lodging: {
		about: 'Workers live here.',
		size: 2,
		spared: true,
		dearer: 1.22,
		levels: {
			1: {
				name: 'Garden shed',
				cost: { coins: 4, food: 4, wood: 8 }, seconds: 300, builders: 1, hp: 110, houses: 1
			},
			2: {
				name: 'Round hut',
				cost: { coins: 55, food: 34, wood: 44, stone: 32 }, seconds: 660, builders: 2, hp: 240, houses: 3
			},
			3: {
				name: 'Cottage',
				size: 3,
				cost: { coins: 210, food: 90, wood: 120, stone: 60 }, seconds: 1200, builders: 2, hp: 480, houses: 7
			},
			4: {
				name: 'Row houses',
				size: 3,
				cost: { coins: 600, food: 200, wood: 240, stone: 150, steel: 35 }, seconds: 2400, builders: 3, hp: 950, houses: 15
			}
		}
	},
	timber: {
		about: 'Cuts wood. Tap it to collect.',
		size: 2,
		dearer: 1.3,
		levels: {
			1: {
				name: 'Chopping block',
				cost: { coins: 5, food: 2, wood: 3 }, seconds: 240, builders: 1, hp: 100, crew: 1, produces: { resource: 'wood', every: 75, holds: 12 }
			},
			2: {
				name: 'Saw bench',
				cost: { coins: 60, food: 20, wood: 24, stone: 36 }, seconds: 600, builders: 1, hp: 220, crew: 1, produces: { resource: 'wood', every: 18.75, holds: 40 }
			},
			3: {
				name: 'Sawmill',
				cost: { coins: 265, food: 60, wood: 60, stone: 80 }, seconds: 1200, builders: 2, hp: 460, crew: 1, produces: { resource: 'wood', every: 6.25, holds: 120 }
			},
			4: {
				name: 'Timber works',
				size: 3,
				cost: { coins: 900, food: 120, wood: 120, stone: 160, steel: 45 }, seconds: 2400, builders: 2, hp: 880, crew: 1, produces: { resource: 'wood', every: 6.25 / 3, holds: 360 }
			}
		}
	},
	quarry: {
		about: 'Digs up stone. Tap it to collect.',
		size: 2,
		dearer: 1.3,
		levels: {
			1: {
				name: 'Stone pit',
				cost: { coins: 6, food: 3, wood: 5 }, seconds: 300, builders: 1, hp: 120, crew: 1, produces: { resource: 'stone', every: 120, holds: 10 }
			},
			2: {
				name: 'Winch pit',
				cost: { coins: 75, food: 26, wood: 60 }, seconds: 660, builders: 2, hp: 260, crew: 1, produces: { resource: 'stone', every: 30, holds: 32 }
			},
			3: {
				name: 'Quarry',
				cost: { coins: 300, food: 65, wood: 130 }, seconds: 1300, builders: 2, hp: 520, crew: 1, produces: { resource: 'stone', every: 10, holds: 90 }
			},
			4: {
				name: 'Crane quarry',
				cost: { coins: 950, food: 130, wood: 260, steel: 50 }, seconds: 2600, builders: 2, hp: 1000, crew: 1, produces: { resource: 'stone', every: 10 / 3, holds: 270 }
			}
		}
	},
	stall: {
		about: 'Sells what you put out, to one customer at a time. From level 2 you can buy things here too.',
		size: 2,
		spared: true,
		dearer: 1.35,
		levels: {
			// Only wood, so there's always a way to the first coin.
			1: {
				name: 'Honesty box',
				cost: { wood: 4 }, seconds: 120, builders: 1, hp: 70, trade: { every: 60, lots: 1, holds: 12 }
			},
			2: {
				name: 'Market table',
				cost: { coins: 50, food: 18, wood: 36, stone: 32 }, seconds: 420, builders: 1, hp: 180, crew: 1, trade: { every: 30, lots: 2, holds: 48, buys: true }
			},
			3: {
				name: 'Market stall',
				cost: { coins: 200, food: 45, wood: 100, stone: 50 }, seconds: 900, builders: 2, hp: 360, crew: 1, trade: { every: 20, lots: 4, holds: 144, buys: true }
			},
			4: {
				name: 'Corner shop',
				cost: { coins: 650, food: 90, wood: 200, stone: 120, steel: 25 }, seconds: 1800, builders: 2, hp: 700, crew: 1, trade: { every: 15, lots: 9, holds: 432, buys: true }
			}
		}
	},
	storage: {
		about: 'Makes room for more food, wood and stone. Heavy things like coal and steel can only be kept here: they’re carried in and out on foot, so it matters where it stands.',
		size: 2,
		dearer: 1.2,
		levels: {
			1: {
				name: 'Crates',
				cost: { food: 2, wood: 6 }, seconds: 180, builders: 1, hp: 90, stores: roomFor(10)
			},
			2: {
				name: 'Storehouse',
				cost: { food: 20, wood: 44, stone: 34 }, seconds: 480, builders: 2, hp: 240, stores: roomFor(40)
			},
			3: {
				name: 'Barn',
				cost: { coins: 60, food: 55, wood: 140, stone: 60 }, seconds: 1000, builders: 2, hp: 520, stores: roomFor(120)
			},
			4: {
				name: 'Warehouse',
				size: 3,
				cost: { coins: 250, food: 110, wood: 280, stone: 140, steel: 25 }, seconds: 2000, builders: 2, hp: 1000, stores: roomFor(360)
			}
		}
	},
	beehive: {
		about: 'Its bees make the gardens close by grow faster.',
		size: 1,
		dearer: 1.3,
		levels: {
			2: {
				name: 'Straw hive',
				cost: { coins: 50, food: 26, wood: 30, stone: 32 }, seconds: 300, builders: 1, hp: 90, boost: { resource: 'food', radius: 2, amount: 0.2 }
			},
			3: {
				name: 'Bee boxes',
				cost: { coins: 170, food: 65, wood: 90 }, seconds: 700, builders: 1, hp: 180, boost: { resource: 'food', radius: 2, amount: 0.35 }
			},
			4: {
				name: 'Bee house',
				cost: { coins: 520, food: 130, wood: 160, steel: 18 }, seconds: 1400, builders: 1, hp: 340, boost: { resource: 'food', radius: 2, amount: 0.5 }
			}
		}
	},
	sprinkler: {
		about: 'Waters the gardens close by, so they grow faster.',
		size: 1,
		dearer: 1.3,
		levels: {
			3: {
				name: 'Sprinkler',
				cost: { coins: 170, food: 20, stone: 65 }, seconds: 700, builders: 1, hp: 180, boost: { resource: 'food', radius: 2, amount: 0.3 }
			},
			4: {
				name: 'Water pump',
				cost: { coins: 520, food: 40, stone: 130, steel: 30 }, seconds: 1400, builders: 1, hp: 340, boost: { resource: 'food', radius: 2, amount: 0.45 }
			}
		}
	},
	coalmine: {
		about: 'Digs up coal. It has to stand on a coal seam: those are on land you buy. The coal is carried to the nearest storage building.',
		size: 2,
		on: 'coal',
		dearer: 1.2,
		levels: {
			4: {
				name: 'Coal mine',
				cost: { coins: 600, food: 120, wood: 240, stone: 120 }, seconds: 2100, builders: 3, hp: 700, crew: 2, produces: { resource: 'coal', every: 10, holds: 48 }, haul: { carriers: 1, load: 2 }
			}
		}
	},
	ironmine: {
		about: 'Digs up iron. It has to stand on an iron seam: those are on land you buy. The iron is carried to the nearest storage building.',
		size: 2,
		on: 'iron',
		dearer: 1.2,
		levels: {
			4: {
				name: 'Iron mine',
				cost: { coins: 700, food: 130, wood: 240, stone: 160 }, seconds: 2100, builders: 3, hp: 700, crew: 2, produces: { resource: 'iron', every: 15, holds: 48 }, haul: { carriers: 1, load: 2 }
			}
		}
	},
	steelworks: {
		about: 'Makes steel out of coal and iron. Its carriers fetch those from a storage building, and take the steel there.',
		size: 3,
		worlds: ['home', 'underground'],
		dearer: 1.25,
		levels: {
			4: {
				name: 'Steelworks',
				cost: { coins: 1300, food: 200, wood: 180, stone: 380 }, seconds: 3000, builders: 3, hp: 1300, crew: 3, produces: { resource: 'steel', every: 20, holds: 24, uses: { coal: 2, iron: 1 } }, haul: { carriers: 2, load: 2 }
			}
		}
	},
	shaft: {
		about: 'Goes down through a crack in the ground, to a world with much more coal and iron than there is up here, and copper. An elevator brings up what you find, and people carry it to storage from here.',
		size: 4,
		on: 'crack',
		opens: 'underground',
		rooted: true,
		levels: {
			5: {
				name: 'Mine shaft',
				cost: { coins: 30000, food: 1500, wood: 2000, stone: 2500, gems: 25, steel: 600 }, seconds: 14400, builders: 6, hp: 4000, crew: 4, haul: { carriers: 3, load: 8 }, lift: { load: 24, seconds: 8, holds: 120 }
			}
		}
	},
	elevator: {
		about: 'Takes up whatever is brought here, if there’s room for it at home. You choose what goes up and what stays. Its carriers also fetch what’s in the ore stores.',
		size: 3,
		worlds: ['underground'],
		fixed: true,
		rooted: true,
		levels: {
			5: {
				name: 'Elevator',
				cost: {}, seconds: 0, builders: 0, hp: 4000, houses: 6, crew: 2, stores: heavy(120), haul: { carriers: 2, load: 8 }
			}
		}
	},
	bunks: {
		about: 'Workers live here. Everybody works in the world they live in.',
		size: 2,
		worlds: ['underground'],
		dearer: 1.22,
		levels: {
			5: {
				name: 'Bunkhouse',
				cost: { coins: 900, food: 250, wood: 300, stone: 100 }, seconds: 1800, builders: 3, hp: 900, houses: 9
			}
		}
	},
	deepcoal: {
		about: 'Digs up coal, much faster than a mine at home. It has to stand on a coal seam. The coal is carried to the elevator or an ore store.',
		size: 2,
		worlds: ['underground'],
		on: 'coal',
		dearer: 1.2,
		levels: {
			5: {
				name: 'Deep coal mine',
				cost: { coins: 2400, food: 250, wood: 500, stone: 300 }, seconds: 3000, builders: 3, hp: 1200, crew: 3, produces: { resource: 'coal', every: 3, holds: 150 }, haul: { carriers: 2, load: 5 }
			}
		}
	},
	deepiron: {
		about: 'Digs up iron, much faster than a mine at home. It has to stand on an iron seam. The iron is carried to the elevator or an ore store.',
		size: 2,
		worlds: ['underground'],
		on: 'iron',
		dearer: 1.2,
		levels: {
			5: {
				name: 'Deep iron mine',
				cost: { coins: 2800, food: 250, wood: 500, stone: 350 }, seconds: 3000, builders: 3, hp: 1200, crew: 3, produces: { resource: 'iron', every: 4, holds: 150 }, haul: { carriers: 2, load: 5 }
			}
		}
	},
	coppermine: {
		about: 'Digs up copper, which there’s none of at home. It has to stand on a copper seam. The copper is carried to the elevator or an ore store.',
		size: 2,
		worlds: ['underground'],
		on: 'copper',
		dearer: 1.2,
		levels: {
			5: {
				name: 'Copper mine',
				cost: { coins: 3200, food: 300, wood: 550, stone: 400 }, seconds: 3300, builders: 3, hp: 1200, crew: 3, produces: { resource: 'copper', every: 12, holds: 150 }, haul: { carriers: 2, load: 5 }
			}
		}
	},
	orestore: {
		about: 'Keeps what the elevator can’t take yet.',
		size: 2,
		worlds: ['underground'],
		dearer: 1.2,
		levels: {
			5: {
				name: 'Ore store',
				cost: { coins: 700, wood: 350, stone: 250 }, seconds: 1500, builders: 2, hp: 1000, stores: heavy(360)
			}
		}
	},
	path: {
		about: 'People with a barrow go twice as fast on it. Drag to lay a row.',
		size: 1,
		worlds: ['home', 'underground'],
		flat: true,
		repeat: true,
		levels: {
			4: {
				name: 'Gravel path',
				cost: { stone: 2 }, seconds: 15, builders: 1, hp: 60
			}
		}
	},
	weapon: {
		about: 'Shoots at enemies that come within range, and at their nests.',
		size: 2,
		dearer: 1.5,
		levels: {
			1: {
				name: 'Catapult',
				cost: { coins: 8, food: 4, wood: 8, stone: 5 }, seconds: 360, builders: 1, hp: 260, weapon: { shot: 'stone', range: 6, damage: 26, every: 3, splash: 1.1 }
			},
			2: {
				name: 'Giant crossbow',
				cost: { coins: 85, food: 34, wood: 44, stone: 42 }, seconds: 900, builders: 2, hp: 360, weapon: { shot: 'bolt', range: 6.8, damage: 28, every: 1.6 }
			},
			3: {
				name: 'Small cannon',
				cost: { coins: 370, food: 75, wood: 60, stone: 120, gems: 2 }, seconds: 1700, builders: 2, hp: 720, weapon: { shot: 'ball', range: 7.5, damage: 54, every: 1.4 }
			},
			4: {
				name: 'Steel cannon',
				cost: { coins: 1200, food: 150, wood: 120, stone: 240, gems: 5, steel: 100 }, seconds: 3200, builders: 3, hp: 1450, weapon: { shot: 'ball', range: 8.3, damage: 118, every: 1.3 }
			}
		}
	},
	fence: {
		about: 'Keeps enemies out for a while: they go around it, or have to break through. Wolves are bad at that. Mole gnomes dig under it, ghosts go through it, and balloon gnomes and crows fly over it.',
		size: 1,
		barrier: true,
		repeat: true,
		levels: {
			1: {
				name: 'Stick fence',
				cost: { wood: 1 }, seconds: 20, builders: 1, hp: 60
			},
			2: {
				name: 'Picket fence',
				cost: { wood: 4 }, seconds: 40, builders: 1, hp: 160
			},
			3: {
				name: 'Stone wall',
				cost: { stone: 6 }, seconds: 70, builders: 1, hp: 420
			},
			4: {
				name: 'Steel railings',
				cost: { steel: 4 }, seconds: 100, builders: 1, hp: 1100
			}
		}
	}
} satisfies Record<string, BuildingDef>;

export type BuildingId = keyof typeof BUILDINGS;
export const BUILDING_IDS = Object.keys(BUILDINGS) as BuildingId[];
export const buildingDef = (id: BuildingId): BuildingDef => BUILDINGS[id];
/** Undefined when a line doesn't exist yet at a level, or no longer gets better. */
export const levelDef = (id: BuildingId, level: number): Level | undefined => buildingDef(id).levels[level];
/** Tiles along a side of a new one. One that stands may still have the size it had before, see `sizeOf` in grid.ts. */
export const sizeAt = (id: BuildingId, level: number): number => levelDef(id, level)?.size ?? buildingDef(id).size;
/** Whether there's a place for it in a world at all. */
export const belongs = (id: BuildingId, world: WorldId) => (buildingDef(id).worlds ?? ['home']).includes(world);
/** The highest level there is. */
export const TOP_LEVEL = Math.max(...Object.keys(BUILDINGS.house.levels).map(Number));
/** What a level brings in a world: its version of every building there. */
export const newAt = (level: number, world: WorldId) => BUILDING_IDS.filter((id) => !buildingDef(id).fixed && belongs(id, world) && levelDef(id, level));
