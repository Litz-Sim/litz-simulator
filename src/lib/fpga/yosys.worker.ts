/// <reference lib="webworker" />

/**
 * Runs Yosys in its own thread.
 *
 * Yosys is a 70 MB WebAssembly build, so it must not be pulled into the editor
 * bundle or the main thread. The worker also keeps the first compilation from
 * freezing the page while the runtime fetches and instantiates.
 */

import type { Netlist } from './netlist';

export interface SynthesisRequest {
	source: string;
	/** Top module; empty lets Yosys pick the only candidate. */
	top?: string;
}

export type SynthesisResponse =
	| { type: 'progress'; percent: number }
	| { type: 'done'; netlist: Netlist; log: string; elapsedMs: number }
	| { type: 'error'; message: string; log: string };

const MODULE_NAME = /^[A-Za-z_][A-Za-z0-9_$]*$/;

const decoder = new TextDecoder();

function collect(log: string[], chunk: Uint8Array | null): void {
	if (chunk) log.push(decoder.decode(chunk, { stream: true }));
}

self.onmessage = async (event: MessageEvent<SynthesisRequest>) => {
	const { source, top } = event.data;
	const post = (message: SynthesisResponse) => self.postMessage(message);
	const log: string[] = [];
	const started = performance.now();

	try {
		if (top && !MODULE_NAME.test(top)) {
			post({ type: 'error', message: `not a module name: ${top}`, log: '' });
			return;
		}
		const hierarchy = top ? `hierarchy -check -top ${top}` : 'hierarchy -check -auto-top';
		// `proc` turns always blocks into cells, `memory` maps arrays onto
		// flops and muxes; without `abc` the netlist keeps the RTL cells the
		// simulator understands instead of gate-level ones.
		const script = [
			'read_verilog -sv top.v',
			hierarchy,
			'proc',
			'opt',
			'memory',
			'opt',
			'fsm',
			'opt',
			'write_json out.json'
		].join('; ');

		const { runYosys } = await import('@yowasp/yosys');
		const files = await runYosys(
			['-p', script],
			{ 'top.v': source },
			{
				stdout: (chunk) => collect(log, chunk),
				stderr: (chunk) => collect(log, chunk),
				fetchProgress: ({ doneLength, totalLength }) => {
					const percent = totalLength > 0 ? Math.round((100 * doneLength) / totalLength) : 0;
					post({ type: 'progress', percent });
				}
			}
		);

		const output = files?.['out.json'];
		if (typeof output !== 'string') {
			post({
				type: 'error',
				message: 'yosys produced no netlist',
				log: log.join('')
			});
			return;
		}
		post({
			type: 'done',
			netlist: JSON.parse(output) as Netlist,
			log: log.join(''),
			elapsedMs: Math.round(performance.now() - started)
		});
	} catch (error) {
		const message = error instanceof Error ? error.message : String(error);
		post({ type: 'error', message: message || 'yosys failed', log: log.join('') });
	}
};
