import { Card, CardColor } from './cards';
import { BotDifficulty } from './bot';
import { isPlayable, PlayablePair, playablePairsFromHand, RoundScore } from './game-logic';

export type RoomStatus = 'lobby' | 'playing' | 'finished';

export type PlayerAction =
	| { type: 'play'; cardId: string; color?: CardColor }
	| { type: 'play-pair'; cardIds: readonly [string, string] }
	| { type: 'color'; color: CardColor }
	| { type: 'cancel-wild' }
	| { type: 'draw' }
	| { type: 'end-turn' }
	| { type: 'take-penalty' }
	| { type: 'call-tres' };

export interface PublicPlayer {
	seat: number;
	name: string;
	cardCount: number;
	score: number;
	isBot: boolean;
	connected: boolean;
	isCurrent: boolean;
	hasTresWindow: boolean;
}

/** Personalisierter Spielzustand: enthält nie die Hände anderer Personen während der Partie. */
export interface RoomView {
	code: string;
	status: RoomStatus;
	difficulty: BotDifficulty;
	totalPlayers: number;
	roundNumber: number;
	self: {
		seat: number;
		name: string;
		isCreator: boolean;
	};
	players: PublicPlayer[];
	currentPlayer: number;
	direction: 1 | -1;
	activeColor: CardColor;
	pendingDraw: number;
	deckCount: number;
	discardTop: Card | null;
	hand: readonly Card[];
	drawnCardId: string | null;
	pendingWildCardId: string | null;
	tresWindow: boolean;
	tresDeadline: number | null;
	turnDeadline?: number | null;
	serverTime?: number;
	winner: number | null;
	lastTresCaller: number | null;
	lastAction: string | null;
	roundScore: RoundScore | null;
}

export function viewIsMyTurn(view: RoomView): boolean {
	return view.currentPlayer === view.self.seat;
}

/** Spielbare Karten aus der eigenen Sicht; dieselbe Match-Regel wie im Solo-Spiel. */
export function viewPlayableCards(view: RoomView): readonly Card[] {
	if (!viewIsMyTurn(view) || view.pendingWildCardId !== null || !view.discardTop) {
		return [];
	}
	return view.hand.filter((card) =>
		isPlayable(card, view.discardTop!, view.activeColor, view.pendingDraw)
	);
}

export function viewPlayablePairs(view: RoomView): readonly PlayablePair[] {
	if (!viewIsMyTurn(view) || view.pendingWildCardId !== null || view.pendingDraw > 0) {
		return [];
	}
	return playablePairsFromHand(view.hand, view.discardTop ?? undefined, view.activeColor, view.pendingDraw);
}

export function viewCanDraw(view: RoomView): boolean {
	return (
		viewIsMyTurn(view) &&
		view.pendingDraw === 0 &&
		view.pendingWildCardId === null &&
		view.drawnCardId === null &&
		viewPlayableCards(view).length === 0
	);
}

export function viewMustTakePenalty(view: RoomView): boolean {
	return viewIsMyTurn(view) && view.pendingDraw > 0;
}

export function viewCanEndTurn(view: RoomView): boolean {
	return viewIsMyTurn(view) && view.drawnCardId !== null;
}
