<script lang="ts">
	import { m } from '#lib/paraglide/messages.js';
	import { customSpice, installPackage, packages, removePackage } from '#lib/parts/custom.svelte';
	import { ui } from '#lib/ui.svelte';
	import Icon from './Icon.svelte';

	let input = $state<HTMLInputElement>();
	let error = $state<string | null>(null);

	function close(): void {
		ui.partPackagesOpen = false;
		error = null;
	}

	async function importFile(event: Event): Promise<void> {
		const field = event.currentTarget as HTMLInputElement;
		const file = field.files?.[0];
		field.value = '';
		if (!file) return;
		error = null;
		try {
			installPackage(new Uint8Array(await file.arrayBuffer()), file.name);
		} catch (failure) {
			error = failure instanceof Error ? failure.message : String(failure);
		}
	}
</script>

<svelte:window
	onkeydown={(event: KeyboardEvent) => {
		if (ui.partPackagesOpen && event.key === 'Escape') close();
	}}
/>

{#if ui.partPackagesOpen}
	<div class="fixed inset-0 z-[110]">
		<button
			type="button"
			aria-label={m.close()}
			class="absolute inset-0 bg-black/25"
			onclick={close}
		></button>
		<div
			class="relative mx-auto mt-20 flex max-h-[80vh] w-[min(480px,calc(100vw-2rem))] flex-col overflow-hidden border border-stone-300 bg-white [@media(pointer:coarse)]:mt-10"
			role="dialog"
			aria-modal="true"
			aria-label={m.settings_parts()}
		>
			<div class="flex h-11 shrink-0 items-center justify-between border-b border-stone-200 px-3">
				<h2 class="text-[13px] font-semibold text-stone-800">{m.settings_parts()}</h2>
				<button
					type="button"
					aria-label={m.close()}
					class="grid h-7 w-7 place-items-center text-stone-500 hover:bg-stone-100 hover:text-stone-800"
					onclick={close}
				>
					<Icon name="close" size={15} />
				</button>
			</div>

			<div class="min-h-0 flex-1 overflow-y-auto px-3 py-3">
				<div class="flex items-center justify-between gap-3">
					<p class="text-[12px] text-stone-500">{m.settings_parts_hint()}</p>
					<input
						bind:this={input}
						type="file"
						accept=".zip,application/zip"
						class="hidden"
						onchange={importFile}
					/>
					<button
						type="button"
						class="flex shrink-0 items-center gap-1.5 border border-stone-300 bg-white px-2.5 py-1.5 text-[12px] text-stone-700 hover:border-stone-400 [@media(pointer:coarse)]:py-2"
						onclick={() => input?.click()}
					>
						<Icon name="upload" size={13} />
						{m.settings_import()}
					</button>
				</div>

				{#if packages.length}
					<ul class="mt-3 space-y-1.5">
						{#each packages as entry (entry.name)}
							<li
								class="flex items-center gap-2 border border-stone-200 bg-stone-50 px-2.5 py-2"
							>
								<span class="min-w-0 flex-1">
									<span class="block truncate text-[12px] font-medium text-stone-800">
										{entry.name}
									</span>
									<span class="block truncate font-mono text-[11px] text-stone-500">
										{entry.types.join(', ')}
									</span>
									{#each entry.types as partType (partType)}
										{#if customSpice[partType]}
											<span class="mt-0.5 block truncate font-mono text-[10px] text-emerald-700">
												SPICE: {customSpice[partType].libraryName} ({customSpice[partType].subcircuit})
											</span>
										{/if}
									{/each}
								</span>
								<button
									type="button"
									class="shrink-0 px-2 py-1 text-[11px] text-stone-500 hover:bg-red-50 hover:text-red-600"
									onclick={() => removePackage(entry.name)}
								>
									{m.settings_remove()}
								</button>
							</li>
						{/each}
					</ul>
				{:else}
					<div class="mt-4 border border-stone-200 bg-stone-50 px-3 py-6 text-center text-[12px] text-stone-400">
						{m.settings_empty()}
					</div>
				{/if}

				{#if error}
					<p class="mt-3 text-[11px] text-red-600">
						{m.settings_import_failed({ detail: error })}
					</p>
				{/if}
			</div>
		</div>
	</div>
{/if}
