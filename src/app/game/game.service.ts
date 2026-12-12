import { Injectable, inject, signal } from '@angular/core';
import { Card, CardColor } from '../../../shared/game/cards';
import { BotDifficulty, chooseBotCard, chooseBotColor, chooseBotPair } from '../../../shared/game/bot';
import {
	calculateRoundScore,
	callTres,
	cancelWildChoice,
	chooseWildColor,
	closeTresWindow,
	createGame,
	drawCard,
	endTurn,
	GameState,
	playCard,
	playPair,
	RoundScore,
	takePenalty,
	timeoutTurn,
	TURN_TIMEOUT_MS
} from '../../../shared/game/game-logic';
import {
	GameSettings,
	getBrowserStorage,
	loadSettings,
	RoundResult,
	saveSettings
} from './stats';
import { StatsService } from './stats.service';
import { SoundService } from './sound.service';
import { TresStampEvent } from '../tres-stamp/tres-stamp';

export interface ScoreboardEntry {
	readonly id: number;
	readonly name: string;
	readonly isHuman: boolean;
	readonly score: number;
}

const BOT_THINK_TIME_MS = 900;
const BOT_AFTER_TRES_MS = 1150;
const TRES_WINDOW_MS = 2500;
const STAMP_DURATION_MS = 1150;
const SORT_HAND_KEY = 'tres.sortHand';

function readSortPreference(storage: Storage | null): boolean {
	try {
		const raw = storage?.getItem(SORT_HAND_KEY);
		return raw === null || raw === undefined ? true : raw === '1';
	} catch {
		return true;
	}
}

@Injectable({ providedIn: 'root' })
export class GameService {
	private readonly stats = inject(StatsService);
	private readonly sound = inject(SoundService);
	private readonly storage = getBrowserStorage();
	private readonly savedSettings: GameSettings = loadSettings(this.storage);

	readonly botCount = signal(this.savedSettings.botCount);
	readonly difficulty = signal<BotDifficulty>(this.savedSettings.difficulty);
	readonly lastResult = signal<RoundResult | null>(null);
	readonly lastRoundScore = signal<RoundScore | null>(null);
	readonly roundNumber = signal(0);
	readonly scores = signal<readonly number[]>([]);
	readonly tresDeadline = signal<number | null>(null);
	readonly turnDeadline = signal<number | null>(null);
	readonly tresStamp = signal<TresStampEvent | null>(null);
	readonly sortHand = signal(readSortPreference(this.storage));

	private readonly gameState = signal<GameState | null>(null);
	private activeBotCount = this.savedSettings.botCount;
	private activeDifficulty: BotDifficulty = this.savedSettings.difficulty;
	private botTimer: ReturnType<typeof setTimeout> | null = null;
	private tresTimer: ReturnType<typeof setTimeout> | null = null;
	private turnTimer: ReturnType<typeof setTimeout> | null = null;
	private stampTimer: ReturnType<typeof setTimeout> | null = null;
	private stampSeq = 0;
	private justTriggeredTres = false;

	readonly state = this.gameState.asReadonly();

	/** Startet eine neue Serie (setzt den Match-Punktestand zurück). */
	startGame(): void {
		this.sound.unlock();
		this.activeBotCount = this.botCount();
		this.activeDifficulty = this.difficulty();
		this.roundNumber.set(0);
		this.scores.set(Array.from({ length: this.activeBotCount + 1 }, () => 0));
		this.dealRound();
	}

	/** Startet die nächste Runde innerhalb der laufenden Serie (behält die Punkte). */
	newRound(): void {
		this.sound.unlock();
		const expectedPlayers = this.activeBotCount + 1;
		if (this.scores().length !== expectedPlayers) {
			this.scores.set(Array.from({ length: expectedPlayers }, () => 0));
		}
		this.dealRound();
	}

