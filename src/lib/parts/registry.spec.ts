import { describe, expect, it } from 'vitest';
import { PART_DEFS, partDef } from './registry';

describe('part registry', () => {
	it('declares each type once', () => {
		const types = PART_DEFS.map((def) => def.type);
		expect(new Set(types).size).toBe(types.length);
	});

	it('writes the potentiometer travel as a string for Litz', () => {
		// The catalog types this attribute as a String; a number is rejected
		// when the session opens, not when the document is edited.
		const value = partDef('litz-potentiometer').attrs.find((attr) => attr.name === 'value');
		expect(value?.type).toBe('string');
		expect(typeof value?.default).toBe('string');
	});

	it('covers the catalog and every runnable board family', () => {
		expect(PART_DEFS.length).toBeGreaterThan(170);
		const boards = PART_DEFS.filter((def) => def.category === 'Boards');
		expect(boards.length).toBeGreaterThanOrEqual(10);
		for (const board of boards) {
			if (board.type === 'board-litz-rv32') continue; // a wasm MCU, not a chip id
			expect(board.chip, board.type).toBeTruthy();
			expect(
				board.pins.some((pin) => pin.gpio !== undefined),
				board.type
			).toBe(true);
		}
	});

	it('gives every pin a finite position near the part box', () => {
		const problems: string[] = [];
		for (const def of PART_DEFS) {
			for (const pin of def.pins) {
				if (!Number.isFinite(pin.x) || !Number.isFinite(pin.y)) {
					problems.push(`${def.type}:${pin.name} is not finite`);
				}
				// Header legs sit just outside the body outline.
				if (Math.abs(pin.x) > def.width / 2 + 12 || Math.abs(pin.y) > def.height / 2 + 12) {
					problems.push(`${def.type}:${pin.name} falls outside the box`);
				}
			}
		}
		expect(problems).toEqual([]);
	});

	it('exposes the bench supply terminals and settings', () => {
		const supply = partDef('litz-power-supply');
		expect(supply.pins.map((pin) => pin.name)).toEqual(['+', '-']);
		expect(supply.attrs.map((attr) => attr.name)).toEqual(['voltage', 'current_limit']);
	});

	it('includes all v0.17.0 catalog parts with exact pin names', () => {
		const expected: Record<string, string[]> = {
			'litz-fuse': ['1', '2'],
			'litz-bridge-rectifier': ['AC1', 'AC2', '+', '-'],
			'litz-tvs': ['A', 'C'],
			'litz-transformer': ['P1', 'P2', 'S1', 'S2'],
			'litz-pmos': ['G', 'D', 'S'],
			'litz-schottky-1n5819': ['A', 'C'],
			'litz-schottky-ss34': ['A', 'C'],
			'litz-bjt-2n3904': ['C', 'B', 'E'],
			'litz-bjt-2n3906': ['C', 'B', 'E'],
			'litz-7805': ['VI', 'GND', 'VO'],
			'litz-ams1117-3v3': ['VI', 'GND', 'VO'],
			'litz-lm358': ['VOUTA', 'VINA-', 'VINA+', 'VSS', 'VDD', 'VOUTB', 'VINB-', 'VINB+'],
			'litz-74hc74': [
				'1CLR', '1D', '1CLK', '1PRE', '1Q', '1QN', 'GND',
				'VCC', '2CLR', '2D', '2CLK', '2PRE', '2Q', '2QN'
			],
			'litz-74hc245': [
				'DIR', 'A0', 'A1', 'A2', 'A3', 'A4', 'A5', 'A6', 'A7', 'GND',
				'VCC', 'OE', 'B0', 'B1', 'B2', 'B3', 'B4', 'B5', 'B6', 'B7'
			],
			'litz-pattern-generator': ['OUT', 'GND'],
			'litz-i2c-slave': ['VCC', 'GND', 'SCL', 'SDA'],
			'litz-spi-slave': ['VCC', 'GND', 'CS', 'SCK', 'MOSI', 'MISO']
		};
		for (const [type, pins] of Object.entries(expected)) {
			const def = partDef(type);
			expect(def.type).toBe(type);
			expect(def.category).not.toBe('Other');
			expect(def.pins.map((p) => p.name)).toEqual(pins);
		}
	});
});
