<script lang="ts">
	import { m } from '#lib/paraglide/messages.js';
	import { sim } from '#lib/sim/controller.svelte';
	import { base64ToBytes, decodeText, encodeText, formatBytes } from '#lib/sim/volume';
	import { doc } from '#lib/sketch/doc.svelte';
	import { toLitzDiagram } from '#lib/sketch/export';
	import {
		parseAsmPath,
		parseFlashPath,
		parseStorageFile,
		parseVolumePath,
		ui,
		type BottomTab
	} from '#lib/ui.svelte';
	import { partDef } from '#lib/parts/registry';
	import AnalysisPanel from './AnalysisPanel.svelte';
	import AssemblyEditor from './AssemblyEditor.svelte';
	import CodeFiles from './CodeFiles.svelte';
	import MeterPanel from './MeterPanel.svelte';
	import CodeEditor from './CodeEditor.svelte';
	import DebugPanel from './DebugPanel.svelte';
	import Icon from './Icon.svelte';
	import ScreenPanel from './ScreenPanel.svelte';
	import SerialMonitor from './SerialMonitor.svelte';
	import SerialPlot from './SerialPlot.svelte';

	const tabs: { key: BottomTab; label: string; icon: string }[] = [
		{ key: 'code', label: m.panel_code(), icon: 'code' },
		{ key: 'serial', label: m.panel_serial(), icon: 'terminal' },
		{ key: 'plot', label: m.panel_plot(), icon: 'chart' },
		{ key: 'screen', label: m.panel_screen(), icon: 'monitor' },
		{ key: 'analysis', label: m.panel_analysis(), icon: 'activity' },
		{ key: 'meter', label: m.panel_meter(), icon: 'gauge' },
		{ key: 'debug', label: m.panel_debug(), icon: 'bug' },
		{ key: 'log', label: m.panel_log(), icon: 'log' }
	];

	const diagramText = $derived.by(() => {
		void doc.rev;
		return JSON.stringify(toLitzDiagram(doc.sketch), null, 2);
	});

	const storage = $derived(parseStorageFile(ui.codeFile));
	const storageFile = $derived(
		storage
			? doc.programFor(storage.boardId).files.find((file) => file.name === storage.path)
			: undefined
	);
	const storageLabel = $derived(
		storage ? `${doc.part(storage.boardId)?.type ?? storage.boardId} / ${storage.path}` : ''
	);

	const volume = $derived(parseVolumePath(ui.codeFile));
	const volumeEntry = $derived(
		volume ? doc.volume(volume.partId).find((file) => file.path === volume.path) : undefined
	);
	const volumeBytes = $derived(volumeEntry ? base64ToBytes(volumeEntry.data) : null);
	const volumeText = $derived(volumeBytes ? decodeText(volumeBytes) : null);
	const flashBoard = $derived(parseFlashPath(ui.codeFile));
	const flashImage = $derived(flashBoard ? sim.flashFor(flashBoard) : null);

	const asmBoard = $derived(parseAsmPath(ui.codeFile));
	const asmProgram = $derived(asmBoard ? doc.programFor(asmBoard) : null);
	const asmChip = $derived(asmBoard ? (partDef(doc.part(asmBoard)?.type ?? '')?.chip ?? '') : '');

	const fileLabel = $derived(
		storage
			? storageLabel
			: volume
				? `${doc.part(volume.partId)?.type ?? volume.partId} / ${volume.path}`
				: flashBoard
					? `${flashBoard}.flash`
					: asmBoard
						? `${asmBoard} / ${m.program_asm_file()}`
						: ui.codeFile
	);

	function downloadFlash(): void {
		if (!flashBoard || !flashImage) return;
		const url = URL.createObjectURL(
			new Blob([flashImage.slice().buffer], { type: 'application/octet-stream' })
		);
		const link = document.createElement('a');
		link.href = url;
		link.download = `${flashBoard}.flash.bin`;
		link.click();
		URL.revokeObjectURL(url);
	}

	let filesOpen = $state(true);
	let codeReadonly = $state(false);

	const serialBoards = $derived(
		sim.boardRuntime.map((board) => ({ id: board.id, name: board.name }))
	);
	const serialBoard = $derived(
		ui.serialBoard &&
			(serialBoards.some((board) => board.id === ui.serialBoard) ||
				sim.serialBoards[ui.serialBoard] !== undefined)
			? ui.serialBoard
			: (serialBoards[0]?.id ?? Object.keys(sim.serialBoards)[0] ?? null)
	);

	function startResize(event: PointerEvent): void {
		const startY = event.clientY;
		const startHeight = ui.bottomHeight;
		const target = event.currentTarget as HTMLElement;
		target.setPointerCapture(event.pointerId);

		const move = (e: PointerEvent) => {
			const max = Math.max(160, window.innerHeight - 260);
			ui.bottomHeight = Math.min(max, Math.max(96, startHeight + startY - e.clientY));
		};
		const end = () => {
			target.removeEventListener('pointermove', move);
			target.removeEventListener('pointerup', end);
			target.removeEventListener('pointercancel', end);
		};
		target.addEventListener('pointermove', move);
		target.addEventListener('pointerup', end);
		target.addEventListener('pointercancel', end);
	}
