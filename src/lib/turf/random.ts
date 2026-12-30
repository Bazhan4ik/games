export type Random = () => number;

/** Small seeded generator (mulberry32), so land and what lives on it come out the same after a reload. */
export function seeded(seed: number): Random {
	let a = seed | 0;
	return () => {
		a = (a + 0x6d2b79f5) | 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

export const pick = <T>(random: Random, from: readonly T[]): T => from[Math.floor(random() * from.length)];

/** The same, but some are more likely than others. */
export function spread<T>(random: Random, from: readonly T[], weight: (item: T) => number): T {
	let left = random() * from.reduce((sum, item) => sum + weight(item), 0);
	return from.find((item) => (left -= weight(item)) < 0) ?? from[from.length - 1];
}
