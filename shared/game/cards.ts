export type CardColor = 'red' | 'yellow' | 'green' | 'blue';
export type CardFaceColor = CardColor | 'wild';
export type CardType = 'number' | 'skip' | 'reverse' | 'draw-two' | 'wild' | 'wild-draw-four';

export interface Card {
	readonly id: string;
	readonly color: CardFaceColor;
	readonly type: CardType;
	readonly value: number | null;
}

export const COLORS: readonly CardColor[] = ['red', 'yellow', 'green', 'blue'];

export const COLOR_NAMES: Record<CardColor, string> = {
	red: 'Rot',
	yellow: 'Gelb',
	green: 'Grün',
	blue: 'Blau'
};

export const COLOR_SYMBOLS: Record<CardColor, string> = {
	red: '●',
	yellow: '▲',
	green: '■',
	blue: '◆'
};

export const ACTION_CARD_POINTS = 20;
export const WILD_CARD_POINTS = 50;

/**
 * Punktewert einer Karte:
 * - Zahlenkarten 0–9: Kartenwert (1:1)
 * - Sonderkarten (Aussetzen, Drehen, +2): 20 Punkte
 * - Wild-Karten (Farbe wählen, +4): 50 Punkte
 */
export function cardPoints(card: Card): number {
	switch (card.type) {
		case 'number':
			return card.value ?? 0;
		case 'skip':
		case 'reverse':
		case 'draw-two':
			return ACTION_CARD_POINTS;
		case 'wild':
		case 'wild-draw-four':
			return WILD_CARD_POINTS;
	}
}

/** Summiert die Punktewerte aller Karten auf einer Hand. */
export function handPoints(hand: readonly Card[]): number {
	let total = 0;
	for (const card of hand) {
		total += cardPoints(card);
	}
	return total;
}

const COLOR_SORT_ORDER: Record<CardFaceColor, number> = {
	red: 0,
	yellow: 1,
	green: 2,
	blue: 3,
	wild: 4
};

const TYPE_SORT_ORDER: Record<CardType, number> = {
	number: 0,
	skip: 1,
	reverse: 2,
	'draw-two': 3,
	wild: 4,
	'wild-draw-four': 5
};

/** Sortiert Handkarten nach Farbe, Kartentyp und Zahlenwert (ohne das Original zu verändern). */
export function sortHand(hand: readonly Card[]): Card[] {
	return [...hand].sort((a, b) => {
		const colorDiff = COLOR_SORT_ORDER[a.color] - COLOR_SORT_ORDER[b.color];
		if (colorDiff !== 0) {
			return colorDiff;
		}
		const typeDiff = TYPE_SORT_ORDER[a.type] - TYPE_SORT_ORDER[b.type];
		if (typeDiff !== 0) {
			return typeDiff;
		}
		return (a.value ?? 0) - (b.value ?? 0);
	});
}

/** Kurze Kartenbezeichnung für kompakte Anzeigen (z. B. Punkte-Aufschlüsselung). */
export function cardShortSymbol(card: Card): string {
	switch (card.type) {
		case 'number':
			return String(card.value ?? 0);
		case 'skip':
			return '⊘';
		case 'reverse':
			return '⇄';
		case 'draw-two':
			return '+2';
		case 'wild':
			return '★';
		case 'wild-draw-four':
			return '+4';
	}
}

/** Anzeigename einer Karte. */
export function cardLabel(card: Card): string {
	const color = card.color === 'wild' ? 'Wild' : COLOR_NAMES[card.color];
	switch (card.type) {
		case 'number':
			return `${color} ${card.value}`;
		case 'skip':
			return `${color} Aussetzen`;
		case 'reverse':
			return `${color} Drehen`;
		case 'draw-two':
			return `${color} Nachziehen zwei`;
		case 'wild':
			return 'Wild Farbe wählen';
		case 'wild-draw-four':
			return 'Wild Farbe plus vier';
	}
}

/** Kurze Erklärung einer Sonderkarte; für Zahlen leer. */
export function cardDescription(card: Card): string {
	switch (card.type) {
		case 'number':
			return '';
		case 'skip':
			return 'Aussetzen: Die nächste Person setzt aus.';
		case 'reverse':
			return 'Drehen: Die Spielrichtung wechselt. Bei zwei Spielern setzt die nächste Person aus.';
		case 'draw-two':
			return 'Nachziehen: Die nächste Person nimmt 2 Karten (darf danach noch legen).';
		case 'wild':
			return 'Farbe wählen: Du bestimmst die neue aktuelle Farbe.';
		case 'wild-draw-four':
			return 'Farbe + 4: Du wählst die Farbe, die nächste Person nimmt 4 Karten (darf danach noch legen).';
	}
}

/** Erzeugt das vollständige tres-Deck (108 Karten). */
export function createDeck(): Card[] {
	const cards: Card[] = [];

	for (const color of COLORS) {
		cards.push({ id: `${color}-number-0`, color, type: 'number', value: 0 });
		for (let value = 1; value <= 9; value++) {
			cards.push({ id: `${color}-number-${value}-a`, color, type: 'number', value });
			cards.push({ id: `${color}-number-${value}-b`, color, type: 'number', value });
		}
		for (const type of ['skip', 'reverse', 'draw-two'] as const) {
			cards.push({ id: `${color}-${type}-a`, color, type, value: null });
			cards.push({ id: `${color}-${type}-b`, color, type, value: null });
		}
	}

	for (let copy = 0; copy < 4; copy++) {
		cards.push({ id: `wild-${copy}`, color: 'wild', type: 'wild', value: null });
		cards.push({ id: `wild-draw-four-${copy}`, color: 'wild', type: 'wild-draw-four', value: null });
	}

	return cards;
}

/** Fisher-Yates-Mischung. Die Zufallsquelle ist injizierbar, damit Tests reproduzierbar sind. */
export function shuffle<T>(items: readonly T[], random: () => number = Math.random): T[] {
	const result = [...items];
	for (let index = result.length - 1; index > 0; index--) {
		const swapIndex = Math.floor(random() * (index + 1));
		[result[index], result[swapIndex]] = [result[swapIndex], result[index]];
	}
	return result;
}
