import { Card, CardColor, CardType, COLOR_NAMES, cardLabel, createDeck, handPoints, shuffle } from './cards';

export const HAND_SIZE = 7;
export const TURN_TIMEOUT_MS = 10_000;

export interface Player {
	readonly id: number;
	readonly name: string;
	readonly isHuman: boolean;
	readonly hand: readonly Card[];
}

export interface OpponentHandScore {
	readonly playerId: number;
	readonly name: string;
	readonly cardCount: number;
	readonly points: number;
	readonly cards: readonly Card[];
}

export interface RoundScore {
	readonly winner: number;
	readonly winnerName: string;
	readonly points: number;
	readonly breakdown: readonly OpponentHandScore[];
}

export type Direction = 1 | -1;

export interface GameState {
	readonly players: readonly Player[];
	readonly deck: readonly Card[];
	readonly discard: readonly Card[];
	readonly currentPlayer: number;
	readonly direction: Direction;
	readonly activeColor: CardColor;
	/** Summe aller offenen Strafkarten (0 = keine offene Strafe). */
	readonly pendingDraw: number;
	/** Karte, die gerade gezogen wurde und noch gelegt werden darf. */
	readonly drawnCardId: string | null;
	/** Wild-Karte, die auf die Farbwahl wartet. */
	readonly pendingWildCardId: string | null;
	/** Die Person, die nur noch eine Karte hat und noch „Tres!" rufen darf. */
	readonly tresWindowPlayer: number | null;
	/** Person, die zuletzt „Tres!" gerufen hat (für die Anzeige). */
	readonly lastTresCaller: number | null;
	/** Kurze Beschreibung der letzten Spielaktion. */
	readonly lastAction?: string | null;
	readonly winner: number | null;
}

/** Startet eine Partie: 7 Karten je Spieler:in, Startkarte ist immer eine Zahlkarte. */
export function createGame(names: readonly string[], random: () => number = Math.random): GameState {
	if (names.length < 2) {
		throw new Error('tres braucht mindestens zwei Spieler.');
	}

	let deck = shuffle(createDeck(), random);
	const returnedCards: Card[] = [];
	let startCard: Card | undefined;

	while (deck.length > 0) {
		const candidate = deck.pop()!;
		if (candidate.type === 'number') {
			startCard = candidate;
			break;
		}
		returnedCards.push(candidate);
	}

	if (!startCard) {
		throw new Error('Keine Zahlkarte als Startkarte gefunden.');
	}

	deck = shuffle([...deck, ...returnedCards], random);

	const hands: Card[][] = names.map(() => []);
	for (let round = 0; round < HAND_SIZE; round++) {
		for (let player = 0; player < names.length; player++) {
			hands[player].push(deck.pop()!);
		}
	}

	const players: Player[] = names.map((name, index) => ({
		id: index,
		name,
		isHuman: index === 0,
		hand: hands[index]
	}));

	const startingPlayer = Math.floor(random() * names.length);

	return {
		players,
		deck,
		discard: [startCard],
		currentPlayer: startingPlayer,
		direction: 1,
		activeColor: startCard.color as CardColor,
		pendingDraw: 0,
		drawnCardId: null,
		pendingWildCardId: null,
		tresWindowPlayer: null,
		lastTresCaller: null,
		lastAction: null,
		winner: null
	};
}

/**
 * Berechnet die Punktewertung einer beendeten Runde:
 * Der Sieger erhält die Summe aller Kartenwerte auf den Händen der Gegner.
 */
export function calculateRoundScore(state: GameState): RoundScore | null {
	if (state.winner === null) {
		return null;
	}
	const winnerPlayer = state.players[state.winner];
	if (!winnerPlayer) {
		return null;
	}

	const breakdown: OpponentHandScore[] = [];
	let points = 0;
	for (const player of state.players) {
		if (player.id === state.winner) {
			continue;
		}
		const playerPoints = handPoints(player.hand);
		points += playerPoints;
		breakdown.push({
			playerId: player.id,
			name: player.name,
			cardCount: player.hand.length,
			points: playerPoints,
			cards: player.hand
		});
	}

	return {
		winner: state.winner,
		winnerName: winnerPlayer.name,
		points,
		breakdown
	};
}

