import { Injectable, signal } from '@angular/core';
import { Card, CardColor } from './cards';
import { chooseBotCard, chooseBotColor } from './bot';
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
} from './game-logic';

const BOT_THINK_TIME_MS = 900;
const TRES_WINDOW_MS = 1500;

@Injectable({ providedIn: 'root' })
export class GameService {
	private readonly gameState = signal<GameState | null>(null);
	private readonly bots = signal(2);
	private botTimer: ReturnType<typeof setTimeout> | null = null;

	readonly state = this.gameState.asReadonly();

	startGame(botCount = 2): void {
		this.clearBotTimer();
		this.bots.set(botCount);
		const names = ['Du', ...Array.from({ length: botCount }, (_, index) => `Bot ${index + 1}`)];
		this.gameState.set(createGame(names));
		this.scheduleBotTurn();
	}

	newRound(): void {
		this.startGame(this.bots());
	}

	backToStart(): void {
		this.clearBotTimer();
		this.gameState.set(null);
	}

	playHumanCard(cardId: string): void {
		const state = this.gameState();
		if (!state) {
			return;
		}
		this.gameState.set(playCard(state, 0, cardId));
		this.scheduleBotTurn();
	}

	chooseHumanColor(color: CardColor): void {
		const state = this.gameState();
		if (!state) {
			return;
		}
		this.gameState.set(chooseWildColor(state, 0, color));
		this.scheduleBotTurn();
	}

	cancelHumanColorChoice(): void {
		const state = this.gameState();
		if (!state) {
			return;
		}
		this.gameState.set(cancelWildChoice(state));
	}

	callHumanTres(): void {
		const state = this.gameState();
		if (!state) {
			return;
		}
		this.gameState.set(callTres(state));
		this.scheduleBotTurn();
	}

	drawHumanCard(): void {
		const state = this.gameState();
		if (!state) {
			return;
		}
		this.gameState.set(drawCard(state, 0));
		this.scheduleBotTurn();
	}

	endHumanTurn(): void {
		const state = this.gameState();
		if (!state) {
			return;
		}
		this.gameState.set(endTurn(state, 0));
		this.scheduleBotTurn();
	}

	takeHumanPenalty(): void {
		const state = this.gameState();
		if (!state) {
			return;
		}
		this.gameState.set(takePenalty(state, 0));
		this.scheduleBotTurn();
	}

	private clearBotTimer(): void {
		if (this.botTimer !== null) {
			clearTimeout(this.botTimer);
			this.botTimer = null;
		}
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
		const delay = state.tresWindow ? TRES_WINDOW_MS : BOT_THINK_TIME_MS;
		this.botTimer = setTimeout(() => this.runBotTurn(), delay);
	}

	private runBotTurn(): void {
		this.botTimer = null;
		let state = this.gameState();
		if (!state || state.winner !== null) {
			return;
		}

		// Erst das „Tres!"-Fenster schließen; vergessene Rufe kosten jetzt 2 Karten.
		if (state.tresWindow) {
			state = closeTresWindow(state);
			this.gameState.set(state);
		}

		if (state.winner !== null || state.players[state.currentPlayer].isHuman) {
			this.scheduleBotTurn();
			return;
		}

		const playerIndex = state.currentPlayer;
		const player = state.players[playerIndex];

		if (state.drawnCardId !== null) {
			const drawn = player.hand.find((card) => card.id === state.drawnCardId);
			this.gameState.set(
				drawn ? this.playBotCard(state, playerIndex, drawn) : endTurn(state, playerIndex)
			);
		} else {
			const card = chooseBotCard(state, playerIndex);
			if (card) {
				this.gameState.set(this.playBotCard(state, playerIndex, card));
			} else if (state.pendingDraw > 0) {
				this.gameState.set(takePenalty(state, playerIndex));
			} else {
				this.gameState.set(drawCard(state, playerIndex));
			}
		}

		this.scheduleBotTurn();
	}

	private playBotCard(state: GameState, playerIndex: number, card: Card): GameState {
		const color = card.color === 'wild' ? chooseBotColor(state, playerIndex) : undefined;
		return playCard(state, playerIndex, card.id, color);
	}
}
