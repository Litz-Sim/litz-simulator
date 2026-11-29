import { describe, expect, it } from 'vitest';
import { defaultBend, pinNormal, routeWire, tracePolyline, type WireEnd } from './wire';

/** Records the path calls tracePolyline makes. */
function recorder(): { ctx: CanvasRenderingContext2D; calls: unknown[][] } {
	const calls: unknown[][] = [];
	const ctx = {
		beginPath: () => calls.push(['beginPath']),
		moveTo: (x: number, y: number) => calls.push(['moveTo', x, y]),
		lineTo: (x: number, y: number) => calls.push(['lineTo', x, y]),
		quadraticCurveTo: (...args: number[]) => calls.push(['quadraticCurveTo', ...args])
	};
	return { ctx: ctx as unknown as CanvasRenderingContext2D, calls };
}

describe('pad normals', () => {
	it('leaves an LED down its leads even though its left edge is nearer', () => {
		// A sits at (-10, 42) on a 40 x 62 body, so the lead stands out below it.
		expect(pinNormal({ x: -10, y: 42 }, 40, 62)).toEqual({ x: 0, y: 1 });
	});

	it('leaves a resistor out of its end', () => {
		expect(pinNormal({ x: -40, y: 0 }, 84, 24)).toEqual({ x: -1, y: 0 });
	});

	it('turns with the part', () => {
		expect(pinNormal({ x: -40, y: 0 }, 84, 24, 90)).toEqual({ x: 0, y: -1 });
		expect(pinNormal({ x: -10, y: 42 }, 40, 62, 180)).toEqual({ x: 0, y: -1 });
	});
});

describe('wire routes', () => {
	it('leaves a pad along its normal before it turns', () => {
		const route = routeWire(
			{ point: { x: 0, y: 0 }, normal: { x: 1, y: 0 } },
			{ point: { x: 200, y: 100 } },
			defaultBend()
		);
		// The first 20 units run right, straight out of the pad, then the wire
		// takes the middle channel.
		expect(route).toEqual([
			{ x: 0, y: 0 },
			{ x: 110, y: 0 },
			{ x: 110, y: 100 },
			{ x: 200, y: 100 }
		]);
	});

	it('starts downwards from a pad that faces down', () => {
		const route = routeWire(
			{ point: { x: 0, y: 0 }, normal: { x: 0, y: 1 } },
			{ point: { x: 200, y: 0 } },
			defaultBend()
		);
		expect(route[1]).toEqual({ x: 0, y: 20 });
	});

	it('keeps a straight run straight', () => {
		const route = routeWire(
			{ point: { x: 0, y: 0 }, normal: { x: 1, y: 0 } },
			{ point: { x: 200, y: 0 } },
			defaultBend()
		);
		expect(route).toEqual([
			{ x: 0, y: 0 },
			{ x: 200, y: 0 }
		]);
	});

	it('gets around the part its pad belongs to', () => {
		const owner = { x0: -50, y0: -50, x1: 50, y1: 50 };
		const from: WireEnd = { point: { x: 50, y: 0 }, normal: { x: 1, y: 0 } };
		const to: WireEnd = { point: { x: -200, y: 60 } };
		const route = routeWire(from, to, defaultBend(), [owner]);
		// Everything is on the road to the left except the last stretch at
		// y = 60, which passes over the box instead of through it.
		expect(route).toEqual([
			{ x: 50, y: 0 },
			{ x: 70, y: 0 },
			{ x: 70, y: 60 },
			{ x: -200, y: 60 }
		]);
	});

	it('walks around a part that stands between the two pads', () => {
		// A LED's body sits between the resistor's right lead and its own anode,
		// which faces down: the wire rounds the body on the side it can reach.
		const led = { x0: 180, y0: 129, x1: 220, y1: 191 };
		const route = routeWire(
			{ point: { x: 160, y: 100 }, normal: { x: 1, y: 0 } },
			{ point: { x: 190, y: 202 }, normal: { x: 0, y: 1 } },
			defaultBend(),
			[led]
		);
		expect(route).toEqual([
			{ x: 160, y: 100 },
			{ x: 236, y: 100 },
			{ x: 236, y: 222 },
			{ x: 190, y: 222 },
			{ x: 190, y: 202 }
		]);
	});

	it('lets a dragged bend win over the automatic channel', () => {
		const route = routeWire({ point: { x: 0, y: 0 } }, { point: { x: 200, y: 60 } }, [
			{ u: 0.25, v: 0 }
		]);
		expect(route).toEqual([
			{ x: 0, y: 0 },
			{ x: 50, y: 0 },
			{ x: 50, y: 60 },
			{ x: 200, y: 60 }
		]);
	});

	it('measures bends between the stub tips, not the pads', () => {
		const route = routeWire(
			{ point: { x: 0, y: 0 }, normal: { x: 1, y: 0 } },
			{ point: { x: 200, y: 60 } },
			[{ u: 0.25, v: 0 }]
		);
		// A quarter of the way from the stub tip at x = 20 to the far end.
		expect(route).toEqual([
			{ x: 0, y: 0 },
			{ x: 65, y: 0 },
			{ x: 65, y: 60 },
			{ x: 200, y: 60 }
		]);
	});
});

describe('tracePolyline', () => {
	it('rounds a corner instead of cutting it square', () => {
		const { ctx, calls } = recorder();
		tracePolyline(
			ctx,
			[
				{ x: 0, y: 0 },
				{ x: 100, y: 0 },
				{ x: 100, y: 100 }
			],
			6
		);
		expect(calls).toEqual([
			['beginPath'],
			['moveTo', 0, 0],
			['lineTo', 94, 0],
			['quadraticCurveTo', 100, 0, 100, 6],
			['lineTo', 100, 100]
		]);
	});

	it('draws a straight wire as one line', () => {
		const { ctx, calls } = recorder();
		tracePolyline(ctx, [
			{ x: 0, y: 0 },
			{ x: 100, y: 0 }
		]);
		expect(calls).toEqual([['beginPath'], ['moveTo', 0, 0], ['lineTo', 100, 0]]);
	});
});
