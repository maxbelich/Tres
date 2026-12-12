import { BOT_DIFFICULTIES, BotDifficulty } from '../../../shared/game/bot';

export interface RoundResult {
	readonly playedAt: string;
	readonly botCount: number;
	readonly difficulty: BotDifficulty;
	readonly won: boolean;
	/** Punkte, die du in dieser Runde erzielt hast (bei Niederlage 0). */
	readonly points?: number;
}

export interface StatsData {
	readonly version: 1;
	readonly rounds: readonly RoundResult[];
}

export interface DifficultyStats {
	readonly games: number;
	readonly wins: number;
	readonly winRate: number;
}

export interface StatsSummary {
	readonly games: number;
	readonly wins: number;
	readonly losses: number;
	readonly winRate: number;
	readonly totalPoints: number;
	readonly bestRoundPoints: number;
	readonly averageWinPoints: number;
	readonly currentStreak: number;
	readonly bestStreak: number;
	readonly byDifficulty: Record<BotDifficulty, DifficultyStats>;
	readonly recent: readonly RoundResult[];
}

export interface GameSettings {
	readonly botCount: number;
	readonly difficulty: BotDifficulty;
}

export const MAX_ROUNDS = 50;
export const RECENT_ROUNDS = 10;
export const DEFAULT_SETTINGS: GameSettings = { botCount: 2, difficulty: 'normal' };

const STATS_KEY = 'tres.stats.v1';
const SETTINGS_KEY = 'tres.settings.v1';

export function emptyStats(): StatsData {
	return { version: 1, rounds: [] };
}

/** Typsichere Einzelabfrage ohne Index-Signatur (Template-freundlich). */
export function statsFor(summary: StatsSummary, difficulty: BotDifficulty): DifficultyStats {
	switch (difficulty) {
		case 'easy':
			return summary.byDifficulty.easy;
		case 'normal':
			return summary.byDifficulty.normal;
		case 'strong':
			return summary.byDifficulty.strong;
	}
}

/** Fügt eine Runde vorne ein und begrenzt die Historie. */
export function addRound(data: StatsData, round: RoundResult): StatsData {
	return { version: 1, rounds: [round, ...data.rounds].slice(0, MAX_ROUNDS) };
}

export function summarize(rounds: readonly RoundResult[]): StatsSummary {
	const games = rounds.length;
	const wins = rounds.filter((round) => round.won).length;
	const losses = games - wins;
	const totalPoints = rounds.reduce((sum, round) => sum + (round.won ? (round.points ?? 0) : 0), 0);
	const bestRoundPoints = rounds.reduce(
		(best, round) => Math.max(best, round.won ? (round.points ?? 0) : 0),
		0
	);
	const averageWinPoints = wins === 0 ? 0 : Math.round(totalPoints / wins);

	let currentStreak = 0;
	for (const round of rounds) {
		if (!round.won) {
			break;
		}
		currentStreak++;
	}

	let bestStreak = 0;
	let streak = 0;
	for (const round of [...rounds].reverse()) {
		streak = round.won ? streak + 1 : 0;
		bestStreak = Math.max(bestStreak, streak);
	}

	const byDifficulty = {} as Record<BotDifficulty, DifficultyStats>;
	for (const difficulty of BOT_DIFFICULTIES) {
		const filtered = rounds.filter((round) => round.difficulty === difficulty);
		const difficultyWins = filtered.filter((round) => round.won).length;
		byDifficulty[difficulty] = {
			games: filtered.length,
			wins: difficultyWins,
			winRate: filtered.length === 0 ? 0 : difficultyWins / filtered.length
		};
	}

	return {
		games,
		wins,
		losses,
		winRate: games === 0 ? 0 : wins / games,
		totalPoints,
		bestRoundPoints,
		averageWinPoints,
		currentStreak,
		bestStreak,
		byDifficulty,
		recent: rounds.slice(0, RECENT_ROUNDS)
	};
}

/** Liefert den Browser-Speicher oder null, wenn er nicht verfügbar ist. */
export function getBrowserStorage(): Storage | null {
	try {
		const storage = globalThis.localStorage;
		const probe = 'tres.storage-probe';
		storage.setItem(probe, '1');
		storage.removeItem(probe);
		return storage;
	} catch {
		return null;
	}
}

export function loadStats(storage: Storage | null): StatsData {
	if (!storage) {
		return emptyStats();
	}
	try {
		const raw = storage.getItem(STATS_KEY);
		if (!raw) {
			return emptyStats();
		}
		const parsed: unknown = JSON.parse(raw);
		return isStatsData(parsed)
			? { version: 1, rounds: parsed.rounds.slice(0, MAX_ROUNDS) }
			: emptyStats();
	} catch {
		return emptyStats();
	}
}

export function saveStats(storage: Storage | null, data: StatsData): void {
	if (!storage) {
		return;
	}
	try {
		storage.setItem(STATS_KEY, JSON.stringify(data));
	} catch {
		// Speicher voll oder gesperrt: Spiel bleibt nutzbar.
	}
}

export function clearStats(storage: Storage | null): void {
	if (!storage) {
		return;
	}
	try {
		storage.removeItem(STATS_KEY);
	} catch {
		// ignorieren
	}
}

export function loadSettings(storage: Storage | null): GameSettings {
	if (!storage) {
		return DEFAULT_SETTINGS;
	}
	try {
		const raw = storage.getItem(SETTINGS_KEY);
		if (!raw) {
			return DEFAULT_SETTINGS;
		}
		const parsed: unknown = JSON.parse(raw);
		if (isSettings(parsed)) {
			return { botCount: parsed.botCount, difficulty: parsed.difficulty };
		}
		return DEFAULT_SETTINGS;
	} catch {
		return DEFAULT_SETTINGS;
	}
}

export function saveSettings(storage: Storage | null, settings: GameSettings): void {
	if (!storage) {
		return;
	}
	try {
		storage.setItem(SETTINGS_KEY, JSON.stringify(settings));
	} catch {
		// ignorieren
	}
}

function isStatsData(value: unknown): value is StatsData {
	if (typeof value !== 'object' || value === null) {
		return false;
	}
	const record = value as { version?: unknown; rounds?: unknown };
	return record.version === 1 && Array.isArray(record.rounds) && record.rounds.every(isRoundResult);
}

function isRoundResult(value: unknown): value is RoundResult {
	if (typeof value !== 'object' || value === null) {
		return false;
	}
	const record = value as Record<string, unknown>;
	const points = record['points'];
	const validPoints =
		points === undefined || (typeof points === 'number' && Number.isFinite(points) && points >= 0);
	return (
		typeof record['playedAt'] === 'string' &&
		typeof record['botCount'] === 'number' &&
		Number.isInteger(record['botCount']) &&
		record['botCount'] >= 1 &&
		record['botCount'] <= 3 &&
		typeof record['difficulty'] === 'string' &&
		(BOT_DIFFICULTIES as readonly string[]).includes(record['difficulty']) &&
		typeof record['won'] === 'boolean' &&
		validPoints
	);
}

function isSettings(value: unknown): value is GameSettings {
	if (typeof value !== 'object' || value === null) {
		return false;
	}
	const record = value as Record<string, unknown>;
	return (
		typeof record['botCount'] === 'number' &&
		Number.isInteger(record['botCount']) &&
		record['botCount'] >= 1 &&
		record['botCount'] <= 3 &&
		typeof record['difficulty'] === 'string' &&
		(BOT_DIFFICULTIES as readonly string[]).includes(record['difficulty'])
	);
}
