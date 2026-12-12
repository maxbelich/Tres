import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GameService } from './game.service';
import { SoundService } from './sound.service';
import { Card } from '../../../shared/game/cards';
import { GameState } from '../../../shared/game/game-logic';

function card(id: string, color: Card['color'], type: Card['type'] = 'number', value: number | null = null): Card {
	return { id, color, type, value };
}

describe('GameService – Bot Tres-Stempel & Sound', () => {
	afterEach(() => {
		vi.useRealTimers();
	});

	it('löst tresStamp und Sound aus, sobald ein Bot auf 1 Karte fällt', () => {
		vi.useFakeTimers();
		const soundMock = {
			muted: vi.fn(() => false),
			unlock: vi.fn(),
			toggleMute: vi.fn(),
			playCard: vi.fn(),
			drawCard: vi.fn(),
			timerTick: vi.fn(),
			penalty: vi.fn(),
			tres: vi.fn(),
			tresStamp: vi.fn(),
			win: vi.fn(),
			lose: vi.fn()
		};

		TestBed.configureTestingModule({
			providers: [{ provide: SoundService, useValue: soundMock }]
		});

		const service = TestBed.inject(GameService);
		const initial: GameState = {
			players: [
				{ id: 0, name: 'Du', isHuman: true, hand: [card('blue-2', 'blue', 'number', 2), card('yellow-4', 'yellow', 'number', 4)] },
				{ id: 1, name: 'Bot 1', isHuman: false, hand: [card('red-9', 'red', 'number', 9), card('green-7', 'green', 'number', 7)] }
			],
			deck: [card('blue-8', 'blue', 'number', 8)],
			discard: [card('red-5', 'red', 'number', 5)],
			currentPlayer: 1,
			direction: 1,
			activeColor: 'red',
			pendingDraw: 0,
			drawnCardId: null,
			pendingWildCardId: null,
			tresWindowPlayer: null,
			lastTresCaller: null,
			lastAction: null,
			winner: null
		};

		// Setze Ausgangszustand und stoße Bot-Zug an
		(service as unknown as { gameState: { set(s: GameState): void } }).gameState.set(initial);
		(service as unknown as { runBotTurn(): void }).runBotTurn();

		expect(service.state()?.players[1].hand).toHaveLength(1);
		expect(service.tresStamp()).toEqual({ id: 1, playerName: 'Bot 1', isSelf: false });
		expect(soundMock.tresStamp).toHaveBeenCalledTimes(1);

		// Nach der Anzeigedauer blendet der Stempel wieder aus
		vi.advanceTimersByTime(2000);
		expect(service.tresStamp()).toBeNull();
	});

	it('gibt nach 10 Sekunden ohne Zug eine Strafkarte und wechselt zum nächsten Spieler', () => {
		vi.useFakeTimers();
		const soundMock = {
			muted: vi.fn(() => false),
			unlock: vi.fn(),
			toggleMute: vi.fn(),
			playCard: vi.fn(),
			playPair: vi.fn(),
			drawCard: vi.fn(),
			timerTick: vi.fn(),
			penalty: vi.fn(),
			tres: vi.fn(),
			tresStamp: vi.fn(),
			win: vi.fn(),
			lose: vi.fn()
		};

		TestBed.configureTestingModule({
			providers: [{ provide: SoundService, useValue: soundMock }]
		});

		const service = TestBed.inject(GameService);
		const initial: GameState = {
			players: [
				{ id: 0, name: 'Du', isHuman: true, hand: [card('red-9', 'red', 'number', 9), card('blue-2', 'blue', 'number', 2)] },
				{ id: 1, name: 'Bot 1', isHuman: false, hand: [card('green-7', 'green', 'number', 7), card('yellow-4', 'yellow', 'number', 4)] }
			],
			deck: [card('blue-8', 'blue', 'number', 8), card('yellow-3', 'yellow', 'number', 3)],
			discard: [card('red-5', 'red', 'number', 5)],
			currentPlayer: 0,
			direction: 1,
			activeColor: 'red',
			pendingDraw: 0,
			drawnCardId: null,
			pendingWildCardId: null,
			tresWindowPlayer: null,
			lastTresCaller: null,
			lastAction: null,
			winner: null
		};

		(service as unknown as { applyState(s: GameState, force?: boolean): void }).applyState(initial, true);
		expect(service.turnDeadline()).not.toBeNull();

		vi.advanceTimersByTime(10_000);

		expect(service.state()?.players[0].hand).toHaveLength(3);
		expect(service.state()?.currentPlayer).toBe(1);
		expect(soundMock.penalty).toHaveBeenCalledTimes(1);
	});
});
