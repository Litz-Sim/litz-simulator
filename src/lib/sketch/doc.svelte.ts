import { m } from '#lib/paraglide/messages.js';
import { boardDef } from '#lib/parts/breadboard';
import { partDef } from '#lib/parts/registry';
import type { VendorSpiceBinding } from '#lib/parts/spice';
import { snapToGrid } from './geometry';
import {
	DEFAULT_PROBE_COLOR,
	GRID,
	WIRE_COLORS,
	type BoardInstance,
	type BoardProgram,
	type BoardType,
	type Endpoint,
	type FirmwareRef,
	type PartInstance,
	type ProbeInstance,
	type ProgramFile,
	type ProjectInfo,
	type Rotation,
	type RuntimeMode,
	type Selection,
	type Sketch,
	type SketchComment,
	type VolumeFile,
	type WireStyle
} from './types';
import { endpointKey, freshNetColor, netColor, netsOf } from './nets';
import { normalizeProjectInfo } from './project-info';
import { defaultBend } from './wire';

const WORKSPACE_KEY = 'litz-board.workspace.v1';
const LEGACY_KEY = 'litz-board.sketch.v1';
const PALETTE: readonly string[] = WIRE_COLORS.map((color) => color.value);

export interface Tab {
	id: string;
	name: string;
	sketch: Sketch;
}

export function blankSketch(name: string = m.untitled()): Sketch {
	return {
		format: 'litz-board',
		version: 1,
		grid: GRID,
		name,
		boards: [{ id: 'bb1', type: 'breadboard-full', x: 0, y: 0, rotate: 0 }],
		parts: [],
		wires: [],
		view: { panX: 0, panY: 0, zoom: 1 },
		programs: {},
		probes: [],
		volumes: {}
	};
}

export function pythonEntry(runtime: RuntimeMode): string | null {
	if (runtime === 'micropython') return 'main.py';
	if (runtime === 'circuitpython') return 'code.py';
	return null;
}

export function defaultProgram(runtime: RuntimeMode = 'native'): BoardProgram {
	const files: ProgramFile[] = [];
	const entry = pythonEntry(runtime);
	if (entry) {
		files.push({
			name: entry,
			text:
				runtime === 'micropython'
					? 'import time\n\nprint("Hello from MicroPython")\n\nwhile True:\n    time.sleep(1)\n'
					: 'import time\n\nprint("Hello from CircuitPython")\n\nwhile True:\n    time.sleep(1)\n'
		});
	}
	return { runtime, firmware: null, rom: null, boot: null, ptable: null, files };
}

export function normalizeProgram(raw: Partial<BoardProgram> | undefined): BoardProgram {
	const runtime: RuntimeMode =
		raw?.runtime === 'micropython' || raw?.runtime === 'circuitpython' ? raw.runtime : 'native';
	// An empty list is a choice (the board's storage was cleared), so only a
	// program that never named files gets the runtime's starter file.
	const rawFiles = raw?.files;
	const hasFiles = Array.isArray(rawFiles);
	const files = hasFiles
		? rawFiles
				.filter(
					(file): file is ProgramFile =>
						typeof file?.name === 'string' && typeof file?.text === 'string'
				)
				.map((file) => ({ name: file.name, text: file.text }))
		: [];
	const program: BoardProgram = {
		runtime,
		firmware: raw?.firmware ?? null,
		rom: raw?.rom ?? null,
		boot: raw?.boot ?? null,
		ptable: raw?.ptable ?? null,
		files: hasFiles ? files : defaultProgram(runtime).files
	};
	if (typeof raw?.asm === 'string') program.asm = raw.asm;
	return program;
}

function normalizePrograms(raw: Record<string, Partial<BoardProgram>> | undefined) {
	if (!raw) return {};
	const programs: Record<string, BoardProgram> = {};
	for (const [id, program] of Object.entries(raw)) programs[id] = normalizeProgram(program);
	return programs;
}

function clone<T>(value: T): T {
	return JSON.parse(JSON.stringify(value)) as T;
}

/** Documents saved before orthogonal routing carried `style: "curve"`. */
function orthoWires(sketch: Sketch): Sketch {
	return {
		...sketch,
		wires: (sketch.wires ?? []).map((wire) => ({ ...wire, style: 'ortho' as const }))
	};
}

/** Drop probes and volume files that do not name what they claim to. */
export function normalizeProbes(raw: ProbeInstance[] | undefined): ProbeInstance[] {
	if (!Array.isArray(raw)) return [];
	return raw.filter(
		(probe) =>
			typeof probe?.id === 'string' &&
			typeof probe?.part === 'string' &&
			typeof probe?.pin === 'string' &&
			typeof probe?.name === 'string'
	);
}

export function normalizeVolumes(
	raw: Record<string, VolumeFile[]> | undefined
): Record<string, VolumeFile[]> {
	if (!raw || typeof raw !== 'object') return {};
	const volumes: Record<string, VolumeFile[]> = {};
	for (const [part, files] of Object.entries(raw)) {
		if (!Array.isArray(files)) continue;
		volumes[part] = files.filter(
			(file): file is VolumeFile => typeof file?.path === 'string' && typeof file?.data === 'string'
		);
	}
	return volumes;
}

