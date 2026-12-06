import { describe, expect, it } from 'vitest';
import type { Port } from './netlist';
import { initialInputs, planBoard } from './board';

const input = (width: number): Port => ({
	direction: 'input',
	bits: Array.from({ length: width }, (_, i) => i)
});
const output = (width: number): Port => ({
	direction: 'output',
	bits: Array.from({ length: width }, (_, i) => i)
});

describe('virtual board mapping', () => {
	it('finds the clock, reset, switches and LEDs by name', () => {
		const layout = planBoard({
			clk: input(1),
			rst: input(1),
			sw: input(4),
			led: output(4),
			seg: output(7)
		});
		expect(layout.clock).toBe('clk');
		expect(layout.reset).toEqual({ port: 'rst', activeLow: false });
		expect(layout.switches.map((bit) => bit.label)).toEqual(['sw[0]', 'sw[1]', 'sw[2]', 'sw[3]']);
		expect(layout.leds.map((bit) => bit.label)).toEqual(['led[0]', 'led[1]', 'led[2]', 'led[3]']);
		expect(layout.otherOutputs).toEqual(['seg']);
	});

	it('reads an active-low reset as idling high', () => {
		const layout = planBoard({ clk: input(1), rst_n: input(1), led0: output(1) });
		expect(layout.reset).toEqual({ port: 'rst_n', activeLow: true });
		expect(initialInputs(layout)).toEqual({ clk: 0n, rst_n: 1n });
	});

	it('treats a one-bit named port as one board bit', () => {
		const layout = planBoard({ clk: input(1), led0: output(1), led1: output(1), led10: output(1) });
		expect(layout.leds.map((bit) => `${bit.port}:${bit.bit}:${bit.label}`)).toEqual([
			'led0:0:led0',
			'led1:0:led1',
			'led10:0:led10'
		]);
	});

	it('keeps unmatched ports in the table instead of guessing', () => {
		const layout = planBoard({ clk: input(1), din: input(8), dout: output(8) });
		expect(layout.leds).toEqual([]);
		expect(layout.otherInputs).toEqual(['din']);
		expect(layout.otherOutputs).toEqual(['dout']);
	});

	it('does not offer a reset button for a design without one', () => {
		const layout = planBoard({ clock: input(1), y: output(1) });
		expect(layout.reset).toBeUndefined();
		expect(initialInputs(layout)).toEqual({ clock: 0n });
	});
});
