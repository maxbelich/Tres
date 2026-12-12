import {
	Component,
	DestroyRef,
	HostListener,
	computed,
	effect,
	inject,
	output,
	signal,
	untracked
} from '@angular/core';
import { CardComponent } from '../card/card';
import { RulesDialogComponent } from '../rules-dialog/rules-dialog';
import { ColorDialogComponent } from '../color-dialog/color-dialog';
import { DirectionIndicatorComponent } from '../direction-indicator/direction-indicator';
import { TresStampComponent, TresStampEvent } from '../tres-stamp/tres-stamp';
import { TurnTimerComponent } from '../turn-timer/turn-timer';
import { RoundScoreComponent, ScoreRow } from '../round-score/round-score';
import { GameService } from '../game/game.service';
import { SoundService } from '../game/sound.service';
import { MultiplayerService } from './multiplayer.service';
import { BOT_DIFFICULTIES, BotDifficulty, DIFFICULTY_NAMES } from '../../../shared/game/bot';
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
} from '../../../shared/game/cards';
import {
	PublicPlayer,
	viewCanDraw,
	viewCanEndTurn,
	viewIsMyTurn,
	viewMustTakePenalty,
	viewPlayableCards,
	viewPlayablePairs
} from '../../../shared/game/room-types';
import { PlayablePair } from '../../../shared/game/game-logic';

const CARD_BACK: Card = { id: 'back', color: 'wild', type: 'wild', value: null };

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
	imports: [
		CardComponent,
		RulesDialogComponent,
		ColorDialogComponent,
		DirectionIndicatorComponent,
		TresStampComponent,
		TurnTimerComponent,
		RoundScoreComponent
	],
	templateUrl: './multiplayer.html',
	styleUrl: './multiplayer.scss'
})
export class MultiplayerComponent {
	private readonly mp = inject(MultiplayerService);
	private readonly game = inject(GameService);
	private readonly sound = inject(SoundService);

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
	readonly cardBack = CARD_BACK;

	readonly showRules = signal(false);
	readonly confirmingLeave = signal(false);
	readonly copyFeedback = signal('');
	readonly copiedKind = signal<'code' | 'link' | null>(null);
	readonly tresStamp = signal<TresStampEvent | null>(null);
	readonly now = signal(Date.now());
	readonly isHandSorted = this.game.sortHand ?? signal(true);
	readonly muted = this.sound.muted;

	private copyTimer: ReturnType<typeof setTimeout> | null = null;
	private stampTimer: ReturnType<typeof setTimeout> | null = null;
	private stampSeq = 0;
	private lastCopyMessage = '';
	private lastFinishedRound = -1;
	private prevRoundKey: string | null = null;
	private prevActiveTresSeats = new Set<number>();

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

	readonly selfScore = computed(() => {
		const view = this.view();
		if (!view) {
			return 0;
		}
		return view.players.find((player) => player.seat === view.self.seat)?.score ?? 0;
	});

	readonly displayedHand = computed(() => {
		const hand = this.view()?.hand ?? [];
		return this.isHandSorted() ? sortHand(hand) : hand;
	});

	readonly isHandCrowded = computed(() => (this.view()?.hand.length ?? 0) >= 8);

	readonly handPointValue = computed(() => handPoints(this.view()?.hand ?? []));

	readonly scoreboard = computed<readonly ScoreRow[]>(() => {
		const view = this.view();
		if (!view) {
			return [];
		}
		const roundScore = view.roundScore;
		return view.players.map((player) => ({
			id: player.seat,
			name: player.name,
			score: player.score ?? 0,
			isSelf: player.seat === view.self.seat,
			isWinner: view.winner === player.seat,
			roundDelta: roundScore && roundScore.winner === player.seat ? roundScore.points : 0
		}));
	});

	readonly playableIds = computed(() => {
		const view = this.view();
		return view ? new Set(viewPlayableCards(view).map((card) => card.id)) : new Set<string>();
	});

	readonly playablePairs = computed<readonly PlayablePair[]>(() => {
		const view = this.view();
		return view ? viewPlayablePairs(view) : [];
	});

	readonly pairCardIds = computed(() => {
		const ids = new Set<string>();
		for (const pair of this.playablePairs()) {
			ids.add(pair.cardIds[0]);
			ids.add(pair.cardIds[1]);
		}
		return ids;
	});

	readonly canDraw = computed(() => {
		const view = this.view();
		return view !== null && viewCanDraw(view);
	});

	readonly mustTakePenalty = computed(() => {
		const view = this.view();
		return view !== null && viewMustTakePenalty(view);
	});