class DocumentStore {
	tabs = $state<Tab[]>([]);
	activeTab = $state(0);
	selected = $state<Selection[]>([]);
	/** Bumped on every visual change, so the canvas knows to redraw. */
	rev = $state(0);
	canUndo = $state(false);
	canRedo = $state(false);
	/** Wires are always routed orthogonally; kept on the wire for file compatibility. */
	wireStyle: WireStyle = 'ortho';
	/** Whether dragging snaps to the 20-unit grid. */
	snap = $state(true);
	/** Author, description, version and licence saved with the workspace. */
	info = $state<ProjectInfo>({
		author: '',
		description: '',
		version: '',
		license: ''
	});
	/** Autosave status, shown in the status bar. */
	saveState = $state<'saved' | 'pending' | 'error'>('saved');
	/** Why the last project import failed, or null. */
	projectError = $state<string | null>(null);
	/** Why the last localStorage write failed, or null. */
	saveError = $state<string | null>(null);

	#undo: Sketch[] = [];
	#redo: Sketch[] = [];
	#dragBefore: Sketch | null = null;
	#seq = 1;

	constructor() {
		const name = m.untitled_n({ n: 1 });
		this.tabs = [{ id: 't1', name, sketch: blankSketch(name) }];
	}

	get sketch(): Sketch {
		return this.tabs[this.activeTab].sketch;
	}

	set sketch(next: Sketch) {
		this.tabs[this.activeTab].sketch = next;
	}

	get name(): string {
		return this.tabs[this.activeTab]?.name ?? m.untitled();
	}

