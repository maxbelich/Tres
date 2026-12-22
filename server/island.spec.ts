import { describe, expect, it } from 'vitest';
import { apply, bot, finish, moves, play, square, start } from '../shared/game/island';
import { IslandRooms } from './island';

describe('Inselrennen', () => {
	it('places two crews on opposite sides and lets a six launch with another turn', () => {
		const r = start(2);
		expect(square(r, 3, 0)).toBe(16);
		expect(apply(r, { type: 'roll', value: 6 })).toBe(true);
		expect(moves(r)).toHaveLength(3);
		expect(apply(r, { type: 'roll', value: 1 })).toBe(false);
		expect(play(r, 0, { type: 'move', id: 0 })).toBeTruthy();
		expect(r.turn).toBe(0);
		apply(r, { type: 'roll', value: 1 });
		expect(moves(r).map((m) => m.id)).toEqual([0]);
	});
	it('grants three attempts with no pawn on the track', () => {
		const r = start(3);
		for (let i = 0; i < 3; i++) apply(r, { type: 'roll', value: 2 });
		expect(r.turn).toBe(1);
		expect(r.attempts).toBe(0);
		expect(play(r, 0, { type: 'roll' })).toBeNull();
	});
	it('hops through the boost and only captures at the final landing', () => {
		const r = start(2);
		r.positions = [1, -1, -1, 22, 18, -1];
		apply(r, { type: 'roll', value: 3 });
		expect(moves(r)).toEqual([{ id: 0, steps: [2, 3, 4, 5, 6], hit: 3 }]);
		apply(r, { type: 'move', id: 0 });
		expect(r.positions).toEqual([6, -1, -1, -1, 18, -1]);
	});
	it('requires the exact last step, protects finished pieces and ends the match', () => {
		const r = start(2);
		r.positions = [finish, finish, 31, -1, -1, -1];
		apply(r, { type: 'roll', value: 4 });
		expect(r.turn).toBe(1);
		r.turn = 0;
		apply(r, { type: 'roll', value: 1 });
		expect(moves(r).map((m) => m.id)).toEqual([2]);
		apply(r, { type: 'move', id: 2 });
		expect(r.winner).toBe(0);
		expect(play(r, 0, { type: 'roll' })).toBeNull();
	});
	it('chooses a legal bot move', () => {
		const r = start(4);
		r.positions[1] = 30;
		apply(r, { type: 'roll', value: 2 });
		expect(bot(r)).toEqual({ type: 'move', id: 1 });
	});
	it('reserves colors, rejects unauthorized rolls and provides replayable events', () => {
		const rooms = new IslandRooms();
		const request = (op: string, token = '', data = {}) => rooms.request({ op, ...data }, token);
		const a = request('create', '', { name: 'A', color: 7 });
		const code = a.view!.code;
		expect(() => request('join', '', { code, name: 'B', color: 7 })).toThrow();
		const b = request('join', '', { code, name: 'B', color: 2 });
		expect(() => request('start', b.token, { code, version: 2 })).toThrow();
		const v = request('start', a.token, { code, version: 2 }).view!;
		const cmd = { code, version: v.version, action: { type: 'roll', value: 99 } };
		expect(() => request('act', b.token, cmd)).toThrow();
		const rolled = request('act', a.token, cmd).view!;
		expect(() => request('act', a.token, cmd)).toThrow();
		expect(rolled).not.toHaveProperty('tokens');
		const r = start(2);
		expect(apply(r, rolled.events[0])).toBe(true);
		expect(r).toEqual(rolled.race);
	});
});
