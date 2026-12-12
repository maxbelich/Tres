import { randomBytes } from 'node:crypto';
import { Card, CardColor } from '../shared/game/cards';
import { BotDifficulty, chooseBotCard, chooseBotColor, chooseBotPair } from '../shared/game/bot';
import {
	GameState,
	RoundScore,
	TURN_TIMEOUT_MS,
	calculateRoundScore,
	callTres,
	cancelWildChoice,
	chooseWildColor,
	closeTresWindow,
	createGame,
	drawCard,
	endTurn,
	playCard,
	playPair,
	takePenalty,
	timeoutTurn
} from '../shared/game/game-logic';
import { PlayerAction, PublicPlayer, RoomStatus, RoomView } from '../shared/game/room-types';

export interface Seat {
	index: number;
	name: string;
	token: string | null;
	score: number;
	isBot: boolean;
	connected: boolean;
	lastSeen: number;
}

interface Room {
	code: string;
	creatorIndex: number;
	totalPlayers: number;
	difficulty: BotDifficulty;
	status: RoomStatus;
	roundNumber: number;
	roundScore: RoundScore | null;
	createdAt: number;
	lastActivity: number;
	seats: Seat[];
	game: GameState | null;
	botTimer: ReturnType<typeof setTimeout> | null;
	tresTimer: ReturnType<typeof setTimeout> | null;
	turnTimer: ReturnType<typeof setTimeout> | null;
	tresDeadline: number | null;
	turnDeadline: number | null;
	tresWindowOwner: number | null;
}

export interface RoomOptions {
	botDelayMs: number;
	tresWindowMs: number;
	turnTimeoutMs: number;
	disconnectAfterMs: number;
	takeoverAfterMs: number;
	roomTtlMs: number;
	tickMs: number;
}

export const DEFAULT_ROOM_OPTIONS: RoomOptions = {
	botDelayMs: 900,
	tresWindowMs: 2000,
	turnTimeoutMs: TURN_TIMEOUT_MS,
	disconnectAfterMs: 5000,
	takeoverAfterMs: 60000,
	roomTtlMs: 30 * 60 * 1000,
	tickMs: 1000
};

export class HttpError extends Error {
	constructor(
		readonly status: number,
		readonly code: string,
		message: string
	) {
		super(message);
	}
}

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const NAME_PATTERN = /^[\p{L}\p{N} _-]{1,16}$/u;

export class RoomRegistry {
	private readonly rooms = new Map<string, Room>();
	private readonly options: RoomOptions;
	private tickHandle: ReturnType<typeof setInterval> | null;

	constructor(options: Partial<RoomOptions> = {}) {
		this.options = { ...DEFAULT_ROOM_OPTIONS, ...options };
		this.tickHandle = setInterval(() => this.tick(), this.options.tickMs);
		this.tickHandle.unref?.();
	}

	close(): void {
		if (this.tickHandle) {
			clearInterval(this.tickHandle);
			this.tickHandle = null;
		}
		for (const room of this.rooms.values()) {
			this.clearTimers(room);
		}
		this.rooms.clear();
	}

	createRoom(
		name: string,
		totalPlayers: number,
		difficulty: BotDifficulty
	): { code: string; token: string; seat: number } {
		this.validateName(name);
		if (![2, 3, 4].includes(totalPlayers)) {
			throw new HttpError(400, 'invalid_players', 'Es sind 2 bis 4 Spieler erlaubt.');
		}
		if (!['easy', 'normal', 'strong'].includes(difficulty)) {
			throw new HttpError(400, 'invalid_difficulty', 'Unbekannte Schwierigkeit.');
		}

		const code = this.nextCode();
		const displayName = name.trim();
		const seat: Seat = {
			index: 0,
			name: displayName,
			token: this.newToken(),
			score: 0,
			isBot: false,
			connected: true,
			lastSeen: Date.now()
		};
		const room: Room = {
			code,
			creatorIndex: 0,
			totalPlayers,
			difficulty,
			status: 'lobby',
			roundNumber: 0,
			roundScore: null,
			createdAt: Date.now(),
			lastActivity: Date.now(),
			seats: [seat],
			game: null,
			botTimer: null,
			tresTimer: null,
			turnTimer: null,
			tresDeadline: null,
			turnDeadline: null,
			tresWindowOwner: null
		};
		this.rooms.set(code, room);
		return { code, token: seat.token!, seat: seat.index };
	}

