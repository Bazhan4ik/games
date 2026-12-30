import { GOODS, type Bag } from '../resources.ts';

/** The same room for everything that can be stored. */
export const roomFor = (n: number): Bag => Object.fromEntries(GOODS.map((id) => [id, n]));
