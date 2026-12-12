import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { describe, expect, it, vi } from 'vitest';
import { App } from './app';
import { GameService } from './game/game.service';
import { GameState } from '../../shared/game/game-logic';
import { Card } from '../../shared/game/cards';

function card(id: string, color: Card['color'], type: Card['type'] = 'number', value: number | null = null): Card {
	return { id, color, type, value };
}

function baseState(overrides: Partial<GameState> = {}): GameState {
	return {
		players: [
			{ id: 0, name: 'Du', isHuman: true, hand: [card('blue-2', 'blue', 'number', 2)] },
			{
				id: 1,
				name: 'Bot 1',
				isHuman: false,
				hand: [card('green-7', 'green', 'number', 7), card('yellow-3', 'yellow', 'number', 3)]
			}
		],
		deck: [card('red-9', 'red', 'number', 9)],
		discard: [card('red-5', 'red', 'number', 5)],
		currentPlayer: 1,
		direction: 1,
		activeColor: 'red',
		pendingDraw: 0,
		drawnCardId: null,
		pendingWildCardId: null,
		tresWindowPlayer: null,
		lastTresCaller: null,
		winner: null,
		...overrides
	};
}

function setup(state: GameState | null) {
	const fake = {
		state: signal<GameState | null>(state).asReadonly(),
		botCount: signal(2),
		difficulty: signal<'easy' | 'normal' | 'strong'>('normal'),
		lastResult: signal(null),
		lastRoundScore: signal(null),
		roundNumber: signal(1),
		scores: signal<readonly number[]>([0, 0]),
		tresDeadline: signal<number | null>(null),
		turnDeadline: signal<number | null>(Date.now() + 10_000),
		tresStamp: signal<{ id: number; playerName: string; isSelf: boolean } | null>(null),
		sortHand: signal(true),
		startGame: vi.fn(),
		newRound: vi.fn(),
		backToStart: vi.fn(),
		selectBotCount: vi.fn(),
		selectDifficulty: vi.fn(),
		toggleSortHand: vi.fn(),
		playHumanCard: vi.fn(),
		playHumanPair: vi.fn(),
		chooseHumanColor: vi.fn(),
		cancelHumanColorChoice: vi.fn(),
		callHumanTres: vi.fn(),
		drawHumanCard: vi.fn(),
		endHumanTurn: vi.fn(),
		takeHumanPenalty: vi.fn()
	};

	TestBed.configureTestingModule({
		imports: [App],
		providers: [{ provide: GameService, useValue: fake as unknown as GameService }]
	});

	const fixture = TestBed.createComponent(App);
	fixture.detectChanges();
	return { fixture, fake };
}

describe('App – Tres-Ruf', () => {
	it('zeigt den Tres-Button nur bei offenem Fenster und ruft die Logik auf', () => {
		const { fixture, fake } = setup(baseState({ tresWindowPlayer: 0 }));

		const button = fixture.nativeElement.querySelector('.tres-button') as HTMLButtonElement | null;
		expect(button).not.toBeNull();
		expect(button?.textContent).toContain('Tres');

		button?.click();

		expect(fake.callHumanTres).toHaveBeenCalledTimes(1);
	});

	it('blendet den Tres-Button ohne offenes Fenster aus', () => {
		const { fixture } = setup(baseState({ tresWindowPlayer: null }));

		expect(fixture.nativeElement.querySelector('.tres-button')).toBeNull();
	});
});

