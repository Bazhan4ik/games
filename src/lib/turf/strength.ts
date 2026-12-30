/** Hours of play after which time starts to count for less and less. */
const HOURS = 3;

/**
 * What you're up against, on the same scale as the levels of the House: 1 at the start. It never stops going up, but
 * more and more slowly: strength grows by a factor with every step, and nobody could keep up with that forever.
 */
export const threatOf = (level: number, played: number) => 1 + (level - 1) * 0.85 + 1.2 * Math.log1p(played / 3600 / HOURS);
/** How much more beating somebody of a rank takes, and how much harder they hit. */
export const toughness = (rank: number) => 1.34 ** (rank - 1);
export const might = (rank: number) => 1.22 ** (rank - 1);