	private dealRound(): void {
		this.clearBotTimer();
		this.clearTresTimer();
		this.clearTurnTimer();
		this.clearStampTimer();
		this.tresStamp.set(null);
		this.lastResult.set(null);
		this.lastRoundScore.set(null);
		this.roundNumber.update((n) => n + 1);
		const names = ['Du', ...Array.from({ length: this.activeBotCount }, (_, index) => `Bot ${index + 1}`)];
		this.applyState(createGame(names), true);
		this.scheduleBotTurn();
	}

	backToStart(): void {
		this.clearBotTimer();
		this.clearTresTimer();
		this.clearTurnTimer();
		this.clearStampTimer();
		this.tresStamp.set(null);
		this.tresDeadline.set(null);
		this.turnDeadline.set(null);
		this.gameState.set(null);
	}

	toggleSortHand(): void {
		const next = !this.sortHand();
		this.sortHand.set(next);
		try {
			this.storage?.setItem(SORT_HAND_KEY, next ? '1' : '0');
		} catch {
			// ignorieren
		}
	}

	selectBotCount(count: number): void {
		const next = Math.min(3, Math.max(1, Math.round(count)));
		this.botCount.set(next);
		this.persistSettings();
	}

	selectDifficulty(difficulty: BotDifficulty): void {
		this.difficulty.set(difficulty);
		this.persistSettings();
	}

	playHumanCard(cardId: string): void {
		const state = this.prepareHumanAction();
		if (!state) {
			return;
		}
		const next = playCard(state, 0, cardId);
		if (next !== state && next.pendingWildCardId === null) {
			this.sound.playCard();
		}
		this.applyState(next);
		this.scheduleBotTurn();
		this.scheduleTresClose();
	}

	playHumanPair(cardIds: readonly [string, string]): void {
		const state = this.prepareHumanAction();
		if (!state) {
			return;
		}
		const next = playPair(state, 0, cardIds);
		if (next !== state) {
			this.sound.playPair();
		}
		this.applyState(next);
		this.scheduleBotTurn();
		this.scheduleTresClose();
	}

	chooseHumanColor(color: CardColor): void {
		const state = this.prepareHumanAction();
		if (!state) {
			return;
		}
		const next = chooseWildColor(state, 0, color);
		if (next !== state) {
			this.sound.playCard();
		}
		this.applyState(next);
		this.scheduleBotTurn();
		this.scheduleTresClose();
	}

	cancelHumanColorChoice(): void {
		const state = this.gameState();
		if (!state) {
			return;
		}
		this.applyState(cancelWildChoice(state));
	}

	callHumanTres(): void {
		const state = this.gameState();
		if (!state) {
			return;
		}
		this.clearTresTimer();
		this.applyState(callTres(state, 0));
		this.scheduleBotTurn();
	}

	drawHumanCard(): void {
		const state = this.prepareHumanAction();
		if (!state) {
			return;
		}
		const next = drawCard(state, 0);
		if (next !== state) {
			this.sound.drawCard();
		}
		this.applyState(next);
		this.scheduleBotTurn();
	}

	endHumanTurn(): void {
		const state = this.prepareHumanAction();
		if (!state) {
			return;
		}
		this.applyState(endTurn(state, 0));
		this.scheduleBotTurn();
	}

	takeHumanPenalty(): void {
		const state = this.prepareHumanAction();
		if (!state) {
			return;
		}
		const next = takePenalty(state, 0);
		if (next !== state) {
			this.sound.penalty();
		}
		this.applyState(next);
		this.scheduleBotTurn();
	}

	private persistSettings(): void {
		saveSettings(this.storage, {
			botCount: this.botCount(),
			difficulty: this.difficulty()
		});
	}

