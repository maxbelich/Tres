import { Celebration } from '../shared/celebration';
import { cardFlights } from '../shared/card-flights';
import { Component, computed, signal, OnDestroy } from '@angular/core';
import {
	Board,
	Game,
	Move,
	RoomView,
	botTurn,
	winners,
	deal,
	extend,
	goals,
	label,
	move,
	pause,
	rank,
	solve,
	suit,
	view
} from '../../../shared/game/level';
import { ApiError, apiRequest } from '../multiplayer/api';
import { Face } from './face';

@Component({
	selector: 'app-root',
	imports: [Face, Celebration],
	templateUrl: './level.html',
	styleUrl: './level.scss'
})
export class Level implements OnDestroy {
	readonly board = signal<Board | null>(null);
	readonly room = signal<RoomView | null>(null);
	readonly busy = signal(false);
	readonly error = signal('');
	readonly selected = signal<number[]>([]);
	readonly bySuit = signal(false);
	readonly pause = pause;
	readonly label = label;
	readonly tasks = goals.map((_, i) => label(i + 1));
	code = new URLSearchParams(location.search).get('room')?.toUpperCase() ?? '';
	private token = '';
	private game?: Game;
	private timer?: number;
	private polling = false;
	private generation = 0;
	readonly finalists = computed(() => winners(this.board()!.players).join(' & '));
	readonly sorted = computed(() => {
		const key = (c: number) =>
			c >= 104 ? 200 + c : this.bySuit() ? suit(c) * 13 + rank(c) : rank(c) * 4 + suit(c);
		return [...(this.board()?.hand ?? [])].sort((a, b) => key(a) - key(b));
	});
	readonly table = computed(
		() =>
			this.board()?.players.flatMap((p) => p.groups.map((group) => ({ name: p.name, group }))) ?? []
	);
	readonly hint = computed(() => {
		const b = this.board();
		if (!b || b.turn !== b.me || !b.drawn || b.players[b.me].groups.length) return null;
		return solve(b.hand, goals[b.players[b.me].level - 1])?.flatMap((g) => g.cards) ?? null;
	});
	readonly canLay = computed(() => {
		const b = this.board();
		if (!b || !this.hint()) return false;
		const tasks = goals[b.players[b.me].level - 1];
		return (
			this.selected().length === tasks.reduce((s, t) => s + t[1], 0) &&
			!!solve(this.selected(), tasks)
		);
	});
	constructor() {
		cardFlights();
		if (this.code) {
			this.token = sessionStorage.getItem('level.' + this.code) ?? '';
			if (this.token) this.request('resume');
		}
		this.timer = window.setInterval(() => {
			if (this.token && !this.busy() && !this.polling) this.request('state');
		}, 1500);
	}
	ngOnDestroy() {
		clearInterval(this.timer);
	}
	solo(count: number) {
		if (this.token) this.reset();
		this.game = deal(['Du', ...['Mila', 'Leo', 'Sam'].slice(0, count)]);
		this.updateSolo();
	}
	private updateSolo() {
		const g = this.game!;
		this.board.set(view(g, 0));
		this.selected.set([]);
		this.error.set('');
		if (g.turn !== 0 && g.phase === 'play')
			window.setTimeout(() => {
				if (this.game !== g) return;
				botTurn(g);
				this.updateSolo();
			}, 850);
	}
	select(c: number) {
		this.error.set('');
		this.selected.update((ids) =>
			ids.includes(c)
				? ids.filter((id) => id !== c)
				: this.board()!.players[this.board()!.me].groups.length
					? [c]
					: [...ids, c]
		);
	}
	fits(index: number) {
		return this.selected().length === 1 && !!extend(this.table()[index].group, this.selected()[0]);
	}
	act(m: Move) {
		if (!this.game) return void this.request('move', '', m);
		if (m.type === 'next')
			this.game = deal(
				this.game.players.map((p) => p.name),
				this.game
			);
		else if (!move(this.game, 0, m)) return this.error.set('Dieser Zug passt nicht.');
		this.updateSolo();
	}
	leave() {
		if (this.board() && this.board()?.phase !== 'over' && !confirm('Partie für alle beenden?'))
			return;
		if (this.room()) this.request('leave');
		else location.assign('?game=level10');
	}
	async request(op: string, name = '', action?: Move, code = this.code) {
		const poll = op === 'state';
		if (op === 'resume') op = 'state';
		if (poll) this.polling = true;
		else {
			this.busy.set(true);
			this.error.set('');
		}
		const generation = this.generation;
		try {
			const result = await apiRequest<{ token?: string; view: RoomView }>('/api/level10', {
				method: 'POST',
				token: this.token,
				body: { op, name, code: code.trim(), version: this.room()?.version, move: action }
			});
			if (generation !== this.generation) return;
			if (op === 'leave') {
				this.reset();
				return;
			}
			const r = result.view;
			if (result.token) {
				this.token = result.token;
				this.code = r.code;
				sessionStorage.setItem('level.' + this.code, this.token);
				history.replaceState(null, '', '?game=level10&room=' + this.code);
			}
			if (!this.room() || r.version > this.room()!.version) {
				this.room.set(r);
				this.board.set(r.board ?? null);
				this.selected.set([]);
				this.error.set('');
			} else if (this.error().startsWith('Verbindung')) this.error.set('');
		} catch (e) {
			if (generation !== this.generation) return;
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
		this.generation++;
		sessionStorage.removeItem('level.' + this.code);
		history.replaceState(null, '', '?game=level10');
		this.token = this.code = '';
		this.room.set(null);
		this.board.set(null);
		this.selected.set([]);
	}
}
