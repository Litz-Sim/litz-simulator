import { canvasControl } from '#lib/canvas/control';
import { sim } from '#lib/sim/controller.svelte';
import { hub, HUB_API_BASE } from '#lib/sim/hub.svelte';
import { doc } from '#lib/sketch/doc.svelte';

export type LiveMode = 'off' | 'host' | 'viewer';

interface LiveRoomApi {
	id: string;
	host_login: string;
	title: string;
	project_slug: string | null;
	assignment_id: string | null;
	active: number;
}

class LiveViewManager {
	mode = $state<LiveMode>('off');
	roomId = $state<string | null>(null);
	hostLogin = $state<string | null>(null);
	title = $state<string | null>(null);
	viewers = $state(0);
	hostOnline = $state(false);
	starting = $state(false);
	error = $state<string | null>(null);
	viewerSimRunning = $state(false);
	viewerSimTime = $state(0);

	#ws: WebSocket | null = null;
	#projectTimer: ReturnType<typeof setTimeout> | null = null;
	#simTimer: ReturnType<typeof setTimeout> | null = null;
	#firstProjectLoaded = false;
	#lastProjectPayload = '';
	#lastSimKey = '';

	get shareUrl(): string {
		if (!this.roomId || typeof location === 'undefined') return '';
		return `${location.origin}/editor?live=${encodeURIComponent(this.roomId)}`;
	}

	async startHost(title?: string): Promise<boolean> {
		if (this.starting || this.mode === 'host') return false;
		if (!hub.user) {
			hub.login();
			return false;
		}
		this.starting = true;
		this.error = null;
		try {
			const resp = await fetch(`${HUB_API_BASE}/api/live/rooms`, {
				method: 'POST',
				credentials: 'include',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({
					project_slug: hub.slug,
					assignment_id: hub.assignment?.id ?? null,
					title: title?.trim() || hub.title || doc.name || 'Live Session'
				})
			});
			if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
			const room = (await resp.json()) as LiveRoomApi;
			this.roomId = room.id;
			this.hostLogin = room.host_login;
			this.title = room.title;
			this.viewers = 0;
			this.hostOnline = true;
			this.mode = 'host';
			this.#connectWs(room.id, 'host');
			return true;
		} catch (err) {
			this.error = err instanceof Error ? err.message : String(err);
			return false;
		} finally {
			this.starting = false;
		}
	}

	async joinViewer(roomId: string): Promise<boolean> {
		const clean = roomId.trim();
		if (!clean) return false;
		this.leaveViewer();
		this.starting = true;
		this.error = null;
		this.#firstProjectLoaded = false;
		try {
			const resp = await fetch(`${HUB_API_BASE}/api/live/rooms/${encodeURIComponent(clean)}`, {
				credentials: 'include'
			});
			if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
			const detail = (await resp.json()) as {
				room: LiveRoomApi;
				host_online: boolean;
				viewers: number;
			};
			if (detail.room.active === 0) {
				throw new Error('Live session has ended');
			}
			this.roomId = detail.room.id;
			this.hostLogin = detail.room.host_login;
			this.title = detail.room.title;
			this.hostOnline = detail.host_online;
			this.viewers = detail.viewers;
			this.mode = 'viewer';
			if (detail.room.project_slug) {
				await hub.loadFromHub(detail.room.project_slug);
			}
			this.#connectWs(detail.room.id, 'viewer');
			return true;
		} catch (err) {
			this.error = err instanceof Error ? err.message : String(err);
			this.mode = 'off';
			return false;
		} finally {
			this.starting = false;
		}
	}

	async stopHost(): Promise<void> {
		const id = this.roomId;
		this.#closeWs();
		this.mode = 'off';
		this.roomId = null;
		this.viewers = 0;
		this.hostOnline = false;
		this.#lastProjectPayload = '';
		this.#lastSimKey = '';
		if (id) {
			await fetch(`${HUB_API_BASE}/api/live/rooms/${encodeURIComponent(id)}/stop`, {
				method: 'POST',
				credentials: 'include'
			}).catch(() => {});
		}
	}

	leaveViewer(): void {
		this.#closeWs();
		this.mode = 'off';
		this.roomId = null;
		this.hostLogin = null;
		this.title = null;
		this.viewers = 0;
		this.hostOnline = false;
		this.viewerSimRunning = false;
	}

