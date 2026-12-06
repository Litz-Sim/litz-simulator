<script lang="ts">
	import { resolve } from '$app/paths';
	import { onDestroy, onMount } from 'svelte';
	import CodeEditor from '#lib/components/editor/CodeEditor.svelte';
	import { type BoardBit, type BoardLayout, initialInputs, planBoard } from '#lib/fpga/board';
	import { NetlistSimulator } from '#lib/fpga/sim';
	import { Synthesizer } from '#lib/fpga/synth';
	import { m } from '#lib/paraglide/messages.js';

	interface Example {
		id: string;
		name: string;
		source: string;
	}

	const EXAMPLES: Example[] = [
		{
			id: 'counter',
			name: '4-bit counter',
			source: `module top(
    input clk,
    input rst,
    output [3:0] led
);

    reg [3:0] count;

    always @(posedge clk) begin
        if (rst)
            count <= 0;
        else
            count <= count + 1;
    end

    assign led = count;

endmodule
`
		},
		{
			id: 'ring',
			name: 'Shift ring',
			source: `module top(
    input clk,
    input rst,
    input [3:0] sw,
    output [3:0] led
);

    reg [3:0] ring;

    always @(posedge clk) begin
        if (rst)
            ring <= 4'b0001;
        else
            ring <= {ring[2:0], ~ring[3]};
    end

    assign led = ring ^ sw;

endmodule
`
		},
		{
			id: 'divider',
			name: 'Clock divider',
			source: `module top(
    input clk,
    input rst,
    output led0,
    output led1,
    output led2
);

    reg [3:0] count;

    always @(posedge clk) begin
        if (rst)
            count <= 0;
        else
            count <= count + 1;
    end

    assign led0 = count[1];
    assign led1 = count[2];
    assign led2 = count[3];

endmodule
`
		}
	];

	const TRACE_COLORS = [
		'#65a30d',
		'#0d9488',
		'#0891b2',
		'#7c3aed',
		'#db2777',
		'#ea580c',
		'#ca8a04',
		'#4f46e5'
	];
	const WAVE_CAPACITY = 480;

	interface Trace {
		label: string;
		color: string;
		values: number[];
		read: () => number;
	}

	interface PortRow {
		name: string;
		width: number;
		value: string;
	}

	let source = $state(EXAMPLES[0].source);
	let selected = $state(EXAMPLES[0].id);
	let status = $state<'idle' | 'loading' | 'ready' | 'error'>('idle');
	let progress = $state(0);
	let elapsed = $state(0);
	let error = $state('');
	let log = $state('');
	let running = $state(false);
	let hz = $state(4);
	let frameTick = $state(0);
	let layout = $state<BoardLayout>({ leds: [], switches: [], otherInputs: [], otherOutputs: [] });
	let ledBits = $state<number[]>([]);
	let switchBits = $state<number[]>([]);
	let inputRows = $state<PortRow[]>([]);
	let outputRows = $state<PortRow[]>([]);

	let wave: HTMLCanvasElement | undefined = $state();
	// The simulator holds private fields, so it must not be wrapped in the
	// deep proxy `$state` builds around objects.
	let engine = $state.raw<NetlistSimulator | null>(null);
	let traces: Trace[] = [];
	let animation = 0;
	let lastFrame = 0;
	let pendingCycles = 0;
	const synthesizer = new Synthesizer();

	const statusText = $derived(
		status === 'loading'
			? progress > 0 && progress < 100
				? m.fpga_loading_yosys({ percent: progress })
				: m.fpga_synthesizing()
			: status === 'ready'
				? m.fpga_ready({ ms: elapsed })
				: status === 'error'
					? m.fpga_error()
					: m.fpga_idle()
	);

	function hex(value: bigint, width: number): string {
		return (
			'0x' +
			value
				.toString(16)
				.toUpperCase()
				.padStart(Math.ceil(width / 4), '0')
		);
	}

	function rows(names: string[]): PortRow[] {
		if (!engine) return [];
		return names.map((name) => {
			const width = engine?.portWidth(name) ?? 0;
			return { name, width, value: hex(engine?.readPort(name) ?? 0n, width) };
		});
	}

	function refresh(): void {
		if (!engine) return;
		ledBits = layout.leds.map((bit) =>
			Number((engine!.readPort(bit.port) >> BigInt(bit.bit)) & 1n)
		);
		switchBits = layout.switches.map((bit) =>
			Number((engine!.readPort(bit.port) >> BigInt(bit.bit)) & 1n)
		);
		const inputNames = [
			...(layout.clock ? [layout.clock] : []),
			...(layout.reset ? [layout.reset.port] : []),
			...new Set(layout.switches.map((bit) => bit.port)),
			...layout.otherInputs
		];
		const outputNames = [...new Set(layout.leds.map((bit) => bit.port)), ...layout.otherOutputs];
		inputRows = rows(inputNames);
		outputRows = rows(outputNames);
		frameTick++;
		// A stable handle for browser tests and for debugging a deployed build.
		(window as unknown as { __fpga?: unknown }).__fpga = {
			engine,
			layout,
			inputRows,
			outputRows,
			traces
		};
	}

	function record(): void {
		for (const trace of traces) {
			trace.values.push(trace.read());
			if (trace.values.length > WAVE_CAPACITY) trace.values.shift();
		}
	}

	function buildTraces(): void {
		traces = [];
		if (!engine) return;
		const current = engine;
		if (layout.clock) {
			const port = layout.clock;
			traces.push({
				label: port,
				color: '#a8a29e',
				values: [],
				read: () => Number(current.readPort(port) & 1n)
			});
		}
		if (layout.reset) {
			const port = layout.reset.port;
			traces.push({
				label: port,
				color: '#f59e0b',
				values: [],
				read: () => Number(current.readPort(port) & 1n)
			});
		}
		layout.leds.forEach((bit, index) => {
			traces.push({
				label: bit.label,
				color: TRACE_COLORS[index % TRACE_COLORS.length],
				values: [],
				read: () => Number((current.readPort(bit.port) >> BigInt(bit.bit)) & 1n)
			});
		});
	}

	function drawWaveform(): void {
		const canvas = wave;
		if (!canvas) return;
		const dpr = window.devicePixelRatio || 1;
		const rect = canvas.getBoundingClientRect();
		const width = Math.max(1, Math.round(rect.width));
		const height = Math.max(1, Math.round(rect.height));
		if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
			canvas.width = Math.round(width * dpr);
			canvas.height = Math.round(height * dpr);
		}
		const context = canvas.getContext('2d');
		if (!context) return;
		context.setTransform(dpr, 0, 0, dpr, 0, 0);
		context.clearRect(0, 0, width, height);
		if (traces.length === 0) return;

		const gutter = 46;
		const rowHeight = Math.min(24, (height - 4) / traces.length);
		const step = (width - gutter - 6) / (WAVE_CAPACITY - 1);
		context.font = '9px ui-monospace, SFMono-Regular, Menlo, monospace';
		context.textBaseline = 'middle';

		traces.forEach((trace, row) => {
			const top = 2 + row * rowHeight;
			const high = top + 3;
			const low = top + Math.max(8, rowHeight - 7);

			context.fillStyle = '#78716c';
			context.fillText(trace.label, 2, (high + low) / 2, gutter - 4);

			context.strokeStyle = '#e7e5e4';
			context.lineWidth = 1;
			context.beginPath();
			context.moveTo(gutter, low + 0.5);
			context.lineTo(width - 4, low + 0.5);
			context.stroke();

			context.strokeStyle = trace.color;
			context.lineWidth = 1.5;
			context.beginPath();
			let previous = -1;
			trace.values.forEach((value, index) => {
				const x = gutter + index * step;
				const y = value ? high : low;
				if (previous < 0) {
					context.moveTo(x, y);
				} else if (previous !== y) {
					context.lineTo(x, previous);
					context.lineTo(x, y);
				} else {
					context.lineTo(x, y);
				}
				previous = y;
			});
			context.stroke();
		});
	}

	function clockCycle(): void {
		if (!engine || !layout.clock) return;
		engine.step(layout.clock, true);
		record();
		engine.step(layout.clock, false);
		record();
	}

	function advance(now: number): void {
		if (!running) return;
		const delta = Math.min(now - lastFrame, 200);
		lastFrame = now;
		pendingCycles += (delta / 1000) * hz;
		let cycles = Math.floor(pendingCycles);
		pendingCycles -= cycles;
		cycles = Math.min(cycles, 120);
		for (let cycle = 0; cycle < cycles; cycle++) clockCycle();
		if (cycles > 0) refresh();
		animation = requestAnimationFrame(advance);
	}

	function start(): void {
		if (!engine || !layout.clock || running) return;
		running = true;
		lastFrame = performance.now();
		pendingCycles = 0;
		animation = requestAnimationFrame(advance);
	}

	function pause(): void {
		if (animation) cancelAnimationFrame(animation);
		animation = 0;
		running = false;
	}

	function stepOnce(): void {
		if (!engine || !layout.clock || running) return;
		clockCycle();
		refresh();
	}

	function pingReset(): void {
		if (!engine || !layout.reset) return;
		const port = layout.reset.port;
		const idle = layout.reset.activeLow ? 1n : 0n;
		const asserted = layout.reset.activeLow ? 0n : 1n;
		engine.setInput(port, asserted);
		engine.settle();
		record();
		if (layout.clock) {
			engine.step(layout.clock, true);
			record();
			engine.step(layout.clock, false);
			record();
		}
		engine.setInput(port, idle);
		engine.settle();
		record();
		refresh();
	}

	function toggleSwitch(bit: BoardBit): void {
		if (!engine) return;
		const next = engine.readPort(bit.port) ^ (1n << BigInt(bit.bit));
		engine.setInput(bit.port, next);
		engine.settle();
		record();
		refresh();
	}

	function loadExample(): void {
		const example = EXAMPLES.find((item) => item.id === selected);
		if (!example) return;
		pause();
		source = example.source;
	}

	async function synthesize(): Promise<void> {
		if (synthesizer.busy) return;
		pause();
		status = 'loading';
		progress = 0;
		error = '';
		log = '';
		try {
			const result = await synthesizer.run(source, undefined, (percent) => (progress = percent));
			const simulator = new NetlistSimulator(result.netlist);
			engine = simulator;
			layout = planBoard(simulator.ports);
			for (const [name, value] of Object.entries(initialInputs(layout))) {
				simulator.setInput(name, value);
			}
			simulator.settle();
			buildTraces();
			log = result.log;
			elapsed = result.elapsedMs;
			status = 'ready';
			refresh();
		} catch (failure) {
			status = 'error';
			error = failure instanceof Error ? failure.message : String(failure);
		}
	}

	onMount(() => {
		const redraw = () => drawWaveform();
		window.addEventListener('resize', redraw);
		return () => window.removeEventListener('resize', redraw);
	});

	onDestroy(() => {
		pause();
		synthesizer.dispose();
	});

	$effect(() => {
		void frameTick;
		drawWaveform();
	});
