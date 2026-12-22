import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { describe, expect, it, vi } from 'vitest';
import { MultiplayerComponent } from './multiplayer';
import { MultiplayerService } from './multiplayer.service';
import { GameService } from '../game/game.service';
import { RoomView } from '../../../shared/game/room-types';

function card(id: string, color: 'red' | 'blue', value: number) {
	return { id, color, type: 'number' as const, value };
}

function baseView(overrides: Partial<RoomView> = {}): RoomView {
	return {
		code: 'ABCDE',
		status: 'lobby',
		difficulty: 'normal',
		totalPlayers: 2,
		roundNumber: 1,
		self: { seat: 0, name: 'Max', isCreator: true },
		players: [
			{
				seat: 0,
				name: 'Max',
				cardCount: 0,
				score: 0,
				isBot: false,
				connected: true,
				isCurrent: false,
				hasTresWindow: false
			},
			{
				seat: 1,
				name: 'Alex',
				cardCount: 0,
				score: 0,
				isBot: false,
				connected: true,
				isCurrent: false,
				hasTresWindow: false
			}
		],
		currentPlayer: 0,
		direction: 1,
		activeColor: 'red',
		pendingDraw: 0,
		deckCount: 40,
		discardTop: card('red-5', 'red', 5),
		hand: [],
		drawnCardId: null,
		pendingWildCardId: null,
		tresWindow: false,
		tresDeadline: null,
		winner: null,
		lastTresCaller: null,
		lastAction: null,
		roundScore: null,
		...overrides
	};
}

function setup(view: RoomView | null) {
	const sent: unknown[] = [];
	const fake = {
		view: signal<RoomView | null>(view),
		error: signal<string | null>(null),
		busy: signal(false),
		connection: signal<'ok' | 'lost' | 'unreachable'>('ok'),
		serverStarting: signal(false),
		hasSession: signal(view !== null),
		inviteCode: signal<string | null>(null),
		warmUp: vi.fn(),
		clearInviteCode: vi.fn(),
		send: vi.fn((action: unknown) => {
			sent.push(action);
			return Promise.resolve();
		}),
		startRoom: vi.fn(),
		rematchRoom: vi.fn(),
		createRoom: vi.fn(),
		joinRoom: vi.fn(),
		leaveLobby: vi.fn(),
		leaveLocal: vi.fn()
	};
	const fakeGame = {
		difficulty: signal('normal'),
		sortHand: signal(true),
		toggleSortHand: vi.fn()
	};

	TestBed.configureTestingModule({
		imports: [MultiplayerComponent],
		providers: [
			{ provide: MultiplayerService, useValue: fake },
			{ provide: GameService, useValue: fakeGame }
		]
	});

	const fixture = TestBed.createComponent(MultiplayerComponent);
	fixture.detectChanges();
	return { fixture, fake, sent };
}

