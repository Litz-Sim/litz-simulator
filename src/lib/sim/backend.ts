import type { MonteCarloReport, ScopeFftReport, ScopeMathReport } from './wasmAbi';

export type {
	MonteCarloReport,
	ScopeFftBin,
	ScopeFftReport,
	ScopeMathReport,
	ScopeMathStats
} from './wasmAbi';

/**
 * The simulation slot.
 *
 * The editor knows nothing about how a circuit is solved. It renders a
 * backend that answers these questions, and `NullBackend` answers nothing —
 * which is what ships when `@litz-sim/litz` cannot run. `LitzBackend` loads the
 * wasm module and drives one session.
 */

/** What a part reports, matching `PartStateName` from `@litz-sim/litz`. */
export type PartState =
	| 'none'
	| 'off'
	| 'on'
	| 'up'
	| 'down'
	| 'silent'
	| 'sounding'
	| 'position'
	| 'mask'
	| 'state'
	| 'unknown';

/** A pin level as the board sees it. */
export type Level = 'low' | 'high' | 'high-z';

/** How the last `run` ended. */
export type StopWord = 'budget' | 'idle' | 'halted' | 'trap' | 'reset' | 'breakpoint';

export interface SimAssets {
	app?: Uint8Array;
	rom?: Uint8Array;
	/** Second-stage bootloader; needs `ptable`. */
	boot?: Uint8Array;
	/** Partition table; needs `boot`. */
	ptable?: Uint8Array;
	/** One image per board, for diagrams with several development boards. */
	boards?: BoardImageBytes[];
}

/** The firmware slot says which board it belongs to, not just its index. */
export interface BoardImageBytes {
	id: string;
	app: Uint8Array;
	rom?: Uint8Array;
}

export type ManifestSpec = string | { toml: string; schematic?: string; spice?: string };

export interface LoadOptions {
	/** Solve the analog network instead of treating every net as digital. */
	analog?: boolean;
	/** Custom part/board TOML manifests, applied when the session boots. */
	manifests?: ManifestSpec[];
	/** Files to format onto a storage part, keyed by diagram id. */
	storage?: Record<string, VolumeFileBytes[]>;
}

/** One file the host puts on a storage part. */
export interface VolumeFileBytes {
	path: string;
	data: Uint8Array;
}

/** One board the running session booted. */
export interface BoardRuntimeInfo {
	index: number;
	id: string;
	name: string;
	cpuHz: number;
}

/** The register file of one core: x1–x31 plus pc. */
export interface RegisterSnapshot {
	values: number[];
	pc: number;
}

/** A debugger stop; `unsupported` when the board's core has no debug surface. */
export type DebugStop = StopWord | 'unsupported';

export interface ChipInfo {
	name: string;
	cpuHz: number;
	flash: { size: number; bootloader: number; partitionTable: number; app: number };
}

/** One name the assembled program defined, with the address it stands for. */
export interface AssemblySymbol {
	name: string;
	value: number;
}

/** A source line the assembler refused, numbered from one. */
export interface AssemblyDiagnostic {
	line: number;
	message: string;
}

export interface AssemblyReport {
	/** The image the chip would run; empty when there are diagnostics. */
	bytes: Uint8Array;
	symbols: AssemblySymbol[];
	diagnostics: AssemblyDiagnostic[];
}

export interface DisplayFrame {
	width: number;
	height: number;
	rgba: Uint8Array;
	/** Grows when the pixels change. */
	version: number;
}

export interface ProbeRecord {
	name: string;
	point: string;
	net: number;
	edges: number;
	highNs: number;
	lowNs: number;
	frequencyHz: number | null;
	duty: number | null;
	minVolts: number | null;
	maxVolts: number | null;
	/** Digital transitions as `[tickNs, level]`, level 0 low, 1 high, 2 high-Z. */
	digital: [number, number][];
	/** Analog samples as `[tickNs, volts]`. */
	volts: [number, number][];
}

export interface DecoderFrame {
	at: number;
	end: number;
	text: string;
	error: boolean | string;
}

export interface DecodeRecord {
	spec: string;
	kind: string;
	name: string;
	frames: DecoderFrame[];
}

export interface ScopeSnapshot {
	ms: number;
	probes: ProbeRecord[];
	decodes: DecodeRecord[];
}

