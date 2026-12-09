<script lang="ts">
	import { onMount } from 'svelte';
	import { canvasControl } from '#lib/canvas/control';
	import type { Tool } from '#lib/canvas/engine';
	import { canvasStatus } from '#lib/canvas/status.svelte';
	import { m } from '#lib/paraglide/messages.js';
	import BottomPanel from '#lib/components/editor/BottomPanel.svelte';
	import CanvasView from '#lib/components/editor/CanvasView.svelte';
	import EditorLinkDialog from '#lib/components/editor/EditorLinkDialog.svelte';
	import ExamplesDialog from '#lib/components/editor/ExamplesDialog.svelte';
	import HubDialog from '#lib/components/editor/HubDialog.svelte';
	import Icon from '#lib/components/editor/Icon.svelte';
	import Inspector from '#lib/components/editor/Inspector.svelte';
	import MenuBar from '#lib/components/editor/MenuBar.svelte';
	import PartsBin from '#lib/components/editor/PartsBin.svelte';
	import PartPackagesDialog from '#lib/components/editor/PartPackagesDialog.svelte';
	import ProjectInfoDialog from '#lib/components/editor/ProjectInfoDialog.svelte';
	import ProjectsDialog from '#lib/components/editor/ProjectsDialog.svelte';
	import SettingsDialog from '#lib/components/editor/SettingsDialog.svelte';
	import StatusBar from '#lib/components/editor/StatusBar.svelte';
	import TabRow from '#lib/components/editor/TabRow.svelte';
	import Toolbar from '#lib/components/editor/Toolbar.svelte';
	import { parseAttach } from '#lib/sim/attach';
	import { sim } from '#lib/sim/controller.svelte';
	import { link } from '#lib/sim/editorLink.svelte';
	import { hub, HUB_FRONT_BASE } from '#lib/sim/hub.svelte';
	import { liveView } from '#lib/sim/liveView.svelte';
	import * as live from '#lib/sim/live';
	import { doc } from '#lib/sketch/doc.svelte';
	import { projects } from '#lib/storage/projects.svelte';
	import { ui } from '#lib/ui.svelte';

	let tool = $state<Tool>('select');
	let embedMode = $state(false);
	// Below the xl breakpoint the side panels become drawers over the canvas.
	let partsOpen = $state(false);
	let inspectorOpen = $state(false);
	let copiedLiveBanner = $state(false);
	let saveTimer: ReturnType<typeof setTimeout> | undefined;

	onMount(() => {
		if (window.matchMedia('(pointer: coarse)').matches) {
			tool = 'pan';
			if (window.innerHeight < 900) {
				ui.bottomHeight = 168;
			}
		}
		const params = new URLSearchParams(location.search);
		embedMode = params.get('embed') === '1';
		const liveRoomId = params.get('live');
		const assignmentId = params.get('assignment');
		const hubSlug = params.get('hub');
		const blobSha = params.get('blob');
		const partSlug = params.get('part');
		if (partSlug) {
			void hub.installCatalogPart(partSlug);
		}
		if (!embedMode) {
			void hub.refreshMe();
		}
		if (liveRoomId) {
			tool = 'pan';
			void liveView.joinViewer(liveRoomId);
		} else if (assignmentId) {
			void hub.loadAssignment(assignmentId).then((loaded) => {
				if (loaded) requestAnimationFrame(() => canvasControl.engine?.fit());
			});
		} else if (blobSha) {
			void hub.loadBlob(blobSha).then((loaded) => {
				if (loaded) requestAnimationFrame(() => canvasControl.engine?.fit());
			});
		} else if (hubSlug) {
			void hub.loadFromHub(hubSlug).then((loaded) => {
				if (loaded) requestAnimationFrame(() => canvasControl.engine?.fit());
			});
		} else {
			const restored = doc.loadSaved();
			if (!restored) requestAnimationFrame(() => canvasControl.engine?.fit());
		}
		// A stable handle for browser tests and for debugging a deployed build.
		(window as unknown as { __litz?: unknown }).__litz = { doc, ui, canvasControl, sim, live };
		// A link URL carries its own address, so a public editor attaches from
		// the fragment alone: `https://editor/#wss://host/ws#CODE`. A bare code
		// belongs to a link that also serves the page, so it goes to this host.
		// Either way the fragment is dropped, and without one the browser
		// reattaches to the link it used last.
		const hash = location.hash.slice(1);
		const attach = parseAttach(hash)
			? hash
			: hash
				? `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws#${hash}`
				: '';
		if (attach) {
			if (link.connect(attach)) {
				history.replaceState(null, '', `${location.pathname}${location.search}`);
			}
		} else {
			link.restore();
		}
	});

	$effect(() => {
		void doc.rev;
		void doc.activeTab;
		if (liveView.mode === 'host') {
			liveView.scheduleProjectSync();
		}
		if (liveView.mode === 'viewer') return;
		clearTimeout(saveTimer);
		saveTimer = setTimeout(() => {
			doc.save();
			projects.queue();
		}, 500);
	});

	$effect(() => {
		void sim.running;
		void sim.ms;
		void sim.serial;
		if (liveView.mode === 'host') {
			liveView.scheduleSimSync();
		}
	});

	// Each document runs its own session: a tab switch never leaves another
	// project's console on screen.
	let lastTab = doc.activeTab;
	$effect(() => {
		const tab = doc.activeTab;
		if (tab === lastTab) return;
		lastTab = tab;
		if (sim.running || sim.loading) sim.stop();
		sim.clearSerial();
		sim.clearFlash();
		ui.serialBoard = null;
		ui.codeFile = 'diagram.json';
	});

	// Probes live in the document, so a rename or a deletion reaches the
	// running scope without a restart.
	$effect(() => {
		void doc.rev;
		sim.syncProbes();
	});

	function shortcut(event: KeyboardEvent): void {
		if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's') {
			event.preventDefault();
			doc.save();
			void projects.flush();
			return;
		}
		const target = event.target as HTMLElement | null;
		if (
			target &&
			(target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
		)
			return;
		if (event.metaKey || event.ctrlKey || event.altKey) return;
		if (event.key === 'v') tool = 'select';
		else if (event.key === 'h') tool = 'pan';
		else if (event.key === 'w') tool = 'wire';
		else if (event.key === 'p') tool = 'probe';
		else if (event.key === 'f') {
			canvasControl.engine?.fit();
		}
	}
