import { describe, expect, it } from 'vitest';
import { Card, CardColor, CardFaceColor, CardType, cardPoints, handPoints, sortHand } from './cards';
import {
	calculateRoundScore,
	canDraw,
	callTres,
	chooseWildColor,
	closeTresWindow,
	createGame,
	drawCard,
	endTurn,
	GameState,
	isPlayable,
	playCard,
	playPair,
	playableCards,
	playablePairs,
	takePenalty,
	timeoutTurn,
	topCard
} from './game-logic';

function card(id: string, color: CardFaceColor, type: CardType = 'number', value: number | null = null): Card {
	return { id, color, type, value };
}

interface StateOptions {
	hands: Card[][];
	discard: Card[];
	currentPlayer?: number;
	direction?: 1 | -1;
	activeColor?: CardColor;
	pendingDraw?: number;
	deck?: Card[];
	drawnCardId?: string | null;
	pendingWildCardId?: string | null;
	tresWindowPlayer?: number | null;
	lastTresCaller?: number | null;
	winner?: number | null;
}

function makeState(options: StateOptions): GameState {
	const players = options.hands.map((hand, index) => ({
		id: index,
		name: `Spieler ${index + 1}`,
		isHuman: index === 0,
		hand
	}));
	const top = options.discard[options.discard.length - 1];
	return {
		players,
		deck: options.deck ?? [],
		discard: options.discard,
		currentPlayer: options.currentPlayer ?? 0,
		direction: options.direction ?? 1,
		activeColor: options.activeColor ?? (top.color as CardColor),
		pendingDraw: options.pendingDraw ?? 0,
		drawnCardId: options.drawnCardId ?? null,
		pendingWildCardId: options.pendingWildCardId ?? null,
		tresWindowPlayer: options.tresWindowPlayer ?? null,
		lastTresCaller: options.lastTresCaller ?? null,
		winner: options.winner ?? null
	};
}

const red5 = card('red-5', 'red', 'number', 5);
const red9 = card('red-9', 'red', 'number', 9);
const blue2 = card('blue-2', 'blue', 'number', 2);
const green7 = card('green-7', 'green', 'number', 7);
const green5 = card('green-5', 'green', 'number', 5);
const yellow3 = card('yellow-3', 'yellow', 'number', 3);
const redSkip = card('red-skip', 'red', 'skip');
const blueSkip = card('blue-skip', 'blue', 'skip');
const redReverse = card('red-reverse', 'red', 'reverse');
const redDrawTwo = card('red-draw-two', 'red', 'draw-two');
const blueDrawTwo = card('blue-draw-two', 'blue', 'draw-two');
const wild = card('wild', 'wild', 'wild');
const redWildDrawFour = card('red-wdf', 'wild', 'wild-draw-four');

describe('createGame', () => {
	it('verteilt sieben Karten pro Person und legt eine Zahlkarte offen ab', () => {
		const game = createGame(['Du', 'Bot 1', 'Bot 2'], () => 0.42);

		expect(game.players).toHaveLength(3);
		for (const player of game.players) {
			expect(player.hand).toHaveLength(7);
		}
		expect(topCard(game)?.type).toBe('number');
		expect(game.discard).toHaveLength(1);
		expect(game.pendingDraw).toBe(0);
		expect(game.winner).toBeNull();

		const totalCards =
			game.deck.length + game.discard.length + game.players.reduce((sum, player) => sum + player.hand.length, 0);
		expect(totalCards).toBe(108);
	});
});

