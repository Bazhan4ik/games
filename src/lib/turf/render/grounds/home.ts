import { PLOT } from '../../config.ts';
import { isOnPlot } from '../../nests.ts';
import type { Random } from '../../random.ts';
import { ABOVE, SIDE, type Painter } from '../ground.ts';
import { HALF_H, HALF_W, project, shade, type Pen } from '../iso.ts';
import { drawTree } from '../props.ts';
import { OVER, toOwn, within } from './edges.ts';

const WOODS_COLOR = '#3c7a4c';
const DEEP_COLOR = '#2f6547';
const MEADOW_COLOR = '#6fa84f';
const STRIPES = ['#93c95f', '#86bf57'];
/** Not mown yet: land with a nest on it. */
const ROUGH = ['#7fb354', '#79ad50'];
/** Tiles of open ground between your land and the first trees. */
const VERGE = 2.3;

/** Mown lawn where it's yours, rough grass while there's still a nest on it, woods everywhere else. */
export const home: Painter = {
	color: WOODS_COLOR,
	edge: '#5a9341',
	dust: ['#8fbf6a', '#d9e6bd'],
	kind: (sim, plot, yours) => (!yours ? 'woods' : sim.state.nests.some((n) => isOnPlot(n, plot)) ? 'rough' : 'lawn'),
	paint
};

function paint(pen: Pen, kind: string, mask: number, random: Random) {
	const { ctx } = pen;
	const tuft = (x: number, y: number, color: string, h: number) => {
		const p = project(x, y);
		ctx.strokeStyle = color;
		ctx.lineWidth = 1.3;
		ctx.beginPath();
		for (const d of [-2.4, 0, 2.4]) {
			ctx.moveTo(p.x + d, p.y);
			ctx.lineTo(p.x + d * 1.7, p.y - h * (d ? 0.75 : 1));
		}
		ctx.stroke();
	};
	const flower = (x: number, y: number) => {
		const p = project(x, y);
		ctx.fillStyle = ['#ffffff', '#f6d655', '#e98aa8'][Math.floor(random() * 3)];
		ctx.fillRect(p.x - 1.4, p.y - 8, 2.8, 2.8);
	};

	if (kind === 'lawn' || kind === 'rough') {
		// A lawn has stripes: the mower goes up one way and down the other, two tiles wide.
		const colors = kind === 'lawn' ? STRIPES : ROUGH;
		for (let i = 0; i < PLOT; i += 2) pen.flat(i - OVER, -OVER, 2 + OVER * 2, PLOT + OVER * 2, colors[(i / 2) % 2]);
		for (let i = 0; i < (kind === 'lawn' ? 90 : 330); i++) {
			const [x, y] = [0.3 + random() * (PLOT - 0.6), 0.3 + random() * (PLOT - 0.6)];
			if (kind === 'lawn') tuft(x, y, 'rgba(72, 130, 52, .35)', 4);
			else {
				tuft(x, y, random() < 0.5 ? '#5f9a45' : '#96c768', 5 + random() * 4);
				if (random() < 0.12) flower(x, y);
			}
		}
		return;
	}

	pen.flat(-OVER, -OVER, PLOT + OVER * 2, PLOT + OVER * 2, mask ? WOODS_COLOR : DEEP_COLOR);
	const clear = (x: number, y: number) => toOwn(mask, x, y);
	if (mask) {
		// Meadow along the edge, with a ragged border.
		within(pen, () => {
			for (let y = -0.5; y <= PLOT + 0.5; y += 0.5) for (let x = -0.5; x <= PLOT + 0.5; x += 0.5) {
				if (clear(x, y) < VERGE - 0.75) pen.disc(x, y, 0, 0.75 + random() * 0.4, shade(MEADOW_COLOR, -0.04));
			}
		});
	}
	for (let i = 0; i < 260; i++) {
		const [x, y] = [random() * PLOT, random() * PLOT];
		if (clear(x, y) > VERGE) continue;
		tuft(x, y, random() < 0.5 ? '#588f40' : '#86bd60', 6 + random() * 4);
		if (random() < 0.22) flower(x, y);
	}

	const trees: [number, number, number, number][] = [];
	const gap = 1.34;
	for (let gy = gap / 2; gy < PLOT; gy += gap) {
		for (let gx = gap / 2; gx < PLOT; gx += gap) {
			const [x, y] = [gx + (random() - 0.5) * 0.9, gy + (random() - 0.5) * 0.9];
			if (random() < 0.12 || clear(x, y) < VERGE) continue;
			trees.push([x, y, random() < 0.6 ? 1 : 0, 0.9 + random() * 0.5]);
		}
	}
	trees.sort((a, b) => a[0] + a[1] - b[0] - b[1]);
	for (const [x, y, variant, size] of trees) drawTree(pen, x, y, variant, size);
	if (!mask) {
		// Deeper in it gets darker: this land can't be opened yet.
		ctx.globalCompositeOperation = 'source-atop';
		ctx.fillStyle = 'rgba(24, 46, 58, .34)';
		ctx.fillRect(-PLOT * HALF_W - SIDE, -ABOVE, PLOT * HALF_W * 2 + SIDE * 2, PLOT * HALF_H * 2 + ABOVE + SIDE);
		ctx.globalCompositeOperation = 'source-over';
	}
}
