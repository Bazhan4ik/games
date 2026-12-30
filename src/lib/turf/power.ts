import { centerOf, distanceTo } from './grid.ts';
import type { Sim } from './sim.ts';
import type { Building } from './types.ts';

/** Pylons and power stations that are connected, and everything that hangs on them. */
export interface Net {
	wires: Building[];
	users: Building[];
	/** From where to where there's a wire. */
	spans: [Building, Building][];
	/** What could be made right now, and what's asked for. */
	makes: number;
	draws: number;
}

/** Electricity. It isn't stored: when there's less than what's asked for, everybody gets the same share. */
export class Power {
	#sim: Sim;
	#version = -1;
	nets: Net[] = [];
	/** Which net a building is on. */
	#on = new Map<Building, Net>();

	constructor(sim: Sim) {
		this.#sim = sim;
	}

	/** Works out who's connected to whom, when something on the map has changed. */
	#connect() {
		const sim = this.#sim;
		if (this.#version === sim.grid.version) return;
		this.#version = sim.grid.version;
		this.nets = [];
		this.#on.clear();
		const left = new Set(sim.state.buildings.filter((b) => sim.level(b).wires && sim.works(b)));
		const reaches = (a: Building, b: Building) => {
			const [p, q] = [centerOf(a), centerOf(b)];
			return Math.hypot(p.x - q.x, p.y - q.y) <= Math.max(sim.level(a).wires!.reach, sim.level(b).wires!.reach);
		};
		for (const first of left) {
			left.delete(first);
			const wires = [first];
			const spans: [Building, Building][] = [];
			for (const w of wires) for (const other of left) if (reaches(w, other)) {
				left.delete(other);
				wires.push(other);
				spans.push([w, other]);
			}
			const near = (b: Building) => wires.find((w) => distanceTo(b, centerOf(w).x, centerOf(w).y) <= sim.level(w).wires!.radius);
			const users = sim.state.buildings.filter((b) => sim.level(b).draws && !this.#on.has(b) && near(b));
			for (const b of users) spans.push([near(b)!, b]);
			const net: Net = { wires, users, spans, makes: 0, draws: 0 };
			for (const b of [...wires, ...users]) this.#on.set(b, net);
			this.nets.push(net);
		}
	}

	step() {
		this.#connect();
		const sim = this.#sim;
		for (const net of this.nets) {
			net.makes = net.wires.reduce((sum, b) => sum + (sim.runs(b) ? (sim.level(b).makes ?? 0) : 0), 0);
			net.draws = net.users.reduce((sum, b) => sum + (this.#asks(b) ? sim.level(b).draws! : 0), 0);
		}
	}

	/** Whoever could go on if there were power. Lamps only at night. */
	#asks(b: Building) {
		const { light } = this.#sim.level(b);
		return this.#sim.works(b) && this.#sim.staffed(b) && (!light || this.#sim.dark);
	}

	net = (b: Building) => this.#on.get(b);

	/** How much of what it needs a building gets, 0–1. */
	at(b: Building): number {
		if (!this.#sim.level(b).draws) return 1;
		const net = this.#on.get(b);
		return net?.makes ? Math.min(1, net.makes / Math.max(1, net.draws)) : 0;
	}

	/** How hard a power station has to work, 0–1. It doesn't burn more than that takes. */
	load(b: Building): number {
		const net = this.#on.get(b);
		return net?.makes ? Math.min(1, net.draws / net.makes) : 0;
	}
}
