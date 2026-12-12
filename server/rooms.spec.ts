import { afterEach, describe, expect, it } from 'vitest';
import { AddressInfo } from 'node:net';
import { createApp } from './http';
import { DEFAULT_ROOM_OPTIONS, HttpError, RoomRegistry, RoomOptions } from './rooms';

const fastOptions: Partial<RoomOptions> = {
	botDelayMs: 5,
	tresWindowMs: 12,
	disconnectAfterMs: 15,
	takeoverAfterMs: 30,
	tickMs: 3,
	roomTtlMs: 60000
};

let registry: RoomRegistry | null = null;

afterEach(() => {
	registry?.close();
	registry = null;
});

function wait(ms: number): Promise<void> {
	return new Promise((resolve) => setTimeout(resolve, ms));
}

describe('RoomRegistry', () => {
	it('erstellt, füllt Bots auf und liefert personalisierte Zustände', () => {
		registry = new RoomRegistry(fastOptions);
		const created = registry.createRoom('Max', 4, 'normal');
		const joined = registry.join(created.code, 'Alex');

		const view = registry.start(created.code, created.token);

		expect(view.status).toBe('playing');
		expect(view.players).toHaveLength(4);
		expect(view.players.filter((player) => player.isBot)).toHaveLength(2);
		expect(view.hand).toHaveLength(7);
		expect(view.players.every((player) => player.cardCount === 7)).toBe(true);
		expect(view.self.name).toBe('Max');

		const other = registry.view(created.code, joined.token);
		expect(other.self.name).toBe('Alex');
		expect(other.hand).toHaveLength(7);
		expect(other.hand.map((card) => card.id)).not.toEqual(view.hand.map((card) => card.id));
		expect(JSON.stringify(other)).not.toContain('"hands"');
	});

	it('verhindert doppelte Namen, volle Räume und Beitritt nach dem Start', () => {
		registry = new RoomRegistry(fastOptions);
		const created = registry.createRoom('Max', 2, 'normal');
		registry.join(created.code, 'Alex');

		expect(() => registry.join(created.code, 'max')).toThrow(HttpError);
		expect(() => registry.join(created.code, 'Eve')).toThrow(HttpError);

		const created2 = registry.createRoom('Max', 2, 'normal');
		const joined2 = registry.join(created2.code, 'Alex');
		registry.start(created2.code, created2.token);
		expect(() => registry.join(created2.code, 'Eve')).toThrow(HttpError);
		expect(joined2.seat).toBe(1);
	});

	it('weist ungültige Tokens und fremde Züge ab', () => {
		registry = new RoomRegistry(fastOptions);
		const created = registry.createRoom('Max', 2, 'normal');
		const joined = registry.join(created.code, 'Alex');
		const view = registry.start(created.code, created.token);

		expect(() => registry.view(created.code, 'falsch')).toThrow(HttpError);

		const otherToken = view.currentPlayer === 0 ? joined.token : created.token;
		expect(() => registry.act(created.code, otherToken, { type: 'draw' })).toThrow(HttpError);
	});

	it('übernimmt nach Verbindungsverlust einen Bot und gibt den Platz zurück', async () => {
		registry = new RoomRegistry({ ...fastOptions, botDelayMs: 20, takeoverAfterMs: 40 });
		const created = registry.createRoom('Max', 2, 'normal');
		const joined = registry.join(created.code, 'Alex');
		registry.start(created.code, created.token);

		await wait(120);

		const view = registry.view(created.code, created.token);
		const seatOfAlex = view.players.find((player) => player.name === 'Alex');
		expect(seatOfAlex?.isBot).toBe(true);

		const back = registry.view(created.code, joined.token);
		const reclaimed = back.players.find((player) => player.name === 'Alex');
		expect(reclaimed?.isBot).toBe(false);
	});

	it('vergibt Bot-Namen ohne Kollision mit Menschen', () => {
		registry = new RoomRegistry(fastOptions);
		const created = registry.createRoom('Bot 2', 4, 'normal');
		registry.join(created.code, 'Alex');

		const view = registry.start(created.code, created.token);
		const names = view.players.map((player) => player.name.toLowerCase());

		expect(new Set(names).size).toBe(names.length);
	});

	it('validiert Namen, Spielerzahl und Schwierigkeit', () => {
		registry = new RoomRegistry(fastOptions);
		expect(() => registry.createRoom('', 2, 'normal')).toThrow(HttpError);
		expect(() => registry.createRoom('Max', 5, 'normal')).toThrow(HttpError);
		expect(() => registry.createRoom('Max', 2, 'unbekannt' as never)).toThrow(HttpError);
		expect(() => registry.createRoom('Max<script>', 2, 'normal')).toThrow(HttpError);
	});

	it('vergibt Punkte beim Rundensieg und behält sie beim Rematch bei', () => {
		registry = new RoomRegistry(fastOptions);
		const created = registry.createRoom('Max', 2, 'normal');
		const joined = registry.join(created.code, 'Alex');
		registry.start(created.code, created.token);

		const tokens = [created.token, joined.token];
		let view = registry.view(created.code, created.token);
		let safety = 0;
		while (view.status === 'playing' && safety < 2000) {
			safety++;
			for (const player of view.players) {
				if (player.hasTresWindow) {
					registry.act(created.code, tokens[player.seat], { type: 'call-tres' });
				}
			}
			view = registry.view(created.code, created.token);
			const activeToken = tokens[view.currentPlayer];
			const activeView = registry.view(created.code, activeToken);
			if (activeView.pendingDraw > 0) {
				const stack = activeView.hand.find(
					(c) =>
						c.type === 'wild-draw-four' ||
						(c.type === 'draw-two' && activeView.discardTop?.type !== 'wild-draw-four')
				);
				if (stack) {
					registry.act(created.code, activeToken, {
						type: 'play',
						cardId: stack.id,
						color: stack.color === 'wild' ? 'red' : undefined
					});
				} else {
					registry.act(created.code, activeToken, { type: 'take-penalty' });
				}
			} else if (activeView.drawnCardId) {
				const drawn = activeView.hand.find((c) => c.id === activeView.drawnCardId);
				if (drawn) {
					registry.act(created.code, activeToken, {
						type: 'play',
						cardId: drawn.id,
						color: drawn.color === 'wild' ? 'red' : undefined
					});
				} else {
					registry.act(created.code, activeToken, { type: 'end-turn' });
				}
			} else {
				const top = activeView.discardTop!;
				const match = activeView.hand.find(
					(c) =>
						c.color === 'wild' ||
						c.color === activeView.activeColor ||
						(c.type === 'number' && top.type === 'number' && c.value === top.value) ||
						(c.type !== 'number' && c.type === top.type)
				);
				if (match) {
					registry.act(created.code, activeToken, {
						type: 'play',
						cardId: match.id,
						color: match.color === 'wild' ? 'red' : undefined
					});
				} else {
					registry.act(created.code, activeToken, { type: 'draw' });
				}
			}
			view = registry.view(created.code, created.token);
		}

		expect(view.status).toBe('finished');
		expect(view.roundNumber).toBe(1);
		expect(view.roundScore).not.toBeNull();
		const roundPoints = view.roundScore!.points;
		const winnerSeat = view.winner!;
		expect(view.players[winnerSeat].score).toBe(roundPoints);

		// Nicht-Ersteller darf kein Rematch starten
		expect(() => registry!.rematch(created.code, joined.token)).toThrow(HttpError);

		// Ersteller startet Runde 2; Punkte bleiben erhalten
		const nextRound = registry.rematch(created.code, created.token);
		expect(nextRound.status).toBe('playing');
		expect(nextRound.roundNumber).toBe(2);
		expect(nextRound.roundScore).toBeNull();
		expect(nextRound.players[winnerSeat].score).toBe(roundPoints);
	});

	it('bestraft Zeitüberschreitung mit 1 Strafkarte und gibt den Zug weiter', async () => {
		registry = new RoomRegistry({
			...fastOptions,
			disconnectAfterMs: 5000,
			takeoverAfterMs: 5000,
			turnTimeoutMs: 45
		});
		const created = registry.createRoom('Max', 2, 'normal');
		registry.join(created.code, 'Alex');
		const started = registry.start(created.code, created.token);

		const initialSeat = started.currentPlayer;
		const initialCards = started.players[initialSeat].cardCount;
		expect(started.turnDeadline).not.toBeNull();

		await wait(65);

		const after = registry.view(created.code, created.token);
		expect(after.currentPlayer).not.toBe(initialSeat);
		expect(after.players[initialSeat].cardCount).toBe(initialCards + 1);
		expect(after.lastAction).toContain('Zeit abgelaufen');
	});
});

