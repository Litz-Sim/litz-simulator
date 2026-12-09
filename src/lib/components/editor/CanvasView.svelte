<script lang="ts">
	import { onMount } from 'svelte';
	import { BOARD_MIME, PART_MIME } from '#lib/canvas/drag';
	import { CanvasEngine, type Tool } from '#lib/canvas/engine';
	import { canvasControl } from '#lib/canvas/control';
	import { m } from '#lib/paraglide/messages.js';
	import { hub } from '#lib/sim/hub.svelte';
	import { doc } from '#lib/sketch/doc.svelte';
	import type { BoardType } from '#lib/sketch/types';
	import { ui } from '#lib/ui.svelte';

	let { tool = 'select' }: { tool?: Tool } = $props();

	let canvas: HTMLCanvasElement;
	let engine: CanvasEngine | null = null;
	let draftPin = $state<{ x: number; y: number } | null>(null);
	let draftBody = $state('');
	let posting = $state(false);

	const pinnedComments = $derived(
		hub.comments.filter((c) => c.pin_x !== null && c.pin_y !== null)
	);

	function carries(event: DragEvent): boolean {
		const types = event.dataTransfer?.types;
		return !!types && (types.includes(PART_MIME) || types.includes(BOARD_MIME));
	}

	function dragOver(event: DragEvent): void {
		if (!carries(event)) return;
		event.preventDefault();
		if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy';
	}

	function drop(event: DragEvent): void {
		if (!carries(event) || !engine) return;
		event.preventDefault();
		const rect = canvas.getBoundingClientRect();
		const x = event.clientX - rect.left;
		const y = event.clientY - rect.top;
		const part = event.dataTransfer?.getData(PART_MIME);
		const board = event.dataTransfer?.getData(BOARD_MIME);
		if (part) engine.dropPart(part, x, y);
		else if (board) engine.dropBoard(board as BoardType, x, y);
	}

	function handleOverlayClick(event: MouseEvent): void {
		if (!ui.commentPinMode) return;
		const rect = canvas.getBoundingClientRect();
		const sx = event.clientX - rect.left;
		const sy = event.clientY - rect.top;
		const view = doc.sketch.view;
		draftPin = {
			x: (sx - view.panX) / view.zoom,
			y: (sy - view.panY) / view.zoom
		};
		draftBody = '';
		ui.commentPinMode = false;
		ui.activeCommentId = null;
	}

	async function submitPin(event: SubmitEvent): Promise<void> {
		event.preventDefault();
		if (!draftPin || !draftBody.trim() || posting) return;
		posting = true;
		try {
			const ok = await hub.addComment({
				body: draftBody.trim(),
				pin_x: draftPin.x,
				pin_y: draftPin.y
			});
			if (ok) {
				draftPin = null;
				draftBody = '';
			}
		} finally {
			posting = false;
		}
	}

	onMount(() => {
		engine = new CanvasEngine(canvas);
		engine.attach();
		engine.setTool(tool);
		canvasControl.engine = engine;
		engine.fit();
		return () => {
			canvasControl.engine = null;
			engine?.detach();
			engine = null;
		};
	});

	$effect(() => {
		void doc.rev;
		engine?.invalidate();
	});

	$effect(() => {
		engine?.setTool(tool);
	});
</script>

<div class="relative h-full w-full overflow-hidden">
	<canvas
		bind:this={canvas}
		class="block h-full w-full touch-none select-none"
		ondragover={dragOver}
		ondrop={drop}
	></canvas>

	{#if ui.commentPinMode}
		<button
			type="button"
			aria-label={m.tool_pin()}
			class="absolute inset-0 z-20 cursor-crosshair bg-amber-500/5"
			onclick={handleOverlayClick}
		></button>
	{/if}

	<div class="pointer-events-none absolute inset-0 z-20 overflow-hidden">
		{#each pinnedComments as c, i (c.id)}
			{@const sx = (c.pin_x ?? 0) * doc.sketch.view.zoom + doc.sketch.view.panX}
			{@const sy = (c.pin_y ?? 0) * doc.sketch.view.zoom + doc.sketch.view.panY}
			<div
				class="pointer-events-auto absolute"
				style="left: {sx}px; top: {sy}px; transform: translate(-50%, -100%);"
			>
				<button
					type="button"
					class="flex h-6 min-w-6 items-center justify-center border px-1.5 text-[10px] font-semibold shadow-sm transition-transform hover:scale-105 {c.resolved
						? 'border-stone-400 bg-stone-100 text-stone-500'
						: 'border-amber-700 bg-amber-500 text-white'}"
					onclick={() => {
						ui.activeCommentId = ui.activeCommentId === c.id ? null : c.id;
					}}
				>
					#{i + 1}
				</button>

				{#if ui.activeCommentId === c.id}
					<div
						class="mt-1.5 w-64 border border-stone-300 bg-white p-2.5 text-[11px] shadow-md"
					>
						<div class="flex items-center justify-between gap-2">
							<span class="font-semibold text-stone-900">@{c.author_login}</span>
							<button
								type="button"
								class="text-stone-400 hover:text-stone-700"
								onclick={() => (ui.activeCommentId = null)}
							>
								×
							</button>
						</div>
						<p class="mt-1 whitespace-pre-wrap text-stone-700">{c.body}</p>
						<div class="mt-2 flex items-center justify-between border-t border-stone-100 pt-1.5">
							<button
								type="button"
								class="text-[10px] font-medium text-stone-600 hover:text-stone-900"
								onclick={() => void hub.toggleResolveComment(c.id, !c.resolved)}
							>
								{c.resolved ? m.hub_comment_reopen() : m.hub_comment_resolve()}
							</button>
							<button
								type="button"
								class="text-[10px] text-rose-600 hover:text-rose-800"
								onclick={() => {
									ui.activeCommentId = null;
									void hub.deleteComment(c.id);
								}}
							>
								{m.hub_comment_delete()}
							</button>
						</div>
					</div>
				{/if}
			</div>
		{/each}

		{#if draftPin}
			{@const dx = draftPin.x * doc.sketch.view.zoom + doc.sketch.view.panX}
			{@const dy = draftPin.y * doc.sketch.view.zoom + doc.sketch.view.panY}
			<form
				class="pointer-events-auto absolute w-64 border border-stone-300 bg-white p-2.5 text-[11px] shadow-md"
				style="left: {dx}px; top: {dy}px;"
				onsubmit={submitPin}
			>
				<textarea
					bind:value={draftBody}
					rows={2}
					placeholder={m.hub_comment_placeholder()}
					class="w-full border border-stone-300 px-2 py-1 text-[11px] text-stone-800 focus:border-stone-500 focus:outline-none"
				></textarea>
				<div class="mt-1.5 flex justify-end gap-1.5">
					<button
						type="button"
						class="border border-stone-300 px-2 py-1 text-[10px] text-stone-600 hover:bg-stone-100"
						onclick={() => (draftPin = null)}
					>
						{m.close()}
					</button>
					<button
						type="submit"
						disabled={posting || !draftBody.trim()}
						class="bg-stone-900 px-2.5 py-1 text-[10px] font-medium text-white hover:bg-stone-700 disabled:opacity-50"
					>
						{m.hub_comment_post()}
					</button>
				</div>
			</form>
		{/if}
	</div>
</div>