	join(code: string, name: string): { code: string; token: string; seat: number } {
		const room = this.requireRoom(code);
		if (room.status !== 'lobby') {
			throw new HttpError(409, 'already_started', 'Diese Runde läuft bereits.');
		}
		if (room.seats.length >= room.totalPlayers) {
			throw new HttpError(409, 'room_full', 'Der Raum ist voll.');
		}
		this.validateName(name);
		if (room.seats.some((seat) => seat.name.toLowerCase() === name.trim().toLowerCase())) {
			throw new HttpError(409, 'name_taken', 'Dieser Name ist im Raum schon vergeben.');
		}

		const seat: Seat = {
			index: room.seats.length,
			name: name.trim(),
			token: this.newToken(),
			score: 0,
			isBot: false,
			connected: true,
			lastSeen: Date.now()
		};
		room.seats.push(seat);
		room.lastActivity = Date.now();
		return { code: room.code, token: seat.token!, seat: seat.index };
	}

	start(code: string, token: string): RoomView {
		const room = this.requireRoom(code);
		const seat = this.requireSeat(room, token);
		if (room.status !== 'lobby') {
			throw new HttpError(409, 'already_started', 'Diese Runde läuft bereits.');
		}
		if (seat.index !== room.creatorIndex) {
			throw new HttpError(403, 'not_creator', 'Nur die erstellende Person kann starten.');
		}
		const humans = room.seats.filter((entry) => !entry.isBot).length;
		if (humans < 2) {
			throw new HttpError(409, 'need_two_players', 'Mindestens zwei Menschen müssen mitspielen.');
		}

		let botNumber = 1;
		while (room.seats.length < room.totalPlayers) {
			let botName = `Bot ${botNumber++}`;
			while (room.seats.some((seat) => seat.name.toLowerCase() === botName.toLowerCase())) {
				botName = `Bot ${botNumber++}`;
			}
			room.seats.push({
				index: room.seats.length,
				name: botName,
				token: null,
				score: 0,
				isBot: true,
				connected: true,
				lastSeen: Date.now()
			});
		}

		this.startNewRound(room);
		return this.view(code, token);
	}

	rematch(code: string, token: string): RoomView {
		const room = this.requireRoom(code);
		const seat = this.requireSeat(room, token);
		if (room.status !== 'finished') {
			throw new HttpError(409, 'not_finished', 'Die aktuelle Runde ist noch nicht vorbei.');
		}
		if (seat.index !== room.creatorIndex) {
			throw new HttpError(403, 'not_creator', 'Nur die erstellende Person kann eine neue Runde starten.');
		}
		this.startNewRound(room);
		return this.view(code, token);
	}

	private startNewRound(room: Room): void {
		this.clearTimers(room);
		const game = createGame(
			room.seats.map((entry) => entry.name),
			Math.random
		);
		room.roundNumber += 1;
		room.roundScore = null;
		room.game = {
			...game,
			players: game.players.map((player, index) => ({
				...player,
				isHuman: !room.seats[index].isBot
			}))
		};
		room.status = 'playing';
		room.lastActivity = Date.now();
		this.afterStateChange(room, true);
	}

	view(code: string, token: string): RoomView {
		const room = this.requireRoom(code);
		const seat = this.requireSeat(room, token);
		const wasBot = seat.isBot;

		seat.connected = true;
		seat.lastSeen = Date.now();
		room.lastActivity = Date.now();

		if (wasBot && room.status === 'playing' && room.game) {
			seat.isBot = false;
			room.game = this.withController(room.game, seat.index, true);
			this.clearBotTimer(room);
			this.afterStateChange(room, false);
		}

		return this.personalizedView(room, seat);
	}

