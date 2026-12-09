import { m } from '#lib/paraglide/messages.js';
import { buildPackage, installPackage } from '#lib/parts/custom.svelte';
import { sim } from '#lib/sim/controller.svelte';
import { link } from '#lib/sim/editorLink.svelte';
import { doc } from '#lib/sketch/doc.svelte';
import { ui } from '#lib/ui.svelte';

export const HUB_API_BASE =
	import.meta.env.VITE_HUB_API ??
	(import.meta.env.DEV ? 'http://localhost:8787' : 'https://hub-api.litzsim.top');
export const HUB_FRONT_BASE =
	import.meta.env.VITE_HUB_FRONT ??
	(import.meta.env.DEV ? 'http://localhost:5173' : 'https://hub.litzsim.top');

export type HubVisibility = 'public' | 'unlisted' | 'private';

export interface HubProject {
	slug: string;
	title: string;
	visibility: HubVisibility;
	r2_key: string;
	updated_at?: number;
}

export interface HubUser {
	id: string;
	github_id: number;
	login: string;
	name: string;
	avatar_url: string;
}

export interface HubEntitlement {
	plan: 'free' | 'plus' | 'pro';
	status: string;
}

export interface HubCatalogItem {
	id: string;
	slug: string;
	name: string;
	kind: string;
	summary: string;
	verified: number;
	latest_version: string;
}

export interface HubRelay {
	id: string;
	label: string;
	online: boolean;
	last_seen_at: number | null;
	created_at: number;
}

export interface HubAssignment {
	id: string;
	title: string;
	template_slug: string;
	lock_mode: 'free' | 'lock_wiring' | 'lock_code';
	assertions_json: string;
}

export interface HubSnapshot {
	id: string;
	project_id: string;
	author_id: string;
	author_login: string;
	label: string;
	r2_key: string;
	created_at: number;
}

export interface HubComment {
	id: string;
	project_id: string;
	author_id: string;
	author_login: string;
	author_avatar: string;
	body: string;
	pin_x: number | null;
	pin_y: number | null;
	target_ref: string | null;
	resolved: number;
	created_at: number;
	updated_at: number;
}

interface HubCatalogDetail {
	item: {
		slug: string;
		name: string;
		kind: string;
		latest_version: string;
	};
	versions: Array<{
		version: string;
		manifest_toml: string;
		svg_sha256: string | null;
	}>;
}

class HubClient {
	slug = $state<string | null>(null);
	title = $state<string | null>(null);
	visibility = $state<HubVisibility>('public');
	saving = $state(false);
	status = $state<string | null>(null);
	error = $state<string | null>(null);

	user = $state<HubUser | null>(null);
	entitlement = $state<HubEntitlement | null>(null);
	loadingMe = $state(false);
	myProjects = $state<HubProject[]>([]);
	loadingProjects = $state(false);
	catalogItems = $state<HubCatalogItem[]>([]);
	loadingCatalog = $state(false);
	installingSlug = $state<string | null>(null);
	relays = $state<HubRelay[]>([]);
	loadingRelays = $state(false);

	assignment = $state<HubAssignment | null>(null);
	submitting = $state(false);
	submitStatus = $state<string | null>(null);
	snapshots = $state<HubSnapshot[]>([]);
	loadingSnapshots = $state(false);
	comments = $state<HubComment[]>([]);
	loadingComments = $state(false);

	async refreshMe(): Promise<HubUser | null> {
		this.loadingMe = true;
		try {
			const resp = await fetch(`${HUB_API_BASE}/api/auth/me`, {
				credentials: 'include'
			});
			if (!resp.ok) {
				this.user = null;
				this.entitlement = null;
				this.myProjects = [];
				return null;
			}
			const data = (await resp.json()) as { user: HubUser; entitlement: HubEntitlement };
			this.user = data.user;
			this.entitlement = data.entitlement;
			void this.loadRelays(true);
			return data.user;
		} catch {
			this.user = null;
			this.entitlement = null;
			this.relays = [];
			return null;
		} finally {
			this.loadingMe = false;
		}
	}

