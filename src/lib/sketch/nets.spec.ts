import { describe, expect, it } from 'vitest';
import { endpointKey, freshNetColor, netColor, netsOf } from './nets';
import type { Endpoint, WireInstance } from './types';

function wire(id: string, from: Endpoint, to: Endpoint, color = '#c8352c'): WireInstance {
	return { id, from, to, color, bend: [], style: 'ortho' };
}

const pin = (part: string, name: string): Endpoint => ({ kind: 'pin', part, pin: name });
const hole = (col: number, row = 0): Endpoint => ({ kind: 'hole', board: 'bb1', col, row });

describe('nets', () => {
	it('names each endpoint so shared points meet', () => {
		expect(endpointKey(pin('esp', 'GPIO8'))).toBe('p:esp:GPIO8');
		expect(endpointKey(hole(3, 2))).toBe('h:bb1:3,2');
		expect(endpointKey({ kind: 'free', x: 5, y: -5 })).toBe('f:5,-5');
	});

	it('joins wires that end on the same point', () => {
		const wires = [wire('w1', pin('esp', 'GPIO8'), hole(7)), wire('w2', hole(7), pin('led', 'A'))];
		const nets = netsOf(wires);
		expect(nets.netOfWire.get('w1')).toBe(nets.netOfWire.get('w2'));
	});

	it('carries a chain of wires into one net', () => {
		const wires = [
			wire('w1', pin('a', '1'), pin('b', '1')),
			wire('w2', pin('b', '2'), pin('c', '1')),
			wire('w3', pin('b', '1'), pin('b', '2'))
		];
		const nets = netsOf(wires);
		expect(nets.wiresOf.get(nets.netOfWire.get('w1') ?? -1)).toEqual(['w1', 'w2', 'w3']);
		expect(nets.membersOf.get(nets.netOfWire.get('w3') ?? -1)).toEqual(new Set(['a', 'b', 'c']));
	});

	it('keeps separate runs apart', () => {
		const wires = [wire('w1', pin('a', '1'), hole(7)), wire('w2', pin('b', '1'), hole(9))];
		const nets = netsOf(wires);
		expect(nets.netOfWire.get('w1')).not.toBe(nets.netOfWire.get('w2'));
	});

	it('reads a net’s colour from the wires that carry it', () => {
		const wires = [
			wire('w1', hole(1), hole(2), '#2f6fd0'),
			wire('w2', hole(2), hole(3), '#2f8f4e'),
			wire('w3', hole(3), hole(4), '#2f6fd0')
		];
		const nets = netsOf(wires);
		expect(netColor(wires, nets, nets.netOfWire.get('w1') ?? -1)).toBe('#2f6fd0');
	});

	it('gives a fresh net a colour its neighbours do not wear', () => {
		const palette = ['#c8352c', '#2f8f4e', '#2f6fd0'];
		const wires = [wire('w1', pin('esp', 'GPIO8'), hole(7), '#c8352c')];
		const nets = netsOf(wires);
		expect(freshNetColor(wires, nets, palette, ['esp'])).toBe('#2f8f4e');
		// Nothing local wears a colour, so the least-used one is free to take.
		expect(freshNetColor(wires, nets, palette, ['led'])).toBe('#2f8f4e');
	});

	it('falls back to the least-used colour when every one is next door', () => {
		const palette = ['#c8352c', '#2f8f4e'];
		const wires = [
			wire('w1', pin('esp', 'GPIO8'), hole(7), '#c8352c'),
			wire('w2', pin('esp', 'GPIO9'), hole(9), '#2f8f4e')
		];
		const nets = netsOf(wires);
		expect(freshNetColor(wires, nets, palette, ['esp'])).toBe('#c8352c');
	});
});
