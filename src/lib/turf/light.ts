import { isNight } from './clock.ts';
import { centerOf, distanceTo } from './grid.ts';
import type { Sim } from './sim.ts';
import type { Building } from './types.ts';
import { worldDef } from './worlds/index.ts';

/** Nobody can work in the dark, so at night everything stops that has no light close by. Underground it's always night. */
export const isDark = (sim: Sim) => !!worldDef(sim.state.type).dark || isNight(sim.base.save.time);

/** Whether it gives light right now. */
export function shines(sim: Sim, b: Building): boolean {
	const { light, draws } = sim.level(b);
	if (!light || !sim.works(b)) return false;
	if (light.burns) return (b.fuel ?? 0) > 0;
	return !draws || sim.power.at(b) > 0.3;
}

/** Whether people can see what they're doing here. `Sim.lit` remembers the answer for a moment. */
export function isLit(sim: Sim, b: Building): boolean {
	return sim.lights.some((l) => {
		const c = centerOf(l);
		return distanceTo(b, c.x, c.y) <= sim.level(l).light!.radius && shines(sim, l);
	});
}

/** Lamps burn while it's dark, one coal after the other. */
export function stepLamp(sim: Sim, b: Building, burns: number, dt: number) {
	if (!sim.dark) return;
	b.fuel = (b.fuel ?? 0) - dt;
	if (b.fuel > 0) return;
	const coal = Math.min(Math.ceil(-b.fuel / burns) || 1, Math.floor(sim.purse('coal')));
	if (coal < 1) {
		b.fuel = 0;
		return;
	}
	sim.pay({ coal });
	b.fuel = Math.max(0, b.fuel + coal * burns);
}
