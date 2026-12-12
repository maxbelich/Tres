import { Injectable, signal } from '@angular/core';
import { BotDifficulty } from '../../../shared/game/bot';
import { PlayerAction, RoomView } from '../../../shared/game/room-types';
import { ApiError, apiBaseUrl, apiRequest } from './api';

const POLL_INTERVAL_MS = 1000;
const UNREACHABLE_AFTER_MS = 10000;
const SLOW_SERVER_AFTER_MS = 2000;

type Connection = 'ok' | 'lost' | 'unreachable';

function readUrlRoomCode(): string | null {
	const code = new URLSearchParams(globalThis.location?.search ?? '').get('room')?.trim().toUpperCase();
	return code && /^[A-Z0-9]{5}$/.test(code) ? code : null;
}

@Injectable({ providedIn: 'root' })
export class MultiplayerService {
	private token: string | null = null;
	private roomCode: string | null = null;
	private pollHandle: ReturnType<typeof setInterval> | null = null;
	private pollInFlight = false;
	private failingSince: number | null = null;
	private sessionGeneration = 0;

	readonly view = signal<RoomView | null>(null);
	readonly error = signal<string | null>(null);
	readonly busy = signal(false);
	readonly connection = signal<Connection>('ok');
	readonly serverStarting = signal(false);
	readonly hasSession = signal(false);
	readonly inviteCode = signal<string | null>(null);

	resume(): boolean {
		if (this.roomCode !== null) {
			return true;
		}
		const code = readUrlRoomCode();
		if (!code) {
			return false;
		}
		const token = this.readToken(code);
		if (!token) {
			this.inviteCode.set(code);
			return false;
		}
		this.inviteCode.set(null);
		this.roomCode = code;
		this.token = token;
		this.hasSession.set(true);
		this.startPolling();
		return true;
	}

	/** Weckt den Render-Server vorab auf, während der Name eingegeben wird. */
	warmUp(): void {
		if (typeof fetch !== 'function') {
			return;
		}
		void fetch(`${apiBaseUrl()}/api/health`).catch(() => {});
	}

	clearInviteCode(): void {
		this.inviteCode.set(null);
		if (!this.roomCode) {
			this.updateUrl(null);
		}
	}

	async createRoom(name: string, totalPlayers: number, difficulty: BotDifficulty): Promise<boolean> {
		return this.run(async () => {
			const response = await apiRequest<{ token: string; view: RoomView }>('/api/rooms', {
				method: 'POST',
				body: { name, totalPlayers, difficulty }
			});
			this.acceptSession(response.token, response.view);
			return true;
		});
	}

	async joinRoom(code: string, name: string): Promise<boolean> {
		return this.run(async () => {
			const response = await apiRequest<{ token: string; view: RoomView }>(
				`/api/rooms/${encodeURIComponent(code.toUpperCase())}/join`,
				{ method: 'POST', body: { name } }
			);
			this.acceptSession(response.token, response.view);
			return true;
		});
	}

	async startRoom(): Promise<void> {
		if (!this.roomCode || !this.token) {
			return;
		}
		await this.run(async () => {
			const response = await apiRequest<{ view: RoomView }>(
				`/api/rooms/${this.roomCode}/start`,
				{ method: 'POST', body: { token: this.token } }
			);
			this.view.set(response.view);
			return true;
		});
	}

	async rematchRoom(): Promise<void> {
		if (!this.roomCode || !this.token) {
			return;
		}
		await this.run(async () => {
			const response = await apiRequest<{ view: RoomView }>(
				`/api/rooms/${this.roomCode}/rematch`,
				{ method: 'POST', body: { token: this.token } }
			);
			this.view.set(response.view);
			return true;
		});
	}

	async send(action: PlayerAction): Promise<void> {
		if (!this.roomCode || !this.token) {
			return;
		}
		const generation = this.sessionGeneration;
		const roomCode = this.roomCode;
		try {
			const response = await apiRequest<{ view: RoomView }>(
				`/api/rooms/${roomCode}/action`,
				{ method: 'POST', body: { token: this.token, action } }
			);
			if (generation !== this.sessionGeneration) {
				return;
			}
			this.view.set(response.view);
			this.error.set(null);
		} catch (error) {
			if (generation !== this.sessionGeneration) {
				return;
			}
			if (error instanceof ApiError) {
				this.error.set(error.message);
				if (error.code === 'room_not_found' || error.code === 'invalid_token') {
					this.endSession(error.message);
				}
			} else {
				this.error.set('Aktion konnte nicht gesendet werden.');
			}
		}
	}

