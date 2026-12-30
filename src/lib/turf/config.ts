/** Land is bought in square plots of this many tiles. Divisible by 4, so the mown stripes line up. */
export const PLOT = 16;

/**
 * Price of the first extra plot, how fast it climbs with every plot you buy, and the surcharge per step away from home.
 * It climbs with the square of the number of plots, not by a factor each: that would put an end to the map after a dozen.
 */
export const LAND_PRICE = 45;
export const LAND_GROWTH = 0.35;
export const LAND_DISTANCE = 0.2;

/** Price of the first plot that's dug out underground, and how much of that every one after it costs more. */
export const DIG_PRICE = 9000;
export const DIG_GROWTH = 0.75;

/** Share of the price returned when a building is removed. */
export const REFUND = 0.5;
/** Share of the price it takes to put a wrecked building back up. */
export const REBUILD = 0.4;
/** And the share of the time. */
export const REBUILD_TIME = 0.5;
/** Share of its building time it takes to move a building. */
export const MOVE_TIME = 1 / 6;
/**
 * Speeding up a building site: how many times faster it goes, the workers that takes on top of its own, and the
 * share of the coins and food in its price. That's for all of the work; halfway through it's half as much.
 */
export const RUSH_SPEED = 2;
export const RUSH_WORKERS = 1;
export const RUSH_PRICE = 0.5;
/** Strength of a building site that was only just started; it grows to full as the work goes on. */
export const BARE = 0.15;
/**
 * Share of your stores that's carried off when the House falls, and how long they celebrate (s): time enough
 * to put a defence together. A nest you attack doesn't wait for the end of it.
 */
export const LOOTED = 0.25;
export const TRUCE = 1200;
/** Seconds to load or unload, whatever it's carried with. */
export const LOADING = 2;
/** Nobody waits longer than this many seconds for a full load. */
export const PATIENCE = 40;
/** Buildings that use things up have room for as much as goes into this many of what they make. */
export const BATCHES = 16;
/** And as much as they need to run for this many seconds, or to sell to this many customers. */
export const RESERVE = 240;
export const SHELF = 6;
/** Production boosts from neighbours add up to at most this. */
export const MAX_BOOST = 1.5;
/** Damaged buildings mend by themselves in this many seconds, once nothing has hit them for a while. */
export const MEND = 90;
export const CALM = 8;

/** Seconds of play before anyone comes out of the woods for the first time. */
export const FIRST_RAID = 1700;