export function topCard(state: GameState): Card | undefined {
	return state.discard[state.discard.length - 1];
}

/**
 * Prüft, ob eine Karte auf die aktuelle Situation passt.
 * Bei offener Strafe sind ausschließlich stapelbare Draw-Karten erlaubt.
 */
export function isPlayable(card: Card, top: Card, activeColor: CardColor, pendingDraw: number): boolean {
	if (pendingDraw > 0) {
		// Maßgeblich ist die Strafe der obersten Draw-Karte, nicht die Summe.
		const topPenalty = drawAmount(top);
		const cardPenalty = drawAmount(card);
		return cardPenalty > 0 && cardPenalty >= topPenalty;
	}

	if (card.color === 'wild') {
		return true;
	}
	if (card.color === activeColor) {
		return true;
	}
	if (card.type === 'number' && top.type === 'number' && top.value === card.value) {
		return true;
	}
	return card.type !== 'number' && card.type === top.type;
}

export function playableCards(state: GameState, playerIndex: number): readonly Card[] {
	if (state.winner !== null || state.currentPlayer !== playerIndex || state.pendingWildCardId !== null) {
		return [];
	}
	const top = topCard(state);
	if (!top) {
		return [];
	}
	return state.players[playerIndex].hand.filter((card) =>
		isPlayable(card, top, state.activeColor, state.pendingDraw)
	);
}

/** Kann die Person in dieser Situation überhaupt ziehen? */
export function canDraw(state: GameState, playerIndex: number): boolean {
	return (
		state.winner === null &&
		state.currentPlayer === playerIndex &&
		state.pendingDraw === 0 &&
		state.pendingWildCardId === null &&
		state.drawnCardId === null &&
		playableCards(state, playerIndex).length === 0
	);
}

/**
 * Legt eine Karte. Bei Wild-Karten ohne Farbwahl wartet der Zustand auf `chooseWildColor`.
 * Ungültige Züge geben den Zustand unverändert zurück.
 */
export function playCard(
	state: GameState,
	playerIndex: number,
	cardId: string,
	chosenColor?: CardColor
): GameState {
	if (state.winner !== null || state.currentPlayer !== playerIndex) {
		return state;
	}

	const player = state.players[playerIndex];
	const card = player.hand.find((handCard) => handCard.id === cardId);
	const top = topCard(state);
	if (!card || !top || !isPlayable(card, top, state.activeColor, state.pendingDraw)) {
		return state;
	}
	if (state.pendingWildCardId !== null && state.pendingWildCardId !== cardId) {
		return state;
	}

	const isWild = card.color === 'wild';
	if (isWild && chosenColor === undefined) {
		return { ...state, pendingWildCardId: card.id };
	}

	const hand = player.hand.filter((handCard) => handCard.id !== cardId);
	const players = state.players.map((current, index) =>
		index === playerIndex ? { ...current, hand } : current
	);
	const pendingDraw = isDrawCard(card) ? state.pendingDraw + drawAmount(card) : state.pendingDraw;

	const oneCardLeft = hand.length === 1;
	const chosenColorLabel = isWild ? ` (${COLOR_NAMES[chosenColor!]})` : '';
	const actionText = `${player.name} legt ${cardLabel(card)}${chosenColorLabel}.`;
	const nextState: GameState = {
		...state,
		players,
		discard: [...state.discard, card],
		pendingDraw,
		activeColor: isWild ? chosenColor! : card.color,
		drawnCardId: null,
		pendingWildCardId: null,
		tresWindowPlayer: oneCardLeft && player.isHuman ? playerIndex : null,
		lastTresCaller: oneCardLeft && !player.isHuman ? playerIndex : null,
		lastAction: actionText
	};

	if (hand.length === 0) {
		return { ...nextState, winner: playerIndex };
	}

	let direction = state.direction;
	let steps = 1;
	if (card.type === 'skip') {
		steps = 2;
	} else if (card.type === 'reverse') {
		direction = (state.direction * -1) as Direction;
		steps = state.players.length === 2 ? 2 : 1;
	}

	return {
		...nextState,
		direction,
		currentPlayer: nextPlayer(state.currentPlayer, steps, direction, state.players.length)
	};
}

