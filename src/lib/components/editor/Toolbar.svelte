<script lang="ts">
	import { canvasControl } from '#lib/canvas/control';
	import { colorLabel } from '#lib/i18n/labels';
	import { m } from '#lib/paraglide/messages.js';
	import type { Tool } from '#lib/canvas/engine';
	import { hub } from '#lib/sim/hub.svelte';
	import { liveView } from '#lib/sim/liveView.svelte';
	import { doc } from '#lib/sketch/doc.svelte';
	import { WIRE_COLORS } from '#lib/sketch/types';
	import { ui } from '#lib/ui.svelte';
	import Icon from './Icon.svelte';

	let { tool = $bindable('select') }: { tool?: Tool } = $props();

	let paletteOpen = $state(false);

	const selectedWire = $derived(doc.selectedWires()[0]);
	const hasParts = $derived(doc.selected.some((s) => s.kind !== 'wire'));

	function pickColor(value: string): void {
		if (selectedWire) doc.setWireColor(selectedWire.id, value);
		paletteOpen = false;
	}

	const currentColor = $derived(selectedWire?.color ?? '');
	const ghost =
		'flex h-7 w-8 shrink-0 items-center justify-center rounded-md text-stone-600 transition-colors hover:bg-stone-200 hover:text-stone-900 disabled:opacity-35 [@media(pointer:coarse)]:h-10 [@media(pointer:coarse)]:w-11';

	/** The tool row scrolls sideways on narrow screens; the palette sits below it. */
	const PALETTE_WIDTH = 224;
	let bar = $state<HTMLDivElement | undefined>();
	let paletteLeft = $state(0);

	function togglePalette(event: MouseEvent): void {
		if (paletteOpen) {
			paletteOpen = false;
			return;
		}
		const outer = bar?.getBoundingClientRect();
		if (!outer) return;
		const button = (event.currentTarget as HTMLElement).getBoundingClientRect();
		paletteLeft = Math.max(8, Math.min(button.left - outer.left, outer.width - PALETTE_WIDTH - 8));
		paletteOpen = true;
	}
</script>

<svelte:window
	onclick={() => (paletteOpen = false)}
	onkeydown={(event: KeyboardEvent) => {
		if (event.key === 'Escape') paletteOpen = false;
	}}
/>

<div
	bind:this={bar}
	class="relative z-30 flex h-11 shrink-0 items-center border-b border-stone-300 bg-stone-50 [@media(pointer:coarse)]:h-12"