describe('isPlayable', () => {
	it('erlaubt Farbe, Zahl, Symbol und Wild', () => {
		expect(isPlayable(red9, red5, 'red', 0)).toBe(true);
		expect(isPlayable(blue2, red5, 'red', 0)).toBe(false);
		expect(isPlayable(card('blue-5', 'blue', 'number', 5), red5, 'red', 0)).toBe(true);
		expect(isPlayable(blueSkip, redSkip, 'red', 0)).toBe(true);
		expect(isPlayable(wild, red5, 'red', 0)).toBe(true);
		expect(isPlayable(redWildDrawFour, red5, 'red', 0)).toBe(true);
	});

	it('beschränkt bei offener Strafe auf stapelbare Draw-Karten', () => {
		expect(isPlayable(redDrawTwo, redDrawTwo, 'red', 2)).toBe(true);
		expect(isPlayable(blueDrawTwo, redDrawTwo, 'red', 2)).toBe(true);
		expect(isPlayable(redWildDrawFour, redDrawTwo, 'red', 2)).toBe(true);
		expect(isPlayable(red9, redDrawTwo, 'red', 2)).toBe(false);
		expect(isPlayable(redSkip, redDrawTwo, 'red', 2)).toBe(false);
		expect(isPlayable(blueDrawTwo, redWildDrawFour, 'red', 4)).toBe(false);
		expect(isPlayable(redWildDrawFour, redWildDrawFour, 'red', 4)).toBe(true);
	});

	it('richtet sich nach der obersten Draw-Karte, nicht nach der Strafsumme', () => {
		expect(isPlayable(redWildDrawFour, redWildDrawFour, 'red', 6)).toBe(true);
		expect(isPlayable(blueDrawTwo, redWildDrawFour, 'red', 6)).toBe(false);
	});
});

describe('playCard', () => {
	it('legt eine passende Karte ab und gibt den Zug weiter', () => {
		const state = makeState({
			hands: [[red9, blue2], [green7]],
			discard: [red5]
		});

		const next = playCard(state, 0, 'red-9');

		expect(next.players[0].hand).toHaveLength(1);
		expect(topCard(next)?.id).toBe('red-9');
		expect(next.currentPlayer).toBe(1);
		expect(state.players[0].hand).toHaveLength(2);
		expect(topCard(state)?.id).toBe('red-5');
	});

	it('ignoriert nicht passende Karten', () => {
		const state = makeState({
			hands: [[blue2], [green7]],
			discard: [red5]
		});

		expect(playCard(state, 0, 'blue-2')).toBe(state);
	});

	it('überspringt bei Skip die nächste Person', () => {
		const state = makeState({
			hands: [[redSkip, blue2], [green7], [yellow3]],
			discard: [red5]
		});

		const next = playCard(state, 0, 'red-skip');

		expect(next.currentPlayer).toBe(2);
	});

	it('dreht bei Reverse die Richtung und überspringt bei zwei Spielern', () => {
		const twoPlayers = makeState({
			hands: [[redReverse, blue2], [green7]],
			discard: [red5]
		});

		const next = playCard(twoPlayers, 0, 'red-reverse');

		expect(next.direction).toBe(-1);
		expect(next.currentPlayer).toBe(0);
	});

	it('dreht bei Reverse mit drei Spielern zur vorherigen Person', () => {
		const state = makeState({
			hands: [[redReverse, blue2], [green7], [yellow3]],
			discard: [red5]
		});

		const next = playCard(state, 0, 'red-reverse');

		expect(next.direction).toBe(-1);
		expect(next.currentPlayer).toBe(2);
	});

	it('addiert bei Draw Two die offene Strafe und lässt farbunabhängig stapeln', () => {
		const state = makeState({
			hands: [[redDrawTwo, blue2], [blueDrawTwo, green7], [yellow3]],
			discard: [red5]
		});

		const afterDrawTwo = playCard(state, 0, 'red-draw-two');

		expect(afterDrawTwo.pendingDraw).toBe(2);
		expect(afterDrawTwo.currentPlayer).toBe(1);
		expect(playableCards(afterDrawTwo, 1).map((played) => played.id)).toEqual(['blue-draw-two']);

		const afterStack = playCard(afterDrawTwo, 1, 'blue-draw-two');

		expect(afterStack.pendingDraw).toBe(4);
		expect(afterStack.currentPlayer).toBe(2);
	});

	it('erlaubt Draw Two nicht auf eine Wild Draw Four', () => {
		const state = makeState({
			hands: [[blueDrawTwo, redWildDrawFour], [green7]],
			discard: [redWildDrawFour],
			pendingDraw: 4,
			activeColor: 'red'
		});

		expect(playableCards(state, 0).map((played) => played.id)).toEqual(['red-wdf']);
	});

	it('verlangt bei Wild zuerst eine Farbwahl', () => {
		const state = makeState({
			hands: [[wild, blue2], [green7]],
			discard: [red5]
		});

		const pending = playCard(state, 0, 'wild');

		expect(pending.pendingWildCardId).toBe('wild');
		expect(topCard(pending)?.id).toBe('red-5');

		const chosen = chooseWildColor(pending, 0, 'green');

		expect(topCard(chosen)?.id).toBe('wild');
		expect(chosen.activeColor).toBe('green');
		expect(chosen.currentPlayer).toBe(1);
	});

	it('erkennt den Gewinn, bevor die Strafe der letzten Karte wirkt', () => {
		const state = makeState({
			hands: [[redDrawTwo], [green7]],
			discard: [red5]
		});

		const next = playCard(state, 0, 'red-draw-two');

		expect(next.winner).toBe(0);
		expect(next.players[0].hand).toHaveLength(0);
	});
});