export interface PlayablePair {
	readonly cardIds: readonly [string, string];
	readonly card: Card;
}

/** Findet alle spielbaren Zwillingspaare (2 identische Zahlenkarten gleicher Farbe) auf der Hand. */
export function playablePairsFromHand(
	hand: readonly Card[],
	top: Card | undefined,
	activeColor: CardColor,
	pendingDraw: number
): readonly PlayablePair[] {
	if (!top || pendingDraw > 0) {
		return [];
	}
	const buckets = new Map<string, Card[]>();
	for (const card of hand) {
		if (card.type !== 'number' || card.value === null) {
			continue;
		}
		if (!isPlayable(card, top, activeColor, 0)) {
			continue;
		}
		const key = `${card.color}:${card.value}`;
		const list = buckets.get(key);
		if (list) {
			list.push(card);
		} else {
			buckets.set(key, [card]);
		}
	}

	const pairs: PlayablePair[] = [];
	for (const cards of buckets.values()) {
		if (cards.length >= 2) {
			pairs.push({
				cardIds: [cards[0].id, cards[1].id],
				card: cards[0]
			});
		}
	}
	return pairs;
}

export function playablePairs(state: GameState, playerIndex: number): readonly PlayablePair[] {
	if (
		state.winner !== null ||
		state.currentPlayer !== playerIndex ||
		state.pendingWildCardId !== null ||
		state.pendingDraw > 0
	) {
		return [];
	}
	return playablePairsFromHand(
		state.players[playerIndex].hand,
		topCard(state),
		state.activeColor,
		state.pendingDraw
	);
}

/**
 * Legt zwei identische Zahlenkarten (gleiche Farbe und gleiche Zahl) gleichzeitig ab.
 * Ungültige Züge geben den Zustand unverändert zurück.
 */
export function playPair(
	state: GameState,
	playerIndex: number,
	cardIds: readonly [string, string]
): GameState {
	if (
		state.winner !== null ||
		state.currentPlayer !== playerIndex ||
		state.pendingWildCardId !== null ||
		state.pendingDraw > 0
	) {
		return state;
	}
	if (cardIds[0] === cardIds[1]) {
		return state;
	}

	const player = state.players[playerIndex];
	const first = player.hand.find((handCard) => handCard.id === cardIds[0]);
	const second = player.hand.find((handCard) => handCard.id === cardIds[1]);
	const top = topCard(state);
	if (
		!first ||
		!second ||
		!top ||
		first.type !== 'number' ||
		second.type !== 'number' ||
		first.color !== second.color ||
		first.value !== second.value ||
		!isPlayable(first, top, state.activeColor, 0)
	) {
		return state;
	}

	const hand = player.hand.filter(
		(handCard) => handCard.id !== first.id && handCard.id !== second.id
	);
	const players = state.players.map((current, index) =>
		index === playerIndex ? { ...current, hand } : current
	);
	const oneCardLeft = hand.length === 1;
	const nextState: GameState = {
		...state,
		players,
		discard: [...state.discard, first, second],
		activeColor: first.color as CardColor,
		drawnCardId: null,
		pendingWildCardId: null,
		tresWindowPlayer: oneCardLeft && player.isHuman ? playerIndex : null,
		lastTresCaller: oneCardLeft && !player.isHuman ? playerIndex : null,
		lastAction: `${player.name} legt 2× ${cardLabel(first)} ab!`
	};

	if (hand.length === 0) {
		return { ...nextState, winner: playerIndex };
	}

	return {
		...nextState,
		currentPlayer: nextPlayer(state.currentPlayer, 1, state.direction, state.players.length)
	};
}

/** Schließt die Farbwahl einer Wild-Karte ab. */
export function chooseWildColor(state: GameState, playerIndex: number, color: CardColor): GameState {
	if (state.pendingWildCardId === null || state.currentPlayer !== playerIndex) {
		return state;
	}
	return playCard(state, playerIndex, state.pendingWildCardId, color);
}