>
	<div
		class="flex min-w-0 flex-1 [scrollbar-width:none] items-center gap-1 overflow-x-auto overscroll-x-contain px-2 [&::-webkit-scrollbar]:hidden"
		onscroll={() => (paletteOpen = false)}
	>
		<div class="flex items-center gap-0.5 rounded-md bg-stone-200/70 p-0.5">
			<button
				type="button"
				title={m.tool_select()}
				class="flex h-7 w-9 items-center justify-center rounded transition-colors [@media(pointer:coarse)]:h-10 [@media(pointer:coarse)]:w-12 {tool ===
				'select'
					? 'bg-white text-stone-900 shadow-sm ring-1 ring-stone-300'
					: 'text-stone-600 hover:text-stone-900'}"
				onclick={() => (tool = 'select')}
			>
				<Icon name="cursor" />
			</button>
			<button
				type="button"
				title={m.tool_pan()}
				class="flex h-7 w-9 items-center justify-center rounded transition-colors [@media(pointer:coarse)]:h-10 [@media(pointer:coarse)]:w-12 {tool ===
				'pan'
					? 'bg-white text-stone-900 shadow-sm ring-1 ring-stone-300'
					: 'text-stone-600 hover:text-stone-900'}"
				onclick={() => (tool = 'pan')}
			>
				<Icon name="hand" />
			</button>
			<button
				type="button"
				title={m.tool_wire()}
				class="flex h-7 w-9 items-center justify-center rounded transition-colors [@media(pointer:coarse)]:h-10 [@media(pointer:coarse)]:w-12 {tool ===
				'wire'
					? 'bg-white text-stone-900 shadow-sm ring-1 ring-stone-300'
					: 'text-stone-600 hover:text-stone-900'}"
				onclick={() => (tool = 'wire')}
			>
				<Icon name="wire" />
			</button>
			<button
				type="button"
				title={m.tool_probe()}
				class="flex h-7 w-9 items-center justify-center rounded transition-colors [@media(pointer:coarse)]:h-10 [@media(pointer:coarse)]:w-12 {tool ===
				'probe'
					? 'bg-white text-stone-900 shadow-sm ring-1 ring-stone-300'
					: 'text-stone-600 hover:text-stone-900'}"
				onclick={() => (tool = 'probe')}
			>
				<Icon name="probe" />
			</button>
		</div>

		<span class="mx-1 h-5 w-px bg-stone-300"></span>

		<button
			type="button"
			title={m.tool_rotate()}
			class={ghost}
			disabled={!hasParts}
			onclick={() => doc.rotateSelection()}
		>
			<Icon name="rotate" />
		</button>
		<button
			type="button"
			title={m.tool_delete()}
			class={ghost}
			disabled={!doc.selected.length}
			onclick={() => doc.deleteSelection()}
		>
			<Icon name="trash" />
		</button>

		<span class="mx-1 h-5 w-px bg-stone-300"></span>

		<button
			type="button"
			title={m.tool_undo()}
			class={ghost}
			disabled={!doc.canUndo}
			onclick={() => doc.undo()}
		>
			<Icon name="undo" />
		</button>
		<button
			type="button"
			title={m.tool_redo()}
			class={ghost}
			disabled={!doc.canRedo}
			onclick={() => doc.redo()}
		>
			<Icon name="redo" />
		</button>

		<span class="mx-1 h-5 w-px bg-stone-300"></span>

		<button
			type="button"
			title={m.wire_color()}
			aria-haspopup="dialog"
			aria-expanded={paletteOpen}
			disabled={!selectedWire}
			class="flex h-7 shrink-0 items-center gap-1.5 rounded-md border border-stone-300 bg-white px-2 text-[11px] text-stone-600 shadow-sm transition-colors enabled:hover:border-stone-400 enabled:hover:text-stone-900 disabled:opacity-40 [@media(pointer:coarse)]:h-10 [@media(pointer:coarse)]:px-3"
			onclick={(event) => {
				event.stopPropagation();
				togglePalette(event);
			}}
		>
			<span class="h-3.5 w-3.5 rounded-full border border-black/15" style:background={currentColor}
			></span>
			<span class="hidden md:inline">{m.wire_color()}</span>
			<Icon name="chevron" size={12} />
		</button>

		<div class="ml-auto flex items-center gap-1">
			{#if hub.slug && liveView.mode !== 'viewer'}
				<button
					type="button"
					title={m.tool_pin()}
					aria-pressed={ui.commentPinMode}
					class="flex h-7 items-center gap-1.5 rounded-md px-2 text-[11px] transition-colors [@media(pointer:coarse)]:h-10 [@media(pointer:coarse)]:px-3 [@media(pointer:coarse)]:text-[13px] {ui.commentPinMode
						? 'bg-amber-600 text-white'
						: 'text-stone-600 hover:bg-stone-200 hover:text-stone-900'}"
					onclick={() => (ui.commentPinMode = !ui.commentPinMode)}
				>
					<Icon name="pin" size={14} />
				</button>
			{/if}
			{#if liveView.mode !== 'viewer'}
				<button
					type="button"
					title={liveView.mode === 'host' ? m.live_stop() : m.live_start()}
					aria-pressed={liveView.mode === 'host'}
					class="flex h-7 items-center gap-1.5 rounded-md px-2 text-[11px] transition-colors [@media(pointer:coarse)]:h-10 [@media(pointer:coarse)]:px-3 [@media(pointer:coarse)]:text-[13px] {liveView.mode === 'host'
						? 'bg-emerald-700 text-white'
						: 'text-stone-600 hover:bg-stone-200 hover:text-stone-900'}"
					onclick={() => {
						if (liveView.mode === 'host') void liveView.stopHost();
						else void liveView.startHost();
					}}
				>
					<Icon name="radio" size={14} />
				</button>
			{/if}
			<button
				type="button"
				title={m.snap_hint()}
				aria-pressed={doc.snap}
				class="flex h-7 items-center gap-1.5 rounded-md px-2 text-[11px] transition-colors [@media(pointer:coarse)]:h-10 [@media(pointer:coarse)]:px-3 [@media(pointer:coarse)]:text-[13px] {doc.snap
					? 'bg-stone-800 text-white'
					: 'text-stone-600 hover:bg-stone-200 hover:text-stone-900'}"
				onclick={() => (doc.snap = !doc.snap)}
			>
				<Icon name="grid" size={14} />
				<span class="hidden sm:inline">{m.snap_short()}</span>
			</button>
			<button
				type="button"
				title={m.tool_fit()}
				class={ghost}
				onclick={() => canvasControl.engine?.fit()}
			>
				<Icon name="fit" />
			</button>
		</div>
	</div>

	{#if paletteOpen}
		<div
			class="absolute top-full z-50 mt-2 w-56 rounded-xl border border-stone-200 bg-white p-2.5 shadow-xl ring-1 ring-black/5"
			style:left="{paletteLeft}px"
		>
			<p class="px-1 pb-1.5 text-[11px] font-medium text-stone-500">{m.wire_color()}</p>
			<div class="grid grid-cols-5 gap-2">
				{#each WIRE_COLORS as color (color.value)}
					<button
						type="button"
						title={colorLabel(color.name)}
						aria-label={colorLabel(color.name)}
						class="h-8 w-8 rounded-full border transition-transform hover:scale-105 {currentColor ===
						color.value
							? 'border-stone-900 ring-2 ring-stone-400 ring-offset-1'
							: 'border-black/15'}"
						style:background={color.value}
						onclick={() => pickColor(color.value)}
					></button>
				{/each}
			</div>
		</div>
	{/if}
</div>