	/** Zentrale Zustandsänderung; erfasst genau einmal das Rundenergebnis und die Punkte. */
	private applyState(next: GameState, forceTurnReset = false): void {
		const previous = this.gameState();
		this.justTriggeredTres = false;
		this.gameState.set(next);

		if (next.tresWindowPlayer === 0 && previous?.tresWindowPlayer !== 0) {
			this.tresDeadline.set(Date.now() + TRES_WINDOW_MS);
		} else if (next.tresWindowPlayer !== 0) {
			this.tresDeadline.set(null);
		}

		if (next.winner !== null) {
			this.clearTurnTimer();
			this.turnDeadline.set(null);
		} else {
			const turnAdvanced =
				forceTurnReset ||
				previous === null ||
				next.currentPlayer !== previous.currentPlayer ||
				next.discard.length !== previous.discard.length ||
				(previous.pendingDraw > 0 && next.pendingDraw === 0) ||
				(previous.drawnCardId === null && next.drawnCardId !== null);
			if (turnAdvanced) {
				this.scheduleTurnTimeout(next);
			}
		}

		if (previous && next.winner === null) {
			for (const player of next.players) {
				const isNowActiveTres = player.hand.length === 1 && next.tresWindowPlayer !== player.id;
				const prevPlayer = previous.players[player.id];
				const wasActiveTres = prevPlayer?.hand.length === 1 && previous.tresWindowPlayer !== player.id;
				if (isNowActiveTres && !wasActiveTres) {
					this.justTriggeredTres = true;
					this.triggerTresStamp(player.name, player.isHuman);
					break;
				}
			}
		}

		if (next.winner !== null && previous?.winner === null) {
			const won = next.winner === 0;
			const roundScore = calculateRoundScore(next);
			this.lastRoundScore.set(roundScore);

			if (roundScore) {
				const currentScores =
					this.scores().length === next.players.length
						? [...this.scores()]
						: Array.from({ length: next.players.length }, () => 0);
				currentScores[roundScore.winner] = (currentScores[roundScore.winner] ?? 0) + roundScore.points;
				this.scores.set(currentScores);
			}

			const earnedPoints = won && roundScore ? roundScore.points : 0;
			this.stats.recordRound(this.activeBotCount, this.activeDifficulty, won, earnedPoints);
			this.lastResult.set({
				playedAt: new Date().toISOString(),
				botCount: this.activeBotCount,
				difficulty: this.activeDifficulty,
				won,
				points: earnedPoints
			});
			if (won) {
				this.sound.win();
			} else {
				this.sound.lose();
			}
		}
	}

	private clearBotTimer(): void {
		if (this.botTimer !== null) {
			clearTimeout(this.botTimer);
			this.botTimer = null;
		}
	}

	private clearTresTimer(): void {
		if (this.tresTimer !== null) {
			clearTimeout(this.tresTimer);
			this.tresTimer = null;
		}
	}

	private clearTurnTimer(): void {
		if (this.turnTimer !== null) {
			clearTimeout(this.turnTimer);
			this.turnTimer = null;
		}
	}

	private scheduleTurnTimeout(state: GameState): void {
		this.clearTurnTimer();
		if (state.winner !== null) {
			this.turnDeadline.set(null);
			return;
		}
		this.turnDeadline.set(Date.now() + TURN_TIMEOUT_MS);
		const expectedPlayer = state.currentPlayer;
		this.turnTimer = setTimeout(() => {
			this.turnTimer = null;
			const current = this.gameState();
			if (!current || current.winner !== null || current.currentPlayer !== expectedPlayer) {
				return;
			}
			this.sound.penalty();
			this.applyState(timeoutTurn(current, expectedPlayer), true);
			this.scheduleBotTurn();
		}, TURN_TIMEOUT_MS);
	}

	private clearStampTimer(): void {
		if (this.stampTimer !== null) {
			clearTimeout(this.stampTimer);
			this.stampTimer = null;
		}
	}

	private triggerTresStamp(playerName: string, isSelf: boolean): void {
		this.clearStampTimer();
		this.sound.tresStamp();
		this.stampSeq += 1;
		this.tresStamp.set({ id: this.stampSeq, playerName, isSelf });
		this.stampTimer = setTimeout(() => {
			this.tresStamp.set(null);
			this.stampTimer = null;
		}, STAMP_DURATION_MS);
	}