	#snapshot(): Sketch {
		return clone(this.sketch);
	}

	bump(): void {
		this.rev += 1;
		this.saveState = 'pending';
		this.projectError = null;
	}

	#push(before: Sketch): void {
		this.#undo.push(before);
		if (this.#undo.length > 120) this.#undo.shift();
		this.#redo = [];
		this.canUndo = true;
		this.canRedo = false;
	}

	/** Run a discrete edit and make it undoable in one step. */
	mutate(fn: () => void): void {
		const before = this.#snapshot();
		fn();
		this.#push(before);
		this.bump();
	}

	/** Start a drag: remember the document as it was before the pointer moved. */
	beginDrag(): void {
		this.#dragBefore = this.#snapshot();
	}

	/** Abandon a drag and put the document back where it was. */
	cancelDrag(): void {
		if (!this.#dragBefore) return;
		this.sketch = this.#dragBefore;
		this.#dragBefore = null;
		this.bump();
	}

	endDrag(): void {
		if (!this.#dragBefore) return;
		const before = this.#dragBefore;
		this.#dragBefore = null;
		if (JSON.stringify(before) === JSON.stringify(this.#snapshot())) return;
		this.#push(before);
	}

	undo(): void {
		const previous = this.#undo.pop();
		if (!previous) return;
		this.#redo.push(this.#snapshot());
		this.sketch = previous;
		this.selected = [];
		this.canUndo = this.#undo.length > 0;
		this.canRedo = true;
		this.bump();
	}

	redo(): void {
		const next = this.#redo.pop();
		if (!next) return;
		this.#undo.push(this.#snapshot());
		this.sketch = next;
		this.canUndo = true;
		this.canRedo = this.#redo.length > 0;
		this.bump();
	}

	// ------------------------------------------------------------------ tabs

	/** An id no entry in `tabs` uses yet; a restored workspace may still hold `t2`. */
	#tabId(tabs: { id: string }[] = this.tabs): string {
		let id: string;
		do {
			this.#seq += 1;
			id = `t${this.#seq}`;
		} while (tabs.some((tab) => tab.id === id));
		return id;
	}

	/** Keep the counter past the ids a loaded workspace already carries. */
	#syncSeq(tabs: Tab[]): void {
		for (const tab of tabs) {
			const match = /^t(\d+)$/.exec(tab.id);
			if (match) this.#seq = Math.max(this.#seq, Number(match[1]));
		}
	}

	newTab(): void {
		const n = this.tabs.length + 1;
		const name = m.untitled_n({ n });
		this.openSketch(name, blankSketch(name));
	}

	/** Open a prepared document in a fresh tab. */
	openSketch(name: string, sketch: Sketch): void {
		this.tabs.push({ id: this.#tabId(), name, sketch });
		this.activeTab = this.tabs.length - 1;
		this.selected = [];
		this.#undo = [];
		this.#redo = [];
		this.canUndo = false;
		this.canRedo = false;
		this.bump();
	}

	switchTab(index: number): void {
		if (index === this.activeTab || index < 0 || index >= this.tabs.length) return;
		this.activeTab = index;
		this.selected = [];
		this.#undo = [];
		this.#redo = [];
		this.canUndo = false;
		this.canRedo = false;
		this.bump();
	}

	closeTab(index: number): void {
		if (this.tabs.length === 1) {
			this.reset();
			return;
		}
		this.tabs.splice(index, 1);
		if (this.activeTab >= this.tabs.length) this.activeTab = this.tabs.length - 1;
		this.selected = [];
		this.#undo = [];
		this.#redo = [];
		this.canUndo = false;
		this.canRedo = false;
		this.bump();
	}

	setProjectInfo(info: Partial<ProjectInfo>): void {
		this.info = normalizeProjectInfo({ ...this.info, ...info });
		this.bump();
	}

	renameTab(name: string): void {
		const trimmed = name.trim();
		if (!trimmed) return;
		this.tabs[this.activeTab].name = trimmed;
		this.sketch.name = trimmed;
		this.bump();
	}

	// --------------------------------------------------------------- programs

	/** Development boards on the canvas, in part order. */
	developmentBoards(): PartInstance[] {
		return this.sketch.parts.filter((part) => Boolean(partDef(part.type).chip));
	}

	/** The selected development board, or the first one when none is selected. */
	get selectedBoardId(): string | null {
		const selected = this.selected.find((item) => item.kind === 'part');
		if (selected) {
			const part = this.part(selected.id);
			if (part && partDef(part.type).chip) return part.id;
		}
		return this.developmentBoards()[0]?.id ?? null;
	}

	/** A board's program, or the native default when it has never been edited. */
	programFor(boardId: string): BoardProgram {
		return this.sketch.programs?.[boardId] ?? defaultProgram();
	}

	#storeProgram(boardId: string, program: BoardProgram): void {
		this.sketch.programs = { ...(this.sketch.programs ?? {}), [boardId]: program };
	}

	setBoardRuntime(boardId: string, runtime: RuntimeMode): void {
		this.mutate(() => {
			const current = this.programFor(boardId);
			if (current.runtime === runtime) return;
			const next: BoardProgram = {
				...current,
				runtime,
				// A native image cannot boot a Python interpreter and vice versa.
				firmware: null,
				rom: null,
				boot: null,
				ptable: null
			};
			if (runtime !== 'native') {
				// Switching interpreters should carry the program across: a board
				// whose storage holds only the old runtime's entry gets that file
				// renamed, and an empty storage gets the starter file.
				const target = pythonEntry(runtime);
				const previous = pythonEntry(current.runtime);
				const hasEntry =
					runtime === 'circuitpython'
						? next.files.some((file) => file.name === 'code.py' || file.name === 'main.py')
						: next.files.some((file) => file.name === 'main.py');
				if (!hasEntry && target) {
					const carried = previous ? next.files.some((file) => file.name === previous) : false;
					next.files = carried
						? next.files.map((file) =>
								file.name === previous ? { name: target, text: file.text } : file
							)
						: [...next.files, ...defaultProgram(runtime).files];
				}
			}
			this.#storeProgram(boardId, next);
		});
	}

	/** The board's program without its assembly source, if it had one. */
	#withoutAsm(boardId: string): BoardProgram {
		const program = { ...this.programFor(boardId) };
		delete program.asm;
		return program;
	}

	setBoardFirmware(boardId: string, firmware: FirmwareRef | null): void {
		this.mutate(() => {
			// Choosing an image ends the assembly program: one board runs one
			// thing, and the image was the more recent choice.
			this.#storeProgram(boardId, { ...this.#withoutAsm(boardId), firmware });
		});
	}

	setBoardAsm(boardId: string, source: string): void {
		this.mutate(() => {
			this.#storeProgram(boardId, { ...this.programFor(boardId), asm: source });
		});
	}

	clearBoardAsm(boardId: string): void {
		this.mutate(() => {
			this.#storeProgram(boardId, this.#withoutAsm(boardId));
		});
	}

	setBoardImagePart(
		boardId: string,
		kind: 'rom' | 'boot' | 'ptable',
		ref: FirmwareRef | null
	): void {
		this.mutate(() => {
			const next = { ...this.programFor(boardId), [kind]: ref };
			this.#storeProgram(boardId, next);
		});
	}

	setBoardFile(boardId: string, name: string, text: string): void {
		this.mutate(() => {
			const program = this.programFor(boardId);
			const files = program.files.map((file) => (file.name === name ? { name, text } : file));
			this.#storeProgram(boardId, { ...program, files });
		});
	}

	addBoardFile(boardId: string, name: string): boolean {
		const trimmed = name.trim().replace(/^\/+/, '');
		if (!trimmed || trimmed.includes('..') || /[\\:*?"<>|]/.test(trimmed)) return false;
		const program = this.programFor(boardId);
		if (program.files.some((file) => file.name === trimmed)) return false;
		this.mutate(() => {
			this.#storeProgram(boardId, {
				...program,
				files: [...program.files, { name: trimmed, text: '' }]
			});
		});
		return true;
	}

	removeBoardFile(boardId: string, name: string): void {
		this.mutate(() => {
			const program = this.programFor(boardId);
			this.#storeProgram(boardId, {
				...program,
				files: program.files.filter((file) => file.name !== name)
			});
		});
	}

	// ------------------------------------------------------------- selection

	isSelected(kind: Selection['kind'], id: string): boolean {
		return this.selected.some((item) => item.kind === kind && item.id === id);
	}

	select(kind: Selection['kind'], id: string, additive = false): void {
		if (additive) {
			if (this.isSelected(kind, id)) {
				this.selected = this.selected.filter((item) => !(item.kind === kind && item.id === id));
			} else {
				this.selected = [...this.selected, { kind, id }];
			}
		} else {
			this.selected = [{ kind, id }];
		}
		this.bump();
	}

	setSelection(items: Selection[]): void {
		this.selected = items;
		this.bump();
	}

	clearSelection(): void {
		if (!this.selected.length) return;
		this.selected = [];
		this.bump();
	}

	selectedOf(kind: Selection['kind']): string[] {
		return this.selected.filter((item) => item.kind === kind).map((item) => item.id);
	}

	selectedParts(): PartInstance[] {
		const ids = new Set(this.selectedOf('part'));
		return this.sketch.parts.filter((part) => ids.has(part.id));
	}

	selectedBoards(): BoardInstance[] {
		const ids = new Set(this.selectedOf('board'));
		return this.sketch.boards.filter((board) => ids.has(board.id));
	}

	selectedWires() {
		const ids = new Set(this.selectedOf('wire'));
		return this.sketch.wires.filter((wire) => ids.has(wire.id));
	}

	// ----------------------------------------------------------------- parts

	#freeId(prefix: string): string {
		const used = new Set([
			...this.sketch.parts.map((p) => p.id),
			...this.sketch.wires.map((w) => w.id),
			...(this.sketch.probes ?? []).map((probe) => probe.id)
		]);
		let n = 1;
		while (used.has(`${prefix}${n}`)) n++;
		return `${prefix}${n}`;
	}

	addPart(type: string, x: number, y: number, options: { snap?: boolean } = {}): PartInstance {
		const def = partDef(type);
		const attrs: Record<string, string | number | boolean> = {};
		for (const attr of def.attrs) attrs[attr.name] = attr.default;
		const snap = options.snap ?? true;
		const part: PartInstance = {
			id: this.#freeId('p'),
			type,
			x: snap ? snapToGrid(x) : x,
			y: snap ? snapToGrid(y) : y,
			rotate: 0,
			attrs
		};
		this.mutate(() => this.sketch.parts.push(part));
		this.selected = [{ kind: 'part', id: part.id }];
		return part;
	}

	addBoard(type: BoardType, x: number, y: number): BoardInstance {
		const board: BoardInstance = {
			id: this.#freeId('bb'),
			type,
			x: snapToGrid(x),
			y: snapToGrid(y),
			rotate: 0
		};
		this.mutate(() => this.sketch.boards.push(board));
		this.selected = [{ kind: 'board', id: board.id }];
		return board;
	}

	part(id: string): PartInstance | undefined {
		return this.sketch.parts.find((p) => p.id === id);
	}

	board(id: string): BoardInstance | undefined {
		return this.sketch.boards.find((b) => b.id === id);
	}

	movePart(id: string, x: number, y: number): void {
		const part = this.part(id);
		if (!part) return;
		part.x = x;
		part.y = y;
		this.bump();
	}

	moveBoard(id: string, x: number, y: number): void {
		const board = this.board(id);
		if (!board) return;
		board.x = x;
		board.y = y;
		this.bump();
	}

	setPosition(id: string, x: number, y: number): void {
		if (this.part(id)) this.movePart(id, x, y);
		else if (this.board(id)) this.moveBoard(id, x, y);
	}

	rotateSelection(): void {
		const parts = new Set(this.selectedOf('part'));
		const boards = new Set(this.selectedOf('board'));
		if (!parts.size && !boards.size) return;
		this.mutate(() => {
			for (const part of this.sketch.parts) {
				if (parts.has(part.id)) part.rotate = ((part.rotate + 90) % 360) as Rotation;
			}
			for (const board of this.sketch.boards) {
				if (boards.has(board.id)) board.rotate = ((board.rotate + 90) % 360) as Rotation;
			}
		});
	}

	rotate(id: string): void {
		const part = this.part(id);
		const board = this.board(id);
		const target = part ?? board;
		if (!target) return;
		this.mutate(() => {
			target.rotate = ((target.rotate + 90) % 360) as Rotation;
		});
	}

	setAttr(partId: string, name: string, value: string | number | boolean): void {
		const part = this.part(partId);
		if (!part) return;
		this.mutate(() => {
			part.attrs[name] = value;
		});
	}

	/** Colour is a property of the net, so every wire joined to this one follows. */
	setWireColor(wireId: string, color: string): void {
		const ids = this.netWires(wireId);
		if (!ids.size) return;
		this.mutate(() => {
			for (const wire of this.sketch.wires) if (ids.has(wire.id)) wire.color = color;
		});
	}

	/** The ids of the wires that share a net with this one. */
	netWires(wireId: string): Set<string> {
		const nets = netsOf(this.sketch.wires);
		const net = nets.netOfWire.get(wireId);
		if (net === undefined) return new Set();
		return new Set(nets.wiresOf.get(net) ?? []);
	}

	// ---------------------------------------------------------------- probes

	probes(): ProbeInstance[] {
		return this.sketch.probes ?? [];
	}

	probe(id: string): ProbeInstance | undefined {
		return this.probes().find((probe) => probe.id === id);
	}

	probeAt(partId: string, pin: string): ProbeInstance | undefined {
		return this.probes().find((probe) => probe.part === partId && probe.pin === pin);
	}

	#probeName(): string {
		let n = this.probes().length + 1;
		const used = new Set(this.probes().map((probe) => probe.name));
		while (used.has(`p${n}`)) n += 1;
		return `p${n}`;
	}

	/** Clip a probe to a pin; a pin already probed is selected instead. */
	addProbe(partId: string, pin: string): ProbeInstance | null {
		const part = this.part(partId);
		if (!part || !partDef(part.type).pins.some((entry) => entry.name === pin)) return null;
		const existing = this.probeAt(partId, pin);
		if (existing) {
			this.selected = [{ kind: 'probe', id: existing.id }];
			return existing;
		}
		const probe: ProbeInstance = {
			id: this.#freeId('pr'),
			part: partId,
			pin,
			dx: 26,
			dy: -26,
			name: this.#probeName(),
			color: DEFAULT_PROBE_COLOR
		};
		this.mutate(() => {
			this.sketch.probes = [...this.probes(), probe];
		});
		this.selected = [{ kind: 'probe', id: probe.id }];
		return probe;
	}

	setProbeName(id: string, name: string): void {
		const probe = this.probe(id);
		const trimmed = name.trim();
		if (!probe || !trimmed || trimmed === probe.name) return;
		if (this.probes().some((entry) => entry.name === trimmed)) return;
		this.mutate(() => {
			probe.name = trimmed;
		});
	}

	setProbeColor(id: string, color: string): void {
		const probe = this.probe(id);
		if (!probe) return;
		this.mutate(() => {
			probe.color = color;
		});
	}

	/** Live label drag; the undo step is taken by the caller's beginDrag/endDrag. */
	moveProbeLabel(id: string, dx: number, dy: number): void {
		const probe = this.probe(id);
		if (!probe) return;
		probe.dx = dx;
		probe.dy = dy;
		this.bump();
	}

	removeProbe(id: string): void {
		if (!this.probe(id)) return;
		this.mutate(() => {
			this.sketch.probes = this.probes().filter((probe) => probe.id !== id);
		});
		this.selected = this.selected.filter((item) => !(item.kind === 'probe' && item.id === id));
	}

	selectedProbes(): ProbeInstance[] {
		const ids = new Set(this.selectedOf('probe'));
		return this.probes().filter((probe) => ids.has(probe.id));
	}

	// --------------------------------------------------------------- volumes

	volume(partId: string): VolumeFile[] {
		return this.sketch.volumes?.[partId] ?? [];
	}

	/** Storage parts whose volume holds something the host placed. */
	storageParts(): PartInstance[] {
		return this.sketch.parts.filter(
			(part) => part.type === 'litz-microsd-card' || part.type === 'litz-w25q32'
		);
	}

	setVolume(partId: string, files: VolumeFile[]): void {
		this.mutate(() => {
			this.sketch.volumes = { ...(this.sketch.volumes ?? {}), [partId]: files };
		});
	}

	/** A run's volumes as the guest left them; not an edit to undo. */
	syncVolumes(volumes: Record<string, VolumeFile[]>, tabId?: string): void {
		const target = tabId ? this.tabs.find((tab) => tab.id === tabId) : this.tabs[this.activeTab];
		if (!target) return;
		target.sketch.volumes = { ...(target.sketch.volumes ?? {}), ...volumes };
		this.bump();
	}

	addVolumeFile(partId: string, file: VolumeFile): boolean {
		const path = file.path.trim().replace(/^\/+/, '');
		if (!path || path.includes('..') || path.includes('\\')) return false;
		const files = this.volume(partId);
		if (files.some((entry) => entry.path === path)) return false;
		this.setVolume(partId, [...files, { path, data: file.data }]);
		return true;
	}

	removeVolumeFile(partId: string, path: string): void {
		this.setVolume(
			partId,
			this.volume(partId).filter((file) => file.path !== path)
		);
	}

	setVolumeFile(partId: string, path: string, data: string): void {
		const files = this.volume(partId);
		if (!files.some((file) => file.path === path)) return;
		this.setVolume(
			partId,
			files.map((file) => (file.path === path ? { path, data } : file))
		);
	}

	// ----------------------------------------------------------------- wires

	/**
	 * A wire takes the colour of the net it joins, so one net reads as one
	 * run. Two nets that meet copy the colour they merge under.
	 */
	addWire(from: Endpoint, to: Endpoint): void {
		if (JSON.stringify(from) === JSON.stringify(to)) return;
		const wires = this.sketch.wires;
		const existing = wires.some(
			(wire) =>
				(JSON.stringify(wire.from) === JSON.stringify(from) &&
					JSON.stringify(wire.to) === JSON.stringify(to)) ||
				(JSON.stringify(wire.from) === JSON.stringify(to) &&
					JSON.stringify(wire.to) === JSON.stringify(from))
		);
		if (existing) return;
		const fromPoint = this.endpointPoint(from);
		const toPoint = this.endpointPoint(to);
		const bend = fromPoint && toPoint ? defaultBend() : [];

		const nets = netsOf(wires);
		const fromNet = nets.netAt.get(endpointKey(from));
		const toNet = nets.netAt.get(endpointKey(to));
		const inherited =
			(fromNet === undefined ? undefined : netColor(wires, nets, fromNet)) ??
			(toNet === undefined ? undefined : netColor(wires, nets, toNet));
		const near: string[] = [];
		for (const endpoint of [from, to]) {
			if (endpoint.kind === 'pin' && !near.includes(endpoint.part)) near.push(endpoint.part);
		}
		const color = inherited ?? freshNetColor(wires, nets, PALETTE, near);
		const merging =
			fromNet !== undefined && toNet !== undefined && fromNet !== toNet
				? [...(nets.wiresOf.get(fromNet) ?? []), ...(nets.wiresOf.get(toNet) ?? [])]
				: null;

		const wire = { id: this.#freeId('w'), from, to, color, bend, style: this.wireStyle };
		this.mutate(() => {
			wires.push(wire);
			if (!merging) return;
			for (const other of wires) if (merging.includes(other.id)) other.color = color;
		});
		this.selected = [{ kind: 'wire', id: wire.id }];
	}

	#clipboard: { parts: PartInstance[]; boards: BoardInstance[] } | null = null;

	copySelection(): void {
		this.#clipboard = { parts: clone(this.selectedParts()), boards: clone(this.selectedBoards()) };
	}

	duplicateSelection(): void {
		const before = this.#clipboard;
		this.copySelection();
		this.pasteClipboard();
		this.#clipboard = before;
	}

	pasteClipboard(): void {
		if (!this.#clipboard) return;
		const source = this.#clipboard;
		const created: Selection[] = [];
		this.mutate(() => {
			for (const part of source.parts) {
				const id = this.#freeId('p');
				this.sketch.parts.push({ ...clone(part), id, x: part.x + GRID * 2, y: part.y + GRID * 2 });
				created.push({ kind: 'part', id });
			}
			for (const board of source.boards) {
				const id = this.#freeId('bb');
				this.sketch.boards.push({
					...clone(board),
					id,
					x: board.x + GRID * 2,
					y: board.y + GRID * 2
				});
				created.push({ kind: 'board', id });
			}
		});
		if (created.length) this.selected = created;
	}

	nudgeSelection(dx: number, dy: number): void {
		const parts = new Set(this.selectedOf('part'));
		const boards = new Set(this.selectedOf('board'));
		if (!parts.size && !boards.size) return;
		this.mutate(() => {
			for (const part of this.sketch.parts) {
				if (!parts.has(part.id)) continue;
				part.x += dx;
				part.y += dy;
			}
			for (const board of this.sketch.boards) {
				if (!boards.has(board.id)) continue;
				board.x += dx;
				board.y += dy;
			}
		});
	}

	updateBend(wireId: string, index: number, bend: { u: number; v: number }): void {
		const wire = this.sketch.wires.find((w) => w.id === wireId);
		if (!wire || !wire.bend[index]) return;
		wire.bend[index] = bend;
		this.bump();
	}

	deleteSelection(): void {
		if (!this.selected.length) return;
		const parts = new Set(this.selectedOf('part'));
		const boards = new Set(this.selectedOf('board'));
		const wires = new Set(this.selectedOf('wire'));
		const probes = new Set(this.selectedOf('probe'));
		this.mutate(() => {
			this.sketch.wires = this.sketch.wires.filter(
				(wire) =>
					!wires.has(wire.id) &&
					!this.#touchesAny(wire.from, parts, boards) &&
					!this.#touchesAny(wire.to, parts, boards)
			);
			this.sketch.probes = this.probes().filter(
				(probe) => !probes.has(probe.id) && !parts.has(probe.part)
			);
			this.sketch.parts = this.sketch.parts.filter((part) => !parts.has(part.id));
			this.sketch.boards = this.sketch.boards.filter((board) => !boards.has(board.id));
			if (this.sketch.programs) {
				const programs = { ...this.sketch.programs };
				for (const id of parts) delete programs[id];
				this.sketch.programs = programs;
			}
			if (this.sketch.volumes) {
				const volumes = { ...this.sketch.volumes };
				for (const id of parts) delete volumes[id];
				this.sketch.volumes = volumes;
			}
			if (this.sketch.vendorModels) {
				const vendorModels = { ...this.sketch.vendorModels };
				for (const id of parts) delete vendorModels[id];
				this.sketch.vendorModels = vendorModels;
			}
		});
		this.selected = [];
	}

	vendorModel(partId: string): VendorSpiceBinding | null {
		return this.sketch.vendorModels?.[partId] ?? null;
	}

	setVendorModel(partId: string, binding: VendorSpiceBinding | null): void {
		this.mutate(() => {
			const next = { ...(this.sketch.vendorModels ?? {}) };
			if (binding) next[partId] = binding;
			else delete next[partId];
			this.sketch.vendorModels = next;
		});
	}

	#touchesAny(endpoint: Endpoint, parts: Set<string>, boards: Set<string>): boolean {
		if (endpoint.kind === 'pin') return parts.has(endpoint.part);
		if (endpoint.kind === 'hole') return boards.has(endpoint.board);
		return false;
	}

	/** Kept for keyboard delete on a single item. */
	deleteSelected(): void {
		this.deleteSelection();
	}

	/** Live lookup used while a wire is being dragged. */
	endpointPoint(endpoint: Endpoint): { x: number; y: number } | null {
		if (endpoint.kind === 'free') return { x: endpoint.x, y: endpoint.y };
		if (endpoint.kind === 'pin') {
			const part = this.part(endpoint.part);
			if (!part) return null;
			const def = partDef(part.type);
			const pin = def.pins.find((p) => p.name === endpoint.pin);
			if (!pin) return null;
			const rad = (part.rotate * Math.PI) / 180;
			const cos = Math.cos(rad);
			const sin = Math.sin(rad);
			return { x: part.x + pin.x * cos - pin.y * sin, y: part.y + pin.x * sin + pin.y * cos };
		}
		const board = this.board(endpoint.board);
		if (!board) return null;
		const rad = (board.rotate * Math.PI) / 180;
		const cos = Math.cos(rad);
		const sin = Math.sin(rad);
		const lx = endpoint.col * GRID;
		const ly = endpoint.row * GRID;
		return { x: board.x + lx * cos - ly * sin, y: board.y + lx * sin + ly * cos };
	}

	// ------------------------------------------------------------ persistence

	/** The whole workspace as a project file: every tab, its code and its view. */
	projectJSON(): string {
		return JSON.stringify(
			{
				format: 'litz-project',
				version: 1,
				name: this.name,
				active: this.activeTab,
				info: clone(this.info),
				tabs: clone(this.tabs)
			},
			null,
			2
		);
	}

	/** Replace the workspace with a project file. */
	loadProject(text: string): boolean {
		try {
			const parsed = JSON.parse(text) as {
				format?: string;
				tabs?: Partial<Tab>[];
				active?: number;
				info?: unknown;
			};
			if (parsed.format !== 'litz-project' || !Array.isArray(parsed.tabs)) return false;
			const tabs: Tab[] = [];
			for (const [index, raw] of parsed.tabs.entries()) {
				const sketch = raw?.sketch as Partial<Sketch> | undefined;
				if (
					!sketch ||
					sketch.format !== 'litz-board' ||
					!Array.isArray(sketch.parts) ||
					!Array.isArray(sketch.boards)
				) {
					return false;
				}
				const name =
					typeof raw.name === 'string' && raw.name.trim()
						? raw.name
						: m.untitled_n({ n: index + 1 });
				const id = typeof raw.id === 'string' && raw.id ? raw.id : `t${index + 1}`;
				tabs.push({
					id: tabs.some((tab) => tab.id === id) ? this.#tabId(tabs) : id,
					name,
					sketch: {
						format: 'litz-board',
						version: 1,
						grid: GRID,
						name,
						boards: sketch.boards,
						parts: sketch.parts,
						wires: Array.isArray(sketch.wires)
							? sketch.wires.map((wire) => ({ ...wire, style: 'ortho' as const }))
							: [],
						view: sketch.view ?? { panX: 0, panY: 0, zoom: 1 },
						programs: normalizePrograms(sketch.programs),
						probes: normalizeProbes(sketch.probes),
						volumes: normalizeVolumes(sketch.volumes),
						vendorModels: normalizeVendorModels(sketch.vendorModels),
						comments: normalizeComments(sketch.comments)
					}
				});
			}
			if (tabs.length === 0) return false;
			this.tabs = tabs;
			this.activeTab = Math.min(Math.max(parsed.active ?? 0, 0), tabs.length - 1);
			this.info = normalizeProjectInfo(parsed.info);
			this.#syncSeq(tabs);
			this.selected = [];
			this.#undo = [];
			this.#redo = [];
			this.canUndo = false;
			this.canRedo = false;
			this.projectError = null;
			this.bump();
			return true;
		} catch {
			return false;
		}
	}

	toJSON(): string {
		const plain: Record<string, unknown> = { ...clone(this.sketch) };
		delete plain.view;
		delete plain.programs;
		return JSON.stringify(plain, null, 2);
	}

	loadFromJSON(text: string): boolean {
		try {
			const parsed = JSON.parse(text) as Partial<Sketch>;
			if (
				parsed.format !== 'litz-board' ||
				!Array.isArray(parsed.parts) ||
				!Array.isArray(parsed.boards)
			) {
				return false;
			}
			const next: Sketch = {
				format: 'litz-board',
				version: 1,
				grid: GRID,
				name: parsed.name ?? this.name,
				boards: parsed.boards,
				parts: parsed.parts,
				wires: Array.isArray(parsed.wires)
					? parsed.wires.map((wire) => ({ ...wire, style: 'ortho' as const }))
					: [],
				view: parsed.view ?? this.sketch.view,
				programs: normalizePrograms(parsed.programs),
				probes: normalizeProbes(parsed.probes),
				volumes: normalizeVolumes(parsed.volumes),
				vendorModels: normalizeVendorModels(parsed.vendorModels)
			};
			this.sketch = next;
			this.selected = [];
			this.#undo = [];
			this.#redo = [];
			this.canUndo = false;
			this.canRedo = false;
			this.bump();
			return true;
		} catch {
			return false;
		}
	}

	/** Returns true when a saved workspace was restored. */
	loadSaved(): boolean {
		if (typeof localStorage === 'undefined') return false;
		try {
			const saved = localStorage.getItem(WORKSPACE_KEY);
			if (saved) {
				const parsed = JSON.parse(saved) as { tabs?: Tab[]; active?: number; info?: unknown };
				if (Array.isArray(parsed.tabs) && parsed.tabs.length) {
					this.#syncSeq(parsed.tabs);
					const seen: { id: string }[] = [];
					this.tabs = parsed.tabs.map((tab) => {
						const sketch = orthoWires(tab.sketch);
						const id =
							tab.id && !seen.some((entry) => entry.id === tab.id) ? tab.id : this.#tabId(seen);
						seen.push({ id });
						return {
							id,
							name: tab.name,
							sketch: {
								...sketch,
								programs: normalizePrograms(sketch.programs),
								probes: normalizeProbes(sketch.probes),
								volumes: normalizeVolumes(sketch.volumes),
								vendorModels: normalizeVendorModels(sketch.vendorModels)
							}
						};
					});
					this.activeTab = Math.min(parsed.active ?? 0, this.tabs.length - 1);
					this.info = normalizeProjectInfo(parsed.info);
					this.selected = [];
					this.bump();
					return true;
				}
			}
			const legacy = localStorage.getItem(LEGACY_KEY);
			if (legacy) return this.loadFromJSON(legacy);
		} catch {
			// A corrupt save should not stop the editor from opening.
		}
		return false;
	}

	save(): boolean {
		if (typeof localStorage === 'undefined') {
			this.saveState = 'error';
			this.saveError = m.save_project_failed();
			return false;
		}
		try {
			localStorage.setItem(
				WORKSPACE_KEY,
				JSON.stringify({ tabs: this.tabs, active: this.activeTab, info: this.info })
			);
			this.saveState = 'saved';
			this.saveError = null;
			return true;
		} catch {
			// A full quota should not take the editor down, but it must be visible.
			this.saveState = 'error';
			this.saveError = m.save_project_failed();
			return false;
		}
	}

	reset(): void {
		const name = this.name;
		this.sketch = blankSketch(name);
		this.selected = [];
		this.#undo = [];
		this.#redo = [];
		this.canUndo = false;
		this.canRedo = false;
		this.bump();
	}

	/** Breadboards in the document, with their definitions, for the canvas. */
	breadboards(): { instance: BoardInstance; def: ReturnType<typeof boardDef> }[] {
		return this.sketch.boards.map((instance) => ({ instance, def: boardDef(instance.type) }));
	}

	get comments(): SketchComment[] {
		return this.sketch.comments ?? [];
	}

	addComment(input: {
		body: string;
		author?: string;
		pinX?: number | null;
		pinY?: number | null;
	}): SketchComment {
		const item: SketchComment = {
			id: `c-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
			author: input.author?.trim() || this.info.author?.trim() || 'local',
			body: input.body.trim(),
			pinX: input.pinX ?? null,
			pinY: input.pinY ?? null,
			resolved: false,
			createdAt: Math.floor(Date.now() / 1000)
		};
		this.sketch.comments = [...(this.sketch.comments ?? []), item];
		this.bump();
		return item;
	}

	toggleCommentResolved(id: string): void {
		if (!this.sketch.comments) return;
		this.sketch.comments = this.sketch.comments.map((c) =>
			c.id === id ? { ...c, resolved: !c.resolved } : c
		);
		this.bump();
	}

	deleteComment(id: string): void {
		if (!this.sketch.comments) return;
		this.sketch.comments = this.sketch.comments.filter((c) => c.id !== id);
		this.bump();
	}
}

function normalizeComments(raw: unknown): SketchComment[] {
	if (!Array.isArray(raw)) return [];
	const out: SketchComment[] = [];
	for (const item of raw) {
		if (!item || typeof item !== 'object') continue;
		const r = item as Record<string, unknown>;
		if (typeof r.body !== 'string' || !r.body.trim()) continue;
		out.push({
			id: typeof r.id === 'string' && r.id ? r.id : `c-${out.length + 1}`,
			author: typeof r.author === 'string' && r.author ? r.author : 'local',
			body: r.body,
			pinX: typeof r.pinX === 'number' ? r.pinX : null,
			pinY: typeof r.pinY === 'number' ? r.pinY : null,
			resolved: Boolean(r.resolved),
			createdAt: typeof r.createdAt === 'number' ? r.createdAt : Math.floor(Date.now() / 1000)
		});
	}
	return out;
}

function normalizeVendorModels(raw: unknown): Record<string, VendorSpiceBinding> {
	if (!raw || typeof raw !== 'object') return {};
	const out: Record<string, VendorSpiceBinding> = {};
	for (const [id, value] of Object.entries(raw as Record<string, unknown>)) {
		if (!value || typeof value !== 'object') continue;
		const v = value as Record<string, unknown>;
		if (
			typeof v.library === 'string' &&
			typeof v.libraryName === 'string' &&
			typeof v.subcircuit === 'string' &&
			Array.isArray(v.mapping)
		) {
			const mapping = v.mapping.filter(
				(pair): pair is [string, string] =>
					Array.isArray(pair) && pair.length === 2 && typeof pair[0] === 'string' && typeof pair[1] === 'string'
			);
			out[id] = {
				library: v.library,
				libraryName: v.libraryName,
				subcircuit: v.subcircuit,
				mapping
			};
		}
	}
	return out;
}

export const doc = new DocumentStore();
