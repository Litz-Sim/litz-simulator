import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BOARD_PARTS } from './library/board-parts';

const TYPES = [
	'board-arduino-uno',
	'board-arduino-mega2560',
	'board-arduino-leonardo',
	'board-arduino-nano',
	'board-arduino-pro-mini',
	'board-attiny85',
	'board-ch32v003',
	'board-raspberry-pi-pico',
	'board-raspberry-pi-pico-2',
	'board-esp32-c3-supermini',
	'board-esp32-p4-function-ev',
	'board-seeed-xiao-esp32c6',
	'board-seeed-xiao-rp2040',
	'board-stc89c52'
];

describe('redrawn boards', () => {
	it('puts every pin on a pad the art draws', () => {
		for (const type of TYPES) {
			const def = BOARD_PARTS.find((entry) => entry.type === type);
			expect(def, type).toBeDefined();
			const text = readFileSync(new URL(`./art/${type}.svg`, import.meta.url), 'utf8');
			const pads: { x: number; y: number }[] = [];
			// Art drawn here sets fill="#cba552"; drawings imported from a design file
			// keep it inside a style attribute instead.
			const gold = (tag: string) => tag.includes('fill="#cba552"') || tag.includes('fill:#cba552');
			for (const match of text.matchAll(/<rect\b[^>]*>/g)) {
				if (!gold(match[0])) continue;
				const numbers = Object.fromEntries(
					[...match[0].matchAll(/(?:^|\s)(x|y|width|height)="([-\d.]+)"/g)].map((m) => [
						m[1],
						Number(m[2])
					])
				);
				// A pad is a small tag; the package body and its shadow are not.
				if (!(numbers.width <= 40 && numbers.height <= 40)) continue;
				pads.push({ x: numbers.x + numbers.width / 2, y: numbers.y + numbers.height / 2 });
			}
			// Drawings that came with their own pads keep them as rounded paths, so
			// a pad is also any small gold path — arcs would make a bbox meaningless.
			for (const match of text.matchAll(/<path\b[^>]*>/g)) {
				if (!gold(match[0])) continue;
				const d = /\sd="([^"]*)"/.exec(match[0]);
				if (!d || /[Aa]/.test(d[1])) continue;
				const numbers = [...d[1].matchAll(/-?\d*\.?\d+/g)].map((m) => Number(m[0]));
				const xs = numbers.filter((_, index) => index % 2 === 0);
				const ys = numbers.filter((_, index) => index % 2 === 1);
				if (xs.length < 4 || ys.length !== xs.length) continue;
				const w = Math.max(...xs) - Math.min(...xs);
				const h = Math.max(...ys) - Math.min(...ys);
				if (w > 40 || h > 40) continue;
				pads.push({
					x: (Math.max(...xs) + Math.min(...xs)) / 2,
					y: (Math.max(...ys) + Math.min(...ys)) / 2
				});
			}
			// Every pin needs its own pad; spare pads (ICSP, legs) are fine.
			expect(pads.length, type).toBeGreaterThanOrEqual(def!.pins.length);
			for (const pin of def!.pins) {
				const near = pads.some(
					(pad) => Math.abs(pad.x - pin.x) < 0.01 && Math.abs(pad.y - pin.y) < 0.01
				);
				expect(near, `${type} ${pin.name} at ${pin.x},${pin.y}`).toBe(true);
			}
		}
	});
});
