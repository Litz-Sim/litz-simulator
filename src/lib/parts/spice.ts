import type { PinDef } from './types';

export interface SpiceSubcircuit {
	name: string;
	pins: string[];
}

export interface VendorSpiceBinding {
	library: string;
	libraryName: string;
	subcircuit: string;
	mapping: [string, string][];
}

/**
 * Join SPICE `+` continuation lines and strip full-line comments (`*` or `;`).
 */
function logicalLines(text: string): string[] {
	const raw = text.replace(/\r\n?/g, '\n').split('\n');
	const out: string[] = [];
	for (const line of raw) {
		const trimmed = line.trim();
		if (!trimmed || trimmed.startsWith('*') || trimmed.startsWith(';')) continue;
		if (trimmed.startsWith('+') && out.length > 0) {
			out[out.length - 1] = `${out[out.length - 1]} ${trimmed.slice(1).trim()}`;
		} else {
			out.push(trimmed);
		}
	}
	return out;
}

/**
 * Extract `.subckt <name> <pin1> <pin2> ... [PARAMS: ...]` definitions from a vendor SPICE file.
 */
export function parseSpiceLibrary(text: string): SpiceSubcircuit[] {
	const subcircuits: SpiceSubcircuit[] = [];
	const seen = new Set<string>();
	for (const line of logicalLines(text)) {
		const tokens = line.split(/\s+/);
		if (tokens.length < 2 || tokens[0].toLowerCase() !== '.subckt') continue;
		const name = tokens[1];
		const pins: string[] = [];
		for (let i = 2; i < tokens.length; i += 1) {
			const token = tokens[i];
			const upper = token.toUpperCase();
			if (upper === 'PARAMS:' || upper.startsWith('PARAMS:') || token.includes('=')) break;
			pins.push(token);
		}
		const key = name.toLowerCase();
		if (!seen.has(key)) {
			seen.add(key);
			subcircuits.push({ name, pins });
		}
	}
	return subcircuits;
}

/**
 * Resolve `[modelPin, partPin]` pairs in the subcircuit's declared pin order.
 * Prefers explicit mapping, then case-insensitive pin-name matching, then positional fallback.
 */
export function resolvePinMapping(
	subcircuit: SpiceSubcircuit,
	partPins: PinDef[],
	explicit?: [string, string][]
): [string, string][] {
	const partPinNames = new Set(partPins.map((p) => p.name));
	if (explicit && explicit.length > 0) {
		if (explicit.length !== subcircuit.pins.length) {
			throw new Error(
				`subcircuit ${subcircuit.name} has ${subcircuit.pins.length} pin(s), but mapping has ${explicit.length}`
			);
		}
		for (const [modelPin, partPin] of explicit) {
			if (!partPinNames.has(partPin)) {
				throw new Error(`mapping references unknown part pin "${partPin}" (model pin "${modelPin}")`);
			}
		}
		return explicit.map(([m, p]) => [m, p]);
	}

	const byLower = new Map(partPins.map((p) => [p.name.toLowerCase(), p.name]));
	const matched: [string, string][] = [];
	let allMatched = true;
	for (const modelPin of subcircuit.pins) {
		const hit = byLower.get(modelPin.toLowerCase());
		if (hit) {
			matched.push([modelPin, hit]);
		} else {
			allMatched = false;
			break;
		}
	}
	if (allMatched) return matched;

	if (subcircuit.pins.length <= partPins.length) {
		return subcircuit.pins.map((modelPin, index) => [modelPin, partPins[index].name]);
	}

	throw new Error(
		`subcircuit ${subcircuit.name} has ${subcircuit.pins.length} pin(s) (${subcircuit.pins.join(', ')}), which exceeds part's ${partPins.length} pin(s)`
	);
}

/**
 * Build a minimal passive `manifest.toml` so a custom part backed only by a vendor SPICE
 * file can still be placed in `diagram.json` and solved by `litz-wasm`.
 */
export function buildPassiveManifest(type: string, name: string, pins: PinDef[]): string {
	const lines = [
		'[part]',
		`id = ${JSON.stringify(type)}`,
		`name = ${JSON.stringify(name)}`,
		'version = "1.0.0"',
		''
	];
	for (const pin of pins) {
		lines.push(`[pins.${JSON.stringify(pin.name)}]`);
		lines.push('kind = "passive"');
		if (pin.label) lines.push(`label = ${JSON.stringify(pin.label)}`);
		lines.push('');
	}
	lines.push('[simulation]');
	lines.push('backend = "builtin"');
	lines.push('engine = "analog"');
	return lines.join('\n');
}

/**
 * Build a declarative `[simulation] backend = "spice"` + `[spice]` manifest for a custom part.
 */
export function buildSpiceManifest(
	type: string,
	name: string,
	pins: PinDef[],
	binding: VendorSpiceBinding
): string {
	const lines = [
		'[part]',
		`id = ${JSON.stringify(type)}`,
		`name = ${JSON.stringify(name)}`,
		'version = "1.0.0"',
		''
	];
	for (const pin of pins) {
		lines.push(`[pins.${JSON.stringify(pin.name)}]`);
		lines.push('kind = "passive"');
		if (pin.label) lines.push(`label = ${JSON.stringify(pin.label)}`);
		lines.push('');
	}
	lines.push('[simulation]');
	lines.push('backend = "spice"');
	lines.push('');
	lines.push('[spice]');
	lines.push(`library = ${JSON.stringify(binding.libraryName)}`);
	if (binding.subcircuit) {
		lines.push(`subcircuit = ${JSON.stringify(binding.subcircuit)}`);
	}
	if (binding.mapping.length > 0) {
		lines.push('');
		lines.push('[spice.mapping]');
		for (const [modelPin, partPin] of binding.mapping) {
			lines.push(`${JSON.stringify(modelPin)} = ${JSON.stringify(partPin)}`);
		}
	}
	return lines.join('\n');
}

/**
 * Extract the relative `library` path from a manifest that declares `backend = "spice"`.
 */
export function extractManifestSpiceLibrary(toml: string): string | null {
	if (!/^\s*backend\s*=\s*["']spice["']/m.test(toml)) return null;
	const match = /^\s*library\s*=\s*["']([^"']+)["']/m.exec(toml);
	return match?.[1]?.trim() || null;
}
