/** Brush strokes shared by everything that's drawn upright, at a point on screen, in zoom-1 pixels. */

export interface Pose {
	time: number;
	moving: boolean;
	face: 1 | -1;
	/** Seconds since its last hit. */
	sinceHit: number;
	/** Carrying something off. */
	loaded?: boolean;
	/** Underground: only a mound shows. */
	under?: boolean;
	/** Turned to stone. */
	stone?: boolean;
}

export type Points = [number, number][];

export const oval = (ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, color: string, turn = 0) => {
	ctx.beginPath();
	ctx.ellipse(x, y, rx, ry, turn, 0, Math.PI * 2);
	ctx.fillStyle = color;
	ctx.fill();
};
export const shape = (ctx: CanvasRenderingContext2D, color: string, points: Points) => {
	ctx.beginPath();
	for (const [x, y] of points) ctx.lineTo(x, y);
	ctx.closePath();
	ctx.fillStyle = color;
	ctx.fill();
};
export const stroke = (ctx: CanvasRenderingContext2D, color: string, width: number, points: Points) => {
	ctx.beginPath();
	for (const [x, y] of points) ctx.lineTo(x, y);
	ctx.strokeStyle = color;
	ctx.lineWidth = width;
	ctx.lineCap = 'round';
	ctx.lineJoin = 'round';
	ctx.stroke();
};
