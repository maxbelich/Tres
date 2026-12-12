import { Card, CardColor, CardType, COLORS } from './cards';
import { GameState, playableCards } from './game-logic';

/** Reihenfolge, in der Bots Sonderkarten bevorzugen. */
const SPECIAL_ORDER: readonly CardType[] = ['skip', 'reverse', 'draw-two', 'wild', 'wild-draw-four'];

/**
 * Wählt eine Karte nur anhand der eigenen Hand und der öffentlichen Tischlage.
 * Sonderkarten werden bevorzugt, sonst wird die Farbe gehalten, von der die
 * Person die meisten Karten hat. Bei offener Strafe wird zuerst gestapelt.
 */
export function chooseBotCard(state: GameState, playerIndex: number): Card | null {
	const options = playableCards(state, playerIndex);
	if (options.length === 0) {
		return null;
	}

	if (state.pendingDraw > 0) {
		return (
			options.find((card) => card.type === 'draw-two') ??
			options.find((card) => card.type === 'wild-draw-four') ??
			options[0]
		);
	}

	const special = SPECIAL_ORDER.map((type) => options.find((card) => card.type === type)).find(
		(card) => card !== undefined
	);
	if (special) {
		return special;
	}

	const dominant = dominantColor(state, playerIndex);
	return options.find((card) => card.color === dominant) ?? options[0];
}

/** Wählt für Wild-Karten die Farbe, von der die Person die meisten Karten hat. */
export function chooseBotColor(state: GameState, playerIndex: number): CardColor {
	return dominantColor(state, playerIndex);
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
