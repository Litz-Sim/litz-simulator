/**
 * What the editor needs to know about assembly before it asks the core.
 *
 * The assembler itself lives in the wasm module; this file only says which
 * boards have one and what a fresh file starts as.
 */

/** Chips `litz-asm` accepts, as a board manifest names them. */
const CHIPS = new Set(['stc89c52', 'stc89c52rc']);

export function hasAssembler(chip: string | null | undefined): boolean {
	return chip ? CHIPS.has(chip.toLowerCase()) : false;
}

/**
 * A new file's starting point: a delay loop that toggles P1.0. The inner
 * counter wraps to 256 because `DJNZ` decrements before it tests.
 */
export const DEFAULT_ASSEMBLY = `; Toggles P1.0 in a delay loop.
	.org 0
reset:
	cpl P1.0
	mov r7, #0
outer:
	mov r6, #0
inner:
	djnz r6, inner
	djnz r7, outer
	sjmp reset
`;