describe('drawCard', () => {
	it('zieht nicht, wenn eine passende Karte auf der Hand liegt', () => {
		const state = makeState({
			hands: [[red9], [green7]],
			discard: [red5],
			deck: [yellow3]
		});

		expect(canDraw(state, 0)).toBe(false);
		expect(drawCard(state, 0)).toBe(state);
	});

	it('lässt eine passende gezogene Karte sofort spielen', () => {
		const state = makeState({
			hands: [[blue2], [green7]],
			discard: [red5],
			deck: [red9]
		});

		const next = drawCard(state, 0);

		expect(next.drawnCardId).toBe('red-9');
		expect(next.currentPlayer).toBe(0);
		expect(next.players[0].hand).toHaveLength(2);

		const ended = endTurn(next, 0);

		expect(ended.currentPlayer).toBe(1);
		expect(ended.drawnCardId).toBeNull();
	});

	it('gibt den Zug weiter, wenn die gezogene Karte nicht passt', () => {
		const state = makeState({
			hands: [[blue2], [green7]],
			discard: [red5],
			deck: [green7, yellow3]
		});

		const next = drawCard(state, 0);

		expect(next.drawnCardId).toBeNull();
		expect(next.currentPlayer).toBe(1);
		expect(next.players[0].hand).toHaveLength(2);
	});

	it('mischt den Ablagestapel neu, wenn der Nachziehstapel leer ist', () => {
		const state = makeState({
			hands: [[blue2], [green7]],
			discard: [green7, yellow3, red5],
			deck: []
		});

		const next = drawCard(state, 0);

		expect(next.players[0].hand).toHaveLength(2);
		expect(next.deck).toHaveLength(1);
		expect(next.discard).toHaveLength(1);
		expect(topCard(next)?.id).toBe('red-5');
	});

	it('beendet den Zug ohne Ziehen, wenn gar keine Karte mehr vorhanden ist', () => {
		const state = makeState({
			hands: [[blue2], [green7]],
			discard: [red5],
			deck: []
		});

		const next = drawCard(state, 0);

		expect(next.players[0].hand).toHaveLength(1);
		expect(next.currentPlayer).toBe(1);
	});
});

describe('takePenalty', () => {
	it('nimmt die gesamte offene Strafe auf und lässt die Person noch legen, wenn eine Karte passt', () => {
		const state = makeState({
			hands: [[red5], [blue2], [green7]],
			discard: [redDrawTwo],
			currentPlayer: 1,
			pendingDraw: 4,
			activeColor: 'red',
			deck: [yellow3, green7, red9, blue2, red5]
		});

		const next = takePenalty(state, 1);

		expect(next.players[1].hand).toHaveLength(5);
		expect(next.pendingDraw).toBe(0);
		expect(next.currentPlayer).toBe(1);
		expect(playableCards(next, 1).length).toBeGreaterThan(0);

		const played = playCard(next, 1, 'red-5');
		expect(played.currentPlayer).toBe(2);
		expect(played.players[1].hand).toHaveLength(4);
	});

	it('gibt den Zug weiter, wenn auch nach dem Aufnehmen der Strafe keine Karte passt', () => {
		const state = makeState({
			hands: [[red5], [blue2], [green7]],
			discard: [redDrawTwo],
			currentPlayer: 1,
			pendingDraw: 2,
			activeColor: 'red',
			deck: [yellow3, green7]
		});

		const next = takePenalty(state, 1);

		expect(next.players[1].hand).toHaveLength(3);
		expect(next.pendingDraw).toBe(0);
		expect(next.currentPlayer).toBe(2);
	});
});