	async loadRelays(autoConnect = false): Promise<void> {
		if (!this.user) {
			this.relays = [];
			return;
		}
		this.loadingRelays = true;
		try {
			const resp = await fetch(`${HUB_API_BASE}/api/relay/tokens`, {
				credentials: 'include'
			});
			if (!resp.ok) return;
			const list = (await resp.json()) as HubRelay[];
			this.relays = list;
			if (autoConnect && link.status === 'offline') {
				const onlineRelay = list.find((r) => r.online);
				if (onlineRelay) {
					this.connectRelay(onlineRelay.id);
				}
			}
		} finally {
			this.loadingRelays = false;
		}
	}

	connectRelay(relayId: string): void {
		const wsBase = HUB_API_BASE.replace(/^http/i, 'ws').replace(/\/$/, '');
		link.connectHubRelay(relayId, `${wsBase}/api/relay/ws?token_id=${encodeURIComponent(relayId)}`);
	}

	disconnectRelay(): void {
		link.disconnect();
	}

	async loadMyProjects(): Promise<void> {
		if (!this.user) {
			this.myProjects = [];
			return;
		}
		this.loadingProjects = true;
		try {
			const resp = await fetch(`${HUB_API_BASE}/api/projects/mine`, {
				credentials: 'include'
			});
			if (resp.ok) {
				this.myProjects = (await resp.json()) as HubProject[];
			}
		} finally {
			this.loadingProjects = false;
		}
	}

	async loadCatalog(kind?: string): Promise<void> {
		this.loadingCatalog = true;
		this.error = null;
		try {
			const params = new URLSearchParams({ limit: '60' });
			if (kind) params.set('kind', kind);
			const resp = await fetch(`${HUB_API_BASE}/api/catalog?${params.toString()}`, {
				credentials: 'include'
			});
			if (!resp.ok) {
				this.error = `HTTP ${resp.status}`;
				return;
			}
			this.catalogItems = (await resp.json()) as HubCatalogItem[];
		} catch (err) {
			this.error = err instanceof Error ? err.message : String(err);
		} finally {
			this.loadingCatalog = false;
		}
	}

	login(): void {
		redirectToHubLogin();
	}

	async logout(): Promise<void> {
		await fetch(`${HUB_API_BASE}/api/auth/logout`, {
			method: 'POST',
			credentials: 'include'
		}).catch(() => {});
		this.user = null;
		this.entitlement = null;
		this.myProjects = [];
		this.status = null;
	}

