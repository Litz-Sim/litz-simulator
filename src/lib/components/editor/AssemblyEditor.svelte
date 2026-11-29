<script lang="ts">
	import { m } from '#lib/paraglide/messages.js';
	import type { AssemblyReport } from '#lib/sim/backend';
	import { sim } from '#lib/sim/controller.svelte';
	import CodeEditor from './CodeEditor.svelte';

	let {
		chip,
		value,
		onchange
	}: {
		chip: string;
		value: string;
		onchange: (text: string) => void;
	} = $props();

	let report = $state<AssemblyReport | null>(null);
	let failure = $state<string | null>(null);

	/**
	 * Assemble on every edit. The call runs in wasm, so a keystroke costs less
	 * than the paint after it; a stale answer is dropped by comparing the
	 * generation rather than cancelling the promise.
	 */
	let generation = 0;
	$effect(() => {
		const source = value;
		const target = chip;
		const mine = ++generation;
		sim
			.assemble(target, source)
			.then((result) => {
				if (mine !== generation) return;
				report = result;
				failure = null;
			})
			.catch((error: unknown) => {
				if (mine !== generation) return;
				report = null;
				failure = error instanceof Error ? error.message : String(error);
			});
	});
</script>

<div class="flex h-full min-h-0 flex-col">
	<div class="min-h-0 flex-1">
		<CodeEditor {value} language="asm" {onchange} />
	</div>
	<div
		class="max-h-24 shrink-0 overflow-y-auto border-t border-stone-200 bg-stone-100 px-2 py-1 font-mono text-[10px] leading-relaxed"
	>
		{#if failure}
			<p class="text-red-600">{failure}</p>
		{:else if report && report.diagnostics.length}
			{#each report.diagnostics as diagnostic (diagnostic.line + diagnostic.message)}
				<p class="text-red-600">
					{m.asm_line({ line: diagnostic.line, message: diagnostic.message })}
				</p>
			{/each}
		{:else if report}
			<p class="text-stone-500">{m.asm_ok({ bytes: report.bytes.length })}</p>
		{/if}
	</div>
</div>
