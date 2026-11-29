import type { Bend, Box, Point } from './types';

/** How far a wire runs out of its pad before it may turn, in world units. */
export const STUB = 20;

/** How far a corner rounds off, in world units. */
const CORNER = 6;

/**
 * One end of a wire: where it lands and the way its pad faces. A pad's normal
 * is the direction the wire leaves in; a bare hole has none.
 */
export interface WireEnd {
	point: Point;
	normal?: Point;
}

/** The point a wire leaves from: the pad itself, or the tip of its stub. */
export function exitPoint(end: WireEnd, length = STUB): Point {
	if (!end.normal) return end.point;
	return {
		x: end.point.x + end.normal.x * length,
		y: end.point.y + end.normal.y * length
	};
}

/**
 * The direction a pad faces: the box edge the pin sits nearest. A pin that
 * stands out of the body already points along the axis it overshoots, which is
 * how a LED's leads read even though its left edge is closer.
 */
export function pinNormal(pin: Point, width: number, height: number, rotate = 0): Point {
	const marginX = width / 2 - Math.abs(pin.x);
	const marginY = height / 2 - Math.abs(pin.y);
	let nx = 0;
	let ny = 0;
	if (marginX < 0 || marginY < 0) {
		if (marginY <= marginX) ny = pin.y < 0 ? -1 : 1;
		else nx = pin.x < 0 ? -1 : 1;
	} else if (marginX <= marginY) {
		nx = pin.x < 0 ? -1 : 1;
	} else {
		ny = pin.y < 0 ? -1 : 1;
	}
	if (rotate === 0) return { x: nx, y: ny };
	// Parts only ever turn by quarters, so the cosine and sine are exact; the
	// `+ 0` keeps a quarter turn from returning a signed zero.
	const rad = (rotate * Math.PI) / 180;
	const cos = Math.round(Math.cos(rad));
	const sin = Math.round(Math.sin(rad));
	return { x: nx * cos - ny * sin + 0, y: nx * sin + ny * cos + 0 };
}

/** Turn the chord-space bends into world positions. */
export function bendPoints(a: Point, b: Point, bends: Bend[]): Point[] {
	const dx = b.x - a.x;
	const dy = b.y - a.y;
	const len = Math.hypot(dx, dy) || 1;
	const nx = -dy / len;
	const ny = dx / len;
	return bends.map((bend) => ({
		x: a.x + dx * bend.u + nx * bend.v,
		y: a.y + dy * bend.u + ny * bend.v
	}));
}

/**
 * The channel a fresh wire gets: the midpoint between its ends. Orthogonal
 * routing turns this into the middle of the longer axis.
 */
export function defaultBend(): Bend[] {
	return [{ u: 0.5, v: 0 }];
}

/** A wire still on its default channel is routed for the user, not by them. */
export function isDefaultBend(bends: readonly Bend[]): boolean {
	if (bends.length !== 1) return false;
	const bend = bends[0];
	return Math.abs(bend.u - 0.5) < 1e-6 && Math.abs(bend.v) < 1e-6;
}

function clamp01(value: number): number {
	return Math.max(0, Math.min(1, value));
}

/** Drop repeated points and corners that do not change direction. */
function simplify(points: Point[]): Point[] {
	const out: Point[] = [];
	for (const point of points) {
		const last = out[out.length - 1];
		if (last && Math.abs(last.x - point.x) < 0.01 && Math.abs(last.y - point.y) < 0.01) continue;
		out.push(point);
	}
	for (let i = 1; i < out.length - 1;) {
		const a = out[i - 1];
		const b = out[i];
		const c = out[i + 1];
		const cross = (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x);
		if (Math.abs(cross) < 0.01) out.splice(i, 1);
		else i += 1;
	}
	return out;
}

/**
 * Orthogonal route: horizontal and vertical segments only. The bend picks the
 * middle channel — a vertical channel for mostly-horizontal wires, a
 * horizontal one otherwise. Without a bend a single corner joins the ends.
 */