	scheduleProjectSync(): void {
		if (this.mode !== 'host' || !this.#ws || this.#ws.readyState !== WebSocket.OPEN) return;
		if (this.#projectTimer) clearTimeout(this.#projectTimer);
		this.#projectTimer = setTimeout(() => {
			this.#sendProjectSnapshot();
		}, 250);
	}

	scheduleSimSync(): void {
		if (this.mode !== 'host' || !this.#ws || this.#ws.readyState !== WebSocket.OPEN) return;
		if (this.#simTimer) return;
		this.#simTimer = setTimeout(() => {
			this.#simTimer = null;
			this.#sendSimTelemetry();
		}, 120);
	}

	#connectWs(roomId: string, role: 'host' | 'viewer'): void {
		this.#closeWs();
		const wsBase = HUB_API_BASE.replace(/^http/i, 'ws').replace(/\/$/, '');
		const ws = new WebSocket(
			`${wsBase}/api/live/ws?room=${encodeURIComponent(roomId)}&role=${role}`
		);
		this.#ws = ws;

		ws.onopen = () => {
			if (role === 'host') {
				this.#lastProjectPayload = '';
				this.#sendProjectSnapshot();
				this.#sendSimTelemetry();
			} else {
				ws.send(JSON.stringify({ type: 'live.hello' }));
			}
		};

		ws.onmessage = (event) => {
			if (typeof event.data !== 'string') return;
			try {
				const msg = JSON.parse(event.data) as Record<string, unknown>;
				if (msg.type === 'live.viewers') {
					if (typeof msg.count === 'number') this.viewers = msg.count;
					if (typeof msg.host_online === 'boolean') this.hostOnline = msg.host_online;
				} else if (role === 'viewer' && msg.type === 'live.project' && typeof msg.json === 'string') {
					const prevView = { ...doc.sketch.view };
					if (doc.loadProject(msg.json)) {
						if (!this.#firstProjectLoaded) {
							this.#firstProjectLoaded = true;
							requestAnimationFrame(() => canvasControl.engine?.fit());
						} else {
							doc.sketch.view.panX = prevView.panX;
							doc.sketch.view.panY = prevView.panY;
							doc.sketch.view.zoom = prevView.zoom;
						}
					}
				} else if (role === 'viewer' && msg.type === 'live.sim') {
					this.viewerSimRunning = Boolean(msg.running);
					if (typeof msg.seconds === 'number') this.viewerSimTime = msg.seconds;
					if (typeof msg.serial === 'string') {
						sim.serial = msg.serial;
					}
				}
			} catch {
				// Ignore malformed frames
			}
		};

		ws.onclose = () => {
			if (this.#ws === ws) {
				this.#ws = null;
			}
		};
	}

	#sendProjectSnapshot(): void {
		if (this.mode !== 'host' || !this.#ws || this.#ws.readyState !== WebSocket.OPEN) return;
		const json = doc.projectJSON();
		if (json === this.#lastProjectPayload) return;
		this.#lastProjectPayload = json;
		this.#ws.send(JSON.stringify({ type: 'live.project', json }));
	}

	#sendSimTelemetry(): void {
		if (this.mode !== 'host' || !this.#ws || this.#ws.readyState !== WebSocket.OPEN) return;
		const serial = (sim.serial ?? '').slice(-4000);
		const key = `${sim.running ? 1 : 0}:${sim.ms.toFixed(0)}:${serial.length}:${serial.slice(-32)}`;
		if (key === this.#lastSimKey) return;
		this.#lastSimKey = key;
		this.#ws.send(
			JSON.stringify({
				type: 'live.sim',
				running: sim.running,
				seconds: sim.ms / 1000,
				serial
			})
		);
	}

	#closeWs(): void {
		if (this.#projectTimer) {
			clearTimeout(this.#projectTimer);
			this.#projectTimer = null;
		}
		if (this.#simTimer) {
			clearTimeout(this.#simTimer);
			this.#simTimer = null;
		}
		if (this.#ws) {
			this.#ws.close();
			this.#ws = null;
		}
	}
}

export const liveView = new LiveViewManager();