describe('Tres-Ruf', () => {
	it('öffnet das Fenster nach der vorletzten Karte der menschlichen Person', () => {
		const state = makeState({
			hands: [[red9, blue2], [green7]],
			discard: [red5]
		});

		const next = playCard(state, 0, 'red-9');

		expect(next.players[0].hand).toHaveLength(1);
		expect(next.tresWindowPlayer).toBe(0);
		expect(next.currentPlayer).toBe(1);
	});

	it('zieht zwei Strafkarten, wenn das Fenster ohne Ruf schließt', () => {
		const state = makeState({
			hands: [[blue2], [green7]],
			discard: [red5],
			currentPlayer: 1,
			tresWindowPlayer: 0,
			deck: [yellow3, green7, red9]
		});

		const next = closeTresWindow(state);

		expect(next.players[0].hand).toHaveLength(3);
		expect(next.tresWindowPlayer).toBeNull();
	});

	it('verfällt ohne Strafe, wenn sich die Handkartenzahl vorher geändert hat', () => {
		const state = makeState({
			hands: [[blue2, green5], [green7]],
			discard: [red5],
			currentPlayer: 1,
			tresWindowPlayer: 0
		});

		const next = closeTresWindow(state);

		expect(next.players[0].hand).toHaveLength(2);
		expect(next.tresWindowPlayer).toBeNull();
	});

	it('verhindert die Strafe, wenn rechtzeitig gerufen wurde', () => {
		const state = makeState({
			hands: [[blue2], [green7]],
			discard: [red5],
			currentPlayer: 1,
			tresWindowPlayer: 0,
			deck: [yellow3, green7]
		});

		const called = callTres(state, 0);

		expect(called.tresWindowPlayer).toBeNull();
		expect(called.lastTresCaller).toBe(0);

		const closed = closeTresWindow(called);

		expect(closed.players[0].hand).toHaveLength(1);
	});

	it('lässt Bots automatisch rufen', () => {
		const state = makeState({
			hands: [[red9], [green5, blue2]],
			discard: [red5],
			currentPlayer: 1
		});

		const next = playCard(state, 1, 'green-5');

		expect(next.players[1].hand).toHaveLength(1);
		expect(next.tresWindowPlayer).toBeNull();
		expect(next.lastTresCaller).toBe(1);
	});

	it('bestraft einen vergessenen Ruf auch, wenn Skip den eigenen Folgezug auslöst', () => {
		const state = makeState({
			hands: [[redSkip, blue2], [green7]],
			discard: [red5],
			deck: [yellow3, green7]
		});

		const next = playCard(state, 0, 'red-skip');

		expect(next.currentPlayer).toBe(0);
		expect(next.tresWindowPlayer).toBe(0);

		const closed = closeTresWindow(next);

		expect(closed.players[0].hand).toHaveLength(3);
		expect(closed.tresWindowPlayer).toBeNull();
	});
});

describe('Punktewertung & Sortierung', () => {
	it('bewertet Zahlenkarten 1:1, Sonderkarten mit 20 und Wild-Karten mit 50 Punkten', () => {
		expect(cardPoints(card('red-0', 'red', 'number', 0))).toBe(0);
		expect(cardPoints(red5)).toBe(5);
		expect(cardPoints(red9)).toBe(9);
		expect(cardPoints(redSkip)).toBe(20);
		expect(cardPoints(redReverse)).toBe(20);
		expect(cardPoints(redDrawTwo)).toBe(20);
		expect(cardPoints(wild)).toBe(50);
		expect(cardPoints(redWildDrawFour)).toBe(50);
	});

	it('summiert eine Hand korrekt', () => {
		expect(handPoints([red5, redSkip, redReverse, redDrawTwo, wild, redWildDrawFour])).toBe(
			5 + 20 + 20 + 20 + 50 + 50
		);
	});

	it('berechnet die Rundenpunkte für den Sieger aus allen Gegnerhänden', () => {
		const state = makeState({
			hands: [
				[],
				[red5, blueDrawTwo],
				[green7, wild, redWildDrawFour]
			],
			discard: [red9],
			winner: 0
		});

		const score = calculateRoundScore(state);

		expect(score).not.toBeNull();
		expect(score?.winner).toBe(0);
		expect(score?.winnerName).toBe('Spieler 1');
		expect(score?.points).toBe(25 + 107);
		expect(score?.breakdown).toHaveLength(2);
		expect(score?.breakdown[0].points).toBe(25);
		expect(score?.breakdown[1].points).toBe(107);
	});

	it('liefert null, solange die Runde noch läuft', () => {
		const state = makeState({
			hands: [[red5], [green7]],
			discard: [red9],
			winner: null
		});

		expect(calculateRoundScore(state)).toBeNull();
	});

	it('sortiert Handkarten nach Farbe, Typ und Wert ohne das Original zu ändern', () => {
		const unsorted = [wild, blue2, redSkip, red5, yellow3, redWildDrawFour];
		const sorted = sortHand(unsorted);

		expect(sorted.map((c) => c.id)).toEqual([
			'red-5',
			'red-skip',
			'yellow-3',
			'blue-2',
			'wild',
			'red-wdf'
		]);
		expect(unsorted[0].id).toBe('wild');
	});
});

