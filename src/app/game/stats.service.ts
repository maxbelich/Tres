import { Injectable, computed, signal } from '@angular/core';
import { BotDifficulty } from '../../../shared/game/bot';
import {
	addRound,
	clearStats,
	emptyStats,
	getBrowserStorage,
	loadStats,
	RoundResult,
	saveStats,
	StatsData,
	summarize
} from './stats';

@Injectable({ providedIn: 'root' })
export class StatsService {
	private readonly storage = getBrowserStorage();
	private readonly data = signal<StatsData>(loadStats(this.storage));

	readonly rounds = computed(() => this.data().rounds);
	readonly summary = computed(() => summarize(this.data().rounds));

	recordRound(botCount: number, difficulty: BotDifficulty, won: boolean, points = 0): void {
		const round: RoundResult = {
			playedAt: new Date().toISOString(),
			botCount,
			difficulty,
			won,
			points: won ? points : 0
		};
		const updated = addRound(this.data(), round);
		this.data.set(updated);
		saveStats(this.storage, updated);
	}

	reset(): void {
		this.data.set(emptyStats());
		clearStats(this.storage);
	}
}
