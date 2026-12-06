import { describe, expect, it } from 'vitest';
import type { Bit, Cell, Netlist } from './netlist';
import { NetlistSimulator } from './sim';

function cell(
	type: string,
	connections: Record<string, Bit[]>,
	parameters: Record<string, number | string> = {}
): Cell {
	return { type, connections, parameters };
}

function netlist(
	ports: Record<string, { direction: 'input' | 'output' | 'inout'; bits: Bit[] }>,
	cells: Record<string, Cell>
): Netlist {
	return { creator: 'Yosys', modules: { top: { ports, cells } } };
}

/** A four-bit counter with a synchronous carry, shaped like `synth -run :fine`. */
const COUNTER = netlist(
	{
		clk: { direction: 'input', bits: [2] },
		rst: { direction: 'input', bits: [3] },
		q: { direction: 'output', bits: [4, 5, 6, 7] },
		carry: { direction: 'output', bits: [13] }
	},
	{
		next: cell(
			'$add',
			{ A: [4, 5, 6, 7], B: ['1', '0', '0', '0'], Y: [8, 9, 10, 11] },
			{ A_WIDTH: 4, B_WIDTH: 4, Y_WIDTH: 4 }
		),
		reg: cell(
			'$adff',
			{ CLK: [2], ARST: [3], D: [8, 9, 10, 11], Q: [4, 5, 6, 7] },
			{ WIDTH: 4, CLK_POLARITY: 1, ARST_POLARITY: 1, ARST_VALUE: '0000' }
		),
		carry: cell(
			'$eq',
			{ A: [4, 5, 6, 7], B: ['1', '1', '1', '1'], Y: [13] },
			{ A_WIDTH: 4, B_WIDTH: 4, Y_WIDTH: 1 }
		)
	}
);

describe('netlist simulator', () => {
	it('counts on rising edges and wraps at the register width', () => {
		const sim = new NetlistSimulator(COUNTER);
		expect(sim.moduleName).toBe('top');
		expect(sim.inputs.sort()).toEqual(['clk', 'rst']);
		expect(sim.outputs.sort()).toEqual(['carry', 'q']);

		for (let edge = 1; edge <= 16; edge++) {
			expect(sim.step('clk', true)).toBe(true);
			sim.step('clk', false);
			expect(sim.readPort('q')).toBe(BigInt(edge % 16));
		}
	});

	it('raises carry only while the counter is all ones', () => {
		const sim = new NetlistSimulator(COUNTER);
		for (let edge = 0; edge < 15; edge++) {
			sim.step('clk', true);
			sim.step('clk', false);
		}
		expect(sim.readPort('q')).toBe(15n);
		expect(sim.readPort('carry')).toBe(1n);
		sim.step('clk', true);
		expect(sim.readPort('q')).toBe(0n);
		expect(sim.readPort('carry')).toBe(0n);
	});

	it('holds the register while an asynchronous reset is asserted', () => {
		const sim = new NetlistSimulator(COUNTER);
		sim.step('clk', true);
		sim.step('clk', false);
		expect(sim.readPort('q')).toBe(1n);

		sim.setInput('rst', 1n);
		sim.settle();
		expect(sim.readPort('q')).toBe(0n);
		sim.step('clk', true);
		expect(sim.readPort('q')).toBe(0n);

		sim.setInput('rst', 0n);
		sim.settle();
		sim.step('clk', false);
		sim.step('clk', true);
		expect(sim.readPort('q')).toBe(1n);
	});

	it('captures a gated register only while its enable is high', () => {
		const gated = netlist(
			{
				clk: { direction: 'input', bits: [1] },
				en: { direction: 'input', bits: [2] },
				d: { direction: 'input', bits: [3] },
				q: { direction: 'output', bits: [4] }
			},
			{
				reg: cell(
					'$dffe',
					{ CLK: [1], EN: [2], D: [3], Q: [4] },
					{ WIDTH: 1, CLK_POLARITY: 1, EN_POLARITY: 1 }
				)
			}
		);
		const sim = new NetlistSimulator(gated);
		sim.setInput('d', 1n);
		sim.settle();
		sim.step('clk', true);
		expect(sim.readPort('q')).toBe(0n);

		sim.setInput('en', 1n);
		sim.settle();
		sim.step('clk', false);
		sim.step('clk', true);
		expect(sim.readPort('q')).toBe(1n);

		sim.setInput('d', 0n);
		sim.setInput('en', 0n);
		sim.settle();
		sim.step('clk', false);
		sim.step('clk', true);
		expect(sim.readPort('q')).toBe(1n);
	});

	it('evaluates gates and a mux to a fixed point', () => {
		const logic = netlist(
			{
				a: { direction: 'input', bits: [1] },
				b: { direction: 'input', bits: [2] },
				c: { direction: 'input', bits: [3] },
				s: { direction: 'input', bits: [4] },
				y: { direction: 'output', bits: [5] },
				picked: { direction: 'output', bits: [6] }
			},
			{
				and: cell('$and', { A: [1], B: [2], Y: [7] }, { A_WIDTH: 1, B_WIDTH: 1, Y_WIDTH: 1 }),
				not: cell('$not', { A: [3], Y: [8] }, { A_WIDTH: 1, Y_WIDTH: 1 }),
				or: cell('$or', { A: [7], B: [8], Y: [5] }, { A_WIDTH: 1, B_WIDTH: 1, Y_WIDTH: 1 }),
				mux: cell('$mux', { A: [1], B: [3], S: [4], Y: [6] }, { WIDTH: 1 })
			}
		);
		const sim = new NetlistSimulator(logic);
		for (let pattern = 0; pattern < 16; pattern++) {
			const a = BigInt((pattern >> 0) & 1);
			const b = BigInt((pattern >> 1) & 1);
			const c = BigInt((pattern >> 2) & 1);
			const s = BigInt((pattern >> 3) & 1);
			sim.setInput('a', a);
			sim.setInput('b', b);
			sim.setInput('c', c);
			sim.setInput('s', s);
			sim.settle();
			expect(sim.readPort('y')).toBe((a & b) | (c ^ 1n));
			expect(sim.readPort('picked')).toBe(s ? c : a);
		}
	});

	it('refuses a combinational loop instead of spinning', () => {
		const loop = netlist(
			{ y: { direction: 'output', bits: [1] } },
			{ not: cell('$not', { A: [1], Y: [1] }, { A_WIDTH: 1, Y_WIDTH: 1 }) }
		);
		expect(() => new NetlistSimulator(loop)).toThrow(/did not settle/);
	});

	it('names a cell it cannot simulate', () => {
		const memory = netlist(
			{ d: { direction: 'input', bits: [1] } },
			{ mem: cell('$mem', { RD_DATA: [1] }, { MEMID: '\\mem' }) }
		);
		expect(() => new NetlistSimulator(memory)).toThrow(/\$mem/);
	});
});