/** Bricht die Farbwahl ab; die Wild-Karte bleibt auf der Hand. */
export function cancelWildChoice(state: GameState): GameState {
	if (state.pendingWildCardId === null) {
		return state;
	}
	return { ...state, pendingWildCardId: null };
}

/** Die betroffene Person ruft „Tres!" und vermeidet so die Strafkarten. */
export function callTres(state: GameState, playerIndex: number): GameState {
	if (state.tresWindowPlayer !== playerIndex) {
		return state;
	}
	const player = state.players[playerIndex];
	return {
		...state,
		tresWindowPlayer: null,
		lastTresCaller: playerIndex,
		lastAction: `${player.name} ruft „Tres!"`
	};
}

/**
 * Schließt das „Tres!"-Fenster. Wurde nicht gerufen und hat die Person weiterhin
 * genau eine Karte, zieht sie zwei Strafkarten. Ändert sich die Handkartenzahl
 * vorher (etwa durch eine Strafe), verfällt der Ruf ohne Strafe.
 */
export function closeTresWindow(state: GameState): GameState {
	const playerIndex = state.tresWindowPlayer;
	if (playerIndex === null) {
		return state;
	}
	const player = state.players[playerIndex];
	if (state.winner !== null || player.hand.length !== 1) {
		return { ...state, tresWindowPlayer: null };
	}

	const taken = takeCards(state.deck, state.discard, 2);
	const players = addCardsToHand(state.players, playerIndex, taken.cards);
	return {
		...state,
		players,
		deck: taken.deck,
		discard: taken.discard,
		tresWindowPlayer: null,
		lastAction: `${player.name} hat „Tres!" vergessen (+${taken.cards.length} Karten).`
	};
}

/** Darf die Person nach einem Zug den Zug beenden? */
export function canEndTurn(state: GameState, playerIndex: number): boolean {
	return state.winner === null && state.currentPlayer === playerIndex && state.drawnCardId !== null;
}

/** Liegt für die Person eine offene Strafe vor? */
export function mustTakePenalty(state: GameState, playerIndex: number): boolean {
	return state.winner === null && state.currentPlayer === playerIndex && state.pendingDraw > 0;
}

/**
 * Zieht genau eine Karte, wenn keine passende Karte auf der Hand ist.
 * Passt die gezogene Karte, darf sie noch gelegt werden, sonst endet der Zug.
 */
export function drawCard(state: GameState, playerIndex: number): GameState {
	if (!canDraw(state, playerIndex)) {
		return state;
	}

	const player = state.players[playerIndex];
	const taken = takeCards(state.deck, state.discard, 1);
	if (taken.cards.length === 0) {
		return advanceTurn(
			{
				...state,
				deck: taken.deck,
				discard: taken.discard,
				lastTresCaller: null,
				lastAction: `${player.name} kann nicht ziehen (Stapel leer).`
			},
			1
		);
	}

	const drawn = taken.cards[0];
	const players = addCardsToHand(state.players, playerIndex, [drawn]);
	const top = topCard({ ...state, discard: taken.discard })!;
	const drawnState: GameState = {
		...state,
		players,
		deck: taken.deck,
		discard: taken.discard,
		lastTresCaller: null,
		lastAction: `${player.name} zieht eine Karte.`
	};

	if (isPlayable(drawn, top, state.activeColor, 0)) {
		return { ...drawnState, drawnCardId: drawn.id };
	}
	return advanceTurn(drawnState, 1);
}

/** Beendet den Zug, nachdem eine passende Karte gezogen, aber nicht gelegt wurde. */
export function endTurn(state: GameState, playerIndex: number): GameState {
	if (!canEndTurn(state, playerIndex)) {
		return state;
	}
	const player = state.players[playerIndex];
	return advanceTurn({ ...state, drawnCardId: null, lastAction: `${player.name} beendet den Zug.` }, 1);
}

/**
 * Nimmt die gesamte offene Strafe auf. Hat die Person danach eine passende Karte,
 * bleibt sie am Zug und darf noch legen; sonst geht der Zug weiter.
 */
