/**
 * The document the editor owns.
 *
 * This is deliberately not Litz's `diagram.json`: that file has no room for
 * routing geometry. Here every wire keeps its shape, every part keeps its
 * position, and the breadboard keeps its holes. `diagram.json` is derived
 * from this on export.
 *
 * World units: 20 units = one 0.1" breadboard pitch (2.54 mm). Everything a
 * part or a wire stores is a multiple of that, so routing never has to carry
 * around pixels.
 */

export const GRID = 20;

export type Rotation = 0 | 90 | 180 | 270;

export type BoardType = 'breadboard-full' | 'breadboard-half';

/** A breadboard (or other board) placed on the canvas. */
export interface BoardInstance {
	id: string;
	type: BoardType;
	/** World position of hole (0, 0). */
	x: number;
	y: number;
	rotate: Rotation;
}

/** A component placed on the canvas. */
export interface PartInstance {
	id: string;
	/** Catalog id, e.g. `litz-led`. */
	type: string;
	/** World position of the part's anchor (its local origin). */
	x: number;
	y: number;
	rotate: Rotation;
	attrs: Record<string, string | number | boolean>;
}

/** Where a wire ends. */
export type Endpoint =
	| { kind: 'pin'; part: string; pin: string }
	| { kind: 'hole'; board: string; col: number; row: number }
	| { kind: 'free'; x: number; y: number };

/**
 * One bend of a wire, in chord coordinates. `u` runs from the `from` end
 * (0) to the `to` end (1); `v` is the offset perpendicular to the chord, in
 * world units, positive to the right of the direction of travel.
 */
export interface Bend {
	u: number;
	v: number;
}

/** Wires are routed horizontally and vertically, like a schematic. */
export type WireStyle = 'ortho';

export interface WireInstance {
	id: string;
	from: Endpoint;
	to: Endpoint;
	color: string;
	bend: Bend[];
	/** How the wire is drawn. Curves are the breadboard look; ortho matches Litz's routing. */
	style?: WireStyle;
}

/**
 * A scope probe clipped to one part pin. Visibility does not depend on the
 * simulation: the probe is part of the document, and a run binds its name to
 * the pin's net.
 */
export interface ProbeInstance {
	id: string;
	/** Part the probe clips to; a development board is a part too. */
	part: string;
	pin: string;
	/** Label position relative to the pin, in world units. */
	dx: number;
	dy: number;
	name: string;
	color: string;
}

export type SelectKind = 'part' | 'board' | 'wire' | 'probe';

export interface Selection {
	kind: SelectKind;
	id: string;
}

export interface View {
	/** Screen position of world origin, in CSS pixels. */
	panX: number;
	panY: number;
	zoom: number;
}

/** What a development board runs in the simulation. */
export type RuntimeMode = 'native' | 'micropython' | 'circuitpython';

/** An image uploaded by the user; `key` indexes the browser's firmware cache. */
export interface FirmwareRef {
	name: string;
	key: string;
}

/** One text file in a board's Python storage. */
export interface ProgramFile {
	name: string;
	text: string;
}

/** Per-board program: runtime, uploaded images, and files on the board. */
export interface BoardProgram {
	runtime: RuntimeMode;
	/** `null` uses the image bundled for this chip and runtime. */
	firmware: FirmwareRef | null;
	/** Optional image parts; bundled Python images carry their own ROM. */
	rom: FirmwareRef | null;
	boot: FirmwareRef | null;
	ptable: FirmwareRef | null;
	files: ProgramFile[];
	/**
	 * Assembly source for a chip the editor assembles. Present means the board
	 * runs the assembler's image instead of a firmware file.
	 */
	asm?: string;
}

export interface SketchComment {
	id: string;
	author: string;
	body: string;
	pinX: number | null;
	pinY: number | null;
	resolved: boolean;
	createdAt: number;
}

export interface Sketch {
	format: 'litz-board';
	version: 1;
	grid: number;
	name: string;
	boards: BoardInstance[];
	parts: PartInstance[];
	wires: WireInstance[];
	view: View;
	/** Keyed by development-board part id. */
	programs?: Record<string, BoardProgram>;
	/** Scope probes on part pins. */
	probes?: ProbeInstance[];
	/** Files the host puts on a microSD card or W25Q flash, keyed by part id. */
	volumes?: Record<string, VolumeFile[]>;
	/** Vendor SPICE subcircuit bindings keyed by part id. */
	vendorModels?: Record<
		string,
		{ library: string; libraryName: string; subcircuit: string; mapping: [string, string][] }
	>;
	/** Review comments and canvas pins saved inside the project document. */
	comments?: SketchComment[];
}

/** One file on a storage part's FAT volume; `data` is base64. */
export interface VolumeFile {
	path: string;
	data: string;
}

/** Project-level details the workspace saves beside its tabs. */
export interface ProjectInfo {
	author: string;
	description: string;
	version: string;
	license: string;
}

export interface Point {
	x: number;
	y: number;
}

export interface Box {
	x0: number;
	y0: number;
	x1: number;
	y1: number;
}

/** Fritzing's wire palette, in the order the wire picker shows it. */
export const WIRE_COLORS = [
	{ name: 'red', value: '#c8352c' },
	{ name: 'orange', value: '#e07b1f' },
	{ name: 'yellow', value: '#e8c31c' },
	{ name: 'green', value: '#2f8f4e' },
	{ name: 'blue', value: '#2f6fd0' },
	{ name: 'purple', value: '#7b3fa0' },
	{ name: 'grey', value: '#7d858c' },
	{ name: 'black', value: '#2f3235' },
	{ name: 'white', value: '#f3f1ea' }
] as const;

/** Probe label accents, distinct from the wire palette. */
export const PROBE_COLORS = [
	{ name: 'green', value: '#3f7f5f' },
	{ name: 'orange', value: '#b06a2c' },
	{ name: 'blue', value: '#3d6fb4' },
	{ name: 'purple', value: '#8a5ab8' },
	{ name: 'red', value: '#b23b3b' },
	{ name: 'grey', value: '#5b6470' }
] as const;

export const DEFAULT_PROBE_COLOR = '#3f7f5f';
