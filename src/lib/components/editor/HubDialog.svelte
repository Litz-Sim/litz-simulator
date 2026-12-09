<script lang="ts">
	import { m } from '#lib/paraglide/messages.js';
	import { link } from '#lib/sim/editorLink.svelte';
	import { hub, HUB_FRONT_BASE, type HubVisibility } from '#lib/sim/hub.svelte';
	import { liveView } from '#lib/sim/liveView.svelte';
	import { doc } from '#lib/sketch/doc.svelte';
	import { ui } from '#lib/ui.svelte';
	import Icon from './Icon.svelte';

	let titleInput = $state('');
	let visibilityInput = $state<HubVisibility>('public');
	let tab = $state<'projects' | 'catalog' | 'collab'>('projects');
	let catalogSearch = $state('');
	let catalogKind = $state('');
	let snapshotLabel = $state('');
	let commentBody = $state('');
	let copiedLive = $state(false);

	const filteredCatalog = $derived.by(() => {
		const q = catalogSearch.trim().toLowerCase();
		return hub.catalogItems.filter((item) => {
			if (catalogKind && item.kind !== catalogKind) return false;
			if (!q) return true;
			return (
				item.name.toLowerCase().includes(q) ||
				item.slug.toLowerCase().includes(q) ||
				item.summary.toLowerCase().includes(q)
			);
		});
	});

	$effect(() => {
		if (ui.hubOpen) {
			titleInput = hub.title || doc.name || 'Untitled Litz Project';
			visibilityInput = hub.visibility;
			void hub.refreshMe().then((u) => {
				if (u) void hub.loadMyProjects();
			});
			void hub.loadCatalog();
		}
	});

	function close(): void {
		ui.hubOpen = false;
	}

	async function save(): Promise<void> {
		await hub.saveToHub({ title: titleInput, visibility: visibilityInput });
	}

	async function openProject(slug: string): Promise<void> {
		const ok = await hub.loadFromHub(slug);
		if (ok) close();
	}
</script>

<svelte:window
	onkeydown={(event: KeyboardEvent) => {
		if (ui.hubOpen && event.key === 'Escape') close();
	}}
/>