	async leaveLobby(): Promise<void> {
		const code = this.roomCode;
		const token = this.token;
		if (!code || !token) {
			this.endSession(null);
			return;
		}
		try {
			await apiRequest(`/api/rooms/${code}/leave`, { method: 'POST', body: { token } });
			this.endSession(null);
		} catch (error) {
			if (
				error instanceof ApiError &&
				(error.code === 'room_not_found' || error.code === 'invalid_token')
			) {
				this.endSession(null);
				return;
			}
			this.error.set('Raum konnte nicht verlassen werden. Versuche es erneut.');
		}
	}

	leaveLocal(): void {
		this.endSession(null);
	}

	private async run(action: () => Promise<boolean>): Promise<boolean> {
		this.busy.set(true);
		this.error.set(null);
		const slowTimer = setTimeout(() => this.serverStarting.set(true), SLOW_SERVER_AFTER_MS);
		try {
			return await action();
		} catch (error) {
			if (error instanceof ApiError) {
				this.error.set(error.message);
			} else {
				this.error.set('Der Server ist nicht erreichbar.');
			}
			return false;
		} finally {
			clearTimeout(slowTimer);
			this.serverStarting.set(false);
			this.busy.set(false);
		}
	}

	private acceptSession(token: string, view: RoomView): void {
		this.sessionGeneration++;
		this.token = token;
		this.roomCode = view.code;
		this.inviteCode.set(null);
		this.hasSession.set(true);
		this.view.set(view);
		this.writeToken(view.code, token);
		this.updateUrl(view.code);
		this.startPolling();
	}

	private endSession(message: string | null): void {
		this.sessionGeneration++;
		this.stopPolling();
		if (this.roomCode) {
			this.removeToken(this.roomCode);
		}
		this.roomCode = null;
		this.token = null;
		this.inviteCode.set(null);
		this.view.set(null);
		this.hasSession.set(false);
		this.error.set(message);
		this.connection.set('ok');
		this.updateUrl(null);
	}

	private startPolling(): void {
		this.stopPolling();
		this.pollHandle = setInterval(() => void this.poll(), POLL_INTERVAL_MS);
		void this.poll();
	}

	private stopPolling(): void {
		if (this.pollHandle !== null) {
			clearInterval(this.pollHandle);
			this.pollHandle = null;
		}
	}

	private async poll(): Promise<void> {
		if (!this.roomCode || !this.token || this.pollInFlight) {
			return;
		}
		this.pollInFlight = true;
		const generation = this.sessionGeneration;
		const roomCode = this.roomCode;
		const slowTimer = setTimeout(() => this.serverStarting.set(true), SLOW_SERVER_AFTER_MS);

		try {
			const response = await apiRequest<{ view: RoomView }>(
				`/api/rooms/${roomCode}/state`,
				{ token: this.token }
			);
			if (generation !== this.sessionGeneration) {
				return;
			}
			this.view.set(response.view);
			this.connection.set('ok');
			this.error.set(null);
			this.failingSince = null;
		} catch (error) {
			if (generation !== this.sessionGeneration) {
				return;
			}
			if (error instanceof ApiError) {
				if (error.code === 'room_not_found' || error.code === 'invalid_token') {
					this.endSession(error.message);
					return;
				}
			}
			this.failingSince ??= Date.now();
			this.connection.set(
				Date.now() - this.failingSince >= UNREACHABLE_AFTER_MS ? 'unreachable' : 'lost'
			);
		} finally {
			clearTimeout(slowTimer);
			this.serverStarting.set(false);
			this.pollInFlight = false;
		}
	}

	private updateUrl(code: string | null): void {
		if (!globalThis.history || !globalThis.location) {
			return;
		}
		const url = new URL(globalThis.location.href);
		if (code) {
			url.searchParams.set('room', code);
		} else {
			url.searchParams.delete('room');
		}
		globalThis.history.replaceState(null, '', url.toString());
	}

	private tokenKey(code: string): string {
		return `tres.room.${code}.token`;
	}

	private readToken(code: string): string | null {
		try {
			return globalThis.sessionStorage.getItem(this.tokenKey(code));
		} catch {
			return null;
		}
	}

	private writeToken(code: string, token: string): void {
		try {
			globalThis.sessionStorage.setItem(this.tokenKey(code), token);
		} catch {
			// ohne sessionStorage kein Reload-Wiedereinstieg
		}
	}

	private removeToken(code: string): void {
		try {
			globalThis.sessionStorage.removeItem(this.tokenKey(code));
		} catch {
			// ignorieren
		}
	}
}