</script>

<svelte:head>
	<title>{m.fpga_title()} · {m.app_title()}</title>
</svelte:head>

<div class="flex h-dvh flex-col overflow-hidden bg-stone-100 text-stone-800">
	<header class="flex h-11 shrink-0 items-center gap-2 border-b border-stone-300 bg-stone-50 px-3">
		<a href={resolve('/editor')} class="text-[12px] text-stone-500 hover:text-stone-800">
			{m.fpga_editor()}
		</a>
		<span class="text-stone-300">/</span>
		<h1 class="text-[13px] font-medium">{m.fpga_title()}</h1>
		<span class="hidden truncate text-[11px] text-stone-400 md:inline">{m.fpga_subtitle()}</span>
		<div class="ml-auto flex shrink-0 items-center gap-2">
			<label class="flex items-center gap-1 text-[11px] text-stone-500">
				<span>{m.fpga_examples()}</span>
				<select
					class="h-7 w-36 shrink-0 rounded border border-stone-300 bg-white py-0 pr-7 pl-1 text-[11px] text-stone-700"
					bind:value={selected}
					onchange={loadExample}
				>
					{#each EXAMPLES as example (example.id)}
						<option value={example.id}>{example.name}</option>
					{/each}
				</select>
			</label>
			<button
				type="button"
				class="flex h-7 items-center rounded-md bg-emerald-700 px-3 text-[11px] font-medium text-white hover:bg-emerald-800 disabled:bg-stone-300"
				disabled={status === 'loading'}
				onclick={synthesize}
			>
				{status === 'loading' ? m.fpga_synthesizing() : m.fpga_synthesize()}
			</button>
		</div>
	</header>

	<div class="flex min-h-0 flex-1 flex-col lg:flex-row">
		<section class="flex min-h-[45%] min-w-0 flex-1 flex-col lg:min-h-0">
			<div
				class="flex h-8 shrink-0 items-center gap-2 border-b border-stone-200 bg-stone-100 px-2 text-[11px] text-stone-500"
			>
				<span class="font-mono">top.v</span>
				{#if status === 'loading' && progress > 0 && progress < 100}
					<span class="h-1 w-24 overflow-hidden rounded bg-stone-200">
						<span class="block h-full bg-emerald-500" style:width="{progress}%"></span>
					</span>
				{/if}
				<span class="ml-auto truncate">{statusText}</span>
			</div>
			<div class="min-h-0 flex-1">
				<CodeEditor
					value={source}
					language="verilog"
					onchange={(text: string) => {
						source = text;
					}}
				/>
			</div>
			{#if status === 'error'}
				<div
					class="max-h-48 shrink-0 overflow-y-auto border-t border-red-200 bg-red-50 px-3 py-2 text-[11px] text-red-800"
				>
					<pre class="font-mono whitespace-pre-wrap">{error}</pre>
					{#if log}
						<details class="mt-1">
							<summary class="cursor-pointer text-red-700">{m.fpga_log()}</summary>
							<pre class="mt-1 font-mono text-[10px] whitespace-pre-wrap">{log}</pre>
						</details>
					{/if}
				</div>
			{/if}
		</section>

		<section
			class="flex w-full shrink-0 flex-col overflow-y-auto border-t border-stone-300 bg-[#fbfaf7] lg:w-[520px] lg:border-t-0 lg:border-l xl:w-[600px]"
		>
			<div
				class="flex flex-wrap items-center gap-1.5 border-b border-stone-200 bg-stone-50 px-2 py-1.5"
			>
				<button
					type="button"
					class="flex h-7 items-center rounded-md border border-stone-300 bg-white px-2.5 text-[11px] font-medium text-stone-700 hover:bg-stone-100 disabled:opacity-40"
					disabled={!engine || !layout.clock}
					onclick={() => (running ? pause() : start())}
				>
					{running ? m.fpga_pause() : m.fpga_run()}
				</button>
				<button
					type="button"
					class="flex h-7 items-center rounded-md border border-stone-300 bg-white px-2.5 text-[11px] text-stone-700 hover:bg-stone-100 disabled:opacity-40"
					disabled={!engine || !layout.clock || running}
					onclick={stepOnce}
				>
					{m.fpga_step()}
				</button>
				<button
					type="button"
					class="flex h-7 items-center rounded-md border border-stone-300 bg-white px-2.5 text-[11px] text-stone-700 hover:bg-stone-100 disabled:opacity-40"
					disabled={!engine || !layout.reset}
					onclick={pingReset}
				>
					{m.fpga_reset()}
				</button>
				<label class="ml-auto flex items-center gap-1.5 text-[11px] text-stone-500">
					<span>{m.fpga_clock()}</span>
					<input
						type="range"
						min="1"
						max="100"
						step="1"
						bind:value={hz}
						class="w-24 accent-emerald-700"
						disabled={!layout.clock}
					/>
					<span class="w-12 text-right tabular-nums">{m.fpga_hz({ hz })}</span>
				</label>
			</div>
			{#if engine && !layout.clock}
				<p class="border-b border-stone-200 px-3 py-2 text-[11px] text-amber-700">
					{m.fpga_no_clock()}
				</p>
			{/if}

			<div class="border-b border-stone-200 px-3 py-3">
				<div class="mb-2 text-[10px] tracking-wide text-stone-400 uppercase">{m.fpga_leds()}</div>
				{#if layout.leds.length > 0}
					<div class="flex flex-wrap gap-3">
						{#each layout.leds as bit, index (bit.port + ':' + bit.bit)}
							<div class="flex w-10 flex-col items-center gap-1">
								<span
									class="h-7 w-7 rounded-full border-2 transition-colors {ledBits[index]
										? 'border-lime-600 bg-lime-400 shadow-[0_0_10px_rgba(132,204,22,0.7)]'
										: 'border-stone-300 bg-stone-200'}"
								></span>
								<span class="text-[9px] text-stone-500">{bit.label}</span>
							</div>
						{/each}
					</div>
				{:else}
					<p class="text-[11px] text-stone-400">{m.fpga_board_hint()}</p>
				{/if}
			</div>

			{#if layout.switches.length > 0}
				<div class="border-b border-stone-200 px-3 py-3">
					<div class="mb-2 text-[10px] tracking-wide text-stone-400 uppercase">
						{m.fpga_switches()}
					</div>
					<div class="flex flex-wrap gap-2">
						{#each layout.switches as bit, index (bit.port + ':' + bit.bit)}
							<button
								type="button"
								class="flex h-7 items-center gap-1.5 rounded-md border px-2 font-mono text-[10px] {switchBits[
									index
								]
									? 'border-emerald-700 bg-emerald-700 text-white'
									: 'border-stone-300 bg-white text-stone-600'} disabled:opacity-40"
								disabled={!engine}
								onclick={() => toggleSwitch(bit)}
							>
								<span>{bit.label}</span>
								<span>{switchBits[index] ?? 0}</span>
							</button>
						{/each}
					</div>
				</div>
			{/if}

			<div class="border-b border-stone-200 px-3 py-2">
				<div class="mb-1 text-[10px] tracking-wide text-stone-400 uppercase">
					{m.fpga_waveform()}
				</div>
				<canvas bind:this={wave} class="block h-[150px] w-full"></canvas>
			</div>

			<div class="px-3 py-3">
				<div class="mb-2 text-[10px] tracking-wide text-stone-400 uppercase">{m.fpga_ports()}</div>
				<div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
					<div>
						<div class="mb-1 text-[10px] text-stone-400">{m.fpga_inputs()}</div>
						<table class="w-full font-mono text-[11px]">
							<thead>
								<tr class="text-left text-[10px] text-stone-400">
									<th class="font-normal">{m.fpga_name()}</th>
									<th class="font-normal">{m.fpga_bits()}</th>
									<th class="font-normal">{m.fpga_value()}</th>
								</tr>
							</thead>
							<tbody>
								{#each inputRows as row (row.name)}
									<tr class="border-t border-stone-100 text-stone-600">
										<td>{row.name}</td>
										<td class="text-stone-400">{row.width}</td>
										<td>{row.value}</td>
									</tr>
								{/each}
							</tbody>
						</table>
					</div>
					<div>
						<div class="mb-1 text-[10px] text-stone-400">{m.fpga_outputs()}</div>
						<table class="w-full font-mono text-[11px]">
							<thead>
								<tr class="text-left text-[10px] text-stone-400">
									<th class="font-normal">{m.fpga_name()}</th>
									<th class="font-normal">{m.fpga_bits()}</th>
									<th class="font-normal">{m.fpga_value()}</th>
								</tr>
							</thead>
							<tbody>
								{#each outputRows as row (row.name)}
									<tr class="border-t border-stone-100 text-stone-600">
										<td>{row.name}</td>
										<td class="text-stone-400">{row.width}</td>
										<td>{row.value}</td>
									</tr>
								{/each}
							</tbody>
						</table>
					</div>
				</div>
				{#if log}
					<details class="mt-3 text-[11px] text-stone-500">
						<summary class="cursor-pointer">{m.fpga_log()}</summary>
						<pre
							class="mt-1 max-h-48 overflow-auto rounded bg-stone-100 p-2 font-mono text-[10px] whitespace-pre-wrap">{log}</pre>
					</details>
				{/if}
			</div>
		</section>
	</div>
</div>
