import { beforeEach, describe, expect, it } from 'vitest';
import { blankSketch, doc } from './doc.svelte';
import { WIRE_COLORS, type Endpoint } from './types';

const pin = (part: string, name: string): Endpoint => ({ kind: 'pin', part, pin: name });
const hole = (col: number): Endpoint => ({ kind: 'hole', board: 'bb1', col, row: 0 });

beforeEach(() => {
	doc.sketch = blankSketch('wires');
	doc.selected = [];
});

describe('wire colour', () => {
	it('gives a fresh net a palette colour', () => {
		doc.addWire(pin('esp', 'GPIO8'), hole(1));
		expect(doc.sketch.wires).toHaveLength(1);
		expect(doc.sketch.wires[0].color).toBe(WIRE_COLORS[0].value);
	});

	it('keeps two wires out of the same board apart', () => {
		doc.addWire(pin('esp', 'GPIO8'), hole(1));
		doc.addWire(pin('esp', 'GPIO9'), hole(3));
		expect(doc.sketch.wires[1].color).not.toBe(doc.sketch.wires[0].color);
	});

	it('takes the colour of the net it joins', () => {
		doc.addWire(pin('esp', 'GPIO8'), hole(1));
		doc.setWireColor(doc.sketch.wires[0].id, '#7b3fa0');
		doc.addWire(hole(1), pin('led', 'A'));
		expect(doc.sketch.wires[1].color).toBe('#7b3fa0');
	});

	it('recolours a whole net at once', () => {
		doc.addWire(pin('esp', 'GPIO8'), hole(1));
		doc.addWire(hole(1), pin('led', 'A'));
		doc.setWireColor(doc.sketch.wires[0].id, '#2f6fd0');
		expect(doc.sketch.wires.map((wire) => wire.color)).toEqual(['#2f6fd0', '#2f6fd0']);
	});

	it('brings two nets onto one colour when a wire joins them', () => {
		doc.addWire(pin('a', '1'), hole(1));
		doc.addWire(pin('b', '1'), hole(2));
		const [first, second] = doc.sketch.wires;
		expect(second.color).not.toBe(first.color);
		doc.addWire(hole(1), hole(2));
		expect(doc.sketch.wires.every((wire) => wire.color === first.color)).toBe(true);
	});
});
