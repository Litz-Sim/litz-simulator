import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';
import { loadLitz } from '@litz-sim/litz';
import { BOARD_PARTS } from './library/board-parts';

/**
 * Boards whose pads are all electrical. The older drawings carry a few
 * decorative pads (an Uno's AREF, a Nano's reset) that the catalog never
 * declares, so they are left out of this check.
 */
const TYPES = [
	'board-arduino-mega2560',
	'board-arduino-leonardo',
	'board-attiny85',
	'board-ch32v003',
	'board-stc89c52',
	'board-raspberry-pi-pico-2'
];

/**
 * The editor's part pins are free text; the catalog is what actually resolves
 * them. A pad whose name drifts from the manifest opens fine and only fails
 * when the user wires it, so every pad is wired here.
 */
describe('new boards against the packaged catalog', () => {
	it('resolves every pad as a header pin', async () => {
		const [wasm, app] = await Promise.all([
			readFile('node_modules/@litz-sim/litz/litz_wasm.wasm'),
			readFile('static/firmware/blinky.bin')
		]);
		const litz = await loadLitz({ wasm: new Uint8Array(wasm) });
		const failures: string[] = [];
		try {
			for (const type of TYPES) {
				const def = BOARD_PARTS.find((entry) => entry.type === type);
				expect(def, type).toBeDefined();
				const parts = [
					{ id: 'board', type, attrs: {}, left: 0, top: 0, rotate: 0 },
					...def!.pins.map((pin, index) => ({
						id: `r${index}`,
						type: 'litz-resistor',
						attrs: { value: '1000' },
						left: 0,
						top: 0,
						rotate: 0
					}))
				];
				const connections = def!.pins.map((pin, index) => [
					`board:${pin.name}`,
					`r${index}:1`,
					'',
					[]
				]);
				try {
					const session = litz.createSession({
						diagram: JSON.stringify({
							version: 1,
							editor: 'litz-board',
							parts,
							connections
						}),
						app: new Uint8Array(app)
					});
					session.close();
				} catch (error) {
					failures.push(`${type}: ${String(error)}`);
				}
			}
		} finally {
			litz.close();
		}
		expect(failures).toEqual([]);
	}, 60_000);
});
