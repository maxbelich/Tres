import { Component, computed, ElementRef, inject, OnDestroy, signal } from '@angular/core';
import {
	Action,
	apply,
	bot,
	colors,
	corner,
	Crew,
	Event,
	finish,
	IslandView,
	moves,
	play,
	Race,
	rollLimit,
	seat,
	square,
	start
} from '../../../shared/game/island';
import { apiRequest, ApiError } from '../multiplayer/api';
import { Celebration } from '../shared/celebration';

const palette = [
	'#16a158',
	'#1584ff',
	'#242335',
	'#fffdf5',
	'#ed342c',
	'#ffca14',
	'#903adb',
	'#ff55af'
];
// Rotate one ten-step arm around the central die to form the shared route.
function point(corner: number, x: number, y: number) {
	for (let i = 0; i < corner; i++) [x, y] = [10 - y, x];
	return { left: 7 + 8.6 * x + '%', top: 7 + 8.6 * y + '%' };
}
const arm = [
	[0, 4],
	[1, 4],
	[2, 4],
	[3, 4],
	[4, 4],
	[4, 3],
	[4, 2],
	[4, 1],
	[4, 0],
	[5, 0]
];
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

@Component({
	selector: 'app-root',
	imports: [Celebration],
	templateUrl: './island.html',
	styleUrl: './island.scss'
})
export class Island implements OnDestroy {
	readonly palette = palette;
	readonly colors = colors;
	readonly finish = finish;
	readonly rollLimit = rollLimit;
	readonly seat = seat;
	readonly track = Array.from({ length: finish }, (_, i) => {
		const side = Math.floor(i / 10),
			n = i % 10;
		const [x, y] = arm[n];
		return { ...point(side, x, y), heading: side * 90 + (n >= 4 && n < 8 ? -90 : 0) };
	});
	readonly outline = this.track.map((p) => parseFloat(p.left) + ',' + parseFloat(p.top)).join(' ');
	readonly faces = ['5', '19', '159', '1379', '13579', '134679'];
	readonly rotations = [
		[0, 0],
		[0, 90],
		[90, 0],
		[-90, 0],
		[0, -90],
		[0, 180]
	];
	readonly mode = signal<'Solo' | 'Lokal' | 'Online'>('Solo');
	readonly choices = ['Solo', 'Lokal', 'Online'] as const;
	readonly count = signal(4);
	readonly chosen = signal([4, 1, 0, 5]);
	readonly players = signal<Crew[]>([]);
	readonly race = signal<Race | null>(null);
	readonly room = signal<IslandView | null>(null);
	readonly busy = signal(false);
	readonly animating = signal(false);
	readonly error = signal('');
	readonly die = signal(1);
	readonly hero = signal('');
	readonly code = new URLSearchParams(location.search).get('room')?.toUpperCase() ?? '';
	private token = '';
	private timer = 0;
	private polling = false;
	private dead = false;
	private host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
	readonly myTurn = computed(() => {
		const r = this.race();
		return (
			r &&
			r.winner === null &&
			!this.animating() &&
			!this.busy() &&
			(this.mode() === 'Lokal' || r.turn === (this.room()?.me ?? 0))
		);
	});
	readonly legal = computed(() => (this.myTurn() ? moves(this.race()!) : []));
	readonly pieces = computed(() => {
		const r = this.race() ?? start(this.crew().length);
		return r.positions.map((pos, id) => ({
			id,
			pos,
			...this.place(r, id, pos),
			active: this.legal().some((m) => m.id === id)
		}));
	});
	readonly crew = computed(() =>
		this.players().length
			? this.players()
			: this.chosen()
					.slice(0, this.count())
					.map((color) => ({ color, name: colors[color] }))
	);
	readonly activeHome = computed(() => {
		const r = this.race();
		if (!r || r.winner !== null) return null;
		return point(corner(r.turn, this.crew().length), 0.71, 0.71);
	});
	readonly starts = computed(() =>
		this.crew().map((p, i) => ({ ...p, index: corner(i, this.crew().length) * 10 }))
	);
	readonly docks = computed(() =>
		this.crew().flatMap((p, i) =>
			[0, 1, 2, 3].map((n) => ({
				...point(corner(i, this.crew().length), 1 + n, 5),
				color: p.color
			}))
		)
	);
	readonly reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
	constructor() {
		if (this.code) {
			this.mode.set('Online');
			this.choose(0, 1);
			this.token = sessionStorage.getItem('insel.' + this.code) ?? '';
			if (this.token) this.send('state');
		}
		this.timer = window.setInterval(() => {
			if (this.token && !this.polling && !this.animating() && !this.busy()) this.send('state');
		}, 850);
	}
	ngOnDestroy() {
		this.dead = true;
		clearInterval(this.timer);
	}
	choose(index: number, color: number) {
		const list = [...this.chosen()];
		const other = list.indexOf(color);
		if (other >= 0) list[other] = list[index];
		list[index] = color;
		this.chosen.set(list);
	}
	home(total: number, id: number) {
		return point(
			corner(seat(id), total),
			0.15 + (id % 2) * 1.12,
			0.15 + (Math.floor(id / 2) % 2) * 1.12
		);
	}
	place(r: Race, id: number, pos: number) {
		const total = r.positions.length / 4;
		if (pos < 0) return this.home(total, id);
		if (pos >= finish) return point(corner(seat(id), total), 1 + pos - finish, 5);
		const { left, top } = this.track[square(r, id, pos)];
		return { left, top };
	}
	score(index: number) {
		return this.race()!.positions.filter((v, i) => seat(i) === index && v >= finish).length;
	}
	name(i: number) {
		return this.crew()[i].name;
	}
	tint(i: number) {
		return palette[this.crew()[i].color];
	}
	launch() {
		this.players.set(
			this.chosen()
				.slice(0, this.count())
				.map((color, i) => ({
					name: this.mode() === 'Lokal' ? colors[color] : ['Du', 'Mila', 'Leo', 'Sam'][i],
					color
				}))
		);
		this.die.set(1);
		this.race.set(start(this.count()));
	}
	async act(action: Action) {
		if (this.animating() || this.busy()) return;
		if (this.room()) return this.send('act', '', undefined, action);
		const r = this.race()!;
		const event = play(structuredClone(r), r.turn, action);
		if (!event) return;
		this.animating.set(true);
		await this.replay(event);
		this.animating.set(false);
		this.follow();
	}
	private async follow() {
		const r = this.race();
		if (this.mode() !== 'Solo' || !r || r.turn === 0 || r.winner !== null) return;
		await sleep(this.reduced() ? 320 : 470);
		if (!this.dead && this.race() === r) this.act(bot(r));
	}
	rotation(value: number, x = 0, y = 0) {
		const [a, b] = this.rotations[value - 1];
		return 'rotateX(' + (x - a) + 'deg) rotateY(' + (y - b) + 'deg)';
	}
	private async animate(selector: string, frames: Keyframe[], duration: number) {
		const el = this.host.querySelector<HTMLElement>(selector);
		if (!el || this.reduced()) return;
		await el.animate(frames, { duration, easing: 'linear' }).finished.catch(() => {});
	}
	private async strike(before: Race, after: Race, id: number) {
		const hammer = this.host.querySelector<HTMLElement>('.hammer')!;
		const point = this.place(before, id, before.positions[id]);
		const flip = parseFloat(point.left) > 50 ? -1 : 1;
		Object.assign(hammer.style, point, {
			visibility: 'visible',
			transform: 'translate(-25%,-89%) scaleX(' + flip + ')'
		});
		const target = '[data-piece="' + id + '"]';
		this.hero.set('Schlag verpasst!');
		try {
			await Promise.all([
				this.animate(
					'.mallet',
					[
						{ transform: 'rotate(60deg) translateY(-30%)', opacity: 0 },
						{ transform: 'rotate(52deg)', opacity: 1, offset: 0.26, easing: 'ease-in' },
						{ transform: 'rotate(0)', offset: 0.49, easing: 'ease-out' },
						{ transform: 'rotate(16deg)', offset: 0.64 },
						{ transform: 'rotate(24deg) translateY(-30%)', opacity: 0 }
					],
					900
				),
				this.animate(
					'.impact',
					[
						{ opacity: 0, transform: 'scale(.1)' },
						{ opacity: 0, transform: 'scale(.1)', offset: 0.47 },
						{ opacity: 1, transform: 'scale(1.45)', offset: 0.54 },
						{ opacity: 0, transform: 'scale(2.2)', offset: 0.8 },
						{ opacity: 0 }
					],
					900
				),
				this.animate(
					target,
					[
						{ offset: 0, opacity: 1 },
						{ offset: 0.48, transform: 'translate(-50%,-68%)', opacity: 1 },
						{ offset: 0.54, transform: 'translate(-50%,-32%) scale(1.4,.28)', opacity: 1 },
						{
							offset: 0.69,
							transform: 'translate(-50%,-58%) rotate(28deg) scale(.88,.9)',
							opacity: 1
						},
						{ offset: 1, transform: 'translate(-50%,0) rotate(90deg) scale(.35)', opacity: 0 }
					],
					900
				)
			]);
		} finally {
			hammer.style.visibility = 'hidden';
		}
		this.race.set(after);
		await this.animate(
			target,
			[
				{ opacity: 0, transform: 'translate(-50%,-140%) scale(.6)' },
				{ opacity: 1, transform: 'translate(-50%,-68%)' }
			],
			320
		);
	}
	private async replay(event: Event) {
		const r = this.race()!;
		const next = structuredClone(r);
		if (!apply(next, event)) return;
		if (event.type === 'roll') {
			this.hero.set('Würfel rollt …');
			const spin = Math.random() < 0.5 ? 1 : -1;
			const value = event.value;
			await Promise.all([
				this.animate(
					'.cube',
					[
						{ transform: this.rotation(this.die()) },
						{ transform: this.rotation(value, 350, 440 * spin), offset: 0.48 },
						{ transform: this.rotation(value, 640, 675 * spin), offset: 0.8 },
						{ transform: this.rotation(value, 720, 720 * spin) }
					],
					870
				),
				this.animate(
					'.toss',
					[
						{ transform: 'translate(-145%,-175%)', easing: 'ease-in' },
						{ transform: 'translate(-75%,0)', offset: 0.37, easing: 'ease-out' },
						{ transform: 'translate(-42%,-55%)', offset: 0.54, easing: 'ease-in' },
						{ transform: 'translate(-20%,0)', offset: 0.71, easing: 'ease-out' },
						{ transform: 'translate(-9%,-13%)', offset: 0.81, easing: 'ease-in' },
						{ transform: 'translate(-4%,0)', offset: 0.91 },
						{ transform: 'none' }
					],
					870
				)
			]);
			this.die.set(value);
		} else {
			const m = moves(r).find((x) => x.id === event.id)!;
			const pawn = '[data-piece="' + m.id + '"]';
			this.hero.set('Figur ' + ((m.id % 4) + 1) + ' zieht …');
			const hops: Keyframe[] = [];
			let pos = r.positions[m.id];
			for (const [i, target] of m.steps.entries()) {
				const a = this.place(r, m.id, pos),
					b = this.place(r, m.id, target);
				const middle = (a: string, b: string) => (parseFloat(a) + parseFloat(b)) / 2 + '%';
				hops.push(
					{ ...a, transform: 'translate(-50%,-68%)', offset: i / m.steps.length, zIndex: 12 },
					{
						left: middle(a.left, b.left),
						top: middle(a.top, b.top),
						transform: 'translate(-50%,-115%) rotate(' + (i % 2 ? 7 : -7) + 'deg) scale(1.09)',
						offset: (i + 0.45) / m.steps.length,
						zIndex: 12
					},
					{
						...b,
						transform: 'translate(-50%,-66%) scale(1.03,.96)',
						offset: (i + 0.88) / m.steps.length,
						zIndex: 12
					}
				);
				pos = target;
			}
			hops.push({
				...this.place(r, m.id, pos),
				transform: 'translate(-50%,-68%)',
				offset: 1,
				zIndex: 12
			});
			const duration = m.steps.length * 196 + 80;
			const moving = this.animate(pawn, hops, duration);
			if (m.hit >= 0 && !this.reduced()) {
				await sleep(duration - 42);
				const target = '[data-piece="' + m.hit + '"]';
				this.hero.set('Treffer gegen ' + this.name(seat(m.hit)) + '!');
				const dir = parseFloat(this.place(r, m.hit, r.positions[m.hit]).left) > 50 ? -1 : 1;
				await Promise.all([
					moving,
					this.animate(
						pawn,
						[{ ...this.place(r, m.id, pos) }, { ...this.place(r, m.id, pos) }],
						550
					),
					this.animate(
						target,
						[
							{ transform: 'translate(-50%,-68%)', opacity: 1 },
							{
								transform: 'translate(' + (dir * 93 - 50) + '%,-98%) rotate(' + dir * 40 + 'deg)',
								opacity: 1,
								offset: 0.34
							},
							{
								transform: 'translate(' + (dir * 126 - 50) + '%,-55%) rotate(' + dir * 94 + 'deg)',
								opacity: 1,
								offset: 0.66
							},
							{
								transform: 'translate(' + (dir * 135 - 50) + '%,-50%) rotate(' + dir * 90 + 'deg)',
								opacity: 0
							}
						],
						550
					)
				]);
				this.race.set(next);
				await this.animate(
					target,
					[
						{ opacity: 0, transform: 'translate(-50%,-112%) scale(.6)' },
						{ opacity: 1, transform: 'translate(-50%,-68%)' }
					],
					300
				);
			} else {
				await moving;
				if (next.penalty !== null && !this.reduced()) {
					const intermediate = structuredClone(r);
					intermediate.positions[m.id] = pos;
					this.race.set(intermediate);
					await this.strike(r, next, next.penalty);
				}
			}
		}
		this.hero.set('');
		this.race.set(next);
	}
	async send(op: string, name = '', code = this.room()?.code ?? this.code, action?: Action) {
		const poll = op === 'state' && !!this.room();
		if (poll) this.polling = true;
		else {
			this.busy.set(true);
			this.error.set('');
		}
		const token = this.token;
		try {
			const result = await apiRequest<{ token?: string; view: IslandView }>('/api/island', {
				method: 'POST',
				token,
				body: {
					op,
					code: code.trim(),
					name,
					color: this.chosen()[0],
					version: this.room()?.version,
					action
				}
			});
			if (this.dead || token !== this.token || (poll && this.busy())) return;
			if (op === 'leave') {
				this.reset();
				return;
			}
			const v = result.view,
				old = this.room();
			if (result.token) {
				this.token = result.token;
				sessionStorage.setItem('insel.' + v.code, this.token);
				history.replaceState(null, '', '?game=island&room=' + v.code);
			}
			if (this.error().startsWith('Verbindung')) this.error.set('');
			if (old && old.version >= v.version) return;
			this.players.set(v.players);
			this.room.set(v);
			this.error.set('');
			if (v.race) {
				const gap = v.version - (old?.version ?? 0);
				if (old?.match === v.match && old.race && gap <= v.events.length) {
					this.animating.set(true);
					for (const event of v.events.slice(-gap)) await this.replay(event);
					this.animating.set(false);
				}
				this.die.set(v.race.die || 1);
				this.race.set(v.race);
			}
		} catch (e) {
			if (this.dead || token !== this.token || (poll && this.busy())) return;
			if (e instanceof ApiError && [403, 404].includes(e.status) && this.token) this.reset();
			this.error.set(
				e instanceof ApiError ? e.message : 'Verbindung unterbrochen. Versuche es erneut.'
			);
		} finally {
			if (poll) this.polling = false;
			else this.busy.set(false);
		}
	}
	leave() {
		if (this.race()?.winner === null && !confirm('Partie für alle beenden?')) return;
		if (this.room()) this.send('leave');
		else this.reset();
	}
	private reset() {
		sessionStorage.removeItem('insel.' + (this.room()?.code ?? this.code));
		this.token = '';
		this.room.set(null);
		this.players.set([]);
		this.race.set(null);
		history.replaceState(null, '', '?game=island');
	}
}
