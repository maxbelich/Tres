import { describe, it, expect } from 'vitest';
import { beats, bot, deal, Game, legal, move, onTable, view } from '../shared/game/durak';
import { DurakRooms } from './durak';

function state(hands: number[][], deck: number[] = []): Game {
	const names = hands.map((_, i) => 'P' + i);
	return {
		...deal(names),
		attacker: 0,
		turn: 0,
		defender: 1,
		limit: Math.min(5, hands[1].length),
		trump: 3,
		deck,
		hands
	};
}
const play = (g: Game, card: number) => move(g, g.turn, { type: 'play', card });
const pass = (g: Game) => move(g, g.turn, { type: 'pass' });

describe('Durak', () => {
	it('starts on the lowest held trump with six cards each and keeps the open trump at the bottom', () => {
		const g = deal(['A', 'B', 'C']);
		expect(g.deck).toHaveLength(18);
		expect(g.indicator).toBe(g.deck[0]);
		expect(g.hands[g.attacker]).toContain(
			Math.min(...g.hands.flat().filter((c) => Math.floor(c / 9) === g.trump))
		);
		expect(g.hands.map((h) => h.length)).toEqual([6, 6, 6]);
		expect(g.limit).toBe(5);
	});
	it('uses the last dealt card when six people play', () => {
		const g = deal(['A', 'B', 'C', 'D', 'E', 'F'], 6);
		expect(g.deck).toHaveLength(0);
		expect(g.indicator).toBe(g.hands[5][5]);
		expect(g.limit).toBe(6);
	});
	it('requires a higher card of the same suit or trump', () => {
		expect(beats(1, 0, 3)).toBe(true);
		expect(beats(0, 1, 3)).toBe(false);
		expect(beats(17, 0, 3)).toBe(false);
		expect(beats(27, 8, 3)).toBe(true);
		expect(beats(8, 27, 3)).toBe(false);
		expect(beats(28, 27, 3)).toBe(true);
	});
	it('allows matching attack and cover ranks and optional pickup with further throw-ins', () => {
		const g = state([
			[0, 9, 10, 5],
			[1, 2, 3, 4],
			[19, 20]
		]);
		expect(pass(g)).toBe(false);
		expect(play(g, 0)).toBe(true);
		expect(play(g, 1)).toBe(true);
		expect(legal(view(g, 0))).toEqual([9, 10]);
		expect(play(g, 5)).toBe(false);
		play(g, 10);
		expect(move(g, 1, { type: 'take' })).toBe(true);
		expect(g.taking).toBe(true);
		pass(g);
		expect(g.turn).toBe(2);
		play(g, 19);
		play(g, 9);
		expect(g.hands[1]).toEqual([2, 3, 4, 0, 1, 10, 19, 9]);
		expect(g.turn).toBe(2);
		expect(g.lastTaker).toBe(1);
	});
	it('draws attacker first, other attackers next and defender last', () => {
		const g = state(
			[
				[0, 3, 4, 5, 6, 7],
				[1, 8, 9, 10, 11, 12],
				[13, 14, 15, 16, 17]
			],
			[32, 33, 34]
		);
		play(g, 0);
		play(g, 1);
		pass(g);
		pass(g);
		expect(g.hands[0].at(-1)).toBe(34);
		expect(g.hands[2].at(-1)).toBe(33);
		expect(g.hands[1].at(-1)).toBe(32);
		expect(g.discarded).toBe(2);
		expect(g.turn).toBe(1);
		expect(g.limit).toBe(6);
	});
	it('limits attacks to the starting hand, skips empty seats and allows a draw', () => {
		const g = state([[0, 9], [1], [17]]);
		play(g, 0);
		play(g, 1);
		expect(g.turn).toBe(2);
		expect(g.defender).toBe(0);
		const tie = state([[0], [1]]);
		play(tie, 0);
		play(tie, 1);
		expect(tie.phase).toBe('over');
		expect(tie.loser).toBeNull();
	});
	it('identifies the final holder, rejects further moves and starts the rematch after the loser', () => {
		const g = state([[0], [9]]);
		play(g, 0);
		move(g, 1, { type: 'take' });
		expect(g.loser).toBe(1);
		expect(pass(g)).toBe(false);
		expect(deal(g.names, 5, g).attacker).toBe(0);
	});
	it('protects private cards and rejects invalid seats, duplicate requests and forged cards', () => {
		const rooms = new DurakRooms();
		const a = rooms.request({ op: 'create', name: 'A' }, '');
		if (!('view' in a)) throw Error();
		const code = a.view.code;
		const b = rooms.request({ op: 'join', name: 'B', code }, '');
		if (!('view' in b)) throw Error();
		const start = rooms.request({ op: 'start', code, version: 2 }, a.token!);
		if (!('view' in start)) throw Error();
		const board = start.view.board!;
		expect(board).not.toHaveProperty('hands');
		expect(board).not.toHaveProperty('deck');
		const tokens = [a.token!, b.token!];
		const player = rooms.request({ op: 'state', code }, tokens[board.turn]);
		if (!('view' in player)) throw Error();
		const request = {
			op: 'move',
			version: 3,
			code,
			move: { type: 'play', card: player.view.board!.hand[0] }
		};
		expect(() => rooms.request(request, tokens[1 - board.turn])).toThrow();
		expect(() =>
			rooms.request({ ...request, move: { type: 'play', card: 99 } }, tokens[board.turn])
		).toThrow();
		rooms.request(request, tokens[board.turn]);
		expect(() => rooms.request(request, tokens[board.turn])).toThrow();
	});
	it('keeps all 36 cards accounted for through complete bot games', () => {
		for (let n = 2; n <= 6; n++) {
			const g = deal(Array.from({ length: n }, (_, i) => 'P' + i));
			for (let i = 0; i < 1000 && g.phase === 'play'; i++) {
				expect(move(g, g.turn, bot(view(g, g.turn)))).toBe(true);
				const cards = [...g.hands.flat(), ...g.deck, ...onTable(g.pairs)];
				expect(new Set(cards).size).toBe(cards.length);
				expect(cards.length + g.discarded).toBe(36);
			}
			expect(g.phase).toBe('over');
		}
	});
});