describe('MultiplayerComponent', () => {
	it('zeigt den Raumcode und den Start-Button in der Lobby', () => {
		const { fixture, fake } = setup(baseView());

		expect(fixture.nativeElement.textContent).toContain('ABCDE');
		const start = fixture.nativeElement.querySelector('.actions .button--primary') as HTMLButtonElement;
		expect(start.textContent).toContain('Spiel starten');

		start.click();
		expect(fake.startRoom).toHaveBeenCalledTimes(1);

		fixture.destroy();
	});

	it('sendet beim Klick auf eine spielbare Karte die Aktion', () => {
		const view = baseView({
			status: 'playing',
			players: [
				{
					seat: 0,
					name: 'Max',
					cardCount: 1,
					score: 0,
					isBot: false,
					connected: true,
					isCurrent: true,
					hasTresWindow: false
				},
				{
					seat: 1,
					name: 'Alex',
					cardCount: 2,
					score: 0,
					isBot: false,
					connected: true,
					isCurrent: false,
					hasTresWindow: false
				}
			],
			hand: [card('red-9', 'red', 9)]
		});
		const { fixture, sent } = setup(view);

		const handCard = fixture.nativeElement.querySelector('.hand__card') as HTMLButtonElement;
		expect(handCard.disabled).toBe(false);
		handCard.click();

		expect(sent).toEqual([{ type: 'play', cardId: 'red-9' }]);
		fixture.destroy();
	});

	it('zeigt das Tres-Fenster und sendet den Ruf', () => {
		const view = baseView({
			status: 'playing',
			players: [
				{
					seat: 0,
					name: 'Max',
					cardCount: 1,
					score: 0,
					isBot: false,
					connected: true,
					isCurrent: false,
					hasTresWindow: true
				},
				{
					seat: 1,
					name: 'Alex',
					cardCount: 2,
					score: 0,
					isBot: false,
					connected: true,
					isCurrent: true,
					hasTresWindow: false
				}
			],
			hand: [card('red-9', 'red', 9)],
			tresWindow: true,
			tresDeadline: Date.now() + 2000
		});
		const { fixture, sent } = setup(view);

		const banner = fixture.nativeElement.querySelector('.tres-banner') as HTMLElement | null;
		expect(banner).not.toBeNull();

		const button = banner?.querySelector('button') as HTMLButtonElement;
		button.click();

		expect(sent).toEqual([{ type: 'call-tres' }]);
		fixture.destroy();
	});

	it('zeigt Gewinner, Rundenpunkte und Rematch-Button am Ende', () => {
		const { fixture, fake } = setup(
			baseView({
				status: 'finished',
				winner: 0,
				players: [
					{
						seat: 0,
						name: 'Max',
						cardCount: 0,
						score: 75,
						isBot: false,
						connected: true,
						isCurrent: false,
						hasTresWindow: false
					},
					{
						seat: 1,
						name: 'Alex',
						cardCount: 2,
						score: 0,
						isBot: false,
						connected: true,
						isCurrent: false,
						hasTresWindow: false
					}
				],
				roundScore: {
					winner: 0,
					winnerName: 'Max',
					points: 75,
					breakdown: [
						{
							playerId: 1,
							name: 'Alex',
							cardCount: 2,
							points: 75,
							cards: [
								{ id: 'wild-1', color: 'wild', type: 'wild', value: null },
								{ id: 'red-skip-a', color: 'red', type: 'skip', value: null },
								card('red-5', 'red', 5)
							]
						}
					]
				}
			})
		);

		expect(fixture.nativeElement.textContent).toContain('Gewonnen! · Max');
		expect(fixture.nativeElement.querySelectorAll('app-celebration').length).toBe(1);
		expect(fixture.nativeElement.textContent).toContain('+75 Punkte');
		const rematch = fixture.nativeElement.querySelector('.actions .button--primary') as HTMLButtonElement;
		expect(rematch.textContent).toContain('Nächste Runde');
		rematch.click();
		expect(fake.rematchRoom).toHaveBeenCalledTimes(1);
		fixture.destroy();
	});

	it('erlaubt das Abbrechen der Wild-Farbwahl', () => {
		const view = baseView({
			status: 'playing',
			pendingWildCardId: 'wild-0',
			players: [
				{
					seat: 0,
					name: 'Max',
					cardCount: 1,
					score: 0,
					isBot: false,
					connected: true,
					isCurrent: true,
					hasTresWindow: false
				},
				{
					seat: 1,
					name: 'Alex',
					cardCount: 2,
					score: 0,
					isBot: false,
					connected: true,
					isCurrent: false,
					hasTresWindow: false
				}
			]
		});
		const { fixture, sent } = setup(view);

		const cancelBtn = fixture.nativeElement.querySelector('.dialog .button--ghost') as HTMLButtonElement;
		expect(cancelBtn).not.toBeNull();
		cancelBtn.click();
		expect(sent).toEqual([{ type: 'cancel-wild' }]);
		fixture.destroy();
	});

	it('löst den Tres-Stempel aus, wenn ein Gegner auf 1 Karte fällt', () => {
		const initial = baseView({
			status: 'playing',
			players: [
				{
					seat: 0,
					name: 'Max',
					cardCount: 3,
					score: 0,
					isBot: false,
					connected: true,
					isCurrent: false,
					hasTresWindow: false
				},
				{
					seat: 1,
					name: 'Bot 1',
					cardCount: 2,
					score: 0,
					isBot: true,
					connected: true,
					isCurrent: true,
					hasTresWindow: false
				}
			],
			hand: [card('red-9', 'red', 9), card('blue-2', 'blue', 2), card('blue-3', 'blue', 3)]
		});
		const { fixture, fake } = setup(initial);

		expect(fixture.nativeElement.querySelector('.alarm')).toBeNull();

		fake.view.set({
			...initial,
			players: [
				{ ...initial.players[0], isCurrent: true },
				{ ...initial.players[1], cardCount: 1, isCurrent: false }
			]
		});
		fixture.detectChanges();

		const alarm = fixture.nativeElement.querySelector('.alarm') as HTMLElement | null;
		expect(alarm).not.toBeNull();
		expect(alarm?.textContent).toContain('Bot 1');
		expect(fixture.nativeElement.querySelector('.opponent--tres')).not.toBeNull();
		fixture.destroy();
	});

	it('markiert Zwillinge mit 2× und sendet play-pair beim Klick auf den Doppelzug-Button', () => {
		const view = baseView({
			status: 'playing',
			players: [
				{
					seat: 0,
					name: 'Max',
					cardCount: 2,
					score: 0,
					isBot: false,
					connected: true,
					isCurrent: true,
					hasTresWindow: false
				},
				{
					seat: 1,
					name: 'Alex',
					cardCount: 2,
					score: 0,
					isBot: false,
					connected: true,
					isCurrent: false,
					hasTresWindow: false
				}
			],
			hand: [card('red-9-a', 'red', 9), card('red-9-b', 'red', 9)]
		});
		const { fixture, sent } = setup(view);

		const pairCards = fixture.nativeElement.querySelectorAll('.hand__card--pair') as NodeListOf<HTMLButtonElement>;
		expect(pairCards).toHaveLength(2);

		// Direkter Klick auf eine 2×-Handkarte sendet sofort play-pair für beide Karten
		pairCards[0].click();
		expect(sent).toEqual([{ type: 'play-pair', cardIds: ['red-9-a', 'red-9-b'] }]);

		const pairBtn = fixture.nativeElement.querySelector('.button--pair') as HTMLButtonElement;
		pairBtn.click();
		expect(sent).toHaveLength(2);
		fixture.destroy();
	});
});
