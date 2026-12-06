/**
 * The main-thread side of the synthesis worker.
 *
 * The worker is created on the first run and kept afterwards: the WebAssembly
 * runtime stays warm, and its resources are fetched once. `run` is exclusive;
 * the page disables its button while a synthesis is in flight, and `restart`
 * throws a stuck or outdated worker away.
 */

import type { Netlist } from './netlist';
import type { SynthesisRequest, SynthesisResponse } from './yosys.worker';

export interface SynthResult {
	netlist: Netlist;
	log: string;
	elapsedMs: number;
}

interface Pending {
	resolve: (result: SynthResult) => void;
	reject: (error: Error) => void;
	onProgress?: (percent: number) => void;
}

export class Synthesizer {
	#worker: Worker | null = null;
	#pending: Pending | null = null;

	get busy(): boolean {
		return this.#pending !== null;
	}

	#ensureWorker(): Worker {
		if (this.#worker) return this.#worker;
		const worker = new Worker(new URL('./yosys.worker.ts', import.meta.url), { type: 'module' });
		worker.onmessage = (event: MessageEvent<SynthesisResponse>) => this.#receive(event.data);
		worker.onerror = (event) => {
			this.#fail(new Error(event.message || 'the synthesis worker crashed'));
			this.restart();
		};
		this.#worker = worker;
		return worker;
	}

	#receive(message: SynthesisResponse): void {
		const pending = this.#pending;
		if (!pending) return;
		if (message.type === 'progress') {
			pending.onProgress?.(message.percent);
			return;
		}
		this.#pending = null;
		if (message.type === 'done') {
			pending.resolve({ netlist: message.netlist, log: message.log, elapsedMs: message.elapsedMs });
		} else {
			const detail = message.log.trim().split('\n').slice(-6).join('\n');
			pending.reject(new Error(detail ? `${message.message}\n${detail}` : message.message));
		}
	}

	#fail(error: Error): void {
		const pending = this.#pending;
		this.#pending = null;
		pending?.reject(error);
	}

	run(source: string, top?: string, onProgress?: (percent: number) => void): Promise<SynthResult> {
		if (this.#pending) {
			return Promise.reject(new Error('a synthesis is already running'));
		}
		const worker = this.#ensureWorker();
		const request: SynthesisRequest = { source, top };
		return new Promise<SynthResult>((resolve, reject) => {
			this.#pending = { resolve, reject, onProgress };
			worker.postMessage(request);
		});
	}

	/** Drop the worker; the next run pays for the fetch again. */
	restart(): void {
		this.#fail(new Error('synthesis cancelled'));
		this.#worker?.terminate();
		this.#worker = null;
	}

	dispose(): void {
		this.restart();
	}
}
