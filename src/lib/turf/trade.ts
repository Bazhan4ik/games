import { buildingDef, type Level } from './buildings.ts';
import { SHELF } from './config.ts';
import { RESOURCES, type GoodId } from './resources.ts';
import type { Refusal, Sim } from './sim.ts';
import type { Building } from './types.ts';

type Trade = NonNullable<Level['trade']>;

/** Puts something out for sale, or clears the table with null. What was on it goes back to storage. */
export function putOut(b: Building, resource: GoodId | null) {
	// What to keep back was meant for the old one.
	if (resource !== b.sells) delete b.keep;
	if (resource) b.sells = resource;
	else delete b.sells;
}

/** Leaves this many in storage. */
export const keepBack = (b: Building, amount: number) => void (b.keep = Math.max(0, Math.round(amount)));

/** The most of what it sells that a stall wants to have there, for the next few customers. */
export function shelfOf(b: Building, trade: Trade): number {
	const lot = b.sells && RESOURCES[b.sells].lot;
	return lot ? lot.amount * trade.lots * SHELF : 0;
}

/** People walking by, one after the other. */
export function stepTrade(sim: Sim, b: Building, trade: Trade, dt: number) {
	if (!sim.runs(b)) return;
	b.wait = (b.wait ?? trade.every) - dt;
	while (b.wait <= 0) {
		b.wait += trade.every;
		customer(sim, b, trade);
	}
}

function customer(sim: Sim, b: Building, trade: Trade) {
	const { sells } = b;
	const lot = sells && RESOURCES[sells].lot;
	if (!lot) return;
	const lots = Math.min(trade.lots, Math.floor((b.goods?.[sells] ?? 0) / lot.amount), Math.floor((trade.holds - b.stock) / lot.coins));
	if (lots < 1) return;
	const amount = lots * lot.amount;
	const coins = lots * lot.coins;
	b.goods![sells]! -= amount;
	b.stock += coins;
	sim.emit({ type: 'sold', building: b, resource: sells, amount, coins });
}

/** The portions things can be bought in, smallest first: what the best market here has, and what the lesser ones do. */
export function portions(sim: Sim): number[] {
	const best = Math.max(0, ...sim.state.buildings.map((b) => (sim.works(b) && sim.staffed(b) ? (sim.level(b).trade?.portion ?? 0) : 0)));
	return buildingDef('stall').levels.flatMap((l) => (l.trade && l.trade.portion <= best ? [l.trade.portion] : []));
}

export const priceOfPortion = (resource: GoodId, amount: number) => (RESOURCES[resource].buy ?? 0) * amount;

export function canBuy(sim: Sim, resource: GoodId, amount: number): Refusal {
	if (!RESOURCES[resource].buy) return 'Nobody sells that';
	if (!portions(sim).includes(amount)) return 'Needs a better market';
	if (sim.stores[resource] + amount > sim.capacity(resource)) return 'No room for it';
	return sim.affords({ coins: priceOfPortion(resource, amount) }) ? null : 'Too expensive';
}

/** It's brought to storage, so there has to be room for all of it. */
export function buy(sim: Sim, resource: GoodId, amount: number): Refusal {
	const refusal = canBuy(sim, resource, amount);
	if (refusal) return refusal;
	sim.pay({ coins: priceOfPortion(resource, amount) });
	sim.gain({ [resource]: amount });
	return null;
}
