import { describe, expect, it } from 'vitest';
import {
	buildPassiveManifest,
	buildSpiceManifest,
	extractManifestSpiceLibrary,
	parseSpiceLibrary,
	resolvePinMapping
} from './spice';

const SAMPLE_LIB = `
* Vendor op-amp model
.subckt LM358_VENDOR INP INN VCC VEE OUT PARAMS: GAIN=100K
+ VOS=2M
R1 INP INN 10Meg
.ends LM358_VENDOR

.subckt DIODE_1N4148 A C
D1 A C DMOD
.ends
`;

describe('parseSpiceLibrary', () => {
	it('extracts subcircuit names and pins while joining continuation lines and stripping params', () => {
		const subckts = parseSpiceLibrary(SAMPLE_LIB);
		expect(subckts).toEqual([
			{ name: 'LM358_VENDOR', pins: ['INP', 'INN', 'VCC', 'VEE', 'OUT'] },
			{ name: 'DIODE_1N4148', pins: ['A', 'C'] }
		]);
	});
});

describe('resolvePinMapping', () => {
	const pins = [
		{ name: 'A', x: -10, y: 0 },
		{ name: 'C', x: 10, y: 0 }
	];

	it('matches pin names case-insensitively', () => {
		const mapping = resolvePinMapping({ name: 'D', pins: ['c', 'a'] }, pins);
		expect(mapping).toEqual([
			['c', 'C'],
			['a', 'A']
		]);
	});

	it('falls back to positional mapping when names differ', () => {
		const mapping = resolvePinMapping({ name: 'D', pins: ['1', '2'] }, pins);
		expect(mapping).toEqual([
			['1', 'A'],
			['2', 'C']
		]);
	});

	it('uses explicit mapping when provided and validates part pins', () => {
		expect(
			resolvePinMapping({ name: 'D', pins: ['P', 'N'] }, pins, [
				['P', 'A'],
				['N', 'C']
			])
		).toEqual([
			['P', 'A'],
			['N', 'C']
		]);
		expect(() =>
			resolvePinMapping({ name: 'D', pins: ['P', 'N'] }, pins, [
				['P', 'A'],
				['N', 'MISSING']
			])
		).toThrow(/unknown part pin/);
	});
});

describe('buildPassiveManifest', () => {
	it('builds an analog-engine passive manifest with all pins', () => {
		const toml = buildPassiveManifest('custom-diode', 'Custom Diode', [
			{ name: 'A', x: -10, y: 0 },
			{ name: 'C', x: 10, y: 0 }
		]);
		expect(toml).toContain('id = "custom-diode"');
		expect(toml).toContain('[pins."A"]');
		expect(toml).toContain('kind = "passive"');
		expect(toml).toContain('engine = "analog"');
	});
});

describe('buildSpiceManifest', () => {
	it('builds a declarative backend = "spice" manifest with mapping', () => {
		const toml = buildSpiceManifest(
			'custom-tl072',
			'TL072',
			[
				{ name: 'IN_P', x: -10, y: -10 },
				{ name: 'IN_N', x: -10, y: 10 },
				{ name: 'OUT', x: 10, y: 0 }
			],
			{
				library: '.subckt TL072 INP INN OUT\n.ends',
				libraryName: 'tl072.lib',
				subcircuit: 'TL072',
				mapping: [
					['INP', 'IN_P'],
					['INN', 'IN_N'],
					['OUT', 'OUT']
				]
			}
		);
		expect(toml).toContain('backend = "spice"');
		expect(toml).toContain('[spice]');
		expect(toml).toContain('library = "tl072.lib"');
		expect(toml).toContain('subcircuit = "TL072"');
		expect(toml).toContain('[spice.mapping]');
		expect(toml).toContain('"INP" = "IN_P"');
		expect(extractManifestSpiceLibrary(toml)).toBe('tl072.lib');
	});
});
