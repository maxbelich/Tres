import { Card, CardColor, CardType, COLORS, cardPoints } from './cards';
import { GameState, PlayablePair, playableCards, playablePairs } from './game-logic';

export type BotDifficulty = 'easy' | 'normal' | 'strong';

export const BOT_DIFFICULTIES: readonly BotDifficulty[] = ['easy', 'normal', 'strong'];

export const DIFFICULTY_NAMES: Record<BotDifficulty, string> = {
	easy: 'Leicht',
	normal: 'Normal',
	strong: 'Stark'
};

/** Reihenfolge, in der Bots Sonderkarten bevorzugen. */
const SPECIAL_ORDER: readonly CardType[] = ['skip', 'reverse', 'draw-two', 'wild', 'wild-draw-four'];

/**
 * Wählt eine Karte nur anhand der eigenen Hand und der öffentlichen Tischlage.
 * Bei offener Strafe wird immer gestapelt; die Stufe ändert nur das normale Spiel.
 */
export function chooseBotCard(
	state: GameState,
	playerIndex: number,
	difficulty: BotDifficulty = 'normal',
	random: () => number = Math.random
): Card | null {
	const options = playableCards(state, playerIndex);
	if (options.length === 0) {
		return null;
	}

	if (state.pendingDraw > 0) {
		return stackChoice(options);
	}

	if (difficulty === 'easy') {
		return options[Math.floor(random() * options.length)];
	}

	if (difficulty === 'strong') {
		return strongChoice(state, playerIndex, options);
	}

	return normalChoice(state, playerIndex, options);
}

/** Wählt ein spielbares Zwillingspaar (auf Normal & Stark); Leicht nutzt keine Doppelzüge. */
export function chooseBotPair(
	state: GameState,
	playerIndex: number,
	difficulty: BotDifficulty = 'normal'
): PlayablePair | null {
	if (difficulty === 'easy' || state.pendingDraw > 0) {
		return null;
	}
	const pairs = playablePairs(state, playerIndex);
	if (pairs.length === 0) {
		return null;
	}
	return [...pairs].sort((a, b) => cardPoints(b.card) - cardPoints(a.card))[0];
}

/** Wählt für Wild-Karten die Farbe; Leicht wählt zufällig. */
export function chooseBotColor(
	state: GameState,
	playerIndex: number,
	difficulty: BotDifficulty = 'normal',
	random: () => number = Math.random
): CardColor {
	if (difficulty === 'easy') {
		return COLORS[Math.floor(random() * COLORS.length)];
	}
	return dominantColor(state, playerIndex);
}

function stackChoice(options: readonly Card[]): Card {
	return (
		options.find((card) => card.type === 'draw-two') ??
		options.find((card) => card.type === 'wild-draw-four') ??
		options[0]
	);
}

function normalChoice(state: GameState, playerIndex: number, options: readonly Card[]): Card {
	const special = SPECIAL_ORDER.map((type) => options.find((card) => card.type === type)).find(
		(card) => card !== undefined
	);
	if (special) {
		return special;
	}

	const dominant = dominantColor(state, playerIndex);
	return options.find((card) => card.color === dominant) ?? options[0];
}

/**
 * Stark: spielt zuerst Zahlen und spart Wild-Karten. Bei wenigen Karten der
 * nächsten Person werden Skip/Draw bevorzugt eingesetzt. Wild nur als Notlösung.
 */
function strongChoice(state: GameState, playerIndex: number, options: readonly Card[]): Card {
	const numbers = options.filter((card) => card.type === 'number');
	if (numbers.length > 0) {
		const dominant = dominantColor(state, playerIndex);
		const dominantNumbers = numbers.filter((card) => card.color === dominant);
		const candidates = dominantNumbers.length > 0 ? dominantNumbers : numbers;
		return [...candidates].sort((a, b) => cardPoints(b) - cardPoints(a))[0];
	}

	const nextIndex =
		(((state.currentPlayer + state.direction) % state.players.length) +
			state.players.length) %
		state.players.length;
	const nextHasFewCards = state.players[nextIndex].hand.length <= 2;
	const order: readonly CardType[] = nextHasFewCards
		? ['draw-two', 'skip', 'reverse', 'wild-draw-four', 'wild']
		: ['skip', 'reverse', 'draw-two', 'wild', 'wild-draw-four'];

	for (const type of order) {
		const match = options.find((card) => card.type === type);
		if (match) {
			return match;
		}
	}
	return options[0];
}

function dominantColor(state: GameState, playerIndex: number): CardColor {
	const hand = state.players[playerIndex].hand;
	let bestColor: CardColor = COLORS[0];
	let bestCount = -1;
	for (const color of COLORS) {
		const count = hand.filter((card) => card.color === color).length;
		if (count > bestCount) {
			bestColor = color;
			bestCount = count;
		}
	}
	return bestColor;
}
