import type { Bag } from './resources.ts';

/** Things on your land that weren't built. All they do is take up a tile until they're cleared. */
export interface PropDef {
	name: string;
	/** What a lot of them are called, for what grows and lies on new land. */
	many?: string;
	/** Label of the button that clears it. */
	clear: string;
	/** Seconds it takes one worker to clear it. */
	seconds: number;
	/** What clearing it gives. A statue also gives its hat. */
	yields: Bag;
}

export const PROPS = {
	tree: {
		name: 'Tree',
		many: 'Trees',
		clear: 'Chop down',
		seconds: 180,
		yields: { wood: 3 }
	},
	rock: {
		name: 'Boulder',
		many: 'Boulders',
		clear: 'Break up',
		seconds: 240,
		yields: { stone: 2 }
	},
	statue: {
		name: 'Garden gnome',
		clear: 'Crack open',
		seconds: 240,
		yields: { stone: 1 }
	},
	rubble: {
		name: 'Rubble',
		many: 'Rubble',
		clear: 'Clear away',
		seconds: 240,
		yields: { stone: 6 }
	},
	crystal: {
		name: 'Crystals',
		many: 'Crystals',
		clear: 'Break off',
		seconds: 420,
		yields: { gems: 1 }
	}
} satisfies Record<string, PropDef>;

export type PropId = keyof typeof PROPS;
export const PROP_IDS = Object.keys(PROPS) as PropId[];
export const propDef = (id: PropId): PropDef => PROPS[id];
