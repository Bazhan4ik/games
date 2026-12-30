/** Seconds from one morning to the next, and the share of that it's dark, at the end. */
export const DAY = 1200;
export const NIGHT = 0.35;
const DUSK = DAY * (1 - NIGHT);
/** Seconds it takes to get dark or light. Only for show: the rules change in one go. */
const TWILIGHT = 45;

export const isNight = (time: number) => time % DAY >= DUSK;
/** Which day it is, counting from 1. */
export const dayOf = (time: number) => Math.floor(time / DAY) + 1;
/** Seconds until it gets dark, or light again. */
export const untilTurn = (time: number) => (isNight(time) ? DAY : DUSK) - (time % DAY);
/** How dark it looks, 0–1. */
export function darkness(time: number) {
	const t = time % DAY;
	if (t >= DUSK) return Math.min(1, (t - DUSK) / TWILIGHT);
	return Math.max(0, 1 - t / TWILIGHT);
}
