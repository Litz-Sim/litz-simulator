/**
 * The part of Yosys's `write_json` output a simulator reads.
 *
 * Yosys names every signal with an integer and every unconnected or constant
 * bit with a string, so a connection is a list of net ids and constants. Bits
 * are LSB first, which is the order the helpers below use.
 */

export type Bit = number | '0' | '1' | 'x' | 'z';

export interface Port {
	direction: 'input' | 'output' | 'inout';
	bits: Bit[];
}

export interface Cell {
	type: string;
	parameters?: Record<string, number | string>;
	port_directions?: Record<string, 'input' | 'output' | 'inout'>;
	connections?: Record<string, Bit[]>;
}

export interface Module {
	attributes?: Record<string, string>;
	ports?: Record<string, Port>;
	cells?: Record<string, Cell>;
	netnames?: Record<string, { bits: Bit[]; hide_name?: number }>;
}

export interface Netlist {
	creator?: string;
	modules?: Record<string, Module>;
}

/** The module a design is simulated from: the named one, or the only one. */
export function topModule(netlist: Netlist, name?: string): { name: string; module: Module } {
	const modules = netlist.modules ?? {};
	const names = Object.keys(modules);
	if (names.length === 0) {
		throw new Error('the netlist has no modules');
	}
	if (name && modules[name]) {
		return { name, module: modules[name] };
	}
	if (names.length === 1) {
		return { name: names[0], module: modules[names[0]] };
	}
	// A flat `synth` leaves exactly one module; anything else is ambiguous and
	// picking the first would hide the mistake.
	throw new Error(`the netlist has ${names.length} modules (${names.join(', ')}); name one`);
}

/** The width of a port in bits. */
export function portWidth(port: Port): number {
	return port.bits.length;
}

/** Net ids only; constant bits are dropped when a caller wants real signals. */
export function netIds(port: Port): number[] {
	return port.bits.filter((bit): bit is number => typeof bit === 'number');
}

/** Read an LSB-first connection as one unsigned value. */
export function readBits(bits: Bit[], nets: ArrayLike<bigint>): bigint {
	let value = 0n;
	for (let index = 0; index < bits.length; index++) {
		const bit = bits[index];
		const set = bit === '1' ? true : typeof bit === 'number' ? (nets[bit] & 1n) === 1n : false;
		if (set) value |= 1n << BigInt(index);
	}
	return value;
}

/** Write `value` back onto an LSB-first connection. */
export function writeBits(bits: Bit[], value: bigint, nets: bigint[]): boolean {
	let changed = false;
	for (let index = 0; index < bits.length; index++) {
		const bit = bits[index];
		if (typeof bit !== 'number') continue;
		const next = (value >> BigInt(index)) & 1n;
		if (nets[bit] !== next) {
			nets[bit] = next;
			changed = true;
		}
	}
	return changed;
}

export function bitValue(bit: Bit, nets: ArrayLike<bigint>): bigint {
	if (bit === '1') return 1n;
	if (typeof bit === 'number') return nets[bit] & 1n;
	return 0n;
}