	act(code: string, token: string, action: PlayerAction): RoomView {
		const room = this.requireRoom(code);
		const seat = this.requireSeat(room, token);
		if (room.status !== 'playing' || !room.game) {
			throw new HttpError(409, 'not_playing', 'Die Runde läuft nicht.');
		}

		seat.connected = true;
		seat.lastSeen = Date.now();
		room.lastActivity = Date.now();

		let game = room.game;

		if (action.type === 'call-tres') {
			this.apply(room, callTres(game, seat.index), false);
			return this.personalizedView(room, seat);
		}

		if (game.currentPlayer !== seat.index) {
			throw new HttpError(409, 'not_your_turn', 'Du bist nicht am Zug.');
		}

		const previous = game;
		// Ein offenes Tres-Fenster schließt, sobald jemand handelt (außer beim Abbrechen der Farbwahl).
		if (game.tresWindowPlayer !== null && action.type !== 'cancel-wild') {
			game = closeTresWindow(game);
			this.clearTresTimer(room);
			room.tresWindowOwner = null;
			room.tresDeadline = null;
		}

		switch (action.type) {
			case 'play':
				game = playCard(game, seat.index, action.cardId, action.color);
				break;
			case 'play-pair':
				game = playPair(game, seat.index, action.cardIds);
				break;
			case 'color':
				game = chooseWildColor(game, seat.index, action.color);
				break;
			case 'cancel-wild':
				game = cancelWildChoice(game);
				break;
			case 'draw':
				game = drawCard(game, seat.index);
				break;
			case 'end-turn':
				game = endTurn(game, seat.index);
				break;
			case 'take-penalty':
				game = takePenalty(game, seat.index);
				break;
		}

		const shouldResetTimer =
			game !== previous &&
			action.type !== 'cancel-wild' &&
			game.pendingWildCardId === null;
		this.apply(room, game, shouldResetTimer);
		return this.personalizedView(room, seat);
	}

	leave(code: string, token: string): void {
		const room = this.requireRoom(code);
		const seat = this.requireSeat(room, token);
		if (room.status !== 'lobby') {
			throw new HttpError(409, 'not_in_lobby', 'Die Runde läuft bereits.');
		}
		if (seat.index === room.creatorIndex) {
			this.deleteRoom(room);
			return;
		}
		room.seats = room.seats.filter((entry) => entry !== seat);
		room.seats.forEach((entry, index) => {
			entry.index = index;
		});
		room.lastActivity = Date.now();
	}

	roomCount(): number {
		return this.rooms.size;
	}

	private apply(room: Room, game: GameState, resetTurnTimer = true): void {
		room.game = game;
		room.lastActivity = Date.now();
		this.afterStateChange(room, resetTurnTimer);
	}

	private afterStateChange(room: Room, resetTurnTimer = true): void {
		const game = room.game;
		if (!game) {
			return;
		}

		if (game.winner !== null) {
			if (room.status !== 'finished') {
				const score = calculateRoundScore(game);
				room.roundScore = score;
				if (score) {
					const winningSeat = room.seats[score.winner];
					if (winningSeat) {
						winningSeat.score += score.points;
					}
				}
			}
			room.status = 'finished';
			this.clearTimers(room);
			return;
		}

		if (game.tresWindowPlayer !== null) {
			if (room.tresWindowOwner !== game.tresWindowPlayer) {
				room.tresWindowOwner = game.tresWindowPlayer;
				room.tresDeadline = Date.now() + this.options.tresWindowMs;
				this.scheduleTresClose(room);
			}
		} else {
			room.tresWindowOwner = null;
			room.tresDeadline = null;
			this.clearTresTimer(room);
		}

		if (resetTurnTimer || room.turnTimer === null) {
			this.scheduleTurnTimeout(room);
		}

		this.clearBotTimer(room);
		const current = room.seats[game.currentPlayer];
		if (current && current.isBot) {
			const delay =
				game.tresWindowPlayer !== null
					? Math.max(this.options.botDelayMs, this.options.tresWindowMs)
					: this.options.botDelayMs;
			room.botTimer = setTimeout(() => this.runBot(room), delay);
			room.botTimer.unref?.();
		}
	}