export interface SimBackend {
	readonly kind: 'none' | 'mock' | 'litz-wasm';
	load(diagramJson: string, assets?: SimAssets, options?: LoadOptions): Promise<void>;
	/** Assemble for a chip by name; independent of what is loaded and running. */
	assemble(chip: string, source: string): Promise<AssemblyReport>;
	/** The backend the diagram booted, its clock and its flash layout. */
	chipInfo(): ChipInfo | null;
	/** Advance at most `steps` scheduling steps; returns simulated milliseconds. */
	run(steps: number): number;
	/** How the last `run` ended. */
	stopWord(): StopWord;
	/** The backend's explanation for a trap, or null. */
	fault(): string | null;
	/** The firmware's own free heap in bytes, or null. */
	heap(): number | null;
	/** Electrical conflicts, oldest first. */
	conflicts(): string[];
	/** Every part the loaded circuit declares, with its current state. */
	parts(): { id: string; state: PartState; value: number }[];
	partState(id: string): PartState;
	/** The level on one of a part's pins. */
	partPin(id: string, pin?: string): Level | null;
	/** Volts on a part pin from the analog solve; null when it floats. */
	partVoltage(id: string, pin: string): number | null;
	/** Amperes through a part's main element; null when it is not solved. */
	partCurrent(id: string): number | null;
	/** The level the chip sees on its own pad, by GPIO number. */
	gpio(pin: number): Level | null;
	/** The level one board sees on one of its own pads. */
	gpioOn(board: number | string, pin: number): Level | null;
	/** Every board the session booted, in diagram order. */
	boards(): BoardRuntimeInfo[];
	press(id: string, down: boolean): void;
	/** 0–1000, for potentiometers and knobs. */
	setControl(id: string, permille: number): void;
	/** A named input such as a sensor's `temperature` or a supply's `voltage`. */
	setNamedControl(id: string, name: string, value: string | number): boolean;
	serialTake(): string;
	serialTakeBoard(board: number | string): string;
	serialWrite(text: string): void;
	serialWriteBoard(board: number | string, text: string): void;
	probe(name: string, point: string): void;
	decode(spec: string): void;
	scope(): ScopeSnapshot | null;
	/** Net transitions recorded so far. */
	traceCount(): number;
	traceVcd(): string;
	touch(x: number, y: number, down?: boolean): boolean;
	displayFrame(board?: number | string): DisplayFrame | null;
	/** One display part's frame, by diagram id; null when it has no panel. */
	partDisplayFrame(part: string): DisplayFrame | null;
	debugAvailable(board: number | string): boolean;
	debugRegisters(board: number | string): RegisterSnapshot | null;
	debugMemory(board: number | string, addr: number, length: number): Uint8Array;
	debugDisassemble(board: number | string, addr: number, count: number): string;
	debugSetBreakpoints(board: number | string, pcs: number[]): void;
	debugStep(board: number | string): DebugStop;
	debugRun(board: number | string, steps: number): DebugStop;
	/** Files on a storage part's volume as the guest left them. */
	storageFiles(part: string): VolumeFileBytes[];
	/** The MCU's own flash as the run left it, or null when it keeps none. */
	flashImage(board?: number | string): Uint8Array | null;
	/** Bind a part to a vendor SPICE subcircuit. */
	bindVendorModel(
		target: string,
		library: string,
		subcircuit: string,
		mapping: [string, string][],
		name?: string
	): void;
	/** Drop a part's vendor SPICE binding. */
	unbindVendorModel(target: string): boolean;
	scopeFft(probe: string, fftSize?: number, hannWindow?: boolean): ScopeFftReport | null;
	scopeMath(
		left: string,
		op: 'add' | 'sub' | 'mul' | 'div' | 'abs',
		right?: string
	): ScopeMathReport | null;
	fidelityMonteCarlo(
		part: string,
		pin: string,
		opts?: { runs?: number; tolerancePct?: number; seed?: number; gaussian?: boolean }
	): MonteCarloReport | null;
	dispose(): void;
}

const EMPTY_CHIP: ChipInfo = {
	name: '',
	cpuHz: 0,
	flash: { size: 0, bootloader: 0, partitionTable: 0, app: 0 }
};

export class NullBackend implements SimBackend {
	readonly kind = 'none';

	async load(): Promise<void> {}

	assemble(): Promise<AssemblyReport> {
		return Promise.reject(new Error('the simulator module is not available'));
	}

	chipInfo(): ChipInfo | null {
		return null;
	}

	run(): number {
		return 0;
	}

	stopWord(): StopWord {
		return 'idle';
	}

	fault(): string | null {
		return null;
	}

	heap(): number | null {
		return null;
	}

	conflicts(): string[] {
		return [];
	}

	parts(): { id: string; state: PartState; value: number }[] {
		return [];
	}

	partState(): PartState {
		return 'none';
	}

	partPin(): Level | null {
		return null;
	}

	partVoltage(): number | null {
		return null;
	}

	partCurrent(): number | null {
		return null;
	}

	gpio(): Level | null {
		return null;
	}

	gpioOn(): Level | null {
		return null;
	}

	boards(): BoardRuntimeInfo[] {
		return [];
	}

	press(): void {}

	setControl(): void {}

	setNamedControl(): boolean {
		return false;
	}

	serialTake(): string {
		return '';
	}

	serialTakeBoard(): string {
		return '';
	}

	serialWrite(): void {}

	serialWriteBoard(): void {}

	probe(): void {}

	decode(): void {}

	scope(): ScopeSnapshot | null {
		return null;
	}

	traceCount(): number {
		return 0;
	}

	traceVcd(): string {
		return '';
	}

	touch(): boolean {
		return false;
	}

	displayFrame(): DisplayFrame | null {
		return null;
	}

	partDisplayFrame(): DisplayFrame | null {
		return null;
	}

	debugAvailable(): boolean {
		return false;
	}

	debugRegisters(): RegisterSnapshot | null {
		return null;
	}

	debugMemory(): Uint8Array {
		return new Uint8Array(0);
	}

	debugDisassemble(): string {
		return '';
	}

	debugSetBreakpoints(): void {}

	debugStep(): DebugStop {
		return 'unsupported';
	}

	debugRun(): DebugStop {
		return 'unsupported';
	}

	storageFiles(): VolumeFileBytes[] {
		return [];
	}

	flashImage(): Uint8Array | null {
		return null;
	}

	bindVendorModel(): void {}

	unbindVendorModel(): boolean {
		return false;
	}

	scopeFft(): ScopeFftReport | null {
		return null;
	}

	scopeMath(): ScopeMathReport | null {
		return null;
	}

	fidelityMonteCarlo(): MonteCarloReport | null {
		return null;
	}

	dispose(): void {}
}

export { EMPTY_CHIP };
