import { Injectable, inject, signal } from '@angular/core';
import { Card, CardColor } from '../../../shared/game/cards';
import { BotDifficulty, chooseBotCard, chooseBotColor } from '../../../shared/game/bot';
import {
	callTres,
	cancelWildChoice,
	chooseWildColor,
	closeTresWindow,
	createGame,
	drawCard,
	endTurn,
	GameState,
	playCard,
	takePenalty
} from '../../../shared/game/game-logic';
import {
	GameSettings,
	getBrowserStorage,
	loadSettings,
	RoundResult,
	saveSettings
} from './stats';
import { StatsService } from './stats.service';

const BOT_THINK_TIME_MS = 900;
const TRES_WINDOW_MS = 1500;

@Injectable({ providedIn: 'root' })
export class GameService {
	private readonly stats = inject(StatsService);
	private readonly storage = getBrowserStorage();
	private readonly savedSettings: GameSettings = loadSettings(this.storage);

	readonly botCount = signal(this.savedSettings.botCount);
	readonly difficulty = signal<BotDifficulty>(this.savedSettings.difficulty);
	readonly lastResult = signal<RoundResult | null>(null);

	private readonly gameState = signal<GameState | null>(null);
	private activeBotCount = this.savedSettings.botCount;
	private activeDifficulty: BotDifficulty = this.savedSettings.difficulty;
	private botTimer: ReturnType<typeof setTimeout> | null = null;
	private tresTimer: ReturnType<typeof setTimeout> | null = null;

	readonly state = this.gameState.asReadonly();

	startGame(): void {
		this.clearBotTimer();
		this.clearTresTimer();
		this.activeBotCount = this.botCount();
		this.activeDifficulty = this.difficulty();
		this.lastResult.set(null);
		const names = ['Du', ...Array.from({ length: this.activeBotCount }, (_, index) => `Bot ${index + 1}`)];
		this.applyState(createGame(names));
		this.scheduleBotTurn();
	}

	newRound(): void {
		this.startGame();
	}

	backToStart(): void {
		this.clearBotTimer();
		this.clearTresTimer();
		this.gameState.set(null);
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
		this.applyState(playCard(state, 0, cardId));
		this.scheduleBotTurn();
		this.scheduleTresClose();
	}

	chooseHumanColor(color: CardColor): void {
		const state = this.prepareHumanAction();
		if (!state) {
			return;
		}
		this.applyState(chooseWildColor(state, 0, color));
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
		this.applyState(drawCard(state, 0));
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
		this.applyState(takePenalty(state, 0));
		this.scheduleBotTurn();
	}

	private persistSettings(): void {
		saveSettings(this.storage, {
			botCount: this.botCount(),
			difficulty: this.difficulty()
		});
	}

	/** Zentrale Zustandsänderung; erfasst genau einmal das Rundenergebnis. */
	private applyState(next: GameState): void {
		const previous = this.gameState();
		this.gameState.set(next);
		if (next.winner !== null && previous?.winner === null) {
			const won = next.winner === 0;
			this.stats.recordRound(this.activeBotCount, this.activeDifficulty, won);
			this.lastResult.set({
				playedAt: new Date().toISOString(),
				botCount: this.activeBotCount,
				difficulty: this.activeDifficulty,
				won
			});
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
		const delay = state.tresWindowPlayer !== null ? TRES_WINDOW_MS : BOT_THINK_TIME_MS;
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
			this.applyState(
				drawn ? this.playBotCard(state, playerIndex, drawn) : endTurn(state, playerIndex)
			);
		} else {
			const card = chooseBotCard(state, playerIndex, this.activeDifficulty);
			if (card) {
				this.applyState(this.playBotCard(state, playerIndex, card));
			} else if (state.pendingDraw > 0) {
				this.applyState(takePenalty(state, playerIndex));
			} else {
				this.applyState(drawCard(state, playerIndex));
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
