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
		self: { seat: 0, name: 'Max', isCreator: true },
		players: [
			{ seat: 0, name: 'Max', cardCount: 0, isBot: false, connected: true, isCurrent: false, hasTresWindow: false },
			{ seat: 1, name: 'Alex', cardCount: 0, isBot: false, connected: true, isCurrent: false, hasTresWindow: false }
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
		send: vi.fn((action: unknown) => {
			sent.push(action);
			return Promise.resolve();
		}),
		startRoom: vi.fn(),
		createRoom: vi.fn(),
		joinRoom: vi.fn(),
		leaveLobby: vi.fn(),
		leaveLocal: vi.fn()
	};
	const fakeGame = { difficulty: signal('normal') };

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
				{ seat: 0, name: 'Max', cardCount: 1, isBot: false, connected: true, isCurrent: true, hasTresWindow: false },
				{ seat: 1, name: 'Alex', cardCount: 2, isBot: false, connected: true, isCurrent: false, hasTresWindow: false }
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
				{ seat: 0, name: 'Max', cardCount: 1, isBot: false, connected: true, isCurrent: false, hasTresWindow: true },
				{ seat: 1, name: 'Alex', cardCount: 2, isBot: false, connected: true, isCurrent: true, hasTresWindow: false }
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

	it('zeigt den Gewinner am Ende', () => {
		const { fixture } = setup(
			baseView({ status: 'finished', winner: 0 })
		);

		expect(fixture.nativeElement.textContent).toContain('Gewonnen!');
		fixture.destroy();
	});
});
