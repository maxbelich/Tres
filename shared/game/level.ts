// Each physical card has one stable id. Two copies of each suit, then stars and pauses.
export const symbols = ['◆', '●', '▲', '✦'];
export const rank = (id: number) => (id % 13) + 1;
export const suit = (id: number) => Math.floor(id / 13) % 4;
export const wild = (id: number) => id >= 104 && id < 112;
export const pause = (id: number) => id >= 112;
export const cost = (id: number) => (pause(id) ? 15 : wild(id) ? 25 : rank(id));

type Kind = 'Satz' | 'Folge' | 'Farbe';
type Goal = [Kind, number];
export const goals: Goal[][] = [
	[
		['Satz', 2],
		['Folge', 3]
	],
	[['Farbe', 5]],
	[
		['Satz', 3],
		['Satz', 2]
	],
	[
		['Folge', 4],
		['Folge', 3]
	],
	[
		['Farbe', 4],
		['Satz', 3]
	],
	[
		['Satz', 4],
		['Folge', 3]
	],
	[['Folge', 8]],
	[
		['Farbe', 5],
		['Satz', 3]
	],
	[
		['Satz', 4],
		['Satz', 4]
	],
	[
		['Folge', 5],
		['Farbe', 4]
	]
];
export const label = (level: number) =>
	goals[level - 1].map(([kind, n]) => n + 'er-' + kind).join(' + ');

export interface Group {
	kind: Kind;
	value: number;
	cards: number[];
}
interface Seat {
	name: string;
	level: number;
	points: number;
	groups: Group[];
}
export interface Game {
	players: Seat[];
	hands: number[][];
	deck: number[];
	pile: number[];
	turn: number;
	round: number;
	drawn: boolean;
	drawNumber: number;
	source?: 'take' | 'draw';
	phase: 'play' | 'round' | 'over';
	message: string;
}
export type Move =
	| { type: 'draw' | 'take' | 'next' }
	| { type: 'lay'; cards: number[] }
	| { type: 'add'; card: number; group: number }
	| { type: 'drop'; card: number };

function shuffle(cards: number[]) {
	for (let i = cards.length - 1; i > 0; i--) {
		const j = Math.floor(Math.random() * (i + 1));
		[cards[i], cards[j]] = [cards[j], cards[i]];
	}
	return cards;
}

export function deal(names: string[], previous?: Game): Game {
	const round = (previous?.round ?? 0) + 1;
	const deck = shuffle(Array.from({ length: 116 }, (_, i) => i));
	const hands = names.map(() => deck.splice(0, 10));
	const players = names.map((name, i) => {
		const p = previous?.players[i];
		return {
			name,
			level: p ? p.level + Number(!!p.groups.length) : 1,
			points: p?.points ?? 0,
			groups: []
		};
	});
	return {
		players,
		hands,
		deck,
		pile: deck.splice(
			deck.findIndex((c) => c < 104),
			1
		),
		turn: (round - 1) % names.length,
		round,
		drawn: false,
		drawNumber: 0,
		phase: 'play',
		message: 'Die Karten sind verteilt.'
	};
}

function match(kind: Kind, cards: number[]): Group | null {
	const real = cards.filter((c) => c < 104);
	if (!real.length) return null;
	if (kind !== 'Folge') {
		const key = kind === 'Satz' ? rank : suit;
		const value = key(real[0]);
		return real.every((c) => key(c) === value) ? { kind, value, cards } : null;
	}
	const numbers = new Map(real.map((c) => [rank(c), c]));
	const value = Math.max(1, Math.max(...numbers.keys()) - cards.length + 1);
	if (numbers.size !== real.length || Math.min(...numbers.keys()) < value) return null;
	const stars = cards.filter(wild);
	return { kind, value, cards: cards.map((_, i) => numbers.get(value + i) ?? stars.pop()!) };
}

function* combinations(cards: number[], n: number, start = 0): Generator<number[]> {
	if (!n) {
		yield [];
		return;
	}
	for (let i = start; i <= cards.length - n; i++) {
		for (const rest of combinations(cards, n - 1, i + 1)) yield [cards[i], ...rest];
	}
}

export function solve(hand: number[], tasks: Goal[]): Group[] | null {
	if (!tasks.length) return [];
	const [[kind, n], ...rest] = tasks;
	const cards = hand.filter((c) => !pause(c)).sort((a, b) => a - b);
	for (const choice of combinations(cards, n)) {
		const group = match(kind, choice);
		if (!group) continue;
		const tail = solve(
			cards.filter((c) => !choice.includes(c)),
			rest
		);
		if (tail) return [group, ...tail];
	}
	return null;
}

export function extend(g: Group, c: number): Group | null {
	if (pause(c)) return null;
	const any = wild(c);
	if (g.kind === 'Folge') {
		if (g.value + g.cards.length <= 13 && (any || rank(c) === g.value + g.cards.length))
			return { ...g, cards: [...g.cards, c] };
		if (g.value > 1 && (any || rank(c) === g.value - 1))
			return { ...g, value: g.value - 1, cards: [c, ...g.cards] };
		return null;
	}
	return any || (g.kind === 'Satz' ? rank(c) : suit(c)) === g.value
		? { ...g, cards: [...g.cards, c] }
		: null;
}

