export const colors = ['Grün', 'Blau', 'Schwarz', 'Weiß', 'Rot', 'Gelb', 'Lila', 'Pink'];
export const finish = 40;
export interface Crew {
	name: string;
	color: number;
}
export interface Race {
	positions: number[];
	turn: number;
	die: number;
	pending: boolean;
	failedRolls: number;
	opening: number[];
	rolls: number[];
	lastRoller: number | null;
	penalty: number | null;
	order: number[];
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
		positions: Array(players * 4).fill(-1),
		turn: 0,
		die: 0,
		pending: false,
		failedRolls: 0,
		opening: Array.from({ length: players }, (_, i) => i),
		rolls: Array(players).fill(0),
		lastRoller: null,
		penalty: null,
		order: [],
		winner: null,
		message: 'Der höchste Wurf beginnt.'
	};
}
export const seat = (id: number) => Math.floor(id / 4);
export const corner = (player: number, total: number) => (total === 2 ? player * 2 : player);

export function square(r: Race, id: number, pos = r.positions[id]) {
	if (pos < 0 || pos >= finish) return -1;
	return (corner(seat(id), r.positions.length / 4) * 10 + pos) % finish;
}

// A gap further up the goal lane means a pawn can still move on a suitable roll.
export function rollLimit(r: Race) {
	const own = r.positions.slice(4 * r.turn, 4 * r.turn + 4);
	if (r.opening.length || !own.includes(-1)) return 1;
	return own.some(
		(pos) => pos >= 0 && (pos < finish || (pos < finish + 3 && !own.includes(pos + 1)))
	)
		? 1
		: 3;
}

// Positions 0–39 are relative to the crew's start. Only these are shared.
// 40–43 are private berths. A pawn may pass occupied berths, but never share one.
export function moves(r: Race) {
	if (!r.pending || r.opening.length || r.winner !== null) return [];
	const result: { id: number; steps: number[]; hit: number }[] = [];
	const first = r.turn * 4;
	const own = r.positions.slice(first, first + 4);
	for (let id = first; id < first + 4; id++) {
		const pos = r.positions[id];
		if (pos < 0 && r.die !== 6) continue;
		const end = pos < 0 ? 0 : pos + r.die;
		if (end > finish + 3 || own.includes(end)) continue;
		const occupant = (pos: number) => {
			const target = square(r, id, pos);
			return target < 0 ? -1 : r.positions.findIndex((_, i) => i !== id && square(r, i) === target);
		};
		let hit = occupant(end);
		const steps = Array.from({ length: end - pos }, (_, i) => pos + i + 1);
		// Position zero is always the occupant's own protected start. Passing it is allowed.
		if (hit >= 0 && r.positions[hit] === 0) {
			steps.push(end - 1);
			hit = occupant(end - 1);
			if (hit >= 0 && seat(hit) === r.turn) continue;
		}
		result.push({ id, steps, hit });
	}
	return result;
}

function advance(r: Race) {
	r.failedRolls = 0;
	r.pending = false;
	if (r.die === 6 && !r.order.includes(r.turn)) {
		r.message += ' Noch ein Wurf!';
		return;
	}
	do {
		r.turn = (r.turn + 1) % r.rolls.length;
	} while (r.order.includes(r.turn));
}

function openingRoll(r: Race) {
	r.rolls[r.turn] = r.die;
	const next = r.opening.find((i) => !r.rolls[i]);
	if (next !== undefined) {
		r.turn = next;
		return;
	}
	const high = Math.max(...r.opening.map((i) => r.rolls[i]));
	const leaders = r.opening.filter((i) => r.rolls[i] === high);
	r.turn = leaders[0];
	if (leaders.length === 1) {
		r.opening = [];
		r.message = 'Start ausgewürfelt! Jetzt beginnt das Rennen.';
	} else {
		r.opening = leaders;
		for (const i of leaders) r.rolls[i] = 0;
		r.message = 'Gleichstand! Die Führenden würfeln erneut.';
	}
}

// Only the server (or a local game) supplies the die. Clients replay confirmed events.
export function apply(r: Race, event: Event) {
	if (r.winner !== null) return false;
	if (event.type === 'roll') {
		if (r.pending || !Number.isInteger(event.value) || event.value < 1 || event.value > 6)
			return false;
		r.penalty = null;
		r.die = event.value;
		r.lastRoller = r.turn;
		if (r.opening.length) {
			openingRoll(r);
			return true;
		}
		r.pending = true;
		const choices = moves(r);
		if (!choices.length) {
			r.pending = false;
			if (++r.failedRolls < rollLimit(r)) {
				r.message = 'Keine Sechs. Würfle noch einmal.';
			} else {
				r.message = r.failedRolls === 3 ? 'Drei Versuche ohne Sechs.' : 'Kein Zug möglich.';
				advance(r);
			}
		} else if (choices.every((m) => r.positions[m.id] < 0))
			r.message = 'Bring eine Figur an den Start.';
		else if (choices.some((m) => r.positions[m.id] < 0))
			r.message = 'Ziehe sechs Felder oder hole eine Figur heraus.';
		else r.message = 'Wähle eine leuchtende Figur.';
		return true;
	}
	if (event.type !== 'move') return false;
	const choices = moves(r);
	const m = choices.find((x) => x.id === event.id);
	if (!m) return false;
	// Compare progress before moving. Only a legal capture can trigger a penalty.
	const missed =
		m.hit >= 0
			? undefined
			: choices.filter((c) => c.hit >= 0).sort((a, b) => r.positions[b.id] - r.positions[a.id])[0];
	r.penalty = missed?.id ?? null;
	if (missed) r.positions[missed.id] = -1;
	const end = m.steps.at(-1)!;
	r.positions[m.id] = end;
	if (m.hit >= 0) r.positions[m.hit] = -1;
	r.message =
		m.hit >= 0
			? 'Treffer! Die andere Figur kehrt heim.'
			: end >= finish
				? 'Sicher im Ziel!'
				: end === 0
					? 'Auf ins Rennen!'
					: 'Zug beendet.';
	if (m.steps.length > r.die)
		r.message = 'Schutzzone! Ein Feld zurück.' + (m.hit >= 0 ? ' Treffer auf dem Rückfeld!' : '');
	if (missed)
		r.message = 'Schlag verpasst! Figur ' + ((missed.id % 4) + 1) + ' muss zurück ins Haus.';
	if (r.positions.every((p, i) => seat(i) !== r.turn || p >= finish)) {
		r.order.push(r.turn);
		r.message = 'Platz ' + r.order.length + ' ist vergeben.';
		if (r.order.length === r.rolls.length - 1) {
			r.order.push(r.rolls.findIndex((_, i) => !r.order.includes(i)));
			r.winner = r.order[0];
			r.pending = false;
			return true;
		}
	}
	advance(r);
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
		(m.steps.at(-1)! >= finish ? 100 : 0) +
		(m.hit >= 0 ? 200 : 0) +
		(r.positions[m.id] < 0 ? 20 : 0) +
		m.steps.at(-1)!;
	return { type: 'move', id: moves(r).sort((a, b) => priority(b) - priority(a))[0].id };
}