	/**
	 * Ein offenes Tres-Fenster schließt, sobald die menschliche Person handelt.
	 * Das verhindert, dass eine Skip- oder Reverse-Karte den eigenen Folgezug
	 * verschafft und die vergessene Strafe umgeht.
	 */
	private prepareHumanAction(): GameState | null {
		const state = this.gameState();
		if (!state) {
			return null;
		}
		if (state.tresWindowPlayer === 0 && state.currentPlayer === 0) {
			this.clearTresTimer();
			const closed = closeTresWindow(state);
			this.applyState(closed);
			return closed;
		}
		return state;
	}

	/**
	 * Beginnt nach Skip/Reverse mit einem Bot der eigene Zug sofort wieder,
	 * bleibt das Tres-Fenster für die übliche Frist offen. Danach kostet ein
	 * vergessener Ruf zwei Karten.
	 */
	private scheduleTresClose(): void {
		this.clearTresTimer();
		const state = this.gameState();
		if (!state || state.winner !== null || state.tresWindowPlayer === null || state.currentPlayer !== 0) {
			return;
		}
		this.tresTimer = setTimeout(() => {
			this.tresTimer = null;
			const current = this.gameState();
			if (current) {
				this.applyState(closeTresWindow(current));
			}
		}, TRES_WINDOW_MS);
	}

	private scheduleBotTurn(): void {
		this.clearBotTimer();
		const state = this.gameState();
		if (!state || state.winner !== null || state.pendingWildCardId !== null) {
			return;
		}
		if (state.players[state.currentPlayer].isHuman) {
			return;
		}
		const delay =
			state.tresWindowPlayer !== null
				? TRES_WINDOW_MS
				: this.justTriggeredTres
					? BOT_AFTER_TRES_MS
					: BOT_THINK_TIME_MS;
		this.botTimer = setTimeout(() => this.runBotTurn(), delay);
	}

	private runBotTurn(): void {
		this.botTimer = null;
		let state = this.gameState();
		if (!state || state.winner !== null) {
			return;
		}

		// Erst das „Tres!"-Fenster schließen; vergessene Rufe kosten jetzt 2 Karten.
		if (state.tresWindowPlayer !== null) {
			state = closeTresWindow(state);
			this.applyState(state);
		}

		if (state.winner !== null || state.players[state.currentPlayer].isHuman) {
			this.scheduleBotTurn();
			return;
		}

		const playerIndex = state.currentPlayer;
		const player = state.players[playerIndex];

		if (state.drawnCardId !== null) {
			const drawn = player.hand.find((card) => card.id === state.drawnCardId);
			const next = drawn ? this.playBotCard(state, playerIndex, drawn) : endTurn(state, playerIndex);
			this.applyState(next);
			if (drawn && !this.justTriggeredTres && next.winner === null) {
				this.sound.playCard();
			}
		} else {
			const pair = chooseBotPair(state, playerIndex, this.activeDifficulty);
			if (pair) {
				const next = playPair(state, playerIndex, pair.cardIds);
				this.applyState(next);
				if (!this.justTriggeredTres && next.winner === null) {
					this.sound.playPair();
				}
			} else {
				const card = chooseBotCard(state, playerIndex, this.activeDifficulty);
				if (card) {
					const next = this.playBotCard(state, playerIndex, card);
					this.applyState(next);
					if (!this.justTriggeredTres && next.winner === null) {
						this.sound.playCard();
					}
				} else if (state.pendingDraw > 0) {
					this.sound.penalty();
					this.applyState(takePenalty(state, playerIndex));
				} else {
					this.sound.drawCard();
					this.applyState(drawCard(state, playerIndex));
				}
			}
		}

		this.scheduleBotTurn();
	}

	private playBotCard(state: GameState, playerIndex: number, card: Card): GameState {
		const color =
			card.color === 'wild'
				? chooseBotColor(state, playerIndex, this.activeDifficulty)
				: undefined;
		return playCard(state, playerIndex, card.id, color);
	}
}