</script>

<div class="shrink-0 border-t border-stone-300 bg-stone-50">
	<div
		class="flex h-10 shrink-0 items-center gap-1 overflow-x-auto [scrollbar-width:none] border-b border-stone-200 bg-stone-100 px-2.5 [&::-webkit-scrollbar]:hidden [@media(pointer:coarse)]:h-12"
	>
		{#each tabs as tab (tab.key)}
			<button
				type="button"
				class="flex h-7 shrink-0 items-center gap-1.5 rounded-md px-3 text-[12px] transition-colors [@media(pointer:coarse)]:h-9 [@media(pointer:coarse)]:px-3.5 [@media(pointer:coarse)]:text-[13px] {ui.bottomTab ===
				tab.key
					? 'bg-white font-medium text-stone-900 shadow-sm ring-1 ring-stone-300'
					: 'text-stone-500 hover:bg-stone-200/70 hover:text-stone-800'}"
				onclick={() => {
					ui.bottomTab = tab.key;
					ui.bottomOpen = true;
				}}
			>
				<Icon name={tab.icon} size={13} />
				{tab.label}
			</button>
		{/each}
		<div class="ml-auto flex shrink-0 items-center gap-2 pl-3 text-[11px] text-stone-400">
			<span class="hidden lg:inline">{doc.name}</span>
			<button
				type="button"
				title={ui.bottomOpen ? m.panel_collapse() : m.panel_expand()}
				aria-label={ui.bottomOpen ? m.panel_collapse() : m.panel_expand()}
				class="flex h-7 w-7 items-center justify-center rounded-md text-stone-500 hover:bg-stone-200 hover:text-stone-800 [@media(pointer:coarse)]:h-9 [@media(pointer:coarse)]:w-9"
				onclick={() => (ui.bottomOpen = !ui.bottomOpen)}
			>
				<Icon name={ui.bottomOpen ? 'chevron' : 'chevron-up'} size={14} />
			</button>
		</div>
	</div>

	{#if ui.bottomOpen}
		<div
			role="separator"
			aria-orientation="horizontal"
			aria-label={m.panel_resize()}
			class="h-1.5 cursor-row-resize bg-transparent hover:bg-stone-300 [@media(pointer:coarse)]:h-3 [@media(pointer:coarse)]:bg-stone-200"
			onpointerdown={startResize}
		></div>
		<div style="height: {ui.bottomHeight}px">
			{#if ui.bottomTab === 'code'}
				<div class="flex h-full min-h-0">
					{#if filesOpen}
						<div class="w-40 shrink-0 overflow-y-auto border-r border-stone-200 bg-stone-50 sm:w-52">
							<CodeFiles />
						</div>
					{/if}
					<div class="flex min-h-0 min-w-0 flex-1 flex-col">
						<div
							class="flex h-8 shrink-0 items-center gap-2 border-b border-stone-200 bg-stone-100 px-2.5 text-[11px] text-stone-500"
						>
							<button
								type="button"
								title={m.code_files_toggle()}
								aria-label={m.code_files_toggle()}
								aria-pressed={filesOpen}
								class="flex h-6 w-6 shrink-0 items-center justify-center rounded text-stone-500 hover:bg-stone-200 hover:text-stone-900"
								onclick={() => (filesOpen = !filesOpen)}
							>
								<Icon name="folder" size={13} />
							</button>
							<span class="truncate font-mono text-stone-700">{fileLabel}</span>
							<span class="ml-auto shrink-0 text-[10px] text-stone-400">
								{sim.slotName}
							</span>
							<button
								type="button"
								title={codeReadonly ? m.code_unlock_edit() : m.code_lock_edit()}
								aria-label={codeReadonly ? m.code_unlock_edit() : m.code_lock_edit()}
								aria-pressed={codeReadonly}
								class="flex h-6 w-6 shrink-0 items-center justify-center rounded transition-colors {codeReadonly
									? 'bg-stone-800 text-white'
									: 'text-stone-500 hover:bg-stone-200 hover:text-stone-900'}"
								onclick={() => (codeReadonly = !codeReadonly)}
							>
								<Icon name={codeReadonly ? 'lock' : 'unlock'} size={13} />
							</button>
						</div>
						<div class="min-h-0 flex-1">
							{#key `${ui.codeFile}:${codeReadonly}`}
								{#if ui.codeFile === 'diagram.json'}
									<CodeEditor value={diagramText} readonly />
								{:else if asmBoard && asmProgram}
									<AssemblyEditor
										chip={asmChip}
										value={asmProgram.asm ?? ''}
										onchange={(text: string) => doc.setBoardAsm(asmBoard, text)}
									/>
								{:else if storage && storageFile}
									<CodeEditor
										value={storageFile.text}
										language="python"
										readonly={codeReadonly}
										onchange={(text: string) =>
											doc.setBoardFile(storage.boardId, storageFile.name, text)}
									/>
								{:else if volume && volumeEntry && volumeText !== null}
									<CodeEditor
										value={volumeText}
										readonly={codeReadonly}
										onchange={(text: string) =>
											doc.setVolumeFile(volume.partId, volume.path, encodeText(text))}
									/>
								{:else if volume && volumeEntry && volumeBytes}
									<p class="px-3 py-2 text-[11px] text-stone-400">
										{m.storage_binary({ size: formatBytes(volumeBytes.length) })}
									</p>
								{:else if flashBoard}
									<div class="flex h-full flex-col gap-2 px-3 py-2 text-[11px] text-stone-600">
										<p>{m.storage_flash_hint()}</p>
										<p class="font-mono text-stone-500">
											{flashImage ? formatBytes(flashImage.length) : m.level_none()}
										</p>
										<button
											type="button"
											class="w-fit rounded border border-stone-300 bg-white px-2 py-0.5 text-[10px] hover:bg-stone-100 disabled:opacity-40"
											disabled={!flashImage}
											onclick={downloadFlash}
										>
											{m.storage_export_flash()}
										</button>
									</div>
								{:else}
									<p class="px-3 py-2 text-[11px] text-stone-400">{m.code_choose_file()}</p>
								{/if}
							{/key}
						</div>
					</div>
				</div>
			{:else if ui.bottomTab === 'serial'}
				<SerialMonitor
					text={sim.serialFor(serialBoard)}
					running={sim.running}
					error={sim.error}
					onSend={(text: string, board?: string) => sim.writeSerial(text, board)}
					boards={serialBoards}
					selected={serialBoard}
					onselect={(board: string) => (ui.serialBoard = board)}
					onClear={() => sim.clearSerial()}
					clearLabel={m.serial_clear()}
					waitingLabel={m.serial_waiting()}
					idleLabel={m.serial_idle()}
				/>
			{:else if ui.bottomTab === 'plot'}
				<SerialPlot text={sim.serialFor(serialBoard)} emptyLabel={m.serial_plot_empty()} />
			{:else if ui.bottomTab === 'screen'}
				<ScreenPanel />
			{:else if ui.bottomTab === 'analysis'}
				<AnalysisPanel />
			{:else if ui.bottomTab === 'meter'}
				<MeterPanel />
			{:else if ui.bottomTab === 'debug'}
				<DebugPanel />
			{:else}
				<div
					class="h-full overflow-y-auto px-3 py-1.5 font-mono text-[11px] leading-relaxed text-stone-500"
				>
					{#if sim.entries.length}
						{#each sim.entries as entry, index (index)}
							<p class={entry.text === sim.error ? 'text-red-600' : ''}>
								<span class="mr-2 inline-block w-14 text-right text-stone-400">
									{(entry.at / 1000).toFixed(2)}s
								</span>
								{entry.text}
							</p>
						{/each}
					{:else}
						<p class="text-stone-400">
							{m.log_ready()}
						</p>
					{/if}
				</div>
			{/if}
		</div>
	{/if}
</div>