export function orthoPoints(a: Point, b: Point, bends: Bend[]): Point[] {
	const dx = b.x - a.x;
	const dy = b.y - a.y;
	if (Math.abs(dx) < 0.01 || Math.abs(dy) < 0.01) return [a, b];
	if (bends.length === 0) return simplify([a, { x: b.x, y: a.y }, b]);

	const middle = bendPoints(a, b, [bends[0]])[0];
	const route =
		Math.abs(dx) >= Math.abs(dy)
			? [a, { x: middle.x, y: a.y }, { x: middle.x, y: b.y }, b]
			: [a, { x: a.x, y: middle.y }, { x: b.x, y: middle.y }, b];
	return simplify(route);
}

/** Whether an axis-aligned segment passes through the inside of a box. */
function segmentHitsBox(a: Point, b: Point, box: Box): boolean {
	let t0 = 0;
	let t1 = 1;
	const dx = b.x - a.x;
	const dy = b.y - a.y;
	const cuts: [number, number][] = [
		[-dx, a.x - box.x0],
		[dx, box.x1 - a.x],
		[-dy, a.y - box.y0],
		[dy, box.y1 - a.y]
	];
	for (const [p, q] of cuts) {
		if (Math.abs(p) < 1e-9) {
			if (q < 0) return false;
			continue;
		}
		const t = q / p;
		if (p < 0) t0 = Math.max(t0, t);
		else t1 = Math.min(t1, t);
		if (t0 > t1) return false;
	}
	// Meeting a corner only grazes the box; running along an edge counts, so a
	// wire keeps its distance from the part instead of hugging it.
	return t1 - t0 > 1e-6;
}

function polylineLength(points: Point[]): number {
	let total = 0;
	for (let i = 1; i < points.length; i += 1) {
		total += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
	}
	return total;
}

/** How far a detour runs outside the box it rounds, in world units. */
const CLEAR = 16;

/**
 * Every shape a default-channel wire may take: a Z through the middle of the
 * longer axis, a Z through the shorter one, either single corner, then a
 * channel that runs clear of each box it was given. They go in the order a
 * person would try them.
 */
function autoRoutes(
	a: Point,
	b: Point,
	normalA: Point | undefined,
	normalB: Point | undefined,
	boxes: readonly Box[]
): Point[][] {
	const dx = b.x - a.x;
	const dy = b.y - a.y;
	if (Math.abs(dx) < 0.01 || Math.abs(dy) < 0.01) return [[a, b]];
	const mx = a.x + dx / 2;
	const my = a.y + dy / 2;
	const vertical = [a, { x: mx, y: a.y }, { x: mx, y: b.y }, b];
	const horizontal = [a, { x: a.x, y: my }, { x: b.x, y: my }, b];
	const routes = Math.abs(dx) >= Math.abs(dy) ? [vertical, horizontal] : [horizontal, vertical];
	routes.push([a, { x: b.x, y: a.y }, b], [a, { x: a.x, y: b.y }, b]);
	// A detour may not double back over either pad: a wire that leaves to the
	// right and immediately runs left again sits on top of its own part.
	const folds = (first: Point, last: Point): boolean => {
		const back = normalA ? (first.x - a.x) * normalA.x + (first.y - a.y) * normalA.y : 0;
		const fore = normalB ? (last.x - b.x) * normalB.x + (last.y - b.y) * normalB.y : 0;
		return back < -0.01 || fore < -0.01;
	};
	for (const box of boxes) {
		for (const x of [box.x0 - CLEAR, box.x1 + CLEAR]) {
			const first = { x, y: a.y };
			const last = { x, y: b.y };
			if (!folds(first, last)) routes.push([a, first, last, b]);
		}
		for (const y of [box.y0 - CLEAR, box.y1 + CLEAR]) {
			const first = { x: a.x, y };
			const last = { x: b.x, y };
			if (!folds(first, last)) routes.push([a, first, last, b]);
		}
	}
	return routes;
}

/**
 * The shape between the two stub tips. A bend the user moved wins; the default
 * channel is picked from the candidates, avoiding the boxes it was given.
 */
