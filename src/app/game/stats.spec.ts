import { describe, expect, it } from 'vitest';
import {
	addRound,
	DEFAULT_SETTINGS,
	emptyStats,
	loadSettings,
	loadStats,
	MAX_ROUNDS,
	RoundResult,
	saveSettings,
	saveStats,
	summarize,
	clearStats
} from './stats';

class MemoryStorage implements Storage {
	private readonly entries = new Map<string, string>();

	get length(): number {
		return this.entries.size;
	}

	clear(): void {
		this.entries.clear();
	}

	getItem(key: string): string | null {
		return this.entries.get(key) ?? null;
	}

	key(index: number): string | null {
		return [...this.entries.keys()][index] ?? null;
	}

	removeItem(key: string): void {
		this.entries.delete(key);
	}

	setItem(key: string, value: string): void {
		this.entries.set(key, value);
	}
}

function round(
	playedAt: string,
	won: boolean,
	difficulty: RoundResult['difficulty'] = 'normal',
	points?: number
): RoundResult {
	return points === undefined
		? { playedAt, botCount: 2, difficulty, won }
		: { playedAt, botCount: 2, difficulty, won, points };
}

describe('summarize', () => {
	it('berechnet Quote, Serien und Werte pro Schwierigkeit', () => {
		const summary = summarize([
			round('2026-12-12T10:00:00.000Z', true),
			round('2026-12-12T09:00:00.000Z', true, 'strong'),
			round('2026-12-12T08:00:00.000Z', false),
			round('2026-12-12T07:00:00.000Z', true),
			round('2026-12-12T06:00:00.000Z', true)
		]);

		expect(summary.games).toBe(5);
		expect(summary.wins).toBe(4);
		expect(summary.losses).toBe(1);
		expect(summary.winRate).toBeCloseTo(0.8);
		expect(summary.currentStreak).toBe(2);
		expect(summary.bestStreak).toBe(2);
		expect(summary.byDifficulty.normal.games).toBe(4);
		expect(summary.byDifficulty.normal.wins).toBe(3);
		expect(summary.byDifficulty.strong.games).toBe(1);
		expect(summary.byDifficulty.strong.wins).toBe(1);
		expect(summary.recent).toHaveLength(5);
	});

	it('liefert bei leerer Historie Nullwerte', () => {
		const summary = summarize([]);

		expect(summary.games).toBe(0);
		expect(summary.winRate).toBe(0);
		expect(summary.totalPoints).toBe(0);
		expect(summary.bestRoundPoints).toBe(0);
		expect(summary.averageWinPoints).toBe(0);
		expect(summary.currentStreak).toBe(0);
		expect(summary.bestStreak).toBe(0);
	});

	it('berechnet Gesamtpunkte, beste Runde und Durchschnitt pro Sieg', () => {
		const summary = summarize([
			round('2026-12-12T10:00:00.000Z', true, 'normal', 80),
			round('2026-12-12T09:00:00.000Z', false, 'normal', 0),
			round('2026-12-12T08:00:00.000Z', true, 'strong', 40)
		]);

		expect(summary.totalPoints).toBe(120);
		expect(summary.bestRoundPoints).toBe(80);
		expect(summary.averageWinPoints).toBe(60);
	});
});

describe('addRound', () => {
	it('begrenzt die Historie auf 50 Runden und hält die neueste vorne', () => {
		let data = emptyStats();
		for (let index = 0; index < 60; index++) {
			data = addRound(data, round(`2026-12-12T10:${index.toString().padStart(2, '0')}:00.000Z`, true));
		}

		expect(data.rounds).toHaveLength(MAX_ROUNDS);
		expect(data.rounds[0].playedAt).toContain('10:59');
	});
});

describe('Speicherung', () => {
	it('speichert und lädt die Statistik', () => {
		const storage = new MemoryStorage();
		const data = addRound(emptyStats(), round('2026-12-12T10:00:00.000Z', true));

		saveStats(storage, data);

		expect(loadStats(storage)).toEqual(data);
	});

	it('verwirft kaputte Daten', () => {
		const storage = new MemoryStorage();
		storage.setItem('tres.stats.v1', '{kaputt');

		expect(loadStats(storage).rounds).toEqual([]);
	});

	it('verwirft Daten mit falschem Schema', () => {
		const storage = new MemoryStorage();
		storage.setItem('tres.stats.v1', JSON.stringify({ version: 1, rounds: [{ won: 'ja' }] }));

		expect(loadStats(storage).rounds).toEqual([]);
	});

	it('löscht die Statistik', () => {
		const storage = new MemoryStorage();
		saveStats(storage, addRound(emptyStats(), round('2026-12-12T10:00:00.000Z', true)));

		clearStats(storage);

		expect(loadStats(storage).rounds).toEqual([]);
	});

	it('merkt Einstellungen und fällt bei ungültigen Werten auf den Standard zurück', () => {
		const storage = new MemoryStorage();
		saveSettings(storage, { botCount: 3, difficulty: 'strong' });

		expect(loadSettings(storage)).toEqual({ botCount: 3, difficulty: 'strong' });

		storage.setItem('tres.settings.v1', JSON.stringify({ botCount: 99, difficulty: 'unbekannt' }));
		expect(loadSettings(storage)).toEqual(DEFAULT_SETTINGS);
	});

	it('bleibt ohne Speicher nutzbar', () => {
		expect(loadStats(null).rounds).toEqual([]);
		expect(loadSettings(null)).toEqual(DEFAULT_SETTINGS);
		expect(() => saveStats(null, emptyStats())).not.toThrow();
	});
});