	private runBot(room: Room): void {
		room.botTimer = null;
		const game = room.game;
		if (!game || room.status !== 'playing' || game.winner !== null) {
			return;
		}
		const seat = room.seats[game.currentPlayer];
		if (!seat?.isBot) {
			return;
		}

		let state = game;
		if (state.tresWindowPlayer !== null) {
			state = closeTresWindow(state);
			this.clearTresTimer(room);
			room.tresWindowOwner = null;
			room.tresDeadline = null;
		}

		const playerIndex = state.currentPlayer;
		const player = state.players[playerIndex];

		if (state.pendingWildCardId !== null) {
			state = chooseWildColor(
				state,
				playerIndex,
				chooseBotColor(state, playerIndex, room.difficulty)
			);
		} else if (state.drawnCardId !== null) {
			const drawn = player.hand.find((card) => card.id === state.drawnCardId);
			state = drawn
				? this.botPlay(state, playerIndex, drawn, room.difficulty)
				: endTurn(state, playerIndex);
		} else {
			const pair = chooseBotPair(state, playerIndex, room.difficulty);
			if (pair) {
				state = playPair(state, playerIndex, pair.cardIds);
			} else {
				const card = chooseBotCard(state, playerIndex, room.difficulty);
				if (card) {
					state = this.botPlay(state, playerIndex, card, room.difficulty);
				} else if (state.pendingDraw > 0) {
					state = takePenalty(state, playerIndex);
				} else {
					state = drawCard(state, playerIndex);
				}
			}
		}

		this.apply(room, state);
	}

	private botPlay(
		state: GameState,
		playerIndex: number,
		card: Card,
		difficulty: BotDifficulty
	): GameState {
		const color =
			card.color === 'wild' ? chooseBotColor(state, playerIndex, difficulty) : undefined;
		return playCard(state, playerIndex, card.id, color);
	}

	private scheduleTresClose(room: Room): void {
		this.clearTresTimer(room);
		room.tresTimer = setTimeout(() => {
			room.tresTimer = null;
			room.tresDeadline = null;
			room.tresWindowOwner = null;
			if (room.game) {
				this.apply(room, closeTresWindow(room.game), false);
			}
		}, this.options.tresWindowMs);
		room.tresTimer.unref?.();
	}

	private scheduleTurnTimeout(room: Room): void {
		this.clearTurnTimer(room);
		if (room.status !== 'playing' || !room.game || room.game.winner !== null) {
			room.turnDeadline = null;
			return;
		}
		const duration = this.options.turnTimeoutMs;
		room.turnDeadline = Date.now() + duration;
		const expectedPlayer = room.game.currentPlayer;
		room.turnTimer = setTimeout(() => {
			room.turnTimer = null;
			room.turnDeadline = null;
			if (room.status === 'playing' && room.game && room.game.winner === null) {
				this.apply(room, timeoutTurn(room.game, expectedPlayer), true);
			}
		}, duration);
		room.turnTimer.unref?.();
	}

	private tick(): void {
		const now = Date.now();
		for (const room of [...this.rooms.values()]) {
			if (now - room.lastActivity > this.options.roomTtlMs) {
				this.deleteRoom(room);
				continue;
			}
			if (room.status !== 'playing' || !room.game) {
				continue;
			}
			for (const seat of room.seats) {
				if (seat.token === null || seat.isBot) {
					continue;
				}
				const silentFor = now - seat.lastSeen;
				if (seat.connected && silentFor > this.options.disconnectAfterMs) {
					seat.connected = false;
				}
				if (!seat.connected && silentFor >= this.options.takeoverAfterMs) {
					seat.isBot = true;
					room.game = this.withController(room.game, seat.index, false);
					if (room.game.tresWindowPlayer === seat.index) {
						room.game = callTres(room.game, seat.index);
					}
					this.afterStateChange(room, false);
				}
			}
		}
	}

