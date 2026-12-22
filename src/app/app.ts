import { cardFlights } from './shared/card-flights';
import { Component, DestroyRef, HostListener, computed, inject, signal } from '@angular/core';
import { CardComponent } from './card/card';
import { RulesDialogComponent } from './rules-dialog/rules-dialog';
import { StatsDialogComponent } from './stats-dialog/stats-dialog';
import { ColorDialogComponent } from './color-dialog/color-dialog';
import { DirectionIndicatorComponent } from './direction-indicator/direction-indicator';
import { TresStampComponent, TresStampEvent } from './tres-stamp/tres-stamp';
import { TurnTimerComponent } from './turn-timer/turn-timer';
import { MultiplayerComponent } from './multiplayer/multiplayer';
import { MultiplayerService } from './multiplayer/multiplayer.service';
import { RoundScoreComponent, ScoreRow } from './round-score/round-score';
import {
	Card,
	COLOR_NAMES,
	COLOR_SYMBOLS,
	COLORS,
	cardDescription,
	cardLabel,
	cardPoints,
	handPoints,
	sortHand
} from '../../shared/game/cards';
import { BOT_DIFFICULTIES, BotDifficulty, DIFFICULTY_NAMES } from '../../shared/game/bot';
import { GameService } from './game/game.service';
import { SoundService } from './game/sound.service';
import {
	canDraw as canDrawFromState,
	canEndTurn as canEndTurnFromState,
	mustTakePenalty as mustTakePenaltyFromState,
	playableCards,
	playablePairs,
	PlayablePair,
	topCard
} from '../../shared/game/game-logic';

const CARD_BACK: Card = { id: 'back', color: 'wild', type: 'wild', value: null };

@Component({
	selector: 'app-root',
	imports: [
		CardComponent,
		RulesDialogComponent,
		StatsDialogComponent,
		ColorDialogComponent,
		DirectionIndicatorComponent,
		TresStampComponent,
		TurnTimerComponent,
		MultiplayerComponent,
		RoundScoreComponent
	],
	templateUrl: './app.html',
	styleUrl: './app.scss'
})
export class App {
	private readonly game = inject(GameService);
	private readonly multiplayer = inject(MultiplayerService);
	private readonly sound = inject(SoundService);

	readonly state = this.game.state;
	readonly colors = COLORS;
	readonly colorNames = COLOR_NAMES;
	readonly colorSymbols = COLOR_SYMBOLS;
	readonly cardBack = CARD_BACK;
	readonly showRules = signal(false);
	readonly showStats = signal(false);
	readonly showMultiplayer = signal(false);
	readonly confirmingExit = signal(false);
	readonly botOptions = [1, 2, 3] as const;
	readonly difficulties: readonly BotDifficulty[] = BOT_DIFFICULTIES;
	readonly difficultyNames = DIFFICULTY_NAMES;
	readonly botCount = this.game.botCount;
	readonly difficulty = this.game.difficulty;
	readonly lastResult = this.game.lastResult;
	readonly lastRoundScore = this.game.lastRoundScore ?? signal(null);
	readonly roundNumber = this.game.roundNumber ?? signal(1);
	readonly scores = this.game.scores ?? signal<readonly number[]>([]);
	readonly tresDeadline = this.game.tresDeadline ?? signal<number | null>(null);
	readonly turnDeadline = this.game.turnDeadline ?? signal<number | null>(null);
	readonly tresStamp = this.game.tresStamp ?? signal<TresStampEvent | null>(null);
	readonly isHandSorted = this.game.sortHand ?? signal(true);
	readonly muted = this.sound.muted;
	readonly now = signal(Date.now());

	readonly top = computed(() => {
		const state = this.state();
		return state ? topCard(state) : undefined;
	});

	readonly opponents = computed(() => this.state()?.players.filter((player) => !player.isHuman) ?? []);

	readonly displayedHand = computed(() => {
		const hand = this.state()?.players[0]?.hand ?? [];
		return this.isHandSorted() ? sortHand(hand) : hand;
	});

	readonly handPointValue = computed(() => handPoints(this.state()?.players[0]?.hand ?? []));

	readonly humanScore = computed(() => this.scores()[0] ?? 0);

	readonly scoreboard = computed<readonly ScoreRow[]>(() => {
		const state = this.state();
		if (!state) {
			return [];
		}
		const scores = this.scores();
		const roundScore = this.lastRoundScore();
		return state.players.map((player) => ({
			id: player.id,
			name: player.name,
			score: scores[player.id] ?? 0,
			isSelf: player.isHuman,
			isWinner: state.winner === player.id,
			roundDelta: roundScore && roundScore.winner === player.id ? roundScore.points : 0
		}));
	});

