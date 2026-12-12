import { Component, HostListener, computed, inject, signal } from '@angular/core';
import { CardComponent } from './card/card';
import { RulesDialogComponent } from './rules-dialog/rules-dialog';
import { StatsDialogComponent } from './stats-dialog/stats-dialog';
import { MultiplayerComponent } from './multiplayer/multiplayer';
import { MultiplayerService } from './multiplayer/multiplayer.service';
import { Card, COLOR_NAMES, COLOR_SYMBOLS, COLORS, cardDescription, cardLabel } from '../../shared/game/cards';
import { BOT_DIFFICULTIES, BotDifficulty, DIFFICULTY_NAMES } from '../../shared/game/bot';
import { GameService } from './game/game.service';
import {
	canDraw as canDrawFromState,
	canEndTurn as canEndTurnFromState,
	mustTakePenalty as mustTakePenaltyFromState,
	playableCards,
	topCard
} from '../../shared/game/game-logic';

const CARD_BACK: Card = { id: 'back', color: 'wild', type: 'wild', value: null };

@Component({
	selector: 'app-root',
	imports: [CardComponent, RulesDialogComponent, StatsDialogComponent, MultiplayerComponent],
	templateUrl: './app.html',
	styleUrl: './app.scss'
})
export class App {
	private readonly game = inject(GameService);
	private readonly multiplayer = inject(MultiplayerService);

	readonly state = this.game.state;
	readonly colors = COLORS;
	readonly colorNames = COLOR_NAMES;
	readonly colorSymbols = COLOR_SYMBOLS;
	readonly cardBack = CARD_BACK;
	readonly showRules = signal(false);
	readonly showStats = signal(false);
	readonly showMultiplayer = signal(false);
	readonly botOptions = [1, 2, 3] as const;
	readonly difficulties: readonly BotDifficulty[] = BOT_DIFFICULTIES;
	readonly difficultyNames = DIFFICULTY_NAMES;
	readonly botCount = this.game.botCount;
	readonly difficulty = this.game.difficulty;
	readonly lastResult = this.game.lastResult;

	readonly top = computed(() => {
		const state = this.state();
		return state ? topCard(state) : undefined;
	});

	readonly opponents = computed(() => this.state()?.players.filter((player) => !player.isHuman) ?? []);

	readonly humanPlayableIds = computed(() => {
		const state = this.state();
		if (!state) {
			return new Set<string>();
		}
		return new Set(playableCards(state, 0).map((card) => card.id));
	});

	readonly isHumanTurn = computed(() => this.state()?.currentPlayer === 0);
	readonly hasWinner = computed(() => this.state()?.winner !== null);

	readonly canDraw = computed(() => {
		const state = this.state();
		return state !== null && canDrawFromState(state, 0);
	});

	readonly mustTakePenalty = computed(() => {
		const state = this.state();
		return state !== null && mustTakePenaltyFromState(state, 0);
	});

	readonly canEndTurn = computed(() => {
		const state = this.state();
		return state !== null && canEndTurnFromState(state, 0);
	});

	readonly pendingDraw = computed(() => this.state()?.pendingDraw ?? 0);
	readonly deckCount = computed(() => this.state()?.deck.length ?? 0);

	readonly currentPlayerName = computed(() => {
		const state = this.state();
		return state ? state.players[state.currentPlayer].name : '';
	});

	readonly winnerName = computed(() => {
		const state = this.state();
		return state && state.winner !== null ? state.players[state.winner].name : null;
	});

	readonly currentWildCard = computed(() => {
		const state = this.state();
		if (!state || state.pendingWildCardId === null) {
			return null;
		}
		return state.players[0].hand.find((card) => card.id === state.pendingWildCardId) ?? null;
	});

	readonly directionHint = computed(() =>
		this.state()?.direction === -1 ? 'Richtung: gegen den Uhrzeigersinn' : 'Richtung: im Uhrzeigersinn'
	);

	readonly tresOpen = computed(() => this.state()?.tresWindowPlayer === 0);

	readonly tresAnnouncement = computed(() => {
		const state = this.state();
		if (!state || state.lastTresCaller === null) {
			return null;
		}
		const caller = state.players[state.lastTresCaller];
		return caller.isHuman ? 'Du hast „Tres!" gerufen.' : `${caller.name} ruft „Tres!"`;
	});

	readonly lastResultText = computed(() => {
		const result = this.lastResult();
		if (!result) {
			return null;
		}
		const bots = result.botCount === 1 ? '1 Bot' : `${result.botCount} Bots`;
		const outcome = result.won ? 'Sieg' : 'Niederlage';
		return `${outcome} gegen ${bots} auf ${DIFFICULTY_NAMES[result.difficulty]}`;
	});

	constructor() {
		if (this.multiplayer.resume()) {
			this.showMultiplayer.set(true);
		}
	}

	start(): void {
		this.game.startGame();
	}

	selectBots(count: number): void {
		this.game.selectBotCount(count);
	}

	selectDifficulty(difficulty: BotDifficulty): void {
		this.game.selectDifficulty(difficulty);
	}

	callTres(): void {
		this.game.callHumanTres();
	}

	@HostListener('document:keydown.escape')
	handleEscape(): void {
		if (this.showStats()) {
			this.showStats.set(false);
			return;
		}
		if (this.currentWildCard()) {
			this.cancelColor();
			return;
		}
		this.showRules.set(false);
	}

	play(cardId: string): void {
		this.game.playHumanCard(cardId);
	}

	draw(): void {
		this.game.drawHumanCard();
	}

	endTurn(): void {
		this.game.endHumanTurn();
	}

	takePenalty(): void {
		this.game.takeHumanPenalty();
	}

	chooseColor(color: (typeof COLORS)[number]): void {
		this.game.chooseHumanColor(color);
	}

	cancelColor(): void {
		this.game.cancelHumanColorChoice();
	}

	newRound(): void {
		this.game.newRound();
	}

	backToStart(): void {
		this.game.backToStart();
	}

	isPlayable(cardId: string): boolean {
		return this.humanPlayableIds().has(cardId);
	}

	handCardLabel(card: Card): string {
		return cardLabel(card);
	}

	handCardAria(card: Card): string {
		const description = cardDescription(card);
		const label = this.handCardLabel(card);
		return description ? `${label}. ${description}` : label;
	}

	handCardTooltip(card: Card): string {
		return cardDescription(card);
	}
}