	async loadFromHub(slug: string): Promise<boolean> {
		this.error = null;
		try {
			const metaResp = await fetch(`${HUB_API_BASE}/api/projects/${encodeURIComponent(slug)}`, {
				credentials: 'include'
			});
			if (!metaResp.ok) {
				this.error = `HTTP ${metaResp.status}`;
				return false;
			}
			const meta = (await metaResp.json()) as HubProject;
			const sha = meta.r2_key.replace(/^blobs\//, '');
			const ok = await this.loadBlob(sha, meta.slug, meta.title, meta.visibility ?? 'public');
			if (ok) {
				void this.loadSnapshots(meta.slug);
				void this.loadComments(meta.slug);
			}
			return ok;
		} catch (err) {
			this.error = err instanceof Error ? err.message : String(err);
			return false;
		}
	}

	async loadBlob(
		sha: string,
		slug: string | null = null,
		title: string | null = null,
		visibility: HubVisibility = 'public'
	): Promise<boolean> {
		this.error = null;
		try {
			const blobResp = await fetch(`${HUB_API_BASE}/api/blobs/${encodeURIComponent(sha)}`, {
				credentials: 'include'
			});
			if (!blobResp.ok) {
				this.error = `HTTP ${blobResp.status}`;
				return false;
			}
			const text = await blobResp.text();
			if (!doc.loadProject(text)) {
				this.error = 'invalid project snapshot';
				return false;
			}
			this.slug = slug;
			this.title = title;
			this.visibility = visibility;
			return true;
		} catch (err) {
			this.error = err instanceof Error ? err.message : String(err);
			return false;
		}
	}

	async loadAssignment(assignmentId: string): Promise<boolean> {
		this.error = null;
		try {
			const resp = await fetch(
				`${HUB_API_BASE}/api/assignments/${encodeURIComponent(assignmentId)}`,
				{ credentials: 'include' }
			);
			if (resp.status === 401) {
				redirectToHubLogin();
				return false;
			}
			if (!resp.ok) {
				this.error = `HTTP ${resp.status}`;
				return false;
			}
			const detail = (await resp.json()) as HubAssignment;
			this.assignment = detail;
			return await this.loadFromHub(detail.template_slug);
		} catch (err) {
			this.error = err instanceof Error ? err.message : String(err);
			return false;
		}
	}

	async submitAssignment(): Promise<boolean> {
		if (!this.assignment || this.submitting) return false;
		this.submitting = true;
		this.error = null;
		this.submitStatus = m.hub_assignment_submitting();

		try {
			const snapshotText = doc.projectJSON();
			const blobResp = await fetch(`${HUB_API_BASE}/api/blobs`, {
				method: 'POST',
				credentials: 'include',
				headers: { 'content-type': 'application/json' },
				body: snapshotText
			});
			if (blobResp.status === 401) {
				redirectToHubLogin();
				return false;
			}
			if (!blobResp.ok) throw new Error(`Blob HTTP ${blobResp.status}`);
			const blob = (await blobResp.json()) as { sha256: string };

			const subResp = await fetch(
				`${HUB_API_BASE}/api/assignments/${encodeURIComponent(this.assignment.id)}/submit`,
				{
					method: 'POST',
					credentials: 'include',
					headers: { 'content-type': 'application/json' },
					body: JSON.stringify({
						blob_sha256: blob.sha256,
						serial_output: (sim.serial ?? '').slice(-20000)
					})
				}
			);
			if (!subResp.ok) throw new Error(`Submit HTTP ${subResp.status}`);
			const graded = (await subResp.json()) as { score?: number };
			this.submitStatus = m.hub_assignment_submitted({ score: String(graded.score ?? 0) });
			return true;
		} catch (err) {
			this.error = err instanceof Error ? err.message : String(err);
			this.submitStatus = null;
			return false;
		} finally {
			this.submitting = false;
		}
	}

	async installCatalogPart(slug: string): Promise<boolean> {
		const clean = slug.trim();
		if (!clean) return false;
		this.error = null;
		this.status = null;
		this.installingSlug = clean;
		try {
			const resp = await fetch(`${HUB_API_BASE}/api/catalog/${encodeURIComponent(clean)}`, {
				credentials: 'include'
			});
			if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
			const detail = (await resp.json()) as HubCatalogDetail;
			const latest = detail.versions[0];
			if (!latest) throw new Error('No published versions');

			const images = new Map<string, Uint8Array>();
			let defaultArt: string | null = null;
			if (latest.svg_sha256) {
				const svgResp = await fetch(
					`${HUB_API_BASE}/api/blobs/${encodeURIComponent(latest.svg_sha256)}`
				);
				if (svgResp.ok) {
					images.set('part.svg', new Uint8Array(await svgResp.arrayBuffer()));
					defaultArt = 'part.svg';
				}
			}

			const zip = buildPackage({
				name: detail.item.slug,
				part: {
					type: `hub-${detail.item.slug}`,
					name: detail.item.name,
					keywords: ['hub', detail.item.kind],
					width: 4,
					height: 2,
					pins: [
						{ name: '1', x: 0, y: 0 },
						{ name: '2', x: 3, y: 0 }
					],
					art: { default: defaultArt }
				},
				manifest: latest.manifest_toml,
				images
			});
			installPackage(zip, `${detail.item.slug}.zip`);
			this.status = m.hub_dialog_installed({ slug: detail.item.slug });
			return true;
		} catch (err) {
			this.error = err instanceof Error ? err.message : String(err);
			return false;
		} finally {
			this.installingSlug = null;
		}
	}

	async saveToHub(options?: { title?: string; visibility?: HubVisibility }): Promise<string | null> {
		if (this.saving) return null;
		this.saving = true;
		this.error = null;
		this.status = m.hub_saving();

		try {
			const snapshot = JSON.parse(doc.projectJSON()) as unknown;
			const title = options?.title?.trim() || doc.name?.trim() || 'Untitled Litz Project';
			const visibility = options?.visibility ?? this.visibility;
			const tags = collectMcuTags();

			if (this.slug) {
				const putResp = await fetch(
					`${HUB_API_BASE}/api/projects/${encodeURIComponent(this.slug)}`,
					{
						method: 'PUT',
						credentials: 'include',
						headers: { 'content-type': 'application/json' },
						body: JSON.stringify({ title, visibility, mcu_tags: tags, snapshot_json: snapshot })
					}
				);
				if (putResp.status === 401) {
					redirectToHubLogin();
					return null;
				}
				if (!putResp.ok) {
					const errBody = (await putResp.json().catch(() => ({}))) as { error?: string };
					throw new Error(errBody.error ?? `HTTP ${putResp.status}`);
				}
				const updated = (await putResp.json()) as HubProject;
				this.slug = updated.slug;
				this.title = updated.title;
				this.visibility = updated.visibility ?? visibility;
				this.status = m.hub_saved({ slug: updated.slug });
				void this.loadMyProjects();
				return updated.slug;
			}

			const postResp = await fetch(`${HUB_API_BASE}/api/projects`, {
				method: 'POST',
				credentials: 'include',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({
					title,
					visibility,
					mcu_tags: tags,
					snapshot_json: snapshot
				})
			});
			if (postResp.status === 401) {
				redirectToHubLogin();
				return null;
			}
			if (!postResp.ok) {
				const errBody = (await postResp.json().catch(() => ({}))) as { error?: string };
				throw new Error(errBody.error ?? `HTTP ${postResp.status}`);
			}
			const created = (await postResp.json()) as HubProject;
			this.slug = created.slug;
			this.title = created.title;
			this.visibility = created.visibility ?? visibility;
			this.status = m.hub_saved({ slug: created.slug });
			ui.codeFile = 'diagram.json';
			void this.loadMyProjects();
			return created.slug;
		} catch (err) {
			const msg = err instanceof Error ? err.message : String(err);
			this.error = m.hub_save_failed({ error: msg });
			this.status = null;
			return null;
		} finally {
			this.saving = false;
		}
	}

	async loadSnapshots(slug = this.slug): Promise<void> {
		if (!slug) {
			this.snapshots = [];
			return;
		}
		this.loadingSnapshots = true;
		try {
			const resp = await fetch(
				`${HUB_API_BASE}/api/projects/${encodeURIComponent(slug)}/snapshots`,
				{ credentials: 'include' }
			);
			if (resp.ok) {
				this.snapshots = (await resp.json()) as HubSnapshot[];
			}
		} finally {
			this.loadingSnapshots = false;
		}
	}

	async createSnapshot(label: string): Promise<boolean> {
		if (!this.slug) return false;
		this.error = null;
		try {
			const snapshot = JSON.parse(doc.projectJSON()) as unknown;
			const resp = await fetch(
				`${HUB_API_BASE}/api/projects/${encodeURIComponent(this.slug)}/snapshots`,
				{
					method: 'POST',
					credentials: 'include',
					headers: { 'content-type': 'application/json' },
					body: JSON.stringify({
						label: label.trim() || 'Snapshot',
						snapshot_json: snapshot
					})
				}
			);
			if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
			await this.loadSnapshots(this.slug);
			return true;
		} catch (err) {
			this.error = err instanceof Error ? err.message : String(err);
			return false;
		}
	}

	async restoreSnapshot(snapshotId: string): Promise<boolean> {
		if (!this.slug) return false;
		this.error = null;
		try {
			const resp = await fetch(
				`${HUB_API_BASE}/api/projects/${encodeURIComponent(this.slug)}/snapshots/${encodeURIComponent(snapshotId)}/restore`,
				{ method: 'POST', credentials: 'include' }
			);
			if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
			return await this.loadFromHub(this.slug);
		} catch (err) {
			this.error = err instanceof Error ? err.message : String(err);
			return false;
		}
	}

	async loadComments(slug = this.slug): Promise<void> {
		if (!slug) {
			this.comments = [];
			return;
		}
		this.loadingComments = true;
		try {
			const resp = await fetch(
				`${HUB_API_BASE}/api/projects/${encodeURIComponent(slug)}/comments`,
				{ credentials: 'include' }
			);
			if (resp.ok) {
				this.comments = (await resp.json()) as HubComment[];
			}
		} finally {
			this.loadingComments = false;
		}
	}

	async addComment(input: {
		body: string;
		pin_x?: number | null;
		pin_y?: number | null;
		target_ref?: string | null;
	}): Promise<boolean> {
		if (!this.slug) return false;
		if (!this.user) {
			this.login();
			return false;
		}
		this.error = null;
		try {
			const resp = await fetch(
				`${HUB_API_BASE}/api/projects/${encodeURIComponent(this.slug)}/comments`,
				{
					method: 'POST',
					credentials: 'include',
					headers: { 'content-type': 'application/json' },
					body: JSON.stringify(input)
				}
			);
			if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
			await this.loadComments(this.slug);
			return true;
		} catch (err) {
			this.error = err instanceof Error ? err.message : String(err);
			return false;
		}
	}

	async toggleResolveComment(id: string, resolved: boolean): Promise<void> {
		if (!this.slug) return;
		const resp = await fetch(
			`${HUB_API_BASE}/api/projects/${encodeURIComponent(this.slug)}/comments/${encodeURIComponent(id)}/resolve`,
			{
				method: 'PATCH',
				credentials: 'include',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ resolved })
			}
		);
		if (resp.ok) await this.loadComments(this.slug);
	}

	async deleteComment(id: string): Promise<void> {
		if (!this.slug) return;
		const resp = await fetch(
			`${HUB_API_BASE}/api/projects/${encodeURIComponent(this.slug)}/comments/${encodeURIComponent(id)}`,
			{ method: 'DELETE', credentials: 'include' }
		);
		if (resp.ok) await this.loadComments(this.slug);
	}

	async forkCurrentProject(): Promise<string | null> {
		if (!this.slug) return null;
		if (!this.user) {
			this.login();
			return null;
		}
		this.error = null;
		try {
			const resp = await fetch(
				`${HUB_API_BASE}/api/projects/${encodeURIComponent(this.slug)}/fork`,
				{ method: 'POST', credentials: 'include' }
			);
			if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
			const forked = (await resp.json()) as HubProject;
			await this.loadFromHub(forked.slug);
			void this.loadMyProjects();
			return forked.slug;
		} catch (err) {
			this.error = err instanceof Error ? err.message : String(err);
			return null;
		}
	}
}

function redirectToHubLogin(): void {
	const next = typeof location !== 'undefined' ? location.href : 'https://editor.litzsim.top/editor';
	window.location.href = `${HUB_API_BASE}/api/auth/github?next=${encodeURIComponent(next)}`;
}

function collectMcuTags(): string[] {
	const tags = new Set<string>();
	for (const part of doc.sketch.parts) {
		if (part.type.startsWith('board-')) {
			tags.add(part.type.replace(/^board-/, ''));
		}
	}
	return [...tags];
}

export const hub = new HubClient();