describe('App – Start', () => {
	it('startet mit den gespeicherten Einstellungen', () => {
		const { fixture, fake } = setup(null);

		const startButton = fixture.nativeElement.querySelector('.actions .button--primary') as HTMLButtonElement;
		startButton.click();

		expect(fake.startGame).toHaveBeenCalledTimes(1);
	});

	it('übergibt die gewählte Bot-Anzahl', () => {
		const { fixture, fake } = setup(null);

		const options = fixture.nativeElement.querySelectorAll('.bot-choice__option') as NodeListOf<HTMLButtonElement>;
		options[2].click();

		expect(fake.selectBotCount).toHaveBeenCalledWith(3);
	});

	it('übergibt die gewählte Schwierigkeit', () => {
		const { fixture, fake } = setup(null);

		const difficultyButtons = fixture.nativeElement.querySelectorAll(
			'.bot-choice__option--wide'
		) as NodeListOf<HTMLButtonElement>;
		difficultyButtons[2].click();

		expect(fake.selectDifficulty).toHaveBeenCalledWith('strong');
	});

	it('zeigt Handpunkte und erlaubt Ziehen per Klick auf den Nachziehstapel', () => {
		const { fixture, fake } = setup(
			baseState({
				currentPlayer: 0,
				players: [
					{
						id: 0,
						name: 'Du',
						isHuman: true,
						hand: [card('blue-2', 'blue', 'number', 2), card('blue-skip', 'blue', 'skip')]
					},
					{ id: 1, name: 'Bot 1', isHuman: false, hand: [card('green-7', 'green', 'number', 7)] }
				]
			})
		);

		expect(fixture.nativeElement.textContent).toContain('22 Pkt.');
		const deckButton = fixture.nativeElement.querySelector('button.deck') as HTMLButtonElement;
		expect(deckButton.disabled).toBe(false);
		deckButton.click();
		expect(fake.drawHumanCard).toHaveBeenCalledTimes(1);
	});

	it('zeigt die Spielrichtung als animierten runden Pfeil statt als Text', () => {
		const { fixture } = setup(baseState({ direction: -1 }));

		const indicator = fixture.nativeElement.querySelector('[data-direction="-1"]') as HTMLElement | null;
		expect(indicator).not.toBeNull();
		expect(indicator?.getAttribute('aria-label')).toContain('gegen den Uhrzeigersinn');
		expect(fixture.nativeElement.textContent).not.toContain('Gegen den Uhrzeigersinn');
	});

	it('hebt Gegner mit genau einer Karte dauerhaft mit aktivem Tres-Badge hervor', () => {
		const { fixture } = setup(
			baseState({
				lastTresCaller: null,
				players: [
					{
						id: 0,
						name: 'Du',
						isHuman: true,
						hand: [card('blue-2', 'blue', 'number', 2), card('red-9', 'red', 'number', 9)]
					},
					{
						id: 1,
						name: 'Bot 1',
						isHuman: false,
						hand: [card('green-7', 'green', 'number', 7)]
					}
				]
			})
		);

		const opponent = fixture.nativeElement.querySelector('.opponent--tres') as HTMLElement | null;
		expect(opponent).not.toBeNull();
		expect(opponent?.querySelector('.tres-badge')?.textContent?.trim()).toBe('TRES!');
	});

	it('zeigt den Alarm-Overlay, wenn ein Tres-Event ausgelöst wird', () => {
		const { fixture, fake } = setup(baseState());
		fake.tresStamp.set({ id: 1, playerName: 'Bot 1', isSelf: false });
		fixture.detectChanges();

		const alarm = fixture.nativeElement.querySelector('.alarm') as HTMLElement | null;
		expect(alarm).not.toBeNull();
		expect(alarm?.textContent).toContain('TRES!');
		expect(alarm?.textContent).toContain('Bot 1');
	});

	it('markiert spielbare Zahlen-Zwillinge mit 2× und legt beide über den Doppelzug-Button ab', () => {
		const { fixture, fake } = setup(
			baseState({
				currentPlayer: 0,
				players: [
					{
						id: 0,
						name: 'Du',
						isHuman: true,
						hand: [
							card('red-7-a', 'red', 'number', 7),
							card('red-7-b', 'red', 'number', 7),
							card('blue-2', 'blue', 'number', 2)
						]
					},
					{ id: 1, name: 'Bot 1', isHuman: false, hand: [card('green-7', 'green', 'number', 7)] }
				]
			})
		);

		const pairCards = fixture.nativeElement.querySelectorAll('.hand__card--pair') as NodeListOf<HTMLButtonElement>;
		expect(pairCards).toHaveLength(2);
		const pairButton = fixture.nativeElement.querySelector('.button--pair') as HTMLButtonElement | null;
		expect(pairButton).not.toBeNull();
		expect(pairButton?.textContent).toContain('2×');

		// Direkter Klick auf eine der 2×-Karten legt sofort beide Karten ab
		pairCards[0].click();
		expect(fake.playHumanPair).toHaveBeenCalledWith(['red-7-a', 'red-7-b']);
		expect(fake.playHumanCard).not.toHaveBeenCalled();

		// Auch der Doppelzug-Button legt beide Karten ab
		pairButton?.click();
		expect(fake.playHumanPair).toHaveBeenCalledTimes(2);
	});

	it('zeigt den 10-Sekunden-Zugtimer rechts über den Handkarten an', () => {
		const { fixture } = setup(baseState({ currentPlayer: 0 }));

		const timer = fixture.nativeElement.querySelector('.hand__header [role="timer"]') as HTMLElement | null;
		expect(timer).not.toBeNull();
		expect(timer?.textContent).toContain('s');
	});
});
