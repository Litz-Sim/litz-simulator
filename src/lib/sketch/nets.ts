import type { Endpoint, WireInstance } from './types';

/**
 * Two wires belong to the same net when they end on the same point; this names
 * that point so the two can be matched. Free ends only join when they sit
 * exactly on top of each other.
 */
export function endpointKey(endpoint: Endpoint): string {
	if (endpoint.kind === 'pin') return `p:${endpoint.part}:${endpoint.pin}`;
	if (endpoint.kind === 'hole') return `h:${endpoint.board}:${endpoint.col},${endpoint.row}`;
	return `f:${endpoint.x},${endpoint.y}`;
}

/** How wires group into nets, and what each net touches. */
export interface Nets {
	/** Endpoint key → the net that point belongs to. */
	netAt: Map<string, number>;
	/** Net id → its wire ids, in document order. */
	wiresOf: Map<number, string[]>;
	/** Wire id → its net id. */
	netOfWire: Map<string, number>;
	/** Net id → the parts and boards its endpoints sit on. */
	membersOf: Map<number, Set<string>>;
}

/** Group wires into nets: wires that share an endpoint share a net. */
export function netsOf(wires: readonly WireInstance[]): Nets {
	const parent = wires.map((_, index) => index);
	const find = (index: number): number => {
		let root = index;
		while (parent[root] !== root) root = parent[root];
		while (parent[index] !== root) {
			const next = parent[index];
			parent[index] = root;
			index = next;
		}
		return root;
	};
	const union = (a: number, b: number): void => {
		const ra = find(a);
		const rb = find(b);
		if (ra !== rb) parent[Math.max(ra, rb)] = Math.min(ra, rb);
	};

	const owner = new Map<string, number>();
	wires.forEach((wire, index) => {
		for (const key of [endpointKey(wire.from), endpointKey(wire.to)]) {
			const seen = owner.get(key);
			if (seen === undefined) owner.set(key, index);
			else union(seen, index);
		}
	});

	const netAt = new Map<string, number>();
	for (const [key, index] of owner) netAt.set(key, find(index));
	const wiresOf = new Map<number, string[]>();
	const netOfWire = new Map<string, number>();
	const membersOf = new Map<number, Set<string>>();
	wires.forEach((wire, index) => {
		const net = find(index);
		netOfWire.set(wire.id, net);
		const list = wiresOf.get(net);
		if (list) list.push(wire.id);
		else wiresOf.set(net, [wire.id]);
		let members = membersOf.get(net);
		if (!members) {
			members = new Set<string>();
			membersOf.set(net, members);
		}
		for (const endpoint of [wire.from, wire.to]) {
			if (endpoint.kind === 'pin') members.add(endpoint.part);
			else if (endpoint.kind === 'hole') members.add(endpoint.board);
		}
	});
	return { netAt, wiresOf, netOfWire, membersOf };
}

/** The colour a net already wears: whichever most of its wires carry. */
export function netColor(
	wires: readonly WireInstance[],
	nets: Nets,
	net: number
): string | undefined {
	const ids = nets.wiresOf.get(net);
	if (!ids) return undefined;
	const wanted = new Set(ids);
	const counts = new Map<string, number>();
	for (const wire of wires) {
		if (wanted.has(wire.id)) counts.set(wire.color, (counts.get(wire.color) ?? 0) + 1);
	}
	let best: string | undefined;
	let bestCount = 0;
	for (const [color, count] of counts) {
		if (count > bestCount) {
			best = color;
			bestCount = count;
		}
	}
	return best;
}

const DEFAULT_FALLBACK = '#7d858c';

/**
 * A colour for a net that does not exist yet. Colours worn by a net already
 * attached to one of `avoid` are skipped first, then the least-used colour
 * wins; the palette order breaks ties.
 */
export function freshNetColor(
	wires: readonly WireInstance[],
	nets: Nets,
	palette: readonly string[],
	avoid: readonly string[]
): string {
	const counts = new Map<string, number>(palette.map((color) => [color, 0]));
	const taken = new Set<string>();
	for (const net of nets.wiresOf.keys()) {
		const color = netColor(wires, nets, net);
		if (!color) continue;
		counts.set(color, (counts.get(color) ?? 0) + 1);
		const members = nets.membersOf.get(net);
		if (members && [...members].some((member) => avoid.includes(member))) taken.add(color);
	}
	const rank = (color: string): number => (taken.has(color) ? 1000 : 0) + (counts.get(color) ?? 0);
	let best = palette[0] ?? DEFAULT_FALLBACK;
	for (const color of palette) if (rank(color) < rank(best)) best = color;
	return best;
}
