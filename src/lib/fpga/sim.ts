/**
 * A two-valued interpreter over a Yosys netlist.
 *
 * The design under test is data: one simulator runs every design the same
 * way, so changing a line of Verilog costs a synthesis, not a compilation
 * step. Values are `0` and `1`; `x` and `z` read as `0` throughout, which is
 * the same approximation an FPGA makes at the pin.
 *
 * The simulation is two-phase and deterministic. `settle()` evaluates the
 * combinational cells until nothing changes; a clock edge then captures every
 * flip-flop from the settled state and settles again. Nothing here reads a
 * clock, a random source or iteration order of an unordered map.
 */

import {
	type Bit,
	type Cell,
	type Module,
	type Netlist,
	type Port,
	readBits,
	topModule,
	writeBits
} from './netlist';

/** Combinational passes after which a design is treated as oscillating. */
const MAX_PASSES = 128;

export interface NetlistSimulatorOptions {
	/** Prefer this module; without it a single-module netlist is used. */
	module?: string;
}

interface Flop {
	kind: 'dff' | 'dffe' | 'adff' | 'adffe' | 'sdff' | 'sdffe';
	width: number;
	clk: Bit[];
	clkPolarity: boolean;
	d: Bit[];
	q: Bit[];
	en?: Bit[];
	enPolarity: boolean;
	arst?: Bit[];
	arstPolarity: boolean;
	arstValue: bigint;
	srst?: Bit[];
	srstPolarity: boolean;
	srstValue: bigint;
}

function mask(width: number): bigint {
	return width <= 0 ? 0n : (1n << BigInt(width)) - 1n;
}

function signed(value: bigint, width: number): bigint {
	if (width <= 0) return value;
	const sign = 1n << BigInt(width - 1);
	return value & sign ? value - (1n << BigInt(width)) : value;
}

function widthOf(
	parameters: Record<string, number | string>,
	key: string,
	fallback: number
): number {
	const value = parameters[key];
	return value === undefined ? fallback : Number(value);
}

function flag(parameters: Record<string, number | string>, key: string, fallback = 0): boolean {
	const value = parameters[key];
	return value === undefined ? fallback !== 0 : Number(value) !== 0;
}

/** The cells this simulator knows. Everything else is refused by name. */
const COMBINATIONAL = new Set([
	'$not',
	'$pos',
	'$and',
	'$or',
	'$xor',
	'$xnor',
	'$add',
	'$sub',
	'$mul',
	'$div',
	'$mod',
	'$pow',
	'$shl',
	'$shr',
	'$sshl',
	'$sshr',
	'$shift',
	'$shiftx',
	'$eq',
	'$ne',
	'$eqx',
	'$nex',
	'$lt',
	'$le',
	'$gt',
	'$ge',
	'$logic_not',
	'$logic_and',
	'$logic_or',
	'$reduce_and',
	'$reduce_or',
	'$reduce_xor',
	'$reduce_xnor',
	'$reduce_bool',
	'$mux',
	'$pmux',
	'$bwmux',
	'$tribuf'
]);

const SEQUENTIAL = new Set(['$dff', '$dffe', '$adff', '$adffe', '$sdff', '$sdffe']);

export class NetlistSimulator {
	readonly moduleName: string;
	readonly inputs: string[] = [];
	readonly outputs: string[] = [];
	/** Cell types the design used that this simulator does not implement. */
	readonly unsupported: string[] = [];

	#ports: Record<string, Port> = {};
	#nets: bigint[] = [];
	#cells: { name: string; cell: Cell }[] = [];
	#flops: { name: string; flop: Flop; previousClock: boolean }[] = [];

