export const colors = ['Grün', 'Blau', 'Schwarz', 'Weiß', 'Rot', 'Gelb', 'Lila', 'Pink'];
export const finish = 32;
export interface Crew {
	name: string;
	color: number;
}
export interface Race {
	positions: number[];
	turn: number;
	die: number;
	pending: boolean;
	attempts: number;
	winner: number | null;
	message: string;
}
export type Action = { type: 'roll' } | { type: 'move'; id: number };
export type Event = { type: 'roll'; value: number } | { type: 'move'; id: number };
export interface IslandView {
	code: string;
	me: number;
	players: Crew[];
	version: number;
	match: number;
	race?: Race;
	events: Event[];
}

export function start(players: number): Race {
	return {
		positions: Array(players * 3).fill(-1),
		turn: 0,
		die: 0,
		pending: false,
		attempts: 0,
		winner: null,
		message: 'Mit 1 oder 6 geht es los.'
	};
}
export const seat = (id: number) => Math.floor(id / 3);
export const corner = (player: number, total: number) => (total === 2 ? player * 2 : player);
export const current = (square: number) => square % 8 === 4;
export function square(r: Race, id: number, pos = r.positions[id]) {
	if (pos < 0 || pos >= finish) return -1;
	return (corner(seat(id), r.positions.length / 3) * 8 + pos) % finish;
}

export function path(r: Race, id: number) {
	const pos = r.positions[id];
	if (pos === -1) return r.die === 1 || r.die === 6 ? [0] : [];
	let end = pos + r.die;
	if (end > finish) return [];
	if (current(square(r, id, end))) end += 2;
	return Array.from({ length: end - pos }, (_, i) => pos + i + 1);
}

export function moves(r: Race) {
	if (!r.pending || r.winner !== null) return [];
	const result: { id: number; steps: number[]; hit: number }[] = [];
	for (let id = r.turn * 3; id < r.turn * 3 + 3; id++) {
		const steps = path(r, id);
		if (!steps.length) continue;
		const target = square(r, id, steps.at(-1)!);
		const hit = target < 0 ? -1 : r.positions.findIndex((_, i) => square(r, i) === target);
		if (hit < 0 || seat(hit) !== r.turn) result.push({ id, steps, hit });
	}
	return result;
}

function advance(r: Race) {
	r.pending = false;
	r.attempts = 0;
	if (r.die !== 6) r.turn = (r.turn + 1) % (r.positions.length / 3);
}

// Only the server (or a local game) supplies the die. Clients can replay confirmed events.
export function apply(r: Race, event: Event) {
	if (r.winner !== null) return false;
	if (event.type === 'roll') {
		if (r.pending || !Number.isInteger(event.value) || event.value < 1 || event.value > 6)
			return false;
		r.die = event.value;
		r.pending = true;
		r.message = 'Wähle eine leuchtende Figur.';
		if (!moves(r).length) {
			r.pending = false;
			const aboard = r.positions.some((pos, i) => seat(i) === r.turn && pos >= 0 && pos < finish);
			if (!aboard && ++r.attempts < 3)
				r.message = 'Noch ' + (3 - r.attempts) + ' Versuch' + (r.attempts === 1 ? 'e.' : '.');
			else {
				advance(r);
				r.message = 'Kein Zug möglich.';
			}
		}
		return true;
	}
	if (event.type !== 'move') return false;
	const m = moves(r).find((x) => x.id === event.id);
	if (!m) return false;
	const end = m.steps.at(-1)!;
	r.positions[m.id] = end;
	if (m.hit >= 0) r.positions[m.hit] = -1;
	r.message =
		m.hit >= 0
			? 'Treffer! Die andere Figur kehrt heim.'
			: end === finish
				? 'Sicher im Ziel!'
				: m.steps.length > r.die
					? 'Rückenwind! Zwei Felder extra.'
					: end === 0
						? 'Auf ins Rennen!'
						: 'Zug beendet.';
	if (r.positions.every((p, i) => seat(i) !== r.turn || p === finish)) {
		r.winner = r.turn;
		r.pending = false;
		r.message = 'Alle drei Figuren sind am Leuchtturm!';
	} else {
		advance(r);
		if (r.die === 6) r.message += ' Noch ein Wurf!';
	}
	return true;
}

export function play(r: Race, me: number, action: Action): Event | null {
	if (me !== r.turn || !action) return null;
	let event: Event;
	if (action.type === 'roll') event = { type: 'roll', value: 1 + Math.floor(Math.random() * 6) };
	else if (action.type === 'move') event = { type: 'move', id: action.id };
	else return null;
	return apply(r, event) ? event : null;
}
export function bot(r: Race): Action {
	if (!r.pending) return { type: 'roll' };
	const priority = (m: ReturnType<typeof moves>[number]) =>
		(m.steps.at(-1) === finish ? 100 : 0) +
		(m.hit >= 0 ? 60 : 0) +
		(r.positions[m.id] < 0 ? 20 : 0) +
		m.steps.at(-1)!;
	return { type: 'move', id: moves(r).sort((a, b) => priority(b) - priority(a))[0].id };
}