	private personalizedView(room: Room, seat: Seat): RoomView {
		const game = room.game;
		if (!game) {
			return {
				code: room.code,
				status: room.status,
				difficulty: room.difficulty,
				totalPlayers: room.totalPlayers,
				roundNumber: room.roundNumber,
				self: { seat: seat.index, name: seat.name, isCreator: seat.index === room.creatorIndex },
				players: room.seats.map((entry) => ({
					seat: entry.index,
					name: entry.name,
					cardCount: 0,
					score: entry.score,
					isBot: entry.isBot,
					connected: entry.connected,
					isCurrent: false,
					hasTresWindow: false
				})),
				currentPlayer: -1,
				direction: 1,
				activeColor: 'red',
				pendingDraw: 0,
				deckCount: 0,
				discardTop: null,
				hand: [],
				drawnCardId: null,
				pendingWildCardId: null,
				tresWindow: false,
				tresDeadline: null,
				turnDeadline: null,
				serverTime: Date.now(),
				winner: null,
				lastTresCaller: null,
				lastAction: null,
				roundScore: null
			};
		}

		return {
			code: room.code,
			status: room.status,
			difficulty: room.difficulty,
			totalPlayers: room.totalPlayers,
			roundNumber: room.roundNumber,
			self: { seat: seat.index, name: seat.name, isCreator: seat.index === room.creatorIndex },
			players: room.seats.map((entry) => ({
				seat: entry.index,
				name: entry.name,
				cardCount: game.players[entry.index]?.hand.length ?? 0,
				score: entry.score,
				isBot: entry.isBot,
				connected: entry.connected,
				isCurrent: game.currentPlayer === entry.index,
				hasTresWindow: game.tresWindowPlayer === entry.index
			})),
			currentPlayer: game.currentPlayer,
			direction: game.direction,
			activeColor: game.activeColor,
			pendingDraw: game.pendingDraw,
			deckCount: game.deck.length,
			discardTop: game.discard[game.discard.length - 1] ?? null,
			hand: game.players[seat.index]?.hand ?? [],
			drawnCardId: seat.index === game.currentPlayer ? game.drawnCardId : null,
			pendingWildCardId: seat.index === game.currentPlayer ? game.pendingWildCardId : null,
			tresWindow: game.tresWindowPlayer === seat.index,
			tresDeadline: room.tresDeadline,
			turnDeadline: room.status === 'playing' ? room.turnDeadline : null,
			serverTime: Date.now(),
			winner: game.winner,
			lastTresCaller: game.lastTresCaller,
			lastAction: game.lastAction ?? null,
			roundScore: room.status === 'finished' ? room.roundScore : null
		};
	}

	private withController(game: GameState, playerIndex: number, isHuman: boolean): GameState {
		return {
			...game,
			players: game.players.map((player, index) =>
				index === playerIndex ? { ...player, isHuman } : player
			)
		};
	}

	private requireRoom(code: string): Room {
		const room = this.rooms.get(code.toUpperCase());
		if (!room) {
			throw new HttpError(404, 'room_not_found', 'Raum nicht gefunden.');
		}
		return room;
	}

	private requireSeat(room: Room, token: string): Seat {
		const seat = room.seats.find((entry) => entry.token !== null && entry.token === token);
		if (!seat) {
			throw new HttpError(403, 'invalid_token', 'Ungültiges Spieler-Token.');
		}
		return seat;
	}

	private validateName(name: string): void {
		const trimmed = name.trim();
		if (!NAME_PATTERN.test(trimmed)) {
			throw new HttpError(
				400,
				'invalid_name',
				'Name muss 1–16 Zeichen haben (Buchstaben, Zahlen, Leerzeichen, - und _).'
			);
		}
	}

	private nextCode(): string {
		for (let attempt = 0; attempt < 50; attempt++) {
			let code = '';
			const bytes = randomBytes(5);
			for (const byte of bytes) {
				code += CODE_ALPHABET[byte % CODE_ALPHABET.length];
			}
			if (!this.rooms.has(code)) {
				return code;
			}
		}
		throw new HttpError(503, 'no_code', 'Kein freier Raumcode verfügbar.');
	}

	private newToken(): string {
		return randomBytes(24).toString('hex');
	}

	private clearBotTimer(room: Room): void {
		if (room.botTimer !== null) {
			clearTimeout(room.botTimer);
			room.botTimer = null;
		}
	}

	private clearTresTimer(room: Room): void {
		if (room.tresTimer !== null) {
			clearTimeout(room.tresTimer);
			room.tresTimer = null;
		}
	}

	private clearTurnTimer(room: Room): void {
		if (room.turnTimer !== null) {
			clearTimeout(room.turnTimer);
			room.turnTimer = null;
		}
	}

	private clearTimers(room: Room): void {
		this.clearBotTimer(room);
		this.clearTresTimer(room);
		this.clearTurnTimer(room);
		room.tresDeadline = null;
		room.turnDeadline = null;
		room.tresWindowOwner = null;
	}

	private deleteRoom(room: Room): void {
		this.clearTimers(room);
		this.rooms.delete(room.code);
	}
}
