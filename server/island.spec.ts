import { describe, expect, it } from 'vitest';
import { apply, bot, finish, moves, play, rollLimit, square, start } from '../shared/game/island';
import { IslandRooms } from './island';

describe('Inselrennen', () => {
	function game(n = 2) {
		const r = start(n);
		r.opening = [];
		return r;
	}
	it('starts all four pawns at home and rolls off ties', () => {
		const r = start(3);
		expect(r.positions).toEqual(Array(12).fill(-1));
		expect(square(r, 4, 0)).toBe(10);
		expect(square(start(2), 4, 0)).toBe(20);
		for (const value of [5, 3, 5]) apply(r, { type: 'roll', value });
		expect(r.opening).toEqual([0, 2]);
		expect(play(r, 1, { type: 'roll' })).toBeNull();
		for (const value of [2, 3]) apply(r, { type: 'roll', value });
		expect(r.opening).toEqual([]);
		expect(r.turn).toBe(2);
		expect(r.pending).toBe(false);
	});
	it('allows leaving a pawn on the starting space and grants repeat rolls', () => {
		const r = game();
		apply(r, { type: 'roll', value: 6 });
		expect(moves(r).map((m) => m.id)).toEqual([0, 1, 2, 3]);
		apply(r, { type: 'move', id: 0 });
		expect(r.positions[0]).toBe(0);
		apply(r, { type: 'roll', value: 6 });
		expect(moves(r).map((m) => m.id)).toEqual([0]);
		expect(apply(r, { type: 'roll', value: 2 })).toBe(false);
		apply(r, { type: 'move', id: 0 });
		expect(r.turn).toBe(0);
		apply(r, { type: 'roll', value: 6 });
		expect(moves(r).map((m) => m.id)).toEqual([0, 1, 2, 3]);
		apply(r, { type: 'move', id: 3 });
		apply(r, { type: 'roll', value: 3 });
		expect(moves(r).map((m) => m.id)).toEqual([0, 3]);
	});
	it('offers both entry and six steps, keeping the bonus roll for either choice', () => {
		const r = game();
		r.positions[0] = 9;
		apply(r, { type: 'roll', value: 6 });
		const other = structuredClone(r);
		expect(apply(r, { type: 'move', id: 0 })).toBe(true);
		expect(r.positions.slice(0, 4)).toEqual([15, -1, -1, -1]);
		expect(apply(other, { type: 'move', id: 1 })).toBe(true);
		expect(other.positions.slice(0, 4)).toEqual([9, 0, -1, -1]);
		expect([r.turn, other.turn]).toEqual([0, 0]);
	});
	it('allows any legal six-step move when the start is occupied', () => {
		const r = game();
		r.positions[0] = 0;
		r.positions[1] = 9;
		apply(r, { type: 'roll', value: 6 });
		expect(moves(r).map((m) => m.id)).toEqual([0, 1]);
		expect(apply(r, { type: 'move', id: 2 })).toBe(false);
	});
	it('penalizes a missed capture when choosing entry instead of moving six', () => {
		const r = game();
		r.positions[0] = 9;
		r.positions[4] = 35;
		apply(r, { type: 'roll', value: 6 });
		apply(r, { type: 'move', id: 1 });
		expect(r.penalty).toBe(0);
		expect(r.positions.slice(0, 4)).toEqual([-1, 0, -1, -1]);
		expect(r.turn).toBe(0);
	});
	it('allows another pawn to move if the start cannot be cleared', () => {
		const r = game();
		r.positions[0] = 0;
		r.positions[1] = 3;
		apply(r, { type: 'roll', value: 3 });
		expect(moves(r).map((m) => m.id)).toEqual([1]);
	});
	it('passes only after three misses and resets the counter', () => {
		const r = game();
		for (const value of [1, 2, 3]) {
			apply(r, { type: 'roll', value });
			expect(r.pending).toBe(false);
			expect(r.turn).toBe(value === 3 ? 1 : 0);
			expect(r.failedRolls).toBe(value % 3);
		}
	});
	it('allows entry on the third roll and preserves the bonus', () => {
		const r = game();
		for (const value of [1, 5, 6]) apply(r, { type: 'roll', value });
		expect(moves(r)).toHaveLength(4);
		apply(r, { type: 'move', id: 2 });
		expect(r.turn).toBe(0);
		expect(r.failedRolls).toBe(0);
		expect(rollLimit(r)).toBe(1);
	});
	it('counts mobile goal pawns but not a full end of the lane', () => {
		const r = game();
		r.positions[0] = 42;
		expect(rollLimit(r)).toBe(1);
		apply(r, { type: 'roll', value: 2 });
		expect(r.turn).toBe(1);
		r.turn = 0;
		r.positions[1] = 43;
		expect(rollLimit(r)).toBe(3);
	});
	it('bounces off a protected start without a capture or hammer', () => {
		const r = game();
		r.positions = [17, 4, -1, -1, 0, -1, -1, -1];
		apply(r, { type: 'roll', value: 3 });
		expect(moves(r)[0]).toEqual({ id: 0, steps: [18, 19, 20, 19], hit: -1 });
		apply(r, { type: 'move', id: 0 });
		expect(r.positions[0]).toBe(19);
		expect(r.positions[4]).toBe(0);
		expect(r.penalty).toBeNull();
	});
	it('allows bouncing back to the original field on a one and passing on a two', () => {
		const r = game();
		r.positions[0] = 19;
		r.positions[4] = 0;
		apply(r, { type: 'roll', value: 1 });
		expect(moves(r)[0].steps).toEqual([20, 19]);
		r.die = 2;
		expect(moves(r)[0].steps).toEqual([20, 21]);
	});
	it('respects occupied rebound fields', () => {
		const r = game();
		r.positions = [17, 19, -1, -1, 0, -1, -1, -1];
		apply(r, { type: 'roll', value: 3 });
		expect(moves(r).map((m) => m.id)).toEqual([1]);
		r.positions[1] = -1;
		r.positions[5] = 39;
		apply(r, { type: 'move', id: 0 });
		expect(r.positions).toEqual([19, -1, -1, -1, 0, -1, -1, -1]);
	});
	it('captures an opponent occupying the start on entry', () => {
		const r = game();
		r.positions[0] = -1;
		r.positions[4] = 20;
		apply(r, { type: 'roll', value: 6 });
		apply(r, { type: 'move', id: 2 });
		expect(r.positions[2]).toBe(0);
		expect(r.positions[4]).toBe(-1);
	});
	it('passes occupied spaces and gives a choice about hitting', () => {
		const r = game();
		r.positions = [1, 8, -1, -1, 24, 22, -1, -1];
		apply(r, { type: 'roll', value: 3 });
		expect(moves(r)).toEqual([
			{ id: 0, steps: [2, 3, 4], hit: 4 },
			{ id: 1, steps: [9, 10, 11], hit: -1 }
		]);
		apply(r, { type: 'move', id: 0 });
		expect(r.positions).toEqual([4, 8, -1, -1, -1, 22, -1, -1]);
	});
	it('penalizes only the furthest eligible pawn, leaving the chosen move intact', () => {
		const r = game();
		r.positions = [1, 23, 33, 8, 24, 6, 0, -1];
		apply(r, { type: 'roll', value: 3 });
		expect(moves(r).map((m) => m.hit)).toEqual([4, 5, -1, -1]);
		expect(bot(r)).toEqual({ type: 'move', id: 1 });
		apply(r, { type: 'move', id: 3 });
		expect(r.positions).toEqual([1, -1, 33, 11, 24, 6, 0, -1]);
		expect(r.penalty).toBe(1);
		expect(r.turn).toBe(1);
	});
	it('accepts either available capture without a penalty', () => {
		const r = game();
		r.positions = [1, 23, 33, 8, 24, 6, 0, -1];
		apply(r, { type: 'roll', value: 3 });
		apply(r, { type: 'move', id: 0 });
		expect(r.penalty).toBeNull();
		expect(r.positions).toEqual([4, 23, 33, 8, -1, 6, 0, -1]);
	});
	it('allows a capture while staying protected', () => {
		const r = game();
		r.positions = [0, 23, -1, -1, -1, 6, 0, -1];
		apply(r, { type: 'roll', value: 3 });
		apply(r, { type: 'move', id: 1 });
		expect(r.penalty).toBeNull();
		expect(r.positions[0]).toBe(0);
		expect(r.positions[5]).toBe(-1);
	});
	it('allows jumping over a goal pawn, forbids stacking and overshooting', () => {
		const r = game();
		r.positions = [39, 40, 42, 43, 0, -1, -1, -1];
		apply(r, { type: 'roll', value: 2 });
		expect(moves(r)).toEqual([{ id: 0, steps: [finish, 41], hit: -1 }]);
		apply(r, { type: 'move', id: 0 });
		expect(r.winner).toBe(0);
		expect(r.order).toEqual([0, 1]);
		expect(play(r, 0, { type: 'roll' })).toBeNull();
	});
	it('continues for places, skipping finishers even after six', () => {
		const r = game(3);
		r.positions.splice(0, 8, 37, 40, 41, 42, 39, 41, 42, 43);
		apply(r, { type: 'roll', value: 6 });
		apply(r, { type: 'move', id: 0 });
		expect(r.turn).toBe(1);
		expect(r.order).toEqual([0]);
		expect(r.winner).toBeNull();
		apply(r, { type: 'roll', value: 1 });
		apply(r, { type: 'move', id: 4 });
		expect(r.order).toEqual([0, 1, 2]);
		expect(r.winner).toBe(0);
	});
	it('chooses a legal bot move', () => {
		const r = game(4);
		r.positions[0] = 4;
		r.positions[1] = 38;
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
