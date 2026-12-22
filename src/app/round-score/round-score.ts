import { Celebration } from '../shared/celebration';
import { Component, computed, input } from '@angular/core';
import {
	Card,
	COLOR_SYMBOLS,
	cardLabel,
	cardPoints,
	cardShortSymbol
} from '../../../shared/game/cards';
import { RoundScore } from '../../../shared/game/game-logic';

export interface ScoreRow {
	readonly id: number;
	readonly name: string;
	readonly score: number;
	readonly isSelf: boolean;
	readonly isWinner: boolean;
	readonly roundDelta: number;
}

@Component({
	selector: 'app-round-score',
	imports: [Celebration],
	templateUrl: './round-score.html',
	styleUrl: './round-score.scss'
})
export class RoundScoreComponent {
	readonly roundScore = input<RoundScore | null>(null);
	readonly scoreboard = input<readonly ScoreRow[]>([]);
	readonly roundNumber = input<number>(1);

	readonly sortedBoard = computed(() =>
		[...this.scoreboard()].sort((a, b) => b.score - a.score || a.id - b.id)
	);

	readonly colorSymbols = COLOR_SYMBOLS;

	cardSymbol(card: Card): string {
		return cardShortSymbol(card);
	}

	points(card: Card): number {
		return cardPoints(card);
	}

	cardAria(card: Card): string {
		const pts = cardPoints(card);
		return `${cardLabel(card)}: ${pts} ${pts === 1 ? 'Punkt' : 'Punkte'}`;
	}

	colorSymbol(card: Card): string {
		return card.color === 'wild' ? '✦' : COLOR_SYMBOLS[card.color];
	}

	cardCountLabel(count: number): string {
		return count === 1 ? '1 Karte' : `${count} Karten`;
	}
}