export function view(game: Game, me: number) {
	const { hands, deck, pile, ...publicState } = game;
	return {
		...publicState,
		me,
		hand: hands[me],
		counts: hands.map((h) => h.length),
		top: pile.at(-1)!,
		remaining: deck.length
	};
}
export type Board = ReturnType<typeof view>;

export function winners(players: Seat[]): string[] {
	const finalists = players.filter((p) => p.level === 10 && p.groups.length);
	const best = Math.min(...finalists.map((p) => p.points));
	return finalists.filter((p) => p.points === best).map((p) => p.name);
}

function finish(game: Game) {
	game.players.forEach((p, i) => (p.points += game.hands[i].reduce((sum, c) => sum + cost(c), 0)));
	const names = winners(game.players);
	game.phase = names.length ? 'over' : 'round';
	if (names.length) game.message = 'Sieg für ' + names.join(' & ') + '!';
}

// Mutate only after validating the entire action, including untrusted network input.
export function move(game: Game, me: number, m: Move): boolean {
	if (game.phase !== 'play' || me !== game.turn || !m) return false;
	const p = game.players[me],
		hand = game.hands[me];
	if (!game.drawn) {
		if (m.type === 'take') {
			if (pause(game.pile.at(-1)!)) return false;
			hand.push(game.pile.pop()!);
		} else if (m.type === 'draw') {
			if (!game.deck.length) game.deck = shuffle(game.pile.splice(0, game.pile.length - 1));
			if (!game.deck.length) return false;
			hand.push(game.deck.pop()!);
		} else return false;
		game.drawn = true;
		game.drawNumber++;
		game.source = m.type;
		game.message = p.name + ' hat gezogen.';
		return true;
	}
	if (m.type === 'lay') {
		const tasks = goals[p.level - 1];
		if (
			p.groups.length ||
			!Array.isArray(m.cards) ||
			m.cards.length !== tasks.reduce((s, t) => s + t[1], 0) ||
			new Set(m.cards).size !== m.cards.length ||
			!m.cards.every((c) => hand.includes(c))
		)
			return false;
		const groups = solve(m.cards, tasks);
		if (!groups) return false;
		p.groups = groups;
		game.hands[me] = hand.filter((c) => !m.cards.includes(c));
		game.message = p.name + ' hat Level ' + p.level + ' geschafft.';
	} else if (m.type === 'add') {
		if (!p.groups.length || !hand.includes(m.card) || !Number.isInteger(m.group)) return false;
		const group = game.players.flatMap((s) => s.groups)[m.group];
		const added = group && extend(group, m.card);
		if (!added) return false;
		Object.assign(group, added);
		hand.splice(hand.indexOf(m.card), 1);
		game.message = p.name + ' hat angelegt.';
	} else if (m.type === 'drop' && hand.includes(m.card)) {
		const next = (me + 1) % game.players.length;
		game.pile.push(m.card);
		hand.splice(hand.indexOf(m.card), 1);
		game.drawn = false;
		game.message = p.name + ' hat abgeworfen.';
		game.turn = next;
		if (pause(m.card)) {
			game.message = game.players[next].name + ' setzt aus.';
			game.turn = (next + 1) % game.players.length;
		}
	} else return false;
	if (!game.hands[me].length) {
		game.message = p.name + ' hat die Runde gewonnen.';
		finish(game);
	}
	return true;
}

export function botTurn(game: Game) {
	const i = game.turn,
		p = game.players[i],
		tasks = goals[p.level - 1];
	const top = game.pile.at(-1)!;
	const take =
		!pause(top) &&
		(p.groups.length
			? game.players.some((s) => s.groups.some((g) => extend(g, top)))
			: solve([...game.hands[i], top], tasks));
	move(game, i, { type: take ? 'take' : 'draw' });
	if (!p.groups.length) {
		const groups = solve(game.hands[i], tasks);
		if (groups) move(game, i, { type: 'lay', cards: groups.flatMap((g) => g.cards) });
	}
	const hand = game.hands[i];
	if (p.groups.length) {
		while (
			game.phase === 'play' &&
			hand.some((card) => {
				const group = game.players.flatMap((s) => s.groups).findIndex((g) => extend(g, card));
				return group >= 0 && move(game, i, { type: 'add', card, group });
			})
		) {}
	}
	if (game.phase !== 'play') return;
	function keep(c: number) {
		if (wild(c)) return 100;
		if (pause(c)) return -100;
		let score = -cost(c) / 20;
		if (!p.groups.length)
			for (const [kind] of tasks) {
				for (const other of hand) {
					if (other >= 104 || other === c) continue;
					if (kind === 'Satz' && rank(c) === rank(other)) score += 3;
					if (kind === 'Farbe' && suit(c) === suit(other)) score++;
					if (kind === 'Folge' && Math.abs(rank(c) - rank(other)) === 1) score += 2;
				}
			}
		return score;
	}
	move(game, i, { type: 'drop', card: [...hand].sort((a, b) => keep(a) - keep(b))[0] });
}

export interface RoomView {
	code: string;
	names: string[];
	me: number;
	version: number;
	board?: Board;
}