describe('Doppelzug (2× identische Zahlenkarten)', () => {
	const red5a = card('red-5-a', 'red', 'number', 5);
	const red5b = card('red-5-b', 'red', 'number', 5);
	const redSkipA = card('red-skip-a', 'red', 'skip');
	const redSkipB = card('red-skip-b', 'red', 'skip');

	it('erkennt identische spielbare Zahlenpaare und ignoriert ungleiche Farben oder Sonderkarten', () => {
		const state = makeState({
			hands: [[red5a, red5b, green5, redSkipA, redSkipB], [blue2]],
			discard: [red9]
		});

		const pairs = playablePairs(state, 0);
		expect(pairs).toHaveLength(1);
		expect(pairs[0].cardIds).toEqual(['red-5-a', 'red-5-b']);
	});

	it('legt beide identischen Zahlenkarten auf einmal ab und erkennt Sieg bei 0 Restkarten', () => {
		const state = makeState({
			hands: [[red5a, red5b], [blue2]],
			discard: [red9]
		});

		const next = playPair(state, 0, ['red-5-a', 'red-5-b']);

		expect(next.winner).toBe(0);
		expect(next.players[0].hand).toHaveLength(0);
		expect(next.discard).toHaveLength(3);
	});

	it('öffnet das Tres-Fenster, wenn nach dem Doppelzug genau 1 Karte bleibt', () => {
		const state = makeState({
			hands: [[red5a, red5b, blue2], [green7]],
			discard: [red9]
		});

		const next = playPair(state, 0, ['red-5-a', 'red-5-b']);

		expect(next.players[0].hand).toHaveLength(1);
		expect(next.tresWindowPlayer).toBe(0);
		expect(next.currentPlayer).toBe(1);
	});

	it('lehnt ungültige Paare (verschiedene Farben oder Sonderkarten) ab', () => {
		const state = makeState({
			hands: [[red5a, green5, redSkipA, redSkipB], [blue2]],
			discard: [red9]
		});

		expect(playPair(state, 0, ['red-5-a', 'green-5'])).toBe(state);
		expect(playPair(state, 0, ['red-skip-a', 'red-skip-b'])).toBe(state);
	});
});

describe('timeoutTurn (10-Sekunden-Zugtimer)', () => {
	it('zieht 1 Strafkarte und gibt den Zug an die nächste Person weiter', () => {
		const state = makeState({
			hands: [[blue2], [green7]],
			discard: [red5],
			currentPlayer: 0,
			deck: [yellow3, red9]
		});

		const next = timeoutTurn(state, 0);

		expect(next.players[0].hand).toHaveLength(2);
		expect(next.currentPlayer).toBe(1);
		expect(next.lastAction).toContain('Zeit abgelaufen');
	});

	it('addiert eine offene Zugstrafe zur Zeitstrafkarte und bricht offene Farbwahl ab', () => {
		const state = makeState({
			hands: [[wild], [green7]],
			discard: [redDrawTwo],
			currentPlayer: 0,
			pendingDraw: 2,
			pendingWildCardId: 'wild',
			activeColor: 'red',
			deck: [yellow3, red9, blue2, red5]
		});

		const next = timeoutTurn(state, 0);

		expect(next.players[0].hand).toHaveLength(4);
		expect(next.pendingDraw).toBe(0);
		expect(next.pendingWildCardId).toBeNull();
		expect(next.currentPlayer).toBe(1);
	});
});