{#if ui.hubOpen}
	<div class="fixed inset-0 z-[110]">
		<button
			type="button"
			aria-label={m.close()}
			class="absolute inset-0 bg-black/25"
			onclick={close}
		></button>
		<div
			class="relative mx-auto mt-16 flex max-h-[82vh] w-[min(540px,calc(100vw-2rem))] flex-col overflow-hidden border border-stone-300 bg-white [@media(pointer:coarse)]:mt-8"
			role="dialog"
			aria-modal="true"
			aria-label={m.hub_dialog_title()}
		>
			<div class="flex h-11 shrink-0 items-center justify-between border-b border-stone-200 px-3">
				<h2 class="text-[13px] font-semibold text-stone-800">{m.hub_dialog_title()}</h2>
				<button
					type="button"
					aria-label={m.close()}
					class="grid h-7 w-7 place-items-center text-stone-500 hover:bg-stone-100 hover:text-stone-800"
					onclick={close}
				>
					<Icon name="close" size={15} />
				</button>
			</div>

			<div class="flex shrink-0 border-b border-stone-200 px-3 text-[12px]">
				<button
					type="button"
					class="border-b-2 px-3 py-2 font-medium transition-colors {tab === 'projects'
						? 'border-stone-800 text-stone-900'
						: 'border-transparent text-stone-500 hover:text-stone-800'}"
					onclick={() => (tab = 'projects')}
				>
					{m.hub_dialog_tab_projects()}
				</button>
				<button
					type="button"
					class="border-b-2 px-3 py-2 font-medium transition-colors {tab === 'catalog'
						? 'border-stone-800 text-stone-900'
						: 'border-transparent text-stone-500 hover:text-stone-800'}"
					onclick={() => {
						tab = 'catalog';
						if (hub.catalogItems.length === 0) void hub.loadCatalog();
					}}
				>
					{m.hub_dialog_tab_catalog()}
				</button>
				<button
					type="button"
					class="border-b-2 px-3 py-2 font-medium transition-colors {tab === 'collab'
						? 'border-stone-800 text-stone-900'
						: 'border-transparent text-stone-500 hover:text-stone-800'}"
					onclick={() => {
						tab = 'collab';
						if (hub.slug) {
							void hub.loadSnapshots(hub.slug);
							void hub.loadComments(hub.slug);
						}
					}}
				>
					{m.hub_dialog_tab_collab()}
				</button>
			</div>

			<div class="min-h-0 flex-1 space-y-4 overflow-y-auto px-3 py-3 text-[12px]">
				{#if tab === 'collab'}
					<section class="space-y-2 border border-stone-200 bg-stone-50 p-3">
						<div class="flex items-center justify-between gap-2">
							<h3 class="text-[12px] font-semibold text-stone-800">{m.hub_live_section()}</h3>
							{#if liveView.mode === 'host'}
								<span class="bg-emerald-700 px-1.5 py-0.5 text-[10px] font-medium text-white">
									{m.live_host_banner({ viewers: String(liveView.viewers) })}
								</span>
							{/if}
						</div>
						<p class="text-[11px] text-stone-600">{m.hub_live_desc()}</p>
						<div class="flex flex-wrap items-center gap-2">
							{#if liveView.mode === 'host'}
								<button
									type="button"
									class="border border-stone-300 bg-white px-2.5 py-1 text-[11px] text-stone-800 hover:border-stone-400"
									onclick={() => {
										void navigator.clipboard?.writeText(liveView.shareUrl);
										copiedLive = true;
										setTimeout(() => (copiedLive = false), 1500);
									}}
								>
									{copiedLive ? m.live_copied() : m.live_copy()}
								</button>
								<button
									type="button"
									class="border border-rose-300 bg-white px-2.5 py-1 text-[11px] text-rose-700 hover:bg-rose-50"
									onclick={() => void liveView.stopHost()}
								>
									{m.live_stop()}
								</button>
							{:else if liveView.mode === 'off'}
								<button
									type="button"
									disabled={liveView.starting}
									class="bg-[#1e201d] px-3 py-1.5 text-[11px] font-medium text-white hover:opacity-90 disabled:opacity-50"
									onclick={() => void liveView.startHost()}
								>
									{m.live_start()}
								</button>
							{/if}
							{#if hub.slug}
								<button
									type="button"
									class="ml-auto border border-stone-300 bg-white px-2.5 py-1 text-[11px] text-stone-800 hover:border-stone-500"
									onclick={() => void hub.forkCurrentProject()}
								>
									{m.hub_fork_btn()}
								</button>
							{/if}
						</div>
					</section>

					{#if !hub.slug}
						<p class="border border-stone-200 bg-stone-50 px-3 py-3 text-[11px] text-stone-500">
							{m.hub_dialog_open_first()}
						</p>
					{:else}
						<section class="space-y-2 border border-stone-200 p-3">
							<h3 class="text-[12px] font-semibold text-stone-800">{m.hub_snapshots_section()}</h3>
							<form
								class="flex gap-2"
								onsubmit={(e) => {
									e.preventDefault();
									const label = snapshotLabel.trim() || 'Snapshot';
									void hub.createSnapshot(label).then((ok) => {
										if (ok) snapshotLabel = '';
									});
								}}
							>
								<input
									type="text"
									bind:value={snapshotLabel}
									placeholder={m.hub_snapshot_placeholder()}
									class="min-w-0 flex-1 border border-stone-300 bg-white px-2.5 py-1 text-[12px] text-stone-800 focus:border-stone-500 focus:outline-none"
								/>
								<button
									type="submit"
									class="bg-[#1e201d] px-3 py-1 text-[11px] font-medium text-white hover:opacity-90"
								>
									{m.hub_snapshot_save()}
								</button>
							</form>
							{#if hub.loadingSnapshots}
								<p class="text-[11px] text-stone-500">{m.hub_dialog_loading()}</p>
							{:else if hub.snapshots.length === 0}
								<p class="text-[11px] text-stone-500">{m.hub_snapshots_empty()}</p>
							{:else}
								<ul class="divide-y divide-stone-200 border border-stone-200">
									{#each hub.snapshots as snap (snap.id)}
										<li class="flex items-center justify-between gap-2 px-2.5 py-1.5">
											<div class="min-w-0">
												<div class="truncate font-medium text-stone-800">{snap.label}</div>
												<div class="text-[10px] text-stone-400">
													@{snap.author_login} · {new Date(snap.created_at * 1000).toLocaleString()}
												</div>
											</div>
											<button
												type="button"
												class="shrink-0 border border-stone-300 bg-white px-2 py-0.5 text-[11px] text-stone-700 hover:border-stone-500"
												onclick={() => void hub.restoreSnapshot(snap.id)}
											>
												{m.hub_snapshot_restore()}
											</button>
										</li>
									{/each}
								</ul>
							{/if}
						</section>
					{/if}

					<section class="space-y-2 border border-stone-200 p-3">
						<h3 class="text-[12px] font-semibold text-stone-800">{m.hub_comments_section()}</h3>
						<form
							class="flex gap-2"
							onsubmit={(e) => {
								e.preventDefault();
								if (!commentBody.trim()) return;
								doc.addComment({
									body: commentBody.trim(),
									author: hub.user?.login ?? (doc.info.author || 'local')
								});
								commentBody = '';
							}}
						>
							<input
								type="text"
								bind:value={commentBody}
								placeholder={m.hub_comment_placeholder()}
								class="min-w-0 flex-1 border border-stone-300 bg-white px-2.5 py-1 text-[12px] text-stone-800 focus:border-stone-500 focus:outline-none"
							/>
							<button
								type="submit"
								class="bg-[#1e201d] px-3 py-1 text-[11px] font-medium text-white hover:opacity-90"
							>
								{m.hub_comment_post()}
							</button>
						</form>
						{#if doc.comments.length === 0 && hub.comments.length === 0}
							<p class="text-[11px] text-stone-500">{m.hub_comments_empty()}</p>
						{:else}
							<ul class="divide-y divide-stone-200 border border-stone-200">
								{#each doc.comments as c (c.id)}
									<li class="space-y-1 px-2.5 py-2 {c.resolved ? 'bg-stone-50 opacity-75' : ''}">
										<div class="flex items-center justify-between gap-2">
											<span class="text-[11px] font-semibold text-stone-800">
												{c.author}
												{#if c.resolved}
													<span class="ml-1 text-[10px] font-normal text-emerald-700">
														({m.hub_comment_resolved()})
													</span>
												{/if}
											</span>
											<div class="flex items-center gap-2 text-[10px]">
												{#if c.pinX !== null && c.pinY !== null}
													<button
														type="button"
														class="text-amber-700 hover:underline"
														onclick={() => {
															ui.activeCommentId = c.id;
															close();
														}}
													>
														{m.hub_comment_jump()}
													</button>
												{/if}
												<button
													type="button"
													class="text-stone-600 hover:text-stone-900"
													onclick={() => doc.toggleCommentResolved(c.id)}
												>
													{c.resolved ? m.hub_comment_reopen() : m.hub_comment_resolve()}
												</button>
												<button
													type="button"
													class="text-rose-600 hover:text-rose-800"
													onclick={() => doc.deleteComment(c.id)}
												>
													{m.hub_comment_delete()}
												</button>
											</div>
										</div>
										<p class="whitespace-pre-wrap text-[11px] text-stone-700">{c.body}</p>
									</li>
								{/each}
								{#each hub.comments as c (c.id)}
									<li class="space-y-1 px-2.5 py-2 {c.resolved ? 'bg-stone-50 opacity-75' : ''}">
										<div class="flex items-center justify-between gap-2">
											<span class="text-[11px] font-semibold text-stone-800">
												@{c.author_login}
												{#if c.resolved}
													<span class="ml-1 text-[10px] font-normal text-emerald-700">
														({m.hub_comment_resolved()})
													</span>
												{/if}
											</span>
											<div class="flex items-center gap-2 text-[10px]">
												{#if c.pin_x !== null && c.pin_y !== null}
													<button
														type="button"
														class="text-amber-700 hover:underline"
														onclick={() => {
															ui.activeCommentId = c.id;
															close();
														}}
													>
														{m.hub_comment_jump()}
													</button>
												{/if}
												<button
													type="button"
													class="text-stone-600 hover:text-stone-900"
													onclick={() => void hub.toggleResolveComment(c.id, !c.resolved)}
												>
													{c.resolved ? m.hub_comment_reopen() : m.hub_comment_resolve()}
												</button>
												<button
													type="button"
													class="text-rose-600 hover:text-rose-800"
													onclick={() => void hub.deleteComment(c.id)}
												>
													{m.hub_comment_delete()}
												</button>
											</div>
										</div>
										<p class="whitespace-pre-wrap text-[11px] text-stone-700">{c.body}</p>
									</li>
								{/each}
							</ul>
						{/if}
					</section>
				{:else if tab === 'catalog'}
					<div class="flex flex-col gap-2 sm:flex-row">
						<input
							type="search"
							bind:value={catalogSearch}
							placeholder={m.hub_dialog_catalog_search()}
							class="min-w-0 flex-1 border border-stone-300 bg-white px-2.5 py-1.5 text-[12px] text-stone-800 focus:border-stone-500 focus:outline-none"
						/>
						<select
							bind:value={catalogKind}
							class="border border-stone-300 bg-white px-2 py-1.5 text-[12px] text-stone-800 focus:border-stone-500 focus:outline-none"
						>
							<option value="">All</option>
							<option value="part">part</option>
							<option value="board">board</option>
							<option value="mcu">mcu</option>
						</select>
					</div>

					{#if hub.status}
						<p class="text-[11px] text-emerald-700">{hub.status}</p>
					{/if}
					{#if hub.error}
						<p class="text-[11px] text-red-700">{hub.error}</p>
					{/if}

					{#if hub.loadingCatalog}
						<p class="border border-stone-200 bg-stone-50 px-3 py-3 text-[11px] text-stone-500">
							{m.hub_dialog_loading()}
						</p>
					{:else if filteredCatalog.length === 0}
						<p class="border border-stone-200 bg-stone-50 px-3 py-3 text-[11px] text-stone-500">
							{m.hub_dialog_catalog_empty()}
						</p>
					{:else}
						<ul class="divide-y divide-stone-200 border border-stone-200">
							{#each filteredCatalog as item (item.slug)}
								<li class="flex flex-col gap-2 px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between">
									<div class="min-w-0">
										<div class="flex flex-wrap items-center gap-1.5">
											<span class="truncate font-medium text-stone-800">{item.name}</span>
											<span class="border border-stone-200 bg-stone-50 px-1.5 py-0.5 text-[10px] text-stone-500">
												{item.kind}
											</span>
											<span class="font-mono text-[10px] text-stone-400">v{item.latest_version}</span>
											{#if item.verified === 1}
												<span class="border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 text-[10px] text-emerald-700">
													{m.hub_dialog_verified()}
												</span>
											{/if}
										</div>
										{#if item.summary}
											<p class="mt-0.5 line-clamp-2 text-[11px] text-stone-500">{item.summary}</p>
										{/if}
									</div>
									<div class="flex shrink-0 flex-wrap items-center gap-1.5">
										<a
											href={`${HUB_FRONT_BASE}/catalog/${encodeURIComponent(item.slug)}`}
											target="_blank"
											rel="noopener noreferrer"
											class="border border-stone-300 bg-white px-2 py-1 text-[11px] text-stone-600 hover:border-stone-400"
										>
											{m.hub_open_hub()}
										</a>
										<button
											type="button"
											disabled={hub.installingSlug === item.slug}
											class="bg-[#1e201d] px-2.5 py-1 text-[11px] font-medium text-white hover:opacity-90 disabled:opacity-50"
											onclick={() => void hub.installCatalogPart(item.slug)}
										>
											{hub.installingSlug === item.slug
												? m.hub_dialog_installing()
												: m.hub_catalog_install()}
										</button>
									</div>
								</li>
							{/each}
						</ul>
					{/if}
				{:else if hub.user}
					<div class="flex flex-col gap-3 border border-stone-200 bg-stone-50 px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between">
						<div class="flex min-w-0 items-center gap-2.5">
							{#if hub.user.avatar_url}
								<img
									src={hub.user.avatar_url}
									alt={hub.user.login}
									class="h-8 w-8 shrink-0 border border-stone-300 object-cover"
								/>
							{/if}
							<div class="min-w-0 flex-1">
								<div class="flex flex-wrap items-center gap-1.5">
									<span class="truncate font-medium text-stone-800">
										{hub.user.name || hub.user.login}
									</span>
									{#if hub.entitlement}
										<span class="border border-stone-300 bg-white px-1.5 py-0.5 text-[10px] uppercase text-stone-600">
											{hub.entitlement.plan}
										</span>
									{/if}
								</div>
								<div class="truncate text-[11px] text-stone-500">@{hub.user.login}</div>
							</div>
						</div>
						<div class="flex flex-wrap items-center gap-1.5 sm:shrink-0">
							<button
								type="button"
								disabled={hub.loadingMe}
								class="border border-stone-300 bg-white px-2 py-1 text-[11px] text-stone-700 hover:border-stone-400 disabled:opacity-50"
								onclick={() => void hub.refreshMe().then((u) => u && hub.loadMyProjects())}
							>
								{m.hub_dialog_refresh()}
							</button>
							<a
								href={HUB_FRONT_BASE}
								target="_blank"
								rel="noopener noreferrer"
								class="border border-stone-300 bg-white px-2 py-1 text-[11px] text-stone-700 hover:border-stone-400"
							>
								{m.hub_open_hub()}
							</a>
							<button
								type="button"
								class="border border-stone-300 bg-white px-2 py-1 text-[11px] text-stone-600 hover:border-stone-400 hover:text-stone-900"
								onclick={() => void hub.logout()}
							>
								{m.hub_dialog_logout()}
							</button>
						</div>
					</div>

					<section class="space-y-2 border border-stone-200 p-3">
						<div class="flex items-center justify-between gap-2">
							<h3 class="text-[12px] font-medium text-stone-800">{m.hub_dialog_relays_section()}</h3>
							{#if hub.loadingRelays}
								<span class="text-[11px] text-stone-400">{m.hub_dialog_loading()}</span>
							{/if}
						</div>
						{#if hub.relays.length === 0}
							<p class="text-[11px] text-stone-500">{m.hub_dialog_relays_empty()}</p>
						{:else}
							<ul class="divide-y divide-stone-200 border border-stone-200">
								{#each hub.relays as relay (relay.id)}
									{@const attached = link.activeRelayId === relay.id && link.status !== 'offline'}
									<li class="flex flex-col gap-2 px-3 py-2 sm:flex-row sm:items-center sm:justify-between">
										<div class="flex min-w-0 items-center gap-2">
											<span
												class="h-2 w-2 shrink-0 rounded-full {relay.online ? 'bg-emerald-500' : 'bg-stone-300'}"
											></span>
											<span class="truncate font-medium text-stone-800">{relay.label}</span>
											<span class="border border-stone-200 bg-stone-50 px-1.5 py-0.5 text-[10px] text-stone-600">
												{relay.online ? m.hub_dialog_relay_online() : m.hub_dialog_relay_offline()}
											</span>
											{#if attached}
												<span class="border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 text-[10px] text-emerald-700">
													{m.hub_dialog_relay_connected()}
												</span>
											{/if}
										</div>
										<div class="flex shrink-0 items-center gap-1.5">
											{#if attached}
												<button
													type="button"
													class="border border-stone-300 bg-white px-2 py-1 text-[11px] text-stone-700 hover:border-stone-400"
													onclick={() => hub.disconnectRelay()}
												>
													{m.hub_dialog_relay_disconnect()}
												</button>
											{:else}
												<button
													type="button"
													class="bg-[#1e201d] px-2.5 py-1 text-[11px] font-medium text-white hover:opacity-90"
													onclick={() => hub.connectRelay(relay.id)}
												>
													{m.hub_dialog_relay_connect()}
												</button>
											{/if}
										</div>
									</li>
								{/each}
							</ul>
						{/if}
					</section>

					<section class="space-y-2.5 border border-stone-200 p-3">
						<div class="text-[12px] font-medium text-stone-800">{m.hub_dialog_save_section()}</div>
						<div class="grid gap-2 sm:grid-cols-[1fr_170px]">
							<label class="space-y-1">
								<span class="block text-[11px] text-stone-500">{m.hub_dialog_title_label()}</span>
								<input
									type="text"
									bind:value={titleInput}
									class="w-full border border-stone-300 bg-white px-2.5 py-1.5 text-[12px] text-stone-800 focus:border-stone-500 focus:outline-none"
								/>
							</label>
							<label class="space-y-1">
								<span class="block text-[11px] text-stone-500">{m.hub_dialog_visibility_label()}</span>
								<select
									bind:value={visibilityInput}
									class="w-full border border-stone-300 bg-white px-2 py-1.5 text-[12px] text-stone-800 focus:border-stone-500 focus:outline-none"
								>
									<option value="public">{m.hub_dialog_vis_public()}</option>
									<option value="unlisted">{m.hub_dialog_vis_unlisted()}</option>
									<option value="private">{m.hub_dialog_vis_private()}</option>
								</select>
							</label>
						</div>
						<div class="flex flex-wrap items-center justify-between gap-2 pt-1">
							<button
								type="button"
								disabled={hub.saving}
								class="bg-[#1e201d] px-3 py-1.5 text-[12px] font-medium text-white hover:opacity-90 disabled:opacity-50"
								onclick={() => void save()}
							>
								{hub.saving
									? m.hub_saving()
									: hub.slug
										? m.hub_dialog_update_btn()
										: m.hub_save_to_hub()}
							</button>
							{#if hub.slug}
								<a
									href={`${HUB_FRONT_BASE}/p/${encodeURIComponent(hub.slug)}`}
									target="_blank"
									rel="noopener noreferrer"
									class="text-[11px] text-stone-600 underline underline-offset-4 hover:text-stone-900"
								>
									{m.hub_open_hub()} ({hub.slug})
								</a>
							{/if}
						</div>
						{#if hub.status}
							<p class="text-[11px] text-emerald-700">{hub.status}</p>
						{/if}
						{#if hub.error}
							<p class="text-[11px] text-red-700">{hub.error}</p>
						{/if}
					</section>

					<section class="space-y-2">
						<div class="flex items-center justify-between">
							<h3 class="text-[12px] font-medium text-stone-800">{m.hub_dialog_projects_section()}</h3>
							{#if hub.loadingProjects}
								<span class="text-[11px] text-stone-400">{m.hub_dialog_loading()}</span>
							{/if}
						</div>
						{#if hub.myProjects.length === 0}
							<p class="border border-stone-200 bg-stone-50 px-3 py-3 text-[11px] text-stone-500">
								{m.hub_dialog_projects_empty()}
							</p>
						{:else}
							<ul class="divide-y divide-stone-200 border border-stone-200">
								{#each hub.myProjects as proj (proj.slug)}
									<li class="flex flex-col gap-2 px-3 py-2 sm:flex-row sm:items-center sm:justify-between">
										<div class="min-w-0">
											<div class="flex items-center gap-1.5">
												<span class="truncate font-medium text-stone-800">{proj.title}</span>
												<span class="shrink-0 border border-stone-200 bg-stone-50 px-1.5 py-0.5 text-[10px] text-stone-500">
													{proj.visibility}
												</span>
											</div>
											<div class="truncate font-mono text-[10px] text-stone-400">{proj.slug}</div>
										</div>
										<div class="flex shrink-0 flex-wrap items-center gap-1.5">
											<a
												href={`${HUB_FRONT_BASE}/p/${encodeURIComponent(proj.slug)}`}
												target="_blank"
												rel="noopener noreferrer"
												class="border border-stone-300 bg-white px-2 py-1 text-[11px] text-stone-600 hover:border-stone-400"
											>
												{m.hub_open_hub()}
											</a>
											<button
												type="button"
												class="border border-stone-300 bg-white px-2 py-1 text-[11px] text-stone-800 hover:border-stone-500"
												onclick={() => void openProject(proj.slug)}
											>
												{m.hub_dialog_load_btn()}
											</button>
										</div>
									</li>
								{/each}
							</ul>
						{/if}
					</section>
				{:else}
					<div class="space-y-3 border border-stone-200 bg-stone-50 p-4">
						<p class="text-[12px] leading-relaxed text-stone-600">{m.hub_dialog_signin_hint()}</p>
						<div class="flex flex-wrap items-center gap-2">
							<button
								type="button"
								class="bg-[#1e201d] px-3 py-1.5 text-[12px] font-medium text-white hover:opacity-90"
								onclick={() => hub.login()}
							>
								{m.hub_dialog_signin_btn()}
							</button>
							<button
								type="button"
								disabled={hub.loadingMe}
								class="border border-stone-300 bg-white px-2.5 py-1.5 text-[12px] text-stone-700 hover:border-stone-400 disabled:opacity-50"
								onclick={() => void hub.refreshMe().then((u) => u && hub.loadMyProjects())}
							>
								{hub.loadingMe ? m.hub_dialog_loading() : m.hub_dialog_refresh()}
							</button>
							<a
								href={HUB_FRONT_BASE}
								target="_blank"
								rel="noopener noreferrer"
								class="border border-stone-300 bg-white px-2.5 py-1.5 text-[12px] text-stone-700 hover:border-stone-400"
							>
								{m.hub_open_hub()}
							</a>
						</div>
					</div>
				{/if}
			</div>
		</div>
	</div>
{/if}