describe('HTTP API', () => {
	it('liefert JSON, CORS und Fehlercodes', async () => {
		registry = new RoomRegistry(fastOptions);
		const server = createApp(registry, ['https://maxbelich.github.io']);
		await new Promise<void>((resolve) => server.listen(0, resolve));
		const port = (server.address() as AddressInfo).port;
		const base = `http://127.0.0.1:${port}`;

		try {
			const created = await fetch(`${base}/api/rooms`, {
				method: 'POST',
				headers: {
					'Content-Type': 'application/json',
					Origin: 'https://maxbelich.github.io'
				},
				body: JSON.stringify({ name: 'Max', totalPlayers: 2, difficulty: 'normal' })
			});
			expect(created.status).toBe(201);
			expect(created.headers.get('access-control-allow-origin')).toBe(
				'https://maxbelich.github.io'
			);
			const createdBody = (await created.json()) as { token: string; view: { code: string } };

			const state = await fetch(`${base}/api/rooms/${createdBody.view.code}/state`, {
				headers: { 'X-Player-Token': createdBody.token }
			});
			expect(state.status).toBe(200);

			const badToken = await fetch(`${base}/api/rooms/${createdBody.view.code}/state`, {
				headers: { 'X-Player-Token': 'x' }
			});
			expect(badToken.status).toBe(403);
			const error = (await badToken.json()) as { code: string };
			expect(error.code).toBe('invalid_token');

			const invalidColor = await fetch(
				`${base}/api/rooms/${createdBody.view.code}/action`,
				{
					method: 'POST',
					headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify({
						token: createdBody.token,
						action: { type: 'color', color: 'purple' }
					})
				}
			);
			expect(invalidColor.status).toBe(400);

			const unknownAction = await fetch(
				`${base}/api/rooms/${createdBody.view.code}/action`,
				{
					method: 'POST',
					headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify({ token: createdBody.token, action: { type: 'hack' } })
				}
			);
			expect(unknownAction.status).toBe(400);

			const options = await fetch(`${base}/api/rooms`, { method: 'OPTIONS' });
			expect(options.status).toBe(204);
		} finally {
			await new Promise<void>((resolve) => server.close(() => resolve()));
		}
	});
});

describe('Standardwerte', () => {
	it('nutzt sinnvolle Standardzeiten', () => {
		expect(DEFAULT_ROOM_OPTIONS.tresWindowMs).toBe(2000);
		expect(DEFAULT_ROOM_OPTIONS.roomTtlMs).toBe(30 * 60 * 1000);
	});
});
