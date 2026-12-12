import { Injectable, signal } from '@angular/core';
import { Card, CardColor, COLORS } from './cards';
import {
	cancelWildChoice,
	chooseWildColor,
	createGame,
	drawCard,
	endTurn,
	GameState,
	playCard,
	playableCards,
	Player,
	takePenalty
} from './game-logic';

const BOT_THINK_TIME_MS = 900;

@Injectable({ providedIn: 'root' })
export class GameService {
	private readonly gameState = signal<GameState | null>(null);
	private readonly bots = signal(1);
	private botTimer: ReturnType<typeof setTimeout> | null = null;

	readonly state = this.gameState.asReadonly();

	startGame(botCount = 1): void {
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
		this.botTimer = setTimeout(() => this.runBotTurn(), BOT_THINK_TIME_MS);
	}

	/** Platzhalter-Gegner für Epic 1: spielt die erste legale Karte, sonst zieht oder nimmt die Strafe. */
	private runBotTurn(): void {
		this.botTimer = null;
		const state = this.gameState();
		if (!state || state.winner !== null || state.players[state.currentPlayer].isHuman) {
			return;
		}

		const playerIndex = state.currentPlayer;
		const player = state.players[playerIndex];
		const options = playableCards(state, playerIndex);

		if (state.drawnCardId !== null) {
			const drawn = player.hand.find((card) => card.id === state.drawnCardId);
			this.gameState.set(
				drawn ? this.playBotCard(state, playerIndex, drawn) : endTurn(state, playerIndex)
			);
		} else if (options.length > 0) {
			this.gameState.set(this.playBotCard(state, playerIndex, options[0]));
		} else if (state.pendingDraw > 0) {
			this.gameState.set(takePenalty(state, playerIndex));
		} else {
			this.gameState.set(drawCard(state, playerIndex));
		}

		this.scheduleBotTurn();
	}

	private playBotCard(state: GameState, playerIndex: number, card: Card): GameState {
		const color = card.color === 'wild' ? this.pickBotColor(state.players[playerIndex]) : undefined;
		return playCard(state, playerIndex, card.id, color);
	}

	private pickBotColor(player: Player): CardColor {
		let bestColor: CardColor = COLORS[0];
		let bestCount = -1;
		for (const color of COLORS) {
			const count = player.hand.filter((card) => card.color === color).length;
			if (count > bestCount) {
				bestColor = color;
				bestCount = count;
			}
		}
		return bestColor;
	}
}