	readonly deckInteractive = computed(() => this.canDraw() || this.mustTakePenalty());

	readonly deckAriaLabel = computed(() => {
		const view = this.view();
		if (this.mustTakePenalty() && view) {
			return `Strafe aufnehmen: ${view.pendingDraw} Karten ziehen`;
		}
		if (this.canDraw()) {
			return 'Karte vom Nachziehstapel ziehen';
		}
		return `Nachziehstapel (${view?.deckCount ?? 0} Karten)`;
	});

	readonly canEndTurn = computed(() => {
		const view = this.view();
		return view !== null && viewCanEndTurn(view);
	});

	readonly tresSeconds = computed(() => {
		const deadline = this.view()?.tresDeadline;
		return deadline ? Math.max(0, Math.ceil((deadline - this.now()) / 1000)) : 0;
	});

	/** Lokaler Zeitstempel für das 10-s-Zuglimit (korrigiert um Server-/Client-Uhrdifferenz). */
	readonly localTurnDeadline = computed<number | null>(() => {
		const view = this.view();
		const deadline = view?.turnDeadline;
		if (!view || view.status !== 'playing' || deadline === null || deadline === undefined) {
			return null;
		}
		const offset = view.serverTime !== undefined ? view.serverTime - Date.now() : 0;
		return deadline - offset;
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
		const invite = this.mp.inviteCode?.();
		if (invite && !this.view()) {
			this.joinCode.set(invite);
			this.mode.set('join');
		}
		this.mp.warmUp?.();

		effect(() => {
			const view = this.view();
			if (!view) {
				this.lastFinishedRound = -1;
				this.prevRoundKey = null;
				this.prevActiveTresSeats.clear();
				this.tresStamp.set(null);
				return;
			}
			if (view.status === 'finished' && view.roundNumber !== this.lastFinishedRound) {
				this.lastFinishedRound = view.roundNumber;
				untracked(() => {
					if (view.winner === view.self.seat) {
						this.sound.win();
					} else {
						this.sound.lose();
					}
				});
			}

			if (view.status !== 'playing') {
				this.prevRoundKey = null;
				this.prevActiveTresSeats.clear();
				return;
			}

			const roundKey = `${view.code}:${view.roundNumber}`;
			const currentActive = new Set<number>();
			for (const player of view.players) {
				const isSelf = player.seat === view.self.seat;
				const active = isSelf
					? view.hand.length === 1 && !view.tresWindow
					: player.cardCount === 1 && !player.hasTresWindow;
				if (active) {
					currentActive.add(player.seat);
				}
			}

			if (this.prevRoundKey === roundKey) {
				for (const seat of currentActive) {
					if (!this.prevActiveTresSeats.has(seat)) {
						const player = view.players.find((entry) => entry.seat === seat);
						if (player) {
							untracked(() => this.triggerTresStamp(player.name, seat === view.self.seat));
							break;
						}
					}
				}
			}

			this.prevRoundKey = roundKey;
			this.prevActiveTresSeats = currentActive;
		});

		const timer = setInterval(() => this.now.set(Date.now()), 250);
		inject(DestroyRef).onDestroy(() => {
			clearInterval(timer);
			if (this.copyTimer !== null) {
				clearTimeout(this.copyTimer);
			}
			if (this.stampTimer !== null) {
				clearTimeout(this.stampTimer);
			}
		});
	}

	@HostListener('document:keydown.escape')
	handleEscape(): void {
		if (this.confirmingLeave()) {
			this.confirmingLeave.set(false);
		}
	}

	showCreate(): void {
		this.mode.set('create');
		this.mp.error.set(null);
	}

	showJoin(): void {
		this.mode.set('join');
		this.mp.error.set(null);
	}

	closeMenu(): void {
		this.mp.clearInviteCode?.();
		this.back.emit();
	}

	async createRoom(event?: Event): Promise<void> {
		event?.preventDefault();
		this.sound.unlock();
		const name = this.name().trim();
		if (!name || this.busy()) {
			return;
		}
		saveName(name);
		await this.mp.createRoom(name, this.totalPlayers(), this.difficulty());
	}

	async joinRoom(event?: Event): Promise<void> {
		event?.preventDefault();
		this.sound.unlock();
		const name = this.name().trim();
		const code = this.joinCode().replace(/\s+/g, '').toUpperCase();
		if (!name || code.length !== 5 || this.busy()) {
			return;
		}
		saveName(name);
		await this.mp.joinRoom(code, name);
	}

	async startRoom(): Promise<void> {
		this.sound.unlock();
		await this.mp.startRoom();
	}

	async rematchRoom(): Promise<void> {
		this.sound.unlock();
		await this.mp.rematchRoom?.();
	}

	async leaveLobby(): Promise<void> {
		await this.mp.leaveLobby();
		this.mode.set('menu');
	}

	leaveToMenu(): void {
		this.confirmingLeave.set(false);
		this.mp.leaveLocal();
		this.mode.set('menu');
		this.back.emit();
	}

	toggleSortHand(): void {
		this.game.toggleSortHand?.();
	}

	toggleMute(): void {
		this.sound.toggleMute();
	}

	play(card: Card): void {
		const pair = this.playablePairs().find(
			(entry) => entry.cardIds[0] === card.id || entry.cardIds[1] === card.id
		);
		if (pair) {
			this.playPair(pair);
			return;
		}
		if (card.color !== 'wild') {
			this.sound.playCard();
		}
		void this.mp.send({ type: 'play', cardId: card.id });
	}

	playPair(pair: PlayablePair): void {
		this.sound.playPair();
		void this.mp.send({ type: 'play-pair', cardIds: pair.cardIds });
	}

	chooseColor(color: (typeof COLORS)[number]): void {
		this.sound.playCard();
		void this.mp.send({ type: 'color', color });
	}

	cancelWild(): void {
		void this.mp.send({ type: 'cancel-wild' });
	}

	clickDeck(): void {
		if (this.mustTakePenalty()) {
			this.takePenalty();
		} else if (this.canDraw()) {
			this.draw();
		}
	}

	draw(): void {
		this.sound.drawCard();
		void this.mp.send({ type: 'draw' });
	}

	endTurn(): void {
		void this.mp.send({ type: 'end-turn' });
	}

	takePenalty(): void {
		this.sound.penalty();
		void this.mp.send({ type: 'take-penalty' });
	}

	callTres(): void {
		void this.mp.send({ type: 'call-tres' });
	}

	private triggerTresStamp(playerName: string, isSelf: boolean): void {
		if (this.stampTimer !== null) {
			clearTimeout(this.stampTimer);
		}
		this.sound.tresStamp();
		this.stampSeq += 1;
		this.tresStamp.set({ id: this.stampSeq, playerName, isSelf });
		this.stampTimer = setTimeout(() => {
			this.tresStamp.set(null);
			this.stampTimer = null;
		}, 1150);
	}

	async copyCode(): Promise<void> {
		const code = this.view()?.code;
		if (!code) {
			return;
		}
		await this.copyText(code, 'code', 'Raumcode kopiert');
	}

	async copyInviteLink(): Promise<void> {
		const code = this.view()?.code;
		if (!code || !globalThis.location) {
			return;
		}
		const url = new URL(globalThis.location.href);
		url.searchParams.set('room', code);
		await this.copyText(url.toString(), 'link', 'Einladungslink kopiert');
	}

	private async copyText(text: string, kind: 'code' | 'link', successText: string): Promise<void> {
		if (this.copyTimer !== null) {
			clearTimeout(this.copyTimer);
			this.copyTimer = null;
		}
		let message = successText;
		try {
			await globalThis.navigator.clipboard.writeText(text);
			this.copiedKind.set(kind);
		} catch {
			this.copiedKind.set(null);
			message = 'Kopieren nicht möglich';
		}
		// Wiederholte Meldungen leicht variieren, damit VoiceOver sie erneut vorliest.
		if (message === this.lastCopyMessage) {
			message += '\u00A0';
		}
		this.lastCopyMessage = message;
		this.copyFeedback.set(message);
		this.copyTimer = setTimeout(() => {
			this.copiedKind.set(null);
			this.copyFeedback.set('');
			this.copyTimer = null;
		}, 2000);
	}

	isPlayableId(cardId: string): boolean {
		return this.playableIds().has(cardId);
	}

	isInPlayablePair(cardId: string): boolean {
		return this.pairCardIds().has(cardId);
	}

	cardDisplayLabel(card: Card): string {
		return cardLabel(card);
	}

	cardAria(card: Card): string {
		const description = cardDescription(card);
		const pts = cardPoints(card);
		const pairNote = this.isInPlayablePair(card.id) ? ' – Doppelzug: legt beide Karten ab' : '';
		const label = `${cardLabel(card)} (${pts} ${pts === 1 ? 'Punkt' : 'Punkte'})${pairNote}`;
		return description ? `${label}. ${description}` : label;
	}

	cardTooltip(card: Card): string {
		return cardDescription(card);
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
