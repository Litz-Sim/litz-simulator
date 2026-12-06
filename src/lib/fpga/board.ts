/**
 * The virtual board in front of a design.
 *
 * A design does not declare its LEDs anywhere; the convention is in the port
 * names, the same way a board silkscreen names the pin. `planBoard` reads those
 * names and decides which ports the clock, the reset button, the switches and
 * the LEDs drive. Ports that fit no convention stay in the port table and the
 * rest of the design still runs.
 */

import type { Port } from './netlist';

const CLOCK = /^(clk|clock|sys_?clk|i_?clk)$/i;
const RESET = /^(rst|reset|arst|areset|rst_?n|n_?rst|reset_?n|n_?reset)$/i;
const LED = /^(leds?|led_?\d+|d_?\d+)$/i;
const SWITCH = /^(sw|switches|sw_?\d+|btn_?\d*|button_?\d*|key_?\d*)$/i;

export interface BoardBit {
	/** Port the bit belongs to. */
	port: string;
	/** Bit index within the port. */
	bit: number;
	/** What the board calls it. */
	label: string;
}

export interface BoardReset {
	port: string;
	/** True when the port idles high and the button pulls it low. */
	activeLow: boolean;
}

export interface BoardLayout {
	clock?: string;
	reset?: BoardReset;
	leds: BoardBit[];
	switches: BoardBit[];
	/** Inputs and outputs that fit no board convention. */
	otherInputs: string[];
	otherOutputs: string[];
}

function resetActiveLow(name: string): boolean {
	const lower = name.toLowerCase();
	return /^n(ot)?(_|rst|reset$)/.test(lower) || /(_n|n)$/.test(lower);
}

function label(port: string, bit: number, width: number): string {
	return width === 1 ? port : `${port}[${bit}]`;
}

function expand(name: string, port: Port): BoardBit[] {
	return port.bits.map((_, bit) => ({
		port: name,
		bit,
		label: label(name, bit, port.bits.length)
	}));
}

/** Sort names the way a human reads a pin header: `led2` before `led10`. */
function naturalCompare(a: string, b: string): number {
	return a.localeCompare(b, undefined, { numeric: true });
}

export function planBoard(ports: Record<string, Port>): BoardLayout {
	const inputs = Object.keys(ports)
		.filter((name) => ports[name].direction === 'input')
		.sort(naturalCompare);
	const outputs = Object.keys(ports)
		.filter((name) => ports[name].direction === 'output')
		.sort(naturalCompare);

	const layout: BoardLayout = {
		leds: [],
		switches: [],
		otherInputs: [],
		otherOutputs: []
	};

	for (const name of inputs) {
		if (layout.clock === undefined && CLOCK.test(name)) {
			layout.clock = name;
		} else if (layout.reset === undefined && RESET.test(name)) {
			layout.reset = { port: name, activeLow: resetActiveLow(name) };
		} else if (SWITCH.test(name)) {
			layout.switches.push(...expand(name, ports[name]));
		} else {
			layout.otherInputs.push(name);
		}
	}

	for (const name of outputs) {
		if (LED.test(name)) {
			layout.leds.push(...expand(name, ports[name]));
		} else {
			layout.otherOutputs.push(name);
		}
	}

	return layout;
}

/** The levels a fresh board applies before the first clock edge. */
export function initialInputs(layout: BoardLayout): Record<string, bigint> {
	const inputs: Record<string, bigint> = {};
	if (layout.clock) inputs[layout.clock] = 0n;
	if (layout.reset) inputs[layout.reset.port] = layout.reset.activeLow ? 1n : 0n;
	for (const bit of layout.switches) inputs[bit.port] = inputs[bit.port] ?? 0n;
	return inputs;
}