export function takePenalty(state: GameState, playerIndex: number): GameState {
	if (!mustTakePenalty(state, playerIndex)) {
		return state;
	}

	const player = state.players[playerIndex];
	const taken = takeCards(state.deck, state.discard, state.pendingDraw);
	const players = addCardsToHand(state.players, playerIndex, taken.cards);
	const afterPenalty: GameState = {
		...state,
		players,
		deck: taken.deck,
		discard: taken.discard,
		pendingDraw: 0,
		drawnCardId: null,
		lastTresCaller: null,
		lastAction: `${player.name} nimmt ${taken.cards.length} Strafkarten auf.`
	};

	if (playableCards(afterPenalty, playerIndex).length > 0) {
		return afterPenalty;
	}

	return advanceTurn(
		{
			...afterPenalty,
			lastAction: `${player.name} nimmt ${taken.cards.length} Strafkarten auf (keine passende Karte).`
		},
		1
	);
}

/**
 * Zeitlimit (10 s) abgelaufen: zieht eine Strafkarte (plus ggf. offene Zugstrafe)
 * und gibt den Zug an die nächste Person weiter.
 */
export function timeoutTurn(state: GameState, playerIndex: number): GameState {
	if (state.winner !== null || state.currentPlayer !== playerIndex) {
		return state;
	}

	let current = state;
	if (current.tresWindowPlayer !== null) {
		current = closeTresWindow(current);
	}

	const player = current.players[playerIndex];
	const drawCount = current.pendingDraw > 0 ? current.pendingDraw + 1 : 1;
	const taken = takeCards(current.deck, current.discard, drawCount);
	const players = addCardsToHand(current.players, playerIndex, taken.cards);
	const cardWord = taken.cards.length === 1 ? 'Strafkarte' : 'Strafkarten';

	return advanceTurn(
		{
			...current,
			players,
			deck: taken.deck,
			discard: taken.discard,
			pendingDraw: 0,
			drawnCardId: null,
			pendingWildCardId: null,
			lastTresCaller: null,
			lastAction: `${player.name}: Zeit abgelaufen (+${taken.cards.length} ${cardWord}).`
		},
		1
	);
}

function advanceTurn(state: GameState, steps: number): GameState {
	return {
		...state,
		currentPlayer: nextPlayer(state.currentPlayer, steps, state.direction, state.players.length)
	};
}

function nextPlayer(current: number, steps: number, direction: Direction, playerCount: number): number {
	return (((current + direction * steps) % playerCount) + playerCount) % playerCount;
}

function isDrawCard(card: Card): boolean {
	return card.type === 'draw-two' || card.type === 'wild-draw-four';
}

function drawAmount(card: Card): number {
	if (card.type === 'draw-two') {
		return 2;
	}
	if (card.type === 'wild-draw-four') {
		return 4;
	}
	return 0;
}

function addCardsToHand(
	players: readonly Player[],
	playerIndex: number,
	cards: readonly Card[]
): readonly Player[] {
	return players.map((player, index) =>
		index === playerIndex ? { ...player, hand: [...player.hand, ...cards] } : player
	);
}

/**
 * Nimmt Karten von oben vom Nachziehstapel. Ist er leer, wird der Ablagestapel
 * (ohne oberste Karte) neu gemischt. Reicht der Vorrat nicht, werden so viele
 * Karten genommen, wie vorhanden sind.
 */
function takeCards(
	deckIn: readonly Card[],
	discardIn: readonly Card[],
	count: number
): { cards: Card[]; deck: Card[]; discard: Card[] } {
	let deck = [...deckIn];
	let discard = [...discardIn];
	const cards: Card[] = [];

	while (cards.length < count) {
		if (deck.length === 0) {
			if (discard.length <= 1) {
				break;
			}
			const top = discard[discard.length - 1];
			deck = shuffle(discard.slice(0, -1));
			discard = [top];
		}
		const card = deck.pop();
		if (!card) {
			break;
		}
		cards.push(card);
	}

	return { cards, deck, discard };
}

export type { CardType };
