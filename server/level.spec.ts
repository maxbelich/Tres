import { describe, it, expect } from 'vitest';
import { botTurn, deal, extend, goals, move, solve, view, winners } from '../shared/game/level';
import { LevelRooms } from './level';

describe('Level 10', () => {
	it('deals every physical card exactly once', () => {
		const g = deal(['A', 'B', 'C', 'D', 'E', 'F']);
		expect(new Set([...g.deck, ...g.hands.flat(), ...g.pile]).size).toBe(116);
		expect(g.pile[0]).toBeLessThan(104);
		expect(view(g, 0).counts).toEqual([10, 10, 10, 10, 10, 10]);
	});
	it('finds disjoint groups for every goal', () => {
		const examples = [
			[0, 13, 1, 2, 3],
			[0, 2, 4, 6, 8],
			[0, 13, 26, 1, 14],
			[0, 1, 2, 3, 13, 14, 15],
			[0, 1, 2, 3, 4, 17, 30],
			[0, 13, 26, 39, 1, 2, 3],
			[0, 1, 2, 3, 4, 5, 6, 7],
			[0, 1, 2, 3, 4, 5, 18, 31],
			[0, 13, 26, 39, 1, 14, 27, 40],
			[0, 1, 2, 3, 4, 13, 15, 17, 19]
		];
		goals.forEach((tasks, i) => {
			const hand = examples[i];
			expect(new Set(solve(hand, tasks)?.flatMap((g) => g.cards))).toEqual(new Set(hand));
			expect(solve(hand.slice(1), tasks)).toBeNull();
		});
	});
	it('fixes joker positions and bounds runs', () => {
		const g = solve([10, 12, 104], [['Folge', 3]])![0];
		expect(g.cards).toEqual([10, 104, 12]);
		expect(extend(g, 11)).toBeNull();
		expect(extend(g, 0)).toBeNull();
		expect(extend(g, 9)?.value).toBe(10);
		expect(solve([104, 105], [['Satz', 2]])).toBeNull();
		expect(solve([0, 13, 1], [['Folge', 3]])).toBeNull();
	});
	it('validates turns, ownership and duplicate ids before mutation', () => {
		const g = deal(['A', 'B']);
		g.hands[0] = [0, 1, 2, 3, 4];
		expect(move(g, 1, { type: 'draw' })).toBe(false);
		expect(move(g, 0, { type: 'drop', card: 1 })).toBe(false);
		expect(move(g, 0, { type: 'draw' })).toBe(true);
		expect(move(g, 0, { type: 'draw' })).toBe(false);
		const before = structuredClone(g);
		expect(move(g, 0, { type: 'lay', cards: [0, 0, 1, 2, 3] })).toBe(false);
		expect(move(g, 0, { type: 'drop', card: 500 })).toBe(false);
		expect(g).toEqual(before);
	});
	it('skips the next seat and recycles all but the top card', () => {
		const g = deal(['A', 'B']);
		g.hands[0] = [112, 0];
		g.drawn = true;
		g.deck = [];
		expect(move(g, 0, { type: 'drop', card: 112 })).toBe(true);
		expect(g.turn).toBe(0);
		expect(move(g, 0, { type: 'take' })).toBe(false);
		expect(move(g, 0, { type: 'draw' })).toBe(true);
		expect(g.pile).toEqual([112]);
	});
	it('ends on a hit, scores leftovers and advances only successful players', () => {
		const names = ['A', 'B'];
		const g = deal(names);
		g.hands = [
			[0, 13, 1, 2, 3, 4],
			[12, 104, 112]
		];
		g.drawn = true;
		expect(move(g, 0, { type: 'lay', cards: [0, 13, 1, 2, 3] })).toBe(true);
		expect(move(g, 0, { type: 'add', card: 4, group: 1 })).toBe(true);
		expect(g.phase).toBe('round');
		expect(g.players[1].points).toBe(53);
		expect(deal(names, g).players.map((p) => p.level)).toEqual([2, 1]);
	});
	it('breaks a shared final level by cumulative points', () => {
		const g = deal(['A', 'B']);
		g.players.forEach((p) => {
			p.level = 10;
			p.groups = solve([0, 1, 2, 3, 4, 13, 15, 17, 19], goals[9])!;
		});
		g.players[0].points = 30;
		g.hands = [[10], [12]];
		g.drawn = true;
		move(g, 0, { type: 'drop', card: 10 });
		expect(g.phase).toBe('over');
		expect(g.message).toBe('Sieg für B!');
	});
	it('keeps the round winner separate from all tied overall winners', () => {
		const g = deal(['A', 'B', 'C']);
		g.players.forEach((p) => {
			p.level = 10;
			p.groups = solve([0, 1, 2, 3, 4, 13, 15, 17, 19], goals[9])!;
		});
		g.players[0].points = 30;
		g.hands = [[10], [12], [25]];
		g.drawn = true;
		move(g, 0, { type: 'drop', card: 10 });
		const board = view(g, 1);
		expect(board.counts.indexOf(0)).toBe(0);
		expect(winners(board.players)).toEqual(['B', 'C']);
	});
	it('reports the draw source once per successful draw without disclosing the hand', () => {
		const g = deal(['A', 'B']);
		move(g, 0, { type: 'take' });
		expect(move(g, 0, { type: 'draw' })).toBe(false);
		expect(view(g, 1)).toMatchObject({ source: 'take', drawNumber: 1 });
		move(g, 0, { type: 'drop', card: g.hands[0].at(-1)! });
		move(g, 1, { type: 'draw' });
		expect(view(g, 0)).toMatchObject({ source: 'draw', drawNumber: 2 });
		expect(view(g, 0)).not.toHaveProperty('hands');
	});
	it('bots use a playable discard to finish', () => {
		const g = deal(['A', 'B']);
		g.hands[0] = [0, 13, 1, 2];
		g.pile = [3];
		botTurn(g);
		expect(g.phase).toBe('round');
	});
	it('keeps hands private, rejects replay and restricts start to the host', () => {
		const rooms = new LevelRooms();
		const a = rooms.request({ op: 'create', name: 'A' }, '');
		if (!('view' in a)) throw Error();
		const code = a.view.code;
		const b = rooms.request({ op: 'join', code, name: 'B' }, '');
		if (!('view' in b)) throw Error();
		const start = { code, op: 'start', version: b.view.version };
		expect(() => rooms.request(start, b.token!)).toThrow();
		const result = rooms.request(start, a.token!);
		if (!('view' in result)) throw Error();
		expect(result.view.board).not.toHaveProperty('hands');
		expect(result.view.board).not.toHaveProperty('deck');
		expect(result.view.board?.hand.length).toBe(10);
		expect(() => rooms.request({ code, op: 'state' }, '')).toThrow();
		const draw = { op: 'move', move: { type: 'draw' }, code, version: result.view.version };
		expect(() => rooms.request(draw, b.token!)).toThrow();
		rooms.request(draw, a.token!);
		expect(() => rooms.request(draw, a.token!)).toThrow();
	});
});