</script>

<svelte:window onkeydown={shortcut} />

<div class="editor-sharp flex h-dvh flex-col overflow-hidden bg-stone-100 text-stone-800">
	{#if !embedMode}
		<MenuBar />
		<TabRow />
		<Toolbar bind:tool />
	{/if}

	<div class="flex min-h-0 flex-1">
		{#if !embedMode}
			<aside class="hidden w-[232px] shrink-0 border-r border-stone-300 bg-stone-50 xl:block">
				<PartsBin />
			</aside>
		{/if}

		<main class="relative min-w-0 flex-1 bg-[#f7f4ec]">
			<CanvasView {tool} />

			{#if liveView.mode !== 'off'}
				<div
					class="pointer-events-auto absolute top-3 left-1/2 z-30 flex -translate-x-1/2 flex-wrap items-center gap-2 border px-3 py-1.5 text-[11px] shadow-sm {liveView.mode ===
					'host'
						? 'border-emerald-700 bg-emerald-950 text-white'
						: 'border-amber-600 bg-amber-50 text-stone-900'}"
				>
					<span class="h-2 w-2 rounded-full {liveView.mode === 'host' || liveView.hostOnline ? 'bg-emerald-400 animate-pulse' : 'bg-stone-400'}"></span>
					{#if liveView.mode === 'host'}
						<span class="font-medium">{m.live_host_banner({ viewers: String(liveView.viewers) })}</span>
						<button
							type="button"
							class="border border-white/25 bg-white/10 px-2 py-0.5 text-[10px] hover:bg-white/20"
							onclick={() => {
								void navigator.clipboard?.writeText(liveView.shareUrl);
								copiedLiveBanner = true;
								setTimeout(() => (copiedLiveBanner = false), 1500);
							}}
						>
							{copiedLiveBanner ? m.live_copied() : m.live_copy()}
						</button>
						<button
							type="button"
							class="border border-rose-400/40 bg-rose-600/80 px-2 py-0.5 text-[10px] hover:bg-rose-600"
							onclick={() => void liveView.stopHost()}
						>
							{m.live_stop()}
						</button>
					{:else}
						<span class="font-medium">
							{liveView.hostOnline
								? m.live_viewer_banner({
										host: liveView.hostLogin ?? 'host',
										viewers: String(liveView.viewers)
									})
								: m.live_viewer_offline()}
						</span>
						{#if hub.slug}
							<button
								type="button"
								class="bg-[#1e201d] px-2 py-0.5 text-[10px] font-medium text-white hover:opacity-90"
								onclick={() => {
									liveView.leaveViewer();
									void hub.forkCurrentProject();
								}}
							>
								{m.live_fork()}
							</button>
						{/if}
						<button
							type="button"
							class="border border-stone-300 bg-white px-2 py-0.5 text-[10px] text-stone-700 hover:border-stone-500"
							onclick={() => liveView.leaveViewer()}
						>
							{m.live_leave()}
						</button>
					{/if}
				</div>
			{/if}

			{#if hub.assignment}
				<div class="pointer-events-auto absolute top-3 left-1/2 -translate-x-1/2 z-20 flex items-center gap-3 border border-stone-300 bg-white/95 px-3 py-1.5 text-xs">
					<span class="font-medium text-stone-800">{hub.assignment.title}</span>
					<span class="border border-stone-300 bg-stone-100 px-1.5 py-0.5 font-mono text-[10px] text-stone-600">
						{hub.assignment.lock_mode}
					</span>
					<button
						type="button"
						disabled={hub.submitting}
						onclick={() => void hub.submitAssignment()}
						class="bg-[#1e201d] px-2.5 py-1 text-[11px] font-medium text-white hover:opacity-90 disabled:opacity-50"
					>
						{hub.submitting ? m.hub_assignment_submitting() : m.hub_assignment_submit()}
					</button>
					{#if hub.submitStatus}
						<span class="text-[11px] text-emerald-700">{hub.submitStatus}</span>
					{/if}
				</div>
			{/if}

			{#if embedMode}
				<div class="pointer-events-auto absolute top-3 right-3 z-20 flex items-center gap-2">
					<button
						type="button"
						onclick={() => (sim.running ? sim.stop() : void sim.start())}
						class="px-3 py-1.5 rounded-md text-xs font-medium shadow-md {sim.running
							? 'bg-red-600 text-white hover:bg-red-500'
							: 'bg-emerald-600 text-white hover:bg-emerald-500'}"
					>
						{sim.running ? m.hub_embed_stop() : m.hub_embed_run()}
					</button>
					{#if hub.slug}
						<a
							href={`${HUB_FRONT_BASE}/p/${encodeURIComponent(hub.slug)}`}
							target="_blank"
							rel="noopener noreferrer"
							class="px-2.5 py-1.5 rounded-md text-xs font-medium bg-white/95 text-stone-700 border border-stone-300 shadow-md hover:bg-white"
						>
							{m.hub_open_hub()}
						</a>
					{/if}
				</div>
			{/if}

			<div class="pointer-events-none absolute inset-0">
				<div class="pointer-events-auto absolute top-4 left-4 flex items-center gap-1.5">
					<button
						type="button"
						title={m.parts()}
						class="flex h-9 w-9 items-center justify-center border border-stone-300 bg-white/95 text-stone-700 hover:bg-white xl:hidden [@media(pointer:coarse)]:h-11 [@media(pointer:coarse)]:w-11"
						onclick={() => (partsOpen = true)}
					>
						<Icon name="parts" size={17} />
					</button>
				</div>

				<button
					type="button"
					title={m.inspector()}
					class="pointer-events-auto absolute top-4 right-4 flex h-9 w-9 items-center justify-center border border-stone-300 bg-white/95 text-stone-700 hover:bg-white xl:hidden [@media(pointer:coarse)]:h-11 [@media(pointer:coarse)]:w-11"
					onclick={() => (inspectorOpen = true)}
				>
					<Icon name="sliders" size={17} />
				</button>

				<div
					class="pointer-events-auto absolute bottom-4 left-4 flex items-center rounded-lg border border-stone-300 bg-white/95 text-[11px] text-stone-700 shadow-lg"
				>
					<button
						type="button"
						class="flex h-8 w-8 items-center justify-center rounded-l-lg hover:bg-stone-100 [@media(pointer:coarse)]:h-10 [@media(pointer:coarse)]:w-10"
						title={m.zoom_out_title()}
						onclick={() => canvasControl.engine?.zoomBy(1 / 1.2)}
					>
						<Icon name="minus" size={14} />
					</button>
					<span class="w-12 text-center tabular-nums [@media(pointer:coarse)]:w-14">
						{Math.round(canvasStatus.zoom * 100)}%
					</span>
					<button
						type="button"
						class="flex h-8 w-8 items-center justify-center hover:bg-stone-100 [@media(pointer:coarse)]:h-10 [@media(pointer:coarse)]:w-10"
						title={m.zoom_in_title()}
						onclick={() => canvasControl.engine?.zoomBy(1.2)}
					>
						<Icon name="plus" size={14} />
					</button>
					<span class="mx-0.5 h-4 w-px bg-stone-200"></span>
					<button
						type="button"
						class="flex h-8 w-8 items-center justify-center rounded-r-lg hover:bg-stone-100 [@media(pointer:coarse)]:h-10 [@media(pointer:coarse)]:w-10"
						title={m.tool_fit()}
						onclick={() => canvasControl.engine?.fit()}
					>
						<Icon name="fit" size={14} />
					</button>
				</div>
			</div>

			{#if partsOpen}
				<div class="pointer-events-auto absolute inset-0 z-40 xl:hidden">
					<button
						type="button"
						aria-label={m.close()}
						class="absolute inset-0 bg-black/25"
						onclick={() => (partsOpen = false)}
					></button>
					<aside
						class="absolute inset-y-0 left-0 flex w-[280px] flex-col border-r border-stone-300 bg-stone-50 shadow-2xl"
					>
						<div
							class="flex h-11 shrink-0 items-center justify-between border-b border-stone-200 px-3"
						>
							<span class="text-[13px] font-medium text-stone-600">{m.parts()}</span>
							<button
								type="button"
								class="flex h-9 w-9 items-center justify-center rounded text-stone-500 hover:bg-stone-200"
								onclick={() => (partsOpen = false)}
							>
								<Icon name="close" size={18} />
							</button>
						</div>
						<div class="min-h-0 flex-1">
							<PartsBin onAdd={() => (partsOpen = false)} />
						</div>
					</aside>
				</div>
			{/if}

			{#if inspectorOpen}
				<div class="pointer-events-auto absolute inset-0 z-40 xl:hidden">
					<button
						type="button"
						aria-label={m.close()}
						class="absolute inset-0 bg-black/25"
						onclick={() => (inspectorOpen = false)}
					></button>
					<aside
						class="absolute inset-y-0 right-0 flex w-[300px] flex-col border-l border-stone-300 bg-stone-50 shadow-2xl"
					>
						<div
							class="flex h-11 shrink-0 items-center justify-between border-b border-stone-200 px-3"
						>
							<span class="text-[13px] font-medium text-stone-600">{m.inspector()}</span>
							<button
								type="button"
								class="flex h-9 w-9 items-center justify-center rounded text-stone-500 hover:bg-stone-200"
								onclick={() => (inspectorOpen = false)}
							>
								<Icon name="close" size={18} />
							</button>
						</div>
						<div class="min-h-0 flex-1 overflow-y-auto">
							<Inspector />
						</div>
					</aside>
				</div>
			{/if}
		</main>

		{#if !embedMode}
			<aside class="hidden w-[280px] shrink-0 flex-col border-l border-stone-300 bg-stone-50 xl:flex">
				<div class="min-h-0 flex-1 overflow-y-auto">
					<Inspector />
				</div>
			</aside>
		{/if}
	</div>

	<BottomPanel />
	{#if !embedMode}
		<StatusBar />
	{/if}
	<SettingsDialog />
	<PartPackagesDialog />
	<EditorLinkDialog />
	<ProjectsDialog />
	<ExamplesDialog />
	<ProjectInfoDialog />
	<HubDialog />
</div>