function bodyRoute(a: WireEnd, b: WireEnd, bends: Bend[], boxes: readonly Box[]): Point[] {
	const a1 = exitPoint(a);
	const b1 = exitPoint(b);
	if (bends.length > 0 && !isDefaultBend(bends)) return simplify(orthoPoints(a1, b1, bends));
	let best: Point[] | null = null;
	let bestCost = Infinity;
	for (const candidate of autoRoutes(a1, b1, a.normal, b.normal, boxes)) {
		const points = simplify(candidate);
		let crossings = 0;
		for (const box of boxes) {
			for (let i = 1; i < points.length; i += 1) {
				if (segmentHitsBox(points[i - 1], points[i], box)) crossings += 1;
			}
		}
		const cost = crossings * 1e6 + polylineLength(points);
		if (cost < bestCost - 1e-6) {
			best = points;
			bestCost = cost;
		}
	}
	return best ?? [a1, b1];
}

/** The whole wire, pad to pad, with its stubs and corners. */
export function routeWire(
	a: WireEnd,
	b: WireEnd,
	bends: Bend[],
	boxes: readonly Box[] = []
): Point[] {
	return simplify([a.point, ...bodyRoute(a, b, bends, boxes), b.point]);
}

/** Trace a route with rounded corners; callers set the stroke style. */
export function tracePolyline(
	ctx: CanvasRenderingContext2D,
	points: Point[],
	radius = CORNER
): void {
	if (points.length < 2) return;
	const first = points[0];
	ctx.beginPath();
	ctx.moveTo(first.x, first.y);
	for (let i = 1; i < points.length - 1; i += 1) {
		const prev = points[i - 1];
		const corner = points[i];
		const next = points[i + 1];
		const inLength = Math.hypot(corner.x - prev.x, corner.y - prev.y);
		const outLength = Math.hypot(next.x - corner.x, next.y - corner.y);
		const r = Math.min(radius, inLength / 2, outLength / 2);
		if (r < 0.5) {
			ctx.lineTo(corner.x, corner.y);
			continue;
		}
		ctx.lineTo(
			corner.x + ((prev.x - corner.x) / inLength) * r,
			corner.y + ((prev.y - corner.y) / inLength) * r
		);
		ctx.quadraticCurveTo(
			corner.x,
			corner.y,
			corner.x + ((next.x - corner.x) / outLength) * r,
			corner.y + ((next.y - corner.y) / outLength) * r
		);
	}
	const last = points[points.length - 1];
	ctx.lineTo(last.x, last.y);
}

/** The middle of the middle segment, where a bend handle sits on a default wire. */
export function routeMidpoint(route: Point[]): Point {
	const index = Math.floor((route.length - 1) / 2);
	const a = route[index] ?? route[0];
	const b = route[index + 1] ?? a;
	return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

/** Where the bend handle sits: the middle of the crossbar. */
export function bendHandle(a: WireEnd, b: WireEnd, bend: Bend): Point {
	const a1 = exitPoint(a);
	const b1 = exitPoint(b);
	const middle = bendPoints(a1, b1, [bend])[0];
	if (Math.abs(b1.x - a1.x) >= Math.abs(b1.y - a1.y)) {
		return { x: middle.x, y: (a1.y + b1.y) / 2 };
	}
	return { x: (a1.x + b1.x) / 2, y: middle.y };
}

/** Convert a dragged handle position back into chord space. */
export function bendFromPoint(a: WireEnd, b: WireEnd, point: Point): Bend {
	const a1 = exitPoint(a);
	const b1 = exitPoint(b);
	const dx = b1.x - a1.x;
	const dy = b1.y - a1.y;
	if (Math.abs(dx) >= Math.abs(dy)) {
		if (Math.abs(dx) < 0.01) return { u: 0.5, v: 0 };
		return { u: clamp01((point.x - a1.x) / dx), v: 0 };
	}
	if (Math.abs(dy) < 0.01) return { u: 0.5, v: 0 };
	return { u: clamp01((point.y - a1.y) / dy), v: 0 };
}
