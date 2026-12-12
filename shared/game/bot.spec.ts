import { describe, expect, it } from 'vitest';
import { Card, CardColor, CardFaceColor, CardType } from './cards';
import { chooseBotCard, chooseBotColor } from './bot';
import { GameState } from './game-logic';

function card(id: string, color: CardFaceColor, type: CardType = 'number', value: number | null = null): Card {
	return { id, color, type, value };
}

function state(hands: Card[][], discard: Card[], extras: Partial<GameState> = {}): GameState {
	const top = discard[discard.length - 1];
	return {
		players: hands.map((hand, index) => ({
			id: index,
			name: index === 0 ? 'Du' : `Bot ${index}`,
			isHuman: index === 0,
			hand
		})),
		deck: [],
		discard,
		currentPlayer: 0,
		direction: 1,
		activeColor: top.color as CardColor,
		pendingDraw: 0,
		drawnCardId: null,
		pendingWildCardId: null,
		tresWindowPlayer: null,
		lastTresCaller: null,
		winner: null,
		...extras
	};
}

describe('chooseBotCard', () => {
	it('bevorzugt Sonderkarten gegenüber Zahlen', () => {
		const game = state(
			[
				[card('red-9', 'red', 'number', 9), card('red-skip', 'red', 'skip')],
				[card('green-7', 'green', 'number', 7)]
			],
			[card('red-5', 'red', 'number', 5)]
		);

		expect(chooseBotCard(game, 0)?.id).toBe('red-skip');
	});

	it('hält sonst die Farbe, von der die meisten Karten auf der Hand sind', () => {
		const game = state(
			[
				[
					card('red-2', 'red', 'number', 2),
					card('blue-5', 'blue', 'number', 5),
					card('blue-3', 'blue', 'number', 3)
				],
				[card('green-7', 'green', 'number', 7)]
			],
			[card('red-5', 'red', 'number', 5)]
		);

		expect(chooseBotCard(game, 0)?.id).toBe('blue-5');
	});

	it('stapelt bei offener Strafe zuerst Draw Two vor Wild Draw Four', () => {
		const game = state(
			[
				[
					card('blue-draw-two', 'blue', 'draw-two'),
					card('wild-wdf', 'wild', 'wild-draw-four')
				],
				[card('green-7', 'green', 'number', 7)]
			],
			[card('red-draw-two', 'red', 'draw-two')],
			{ pendingDraw: 2 }
		);

		expect(chooseBotCard(game, 0)?.id).toBe('blue-draw-two');
	});

	it('gibt null zurück, wenn keine Karte passt', () => {
		const game = state(
			[[card('blue-2', 'blue', 'number', 2)], [card('green-7', 'green', 'number', 7)]],
			[card('red-5', 'red', 'number', 5)]
		);

		expect(chooseBotCard(game, 0)).toBeNull();
	});

	it('wählt auf Leicht zufällig unter den legalen Karten', () => {
		const game = state(
			[
				[card('red-9', 'red', 'number', 9), card('blue-5', 'blue', 'number', 5)],
				[card('green-7', 'green', 'number', 7)]
			],
			[card('red-5', 'red', 'number', 5)]
		);

		expect(chooseBotCard(game, 0, 'easy', () => 0)?.id).toBe('red-9');
		expect(chooseBotCard(game, 0, 'easy', () => 0.99)?.id).toBe('blue-5');
	});

	it('spart auf Stark Wild-Karten und spielt zuerst Zahlen', () => {
		const game = state(
			[[card('red-9', 'red', 'number', 9), card('wild-1', 'wild', 'wild')], [card('green-7', 'green', 'number', 7)]],
			[card('red-5', 'red', 'number', 5)]
		);

		expect(chooseBotCard(game, 0, 'normal')?.id).toBe('wild-1');
		expect(chooseBotCard(game, 0, 'strong')?.id).toBe('red-9');
	});

	it('legt auf Stark höhere Zahlenkarten zuerst ab, um Punkte zu sparen', () => {
		const game = state(
			[
				[card('red-1', 'red', 'number', 1), card('red-8', 'red', 'number', 8)],
				[card('green-7', 'green', 'number', 7)]
			],
			[card('red-5', 'red', 'number', 5)]
		);

		expect(chooseBotCard(game, 0, 'strong')?.id).toBe('red-8');
	});
});

describe('chooseBotColor', () => {
	it('wählt die häufigste Farbe der eigenen Hand', () => {
		const game = state(
			[
				[
					card('green-2', 'green', 'number', 2),
					card('green-3', 'green', 'number', 3),
					card('blue-9', 'blue', 'number', 9),
					card('wild-1', 'wild', 'wild')
				],
				[card('green-7', 'green', 'number', 7)]
			],
			[card('red-5', 'red', 'number', 5)]
		);

		expect(chooseBotColor(game, 0)).toBe('green');
	});

	it('wählt auf Leicht eine zufällige Farbe', () => {
		const game = state(
			[
				[card('green-2', 'green', 'number', 2), card('blue-9', 'blue', 'number', 9)],
				[card('green-7', 'green', 'number', 7)]
			],
			[card('red-5', 'red', 'number', 5)]
		);

		expect(chooseBotColor(game, 0, 'easy', () => 0)).toBe('red');
	});
});