	readonly humanPlayableIds = computed(() => {
		const state = this.state();
		if (!state) {
			return new Set<string>();
		}
		return new Set(playableCards(state, 0).map((card) => card.id));
	});

	readonly humanPlayablePairs = computed<readonly PlayablePair[]>(() => {
		const state = this.state();
		return state ? playablePairs(state, 0) : [];
	});

	readonly humanPairCardIds = computed(() => {
		const ids = new Set<string>();
		for (const pair of this.humanPlayablePairs()) {
			ids.add(pair.cardIds[0]);
			ids.add(pair.cardIds[1]);
		}
		return ids;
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

	readonly deckInteractive = computed(() => this.canDraw() || this.mustTakePenalty());

	readonly deckAriaLabel = computed(() => {
		if (this.mustTakePenalty()) {
			return `Strafe aufnehmen: ${this.pendingDraw()} Karten ziehen`;
		}
		if (this.canDraw()) {
			return 'Karte vom Nachziehstapel ziehen';
		}
		return `Nachziehstapel (${this.deckCount()} Karten)`;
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

	readonly wildHint = computed(() => {
		const card = this.currentWildCard();
		return card ? `${this.handCardLabel(card)}: Welche Farbe gilt jetzt?` : null;
	});

	readonly isHandCrowded = computed(() => (this.state()?.players[0]?.hand.length ?? 0) >= 8);

	readonly tresOpen = computed(() => this.state()?.tresWindowPlayer === 0);

	readonly tresSeconds = computed(() => {
		const deadline = this.tresDeadline();
		return deadline ? Math.max(0, Math.ceil((deadline - this.now()) / 1000)) : 0;
	});

	readonly tresAnnouncement = computed(() => {
		const state = this.state();
		if (!state || state.lastTresCaller === null) {
			return null;
		}
		const caller = state.players[state.lastTresCaller];
		return caller.isHuman ? 'Du hast „Tres!" gerufen.' : `${caller.name} ruft „Tres!"`;
	});

	readonly lastAction = computed(() => this.state()?.lastAction ?? null);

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
		cardFlights();
		if (this.multiplayer.resume() || this.multiplayer.inviteCode() !== null) {
			this.showMultiplayer.set(true);
		}
		const timer = setInterval(() => this.now.set(Date.now()), 200);
		inject(DestroyRef).onDestroy(() => clearInterval(timer));
	}

	start(): void {
		this.confirmingExit.set(false);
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

	toggleSortHand(): void {
		this.game.toggleSortHand?.();
	}

	toggleMute(): void {
		this.sound.toggleMute();
	}

	@HostListener('document:keydown.escape')
	handleEscape(): void {
		if (this.confirmingExit()) {
			this.confirmingExit.set(false);
		}
	}

	play(cardId: string): void {
		const pair = this.humanPlayablePairs().find(
			(entry) => entry.cardIds[0] === cardId || entry.cardIds[1] === cardId
		);
		if (pair) {
			this.playPair(pair);
			return;
		}
		this.game.playHumanCard(cardId);
	}

	playPair(pair: PlayablePair): void {
		this.game.playHumanPair?.(pair.cardIds);
	}

	clickDeck(): void {
		if (this.mustTakePenalty()) {
			this.takePenalty();
		} else if (this.canDraw()) {
			this.draw();
		}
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
		this.confirmingExit.set(false);
		this.game.newRound();
	}

	backToStart(): void {
		this.confirmingExit.set(false);
		this.game.backToStart();
	}

	playerScore(playerId: number): number {
		return this.scores()[playerId] ?? 0;
	}

	isPlayable(cardId: string): boolean {
		return this.humanPlayableIds().has(cardId);
	}

	isInPlayablePair(cardId: string): boolean {
		return this.humanPairCardIds().has(cardId);
	}

	pairButtonLabel(pair: PlayablePair): string {
		return `2× ${cardLabel(pair.card)} ablegen`;
	}

	handCardLabel(card: Card): string {
		return cardLabel(card);
	}

	handCardAria(card: Card): string {
		const description = cardDescription(card);
		const pts = cardPoints(card);
		const pairNote = this.isInPlayablePair(card.id) ? ' – Doppelzug: legt beide Karten ab' : '';
		const label = `${this.handCardLabel(card)} (${pts} ${pts === 1 ? 'Punkt' : 'Punkte'})${pairNote}`;
		return description ? `${label}. ${description}` : label;
	}

	handCardTooltip(card: Card): string {
		return cardDescription(card);
	}

	cardCountLabel(count: number): string {
		return count === 1 ? '1 Karte' : `${count} Karten`;
	}
}
