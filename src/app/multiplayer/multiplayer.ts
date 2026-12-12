import { Component, DestroyRef, computed, inject, output, signal } from '@angular/core';
import { CardComponent } from '../card/card';
import { GameService } from '../game/game.service';
import { MultiplayerService } from './multiplayer.service';
import { BOT_DIFFICULTIES, BotDifficulty, DIFFICULTY_NAMES } from '../../../shared/game/bot';
import {
	Card,
	COLOR_NAMES,
	COLOR_SYMBOLS,
	COLORS,
	cardDescription,
	cardLabel
} from '../../../shared/game/cards';
import {
	viewCanDraw,
	viewCanEndTurn,
	viewIsMyTurn,
	viewMustTakePenalty,
	viewPlayableCards
} from '../../../shared/game/room-types';
import { PublicPlayer, RoomView } from '../../../shared/game/room-types';

function readSavedName(): string {
	try {
		return globalThis.localStorage.getItem('tres.playerName') ?? '';
	} catch {
		return '';
	}
}

function saveName(name: string): void {
	try {
		globalThis.localStorage.setItem('tres.playerName', name);
	} catch {
		// ohne Speicher nicht schlimm
	}
}

@Component({
	selector: 'app-multiplayer',
	imports: [CardComponent],
	templateUrl: './multiplayer.html',
	styleUrl: './multiplayer.scss'
})
export class MultiplayerComponent {
	private readonly mp = inject(MultiplayerService);
	private readonly game = inject(GameService);

	readonly back = output<void>();

	readonly view = this.mp.view;
	readonly error = this.mp.error;
	readonly busy = this.mp.busy;
	readonly connection = this.mp.connection;
	readonly serverStarting = this.mp.serverStarting;
	readonly hasSession = this.mp.hasSession;

	readonly mode = signal<'menu' | 'create' | 'join'>('menu');
	readonly name = signal(readSavedName());
	readonly joinCode = signal('');
	readonly totalPlayers = signal(2);
	readonly difficulty = signal<BotDifficulty>(this.game.difficulty());
	readonly botOptions = [2, 3, 4] as const;
	readonly difficulties: readonly BotDifficulty[] = BOT_DIFFICULTIES;
	readonly difficultyNames = DIFFICULTY_NAMES;
	readonly colors = COLORS;
	readonly colorNames = COLOR_NAMES;
	readonly colorSymbols = COLOR_SYMBOLS;
	readonly copied = signal(false);
	readonly now = signal(Date.now());

	readonly humanCount = computed(() => this.view()?.players.filter((player) => !player.isBot).length ?? 0);
	readonly isCreator = computed(() => this.view()?.self.isCreator ?? false);
	readonly canStart = computed(
		() => this.isCreator() && this.view()?.status === 'lobby' && this.humanCount() >= 2
	);

	readonly isMyTurn = computed(() => {
		const view = this.view();
		return view !== null && viewIsMyTurn(view);
	});

	readonly opponents = computed(() => {
		const view = this.view();
		return view ? view.players.filter((player) => player.seat !== view.self.seat) : [];
	});

	readonly playableIds = computed(() => {
		const view = this.view();
		return view ? new Set(viewPlayableCards(view).map((card) => card.id)) : new Set<string>();
	});

	readonly canDraw = computed(() => {
		const view = this.view();
		return view !== null && viewCanDraw(view);
	});

	readonly mustTakePenalty = computed(() => {
		const view = this.view();
		return view !== null && viewMustTakePenalty(view);
	});

	readonly canEndTurn = computed(() => {
		const view = this.view();
		return view !== null && viewCanEndTurn(view);
	});

	readonly tresSeconds = computed(() => {
		const deadline = this.view()?.tresDeadline;
		return deadline ? Math.max(0, Math.ceil((deadline - this.now()) / 1000)) : 0;
	});

	readonly winnerName = computed(() => {
		const view = this.view();
		if (!view || view.winner === null) {
			return null;
		}
		return view.players.find((player) => player.seat === view.winner)?.name ?? 'Unbekannt';
	});

	readonly currentPlayerName = computed(() => {
		const view = this.view();
		if (!view) {
			return '';
		}
		return view.players.find((player) => player.seat === view.currentPlayer)?.name ?? '';
	});

	readonly tresAnnouncement = computed(() => {
		const view = this.view();
		if (!view || view.lastTresCaller === null) {
			return null;
		}
		const caller = view.players.find((player) => player.seat === view.lastTresCaller);
		return caller ? `${caller.name} ruft „Tres!"` : null;
	});

	constructor() {
		const timer = setInterval(() => this.now.set(Date.now()), 250);
		inject(DestroyRef).onDestroy(() => clearInterval(timer));
	}

	showCreate(): void {
		this.mode.set('create');
		this.mp.error.set(null);
	}

	showJoin(): void {
		this.mode.set('join');
		this.mp.error.set(null);
	}

	async createRoom(): Promise<void> {
		const name = this.name().trim();
		saveName(name);
		await this.mp.createRoom(name, this.totalPlayers(), this.difficulty());
	}

	async joinRoom(): Promise<void> {
		const name = this.name().trim();
		const code = this.joinCode().trim().toUpperCase();
		saveName(name);
		await this.mp.joinRoom(code, name);
	}

	async startRoom(): Promise<void> {
		await this.mp.startRoom();
	}

	async leaveLobby(): Promise<void> {
		await this.mp.leaveLobby();
		this.mode.set('menu');
	}

	leaveToMenu(): void {
		this.mp.leaveLocal();
		this.mode.set('menu');
		this.back.emit();
	}

	play(card: Card): void {
		void this.mp.send({ type: 'play', cardId: card.id });
	}

	chooseColor(color: (typeof COLORS)[number]): void {
		void this.mp.send({ type: 'color', color });
	}

	draw(): void {
		void this.mp.send({ type: 'draw' });
	}

	endTurn(): void {
		void this.mp.send({ type: 'end-turn' });
	}

	takePenalty(): void {
		void this.mp.send({ type: 'take-penalty' });
	}

	callTres(): void {
		void this.mp.send({ type: 'call-tres' });
	}

	async copyCode(): Promise<void> {
		const code = this.view()?.code;
		if (!code || !globalThis.navigator?.clipboard) {
			return;
		}
		try {
			await globalThis.navigator.clipboard.writeText(code);
			this.copied.set(true);
			setTimeout(() => this.copied.set(false), 1500);
		} catch {
			// Kopieren nicht möglich; Code bleibt sichtbar.
		}
	}

	isPlayableId(cardId: string): boolean {
		return this.playableIds().has(cardId);
	}

	cardAria(card: Card): string {
		const description = cardDescription(card);
		return description ? `${cardLabel(card)}. ${description}` : cardLabel(card);
	}

	playerLabel(player: PublicPlayer): string {
		if (player.isBot) {
			return 'Bot';
		}
		return player.connected ? 'verbunden' : 'getrennt';
	}

	cardCountLabel(count: number): string {
		return count === 1 ? '1 Karte' : `${count} Karten`;
	}
}
