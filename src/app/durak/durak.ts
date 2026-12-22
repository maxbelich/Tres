import { Component, computed, signal, OnDestroy } from '@angular/core';
import {
	Action,
	Board,
	bot,
	deal,
	Game,
	legal,
	move,
	rank,
	RoomView,
	suit,
	suits,
	suitNames,
	view
} from '../../../shared/game/durak';
import { ApiError, apiRequest } from '../multiplayer/api';
import { Celebration } from '../shared/celebration';
import { cardFlights } from '../shared/card-flights';
import { DurakCard } from './face';

@Component({
	selector: 'app-root',
	imports: [DurakCard, Celebration],
	templateUrl: './durak.html',
	styleUrl: './durak.scss'
})
export class Durak implements OnDestroy {
	readonly room = signal<RoomView | null>(null);
	readonly board = signal<Board | null>(null);
	readonly busy = signal(false);
	readonly error = signal('');
	readonly limit = signal(5);
	readonly bots = signal(2);
	readonly suits = suits;
	readonly suitNames = suitNames;
	readonly suit = suit;
	readonly code = signal(new URLSearchParams(location.search).get('room')?.toUpperCase() ?? '');
	readonly choices = computed(() => (this.board() ? legal(this.board()!) : []));
	readonly hand = computed(() => {
		const b = this.board();
		if (!b) return [];
		const order = (c: number) => (suit(c) === b.trump ? 4 : suit(c)) * 9 + rank(c);
		return [...b.hand].sort((a, b) => order(a) - order(b));
	});
	readonly instruction = computed(() => {
		const b = this.board();
		if (!b || b.phase === 'over') return '';
		if (b.turn !== b.me)
			return (
				b.names[b.turn] +
				(b.turn === b.defender
					? ' verteidigt.'
					: b.pairs.length
						? ' kann nachlegen.'
						: ' greift an.')
			);
		if (b.turn === b.defender)
			return this.choices().length
				? 'Decke den Angriff oder nimm auf.'
				: 'Keine passende Karte. Nimm auf.';
		if (!b.pairs.length) return 'Greife mit einer Karte an.';
		return this.choices().length
			? 'Lege einen passenden Wert nach oder passe.'
			: 'Kein passender Wert. Passe.';
	});
	private game?: Game;
	private token = '';
	private pollTimer = 0;
	private botTimer = 0;
	private polling = false;
	private dead = false;
	constructor() {
		cardFlights();
		if (this.code()) {
			this.token = sessionStorage.getItem('durak.' + this.code()) ?? '';
			if (this.token) this.send('state');
		}
		this.pollTimer = window.setInterval(() => {
			if (!this.busy() && this.token && !this.polling) this.send('state');
		}, 950);
	}
	ngOnDestroy() {
		this.dead = true;
		clearInterval(this.pollTimer);
		clearTimeout(this.botTimer);
	}
	solo() {
		if (this.token) this.reset();
		const names = ['Du', 'Sascha', 'Mila', 'Nikita', 'Vera', 'Anton'].slice(0, this.bots() + 1);
		this.game = deal(names, this.limit(), this.game);
		this.update();
	}
	private update() {
		const g = this.game!;
		this.board.set(view(g, 0));
		this.error.set('');
		if (g.turn !== 0 && g.phase === 'play')
			this.botTimer = window.setTimeout(
				() => {
					if (g !== this.game) return;
					const action = bot(view(g, g.turn));
					if (move(g, g.turn, action)) this.update();
				},
				g.pairs.length ? 850 : 1350
			);
	}
	act(action: Action) {
		if (this.busy()) return;
		if (!this.game) return void this.send('move', '', this.code(), action);
		if (move(this.game, 0, action)) this.update();
	}
	rematch() {
		if (this.room()) this.send('start');
		else this.solo();
	}
	leave() {
		if (
			this.board()?.phase === 'play' &&
			!confirm(this.room() ? 'Partie für alle beenden?' : 'Partie beenden?')
		)
			return;
		if (this.room()) this.send('leave');
		else this.reset();
	}
	async send(op: string, name = '', code = this.code(), action?: Action) {
		const poll = op === 'state' && !!this.room();
		if (poll) this.polling = true;
		else {
			this.busy.set(true);
			this.error.set('');
		}
		const token = this.token;
		try {
			const result = await apiRequest<{ token?: string; view: RoomView }>('/api/durak', {
				method: 'POST',
				token,
				body: {
					op,
					name,
					code: code.trim(),
					limit: this.limit(),
					version: this.room()?.version,
					move: action
				}
			});
			if (this.dead || token !== this.token || (poll && this.busy())) return;
			if (op === 'leave') {
				this.reset();
				return;
			}
			const v = result.view;
			if (result.token) {
				this.token = result.token;
				this.code.set(v.code);
				sessionStorage.setItem('durak.' + v.code, this.token);
				history.replaceState(null, '', '?game=durak&room=' + v.code);
			}
			if (this.error().startsWith('Verbindung')) this.error.set('');
			if (!this.room() || v.version > this.room()!.version) {
				this.room.set(v);
				this.board.set(v.board ?? null);
				this.error.set('');
			}
		} catch (e) {
			if (this.dead || token !== this.token || (poll && this.busy())) return;
			if (e instanceof ApiError && [403, 404].includes(e.status) && this.token) this.reset();
			this.error.set(
				e instanceof ApiError ? e.message : 'Verbindung fehlgeschlagen. Bitte erneut versuchen.'
			);
		} finally {
			if (poll) this.polling = false;
			else this.busy.set(false);
		}
	}
	private reset() {
		clearTimeout(this.botTimer);
		this.game = undefined;
		this.room.set(null);
		this.board.set(null);
		sessionStorage.removeItem('durak.' + this.code());
		this.token = '';
		this.code.set('');
		this.error.set('');
		history.replaceState(null, '', '?game=durak');
	}
}
