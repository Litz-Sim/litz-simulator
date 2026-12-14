import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';
import { loadLitz } from '@litz-sim/litz';
import { runFidelityMonteCarlo, runScopeFft, runScopeMath } from './wasmAbi';

const DIAGRAM = JSON.stringify({
	version: 1,
	parts: [
		{ id: 'a', type: 'board-esp32-c3-devkitm-1', left: 0, top: 0, attrs: {} },
		{ id: 'b', type: 'board-esp32-c3-devkitm-1', left: 400, top: 0, attrs: {} },
		{ id: 'led1', type: 'litz-led', left: 200, top: 300, attrs: { color: 'red' } }
	],
	connections: [
		['a:GPIO8', 'b:GPIO0', '', []],
		['a:GPIO8', 'led1:A', '', []],
		['led1:C', 'a:GND.1', '', []]
	]
});

async function bootFleet() {
	const [wasm, app] = await Promise.all([
		readFile('node_modules/@litz-sim/litz/litz_wasm.wasm'),
		readFile('static/firmware/blinky.bin')
	]);
	const litz = await loadLitz({ wasm: new Uint8Array(wasm) });
	const session = litz.createSession({
		diagram: DIAGRAM,
		boardImages: [
			{ id: 'a', app: new Uint8Array(app) },
			{ id: 'b', app: new Uint8Array(app) }
		]
	});
	return { litz, session };
}

describe('the packaged simulator', () => {
	it('boots one chip per board on a shared circuit', async () => {
		const { litz, session } = await bootFleet();
		try {
			expect(session.boards().map((board) => board.id)).toEqual(['a', 'b']);
			session.advance(300);
			const serialA = session.serial.takeBoard('a');
			const serialB = session.serial.takeBoard('b');
			expect(serialA).toContain('litz: blinky');
			expect(serialB).toContain('litz: blinky');
			const toggle = session.gpioOn('a', 8);
			expect(toggle).not.toBeNull();
			expect(session.gpioOn('b', 0)).toBe(toggle);
		} finally {
			session.close();
			litz.close();
		}
	});

	it('single-steps a RISC-V board and stops on a breakpoint', async () => {
		const { litz, session } = await bootFleet();
		try {
			session.advance(100);
			expect(session.debug.available(0)).toBe(true);
			const registers = session.debug.registers(0);
			expect(registers?.values).toHaveLength(32);
			const before = session.debug.pc(0);
			expect(before).not.toBeNull();
			session.debug.step(0);
			const after = session.debug.pc(0);
			expect(after).not.toBe(before);
			expect(session.debug.disassemble(0, after ?? 0, 4).split('\n')[0]).toContain(':');
			session.debug.setBreakpoints(0, [after ?? 0]);
			expect(session.debug.run(0, 10_000)).toBe('breakpoint');
			expect(session.debug.pc(0)).toBe(after);
		} finally {
			session.close();
			litz.close();
		}
	});

	it('invokes v0.17.0 scope FFT, scope math, and Monte Carlo WASM ABI', async () => {
		const [wasm, app] = await Promise.all([
			readFile('node_modules/@litz-sim/litz/litz_wasm.wasm'),
			readFile('static/firmware/blinky.bin')
		]);
		const litz = await loadLitz({ wasm: new Uint8Array(wasm) });
		const analogDiagram = JSON.stringify({
			version: 1,
			parts: [
				{ id: 'a', type: 'board-esp32-c3-devkitm-1', left: 0, top: 0, attrs: {} },
				{ id: 'r1', type: 'litz-resistor', left: 200, top: 0, attrs: { value: '1k' } },
				{ id: 'r2', type: 'litz-resistor', left: 200, top: 100, attrs: { value: '1k' } }
			],
			connections: [
				['a:GPIO8', 'r1:1', '', []],
				['r1:2', 'r2:1', '', []],
				['r2:2', 'a:GND.1', '', []]
			]
		});
		const session = litz.createSession({
			diagram: analogDiagram,
			app: new Uint8Array(app),
			analog: true
		});
		try {
			session.trace.start();
			session.probe.add('p1', 'r1:2');
			session.probe.add('p2', 'r1:1');
			session.advance(300);
			const fft = runScopeFft(litz, session, { probe: 'p1', fftSize: 64 });
			expect(fft.fftSize).toBe(64);
			expect(fft.bins.length).toBeGreaterThan(0);
			const math = runScopeMath(litz, session, { left: 'p2', right: 'p1', op: 'sub' });
			expect(math.stats.count).toBeGreaterThan(0);
			const mc = runFidelityMonteCarlo(litz, session, {
				part: 'r1',
				pin: '2',
				runs: 5,
				tolerancePct: 5,
				seed: 42
			});
			expect(mc.runs).toBe(5);
			expect(mc.samples).toHaveLength(5);
		} finally {
			session.close();
			litz.close();
		}
	});
});
