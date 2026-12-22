// One id per card. Each suit is a contiguous block from six to ace.
export const suits = ['♣', '♦', '♠', '♥'];
export const suitNames = ['Kreuz', 'Karo', 'Pik', 'Herz'];
export const ranks = ['6', '7', '8', '9', '10', 'B', 'D', 'K', 'A'];
export const rank = (c: number) => c % 9;
export const suit = (c: number) => Math.floor(c / 9);
export const label = (c: number) => ranks[rank(c)] + suits[suit(c)];
export type Action = { type: 'play'; card: number } | { type: 'take' | 'pass' };
export interface Pair {
	attack: number;
	cover?: number;
}
interface PublicGame {
	names: string[];
	match: number;
	firstLimit: number;
	bout: number;
	limit: number;
	attacker: number;
	defender: number;
	turn: number;
	trump: number;
	indicator: number;
	pairs: Pair[];
	taking: boolean;
	phase: 'play' | 'over';
	loser: number | null;
	discarded: number;
	message: string;
	last: Pair[];
	lastTaker: number | null;
}
export interface Game extends PublicGame {
	hands: number[][];
	deck: number[];
}
export interface Board extends PublicGame {
	me: number;
	hand: number[];
	counts: number[];
	stock: number;
}
export interface RoomView {
	me: number;
	code: string;
	names: string[];
	version: number;
	board?: Board;
}
export const onTable = (pairs: Pair[]) =>
	pairs.flatMap((p) => (p.cover === undefined ? [p.attack] : [p.attack, p.cover]));
export function view(game: Game, me: number): Board {
	const { hands, deck, ...shared } = game;
	return { ...shared, me, hand: hands[me], counts: hands.map((h) => h.length), stock: deck.length };
}
export function deal(names: string[], firstLimit = 5, previous?: Game): Game {
	const count = names.length;
	if (count < 2 || count > 6) throw Error('2–6 Personen erforderlich.');
	const dealer = previous?.loser ?? count - 1;
	const hands: number[][] = Array.from({ length: count }, () => []);
	const deck = Array.from({ length: 36 }, (_, c) => c);
	for (let i = 35; i > 0; i--) {
		const j = Math.floor(Math.random() * (i + 1));
		[deck[i], deck[j]] = [deck[j], deck[i]];
	}
	for (let i = 1; i <= count * 6; i++) hands[(dealer + i) % count].push(deck.pop()!);
	// With all 36 cards dealt, the dealer's last card determines trumps.
	const indicator = deck.length ? deck.pop()! : hands[dealer][5];
	if (count < 6) deck.unshift(indicator);
	const trump = suit(indicator);
	const lowest = Math.min(...hands.flat().filter((c) => suit(c) === trump));
	if (!previous && !Number.isFinite(lowest)) return deal(names, firstLimit);
	const attacker = previous ? (dealer + 1) % count : hands.findIndex((h) => h.includes(lowest));
	const limit = firstLimit === 6 ? 6 : 5;
	return {
		names,
		match: (previous?.match ?? 0) + 1,
		hands,
		deck,
		firstLimit: limit,
		limit,
		bout: 1,
		attacker,
		defender: (attacker + 1) % count,
		turn: attacker,
		trump,
		indicator,
		pairs: [],
		taking: false,
		phase: 'play',
		loser: null,
		discarded: 0,
		last: [],
		lastTaker: null,
		message: previous
			? names[attacker] + ' eröffnet.'
			: names[attacker] +
				' beginnt mit dem niedrigsten Trumpf auf der Hand (' +
				label(lowest) +
				').'
	};
}
export function beats(c: number, attack: number, trump: number) {
	return suit(c) === suit(attack) ? rank(c) > rank(attack) : suit(c) === trump;
}
export function legal(b: Board) {
	if (b.phase === 'over' || b.me !== b.turn) return [];
	if (b.turn === b.defender) return b.hand.filter((c) => beats(c, b.pairs.at(-1)!.attack, b.trump));
	if (!b.pairs.length) return b.hand;
	const values = onTable(b.pairs).map(rank);
	return b.hand.filter((c) => values.includes(rank(c)));
}
function clockwise(g: Game, first: number) {
	return g.names.map((_, i) => (first + i) % g.names.length);
}
function attackers(g: Game) {
	return clockwise(g, g.attacker).filter((i) => i !== g.defender);
}
function settle(g: Game) {
	const cards = onTable(g.pairs);
	const d = g.defender;
	if (g.taking) g.hands[d].push(...cards);
	else g.discarded += cards.length;
	g.last = g.pairs;
	g.lastTaker = g.taking ? d : null;
	g.message =
		g.names[d] + (g.taking ? ' nimmt ' + cards.length + ' Karten auf.' : ' hat abgewehrt. Бито!');
	g.pairs = [];
	for (const i of [...attackers(g), d]) {
		while (g.deck.length && g.hands[i].length < 6) g.hands[i].push(g.deck.pop()!);
	}
	const active = clockwise(g, g.taking ? d + 1 : d).filter((i) => g.hands[i].length > 0);
	g.taking = false;
	if (active.length < 2) {
		g.phase = 'over';
		g.loser = active[0] ?? null;
		return;
	}
	g.bout++;
	g.turn = g.attacker = active[0];
	g.defender = active[1];
	g.limit = Math.min(6, g.hands[g.defender].length);
}

// The principal attacker has first refusal after each covered card.
// A new throw-in opens another opportunity for everyone, even after a pass.
function offer(g: Game, after?: number) {
	const order = attackers(g);
	const from = after === undefined ? 0 : order.indexOf(after) + 1;
	const next = order.slice(from).find((i) => g.hands[i].length);
	if (next === undefined || g.pairs.length >= g.limit) settle(g);
	else g.turn = next;
}
export function move(g: Game, me: number, action: Action) {
	if (!action || g.phase !== 'play' || g.turn !== me) return false;
	const defending = me === g.defender;
	if (action.type === 'take' && defending) {
		g.taking = true;
		g.message = g.names[me] + ' nimmt auf. Nachlegen ist noch möglich.';
		offer(g);
		return true;
	}
	if (action.type === 'pass' && !defending && g.pairs.length) {
		g.message = g.names[me] + ' passt.';
		offer(g, me);
		return true;
	}
	if (action.type !== 'play' || !legal(view(g, me)).includes(action.card)) return false;
	const c = action.card;
	g.hands[me].splice(g.hands[me].indexOf(c), 1);
	if (defending) {
		g.pairs.at(-1)!.cover = c;
		g.message = g.names[me] + ' deckt mit ' + label(c) + '.';
		offer(g);
	} else {
		g.pairs.push({ attack: c });
		g.message =
			g.names[me] + (g.pairs.length === 1 ? ' greift an mit ' : ' legt nach mit ') + label(c) + '.';
		if (g.taking) offer(g);
		else g.turn = g.defender;
	}
	return true;
}
export function bot(b: Board): Action {
	const value = (c: number) => rank(c) + (suit(c) === b.trump ? 12 : 0);
	const cards = legal(b).sort((a, c) => value(a) - value(c));
	const c = cards[0];
	if (b.turn === b.defender) {
		if (c === undefined) return { type: 'take' };
		if (
			b.stock > 6 &&
			suit(c) === b.trump &&
			suit(b.pairs.at(-1)!.attack) !== b.trump &&
			b.pairs.length === 1 &&
			b.hand.length < 8 &&
			rank(c) >= 6
		)
			return { type: 'take' };
	} else if (c === undefined || (b.pairs.length && b.stock > 0 && suit(c) === b.trump))
		return { type: 'pass' };
	return { type: 'play', card: c };
}