	constructor(netlist: Netlist, options: NetlistSimulatorOptions = {}) {
		const { name, module } = topModule(netlist, options.module);
		this.moduleName = name;
		this.#build(module);
		if (this.unsupported.length > 0) {
			const types = [...new Set(this.unsupported)].sort().join(', ');
			throw new Error(`the design uses cells this playground does not simulate: ${types}`);
		}
		// The nets start at zero, so a settle is only meaningful once the
		// flops hold their reset value; every design begins at all-zero.
		this.settle();
		// A flop clocked through an inverter is already high before the first
		// step; record that so the first edge is not invented.
		for (const entry of this.#flops) {
			entry.previousClock = (readBits(entry.flop.clk, this.#nets) & 1n) === 1n;
		}
	}

	get ports(): Record<string, Port> {
		return this.#ports;
	}

	portWidth(name: string): number {
		return this.#ports[name]?.bits.length ?? 0;
	}

	/** Drive one input port. Call `settle()` afterwards to see the effect. */
	setInput(name: string, value: bigint): boolean {
		const port = this.#ports[name];
		if (!port || port.direction === 'output') return false;
		return writeBits(port.bits, value, this.#nets);
	}

	readPort(name: string): bigint {
		const port = this.#ports[name];
		if (!port) return 0n;
		return readBits(port.bits, this.#nets);
	}

	/** Evaluate the combinational cells to a fixed point. */
	settle(): boolean {
		this.#applyAsyncResets();
		for (let pass = 0; pass < MAX_PASSES; pass++) {
			let changed = false;
			for (const { cell } of this.#cells) {
				if (this.#evaluate(cell)) changed = true;
			}
			if (!changed) return true;
		}
		throw new Error(
			`the netlist did not settle in ${MAX_PASSES} passes; the design has a combinational loop`
		);
	}

	/**
	 * Drive the clock one step and capture every flip-flop whose own clock
	 * net sees an active edge. Returns whether anything was captured.
	 */
	step(clockPort: string, high: boolean): boolean {
		const changedInput = this.setInput(clockPort, high ? 1n : 0n);
		const changedReset = this.#applyAsyncResets();
		if (changedInput || changedReset) this.settle();
		let captured = false;
		for (const entry of this.#flops) {
			const now = (readBits(entry.flop.clk, this.#nets) & 1n) === 1n;
			if (now !== entry.previousClock) {
				entry.previousClock = now;
				const active = now === entry.flop.clkPolarity;
				if (active && this.#capture(entry.flop)) captured = true;
			}
		}
		if (captured) this.settle();
		return captured;
	}

	#build(module: Module): void {
		this.#ports = module.ports ?? {};
		let highest = 0;
		const touch = (bits: Bit[] | undefined) => {
			for (const bit of bits ?? []) if (typeof bit === 'number' && bit > highest) highest = bit;
		};
		for (const port of Object.values(this.#ports)) touch(port.bits);
		for (const cell of Object.values(module.cells ?? {})) {
			for (const bits of Object.values(cell.connections ?? {})) touch(bits);
		}
		this.#nets = new Array<bigint>(highest + 1).fill(0n);

		for (const [name, port] of Object.entries(this.#ports)) {
			if (port.direction === 'input') this.inputs.push(name);
			else if (port.direction === 'output') this.outputs.push(name);
		}

		for (const [name, cell] of Object.entries(module.cells ?? {})) {
			if (SEQUENTIAL.has(cell.type)) {
				this.#flops.push({
					name,
					flop: this.#flop(cell),
					previousClock: false
				});
			} else if (COMBINATIONAL.has(cell.type)) {
				this.#cells.push({ name, cell });
			} else {
				this.unsupported.push(cell.type);
			}
		}
	}

	#flop(cell: Cell): Flop {
		const parameters = cell.parameters ?? {};
		const c = cell.connections ?? {};
		const kind = cell.type.slice(1) as Flop['kind'];
		const width = c.Q?.length ?? c.D?.length ?? 1;
		const flop: Flop = {
			kind,
			width,
			clk: c.CLK ?? [],
			clkPolarity: flag(parameters, 'CLK_POLARITY', 1),
			d: c.D ?? [],
			q: c.Q ?? [],
			enPolarity: flag(parameters, 'EN_POLARITY', 1),
			arstPolarity: flag(parameters, 'ARST_POLARITY', 1),
			arstValue: 0n,
			srstPolarity: flag(parameters, 'SRST_POLARITY', 1),
			srstValue: 0n
		};
		if (c.EN) flop.en = c.EN;
		if (c.ARST) {
			flop.arst = c.ARST;
			flop.arstValue = BigInt(String(parameters.ARST_VALUE ?? '0').replace(/[^01]/g, '') || '0');
		}
		if (c.SRST) {
			flop.srst = c.SRST;
			flop.srstValue = BigInt(String(parameters.SRST_VALUE ?? '0').replace(/[^01]/g, '') || '0');
		}
		return flop;
	}

	#applyAsyncResets(): boolean {
		let changed = false;
		for (const { flop } of this.#flops) {
			if (!flop.arst) continue;
			const level = (readBits(flop.arst, this.#nets) & 1n) === 1n;
			if (level === flop.arstPolarity) {
				changed = writeBits(flop.q, flop.arstValue & mask(flop.width), this.#nets) || changed;
			}
		}
		return changed;
	}

	#capture(flop: Flop): boolean {
		// An asserted asynchronous reset holds the flop whatever the clock does.
		if (flop.arst) {
			const level = (readBits(flop.arst, this.#nets) & 1n) === 1n;
			if (level === flop.arstPolarity) return false;
		}
		if (flop.srst) {
			const level = (readBits(flop.srst, this.#nets) & 1n) === 1n;
			if (level === flop.srstPolarity) {
				return writeBits(flop.q, flop.srstValue & mask(flop.width), this.#nets);
			}
		}
		if (flop.en) {
			const level = (readBits(flop.en, this.#nets) & 1n) === 1n;
			if (level !== flop.enPolarity) return false;
		}
		const d = readBits(flop.d, this.#nets) & mask(flop.width);
		return writeBits(flop.q, d, this.#nets);
	}

	#evaluate(cell: Cell): boolean {
		const c = cell.connections ?? {};
		const p = cell.parameters ?? {};
		const read = (name: string) => readBits(c[name] ?? [], this.#nets);
		const write = (name: string, value: bigint, width: number) =>
			writeBits(c[name] ?? [], value & mask(width), this.#nets);
		const yWidth = (name = 'Y') => widthOf(p, 'Y_WIDTH', c[name]?.length ?? 1);
		const aWidth = () => widthOf(p, 'A_WIDTH', c.A?.length ?? 1);
		const bWidth = () => widthOf(p, 'B_WIDTH', c.B?.length ?? 1);
		// Yosys sign-extends arithmetic operands when either input is signed;
		// a comparison is signed only when both are.
		const anySigned = () => flag(p, 'A_SIGNED') || flag(p, 'B_SIGNED');
		const bothSigned = () => flag(p, 'A_SIGNED') && flag(p, 'B_SIGNED');
		const operand = (value: bigint, width: number, isSigned: boolean) =>
			isSigned ? signed(value & mask(width), width) : value & mask(width);

		switch (cell.type) {
			case '$not':
				return write('Y', ~read('A'), yWidth());
			case '$pos':
				return write('Y', read('A'), yWidth());
			case '$and':
				return write('Y', read('A') & read('B'), yWidth());
			case '$or':
				return write('Y', read('A') | read('B'), yWidth());
			case '$xor':
				return write('Y', read('A') ^ read('B'), yWidth());
			case '$xnor':
				return write('Y', ~(read('A') ^ read('B')), yWidth());
			case '$add':
				return write('Y', read('A') + read('B'), yWidth());
			case '$sub':
				return write('Y', read('A') - read('B'), yWidth());
			case '$mul':
				return write('Y', read('A') * read('B'), yWidth());
			case '$div': {
				const a = operand(read('A'), aWidth(), anySigned());
				const b = operand(read('B'), bWidth(), anySigned());
				if (b === 0n) return write('Y', 0n, yWidth());
				return write('Y', a / b, yWidth());
			}
			case '$mod': {
				const a = operand(read('A'), aWidth(), anySigned());
				const b = operand(read('B'), bWidth(), anySigned());
				if (b === 0n) return write('Y', 0n, yWidth());
				return write('Y', a % b, yWidth());
			}
			case '$pow': {
				const a = read('A');
				const b = read('B');
				if (b > 64n) return write('Y', 0n, yWidth());
				return write('Y', a ** b, yWidth());
			}
			case '$shl':
				return write('Y', read('A') << read('B'), yWidth());
			case '$shr':
				return write('Y', read('A') >> read('B'), yWidth());
			case '$sshl':
			case '$sshr': {
				const width = yWidth();
				const a = signed(read('A') & mask(aWidth()), aWidth());
				const shifted = cell.type === '$sshl' ? a << read('B') : a >> read('B');
				return write('Y', shifted, width);
			}
			case '$shift':
			case '$shiftx': {
				const width = yWidth();
				const a = flag(p, 'A_SIGNED')
					? signed(read('A') & mask(aWidth()), aWidth())
					: read('A') & mask(aWidth());
				const amount = operand(read('B'), bWidth(), flag(p, 'B_SIGNED'));
				const shifted = amount < 0n ? a >> -amount : a << amount;
				return write('Y', shifted, width);
			}
			case '$eq':
			case '$eqx':
				return write('Y', read('A') === read('B') ? 1n : 0n, 1);
			case '$ne':
			case '$nex':
				return write('Y', read('A') !== read('B') ? 1n : 0n, 1);
			case '$lt':
			case '$le':
			case '$gt':
			case '$ge': {
				const a = operand(read('A'), aWidth(), bothSigned());
				const b = operand(read('B'), bWidth(), bothSigned());
				const result =
					cell.type === '$lt'
						? a < b
						: cell.type === '$le'
							? a <= b
							: cell.type === '$gt'
								? a > b
								: a >= b;
				return write('Y', result ? 1n : 0n, 1);
			}
			case '$logic_not':
				return write('Y', read('A') === 0n ? 1n : 0n, 1);
			case '$logic_and':
				return write('Y', read('A') !== 0n && read('B') !== 0n ? 1n : 0n, 1);
			case '$logic_or':
				return write('Y', read('A') !== 0n || read('B') !== 0n ? 1n : 0n, 1);
			case '$reduce_and':
				return write('Y', read('A') === mask(aWidth()) ? 1n : 0n, 1);
			case '$reduce_or':
			case '$reduce_bool':
				return write('Y', read('A') !== 0n ? 1n : 0n, 1);
			case '$reduce_xor':
				return write('Y', popcount(read('A')) % 2 === 1 ? 1n : 0n, 1);
			case '$reduce_xnor':
				return write('Y', popcount(read('A')) % 2 === 1 ? 0n : 1n, 1);
			case '$mux': {
				const select = (read('S') & 1n) === 1n;
				return write('Y', select ? read('B') : read('A'), yWidth());
			}
			case '$pmux': {
				const sliceWidth = widthOf(
					p,
					'WIDTH',
					c.A?.length ? c.A.length / Math.max(1, c.S?.length ?? 1) : 1
				);
				const a = read('A');
				const b = read('B');
				const s = read('S');
				const count = c.S?.length ?? 0;
				let value = a;
				for (let index = 0; index < count; index++) {
					if (((s >> BigInt(index)) & 1n) === 1n) {
						value = (b >> BigInt(index * sliceWidth)) & mask(sliceWidth);
						break;
					}
				}
				return write('Y', value, yWidth());
			}
			case '$bwmux': {
				const a = read('A');
				const b = read('B');
				const s = read('S');
				let value = 0n;
				const width = Math.max(c.A?.length ?? 0, c.B?.length ?? 0);
				for (let index = 0; index < width; index++) {
					const pick = ((s >> BigInt(index)) & 1n) === 1n ? b : a;
					value |= ((pick >> BigInt(index)) & 1n) << BigInt(index);
				}
				return write('Y', value, yWidth());
			}
			case '$tribuf':
				return write('Y', read('A'), yWidth());
			default:
				return false;
		}
	}
}

function popcount(value: bigint): number {
	let count = 0;
	while (value > 0n) {
		count += Number(value & 1n);
		value >>= 1n;
	}
	return count;
}
