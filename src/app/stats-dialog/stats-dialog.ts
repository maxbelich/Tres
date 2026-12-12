import { Component, inject, output, signal } from '@angular/core';
import { BOT_DIFFICULTIES, DIFFICULTY_NAMES } from '../game/bot';
import { RoundResult } from '../game/stats';
import { StatsService } from '../game/stats.service';

@Component({
	selector: 'app-stats-dialog',
	templateUrl: './stats-dialog.html',
	styleUrl: './stats-dialog.scss'
})
export class StatsDialogComponent {
	private readonly stats = inject(StatsService);

	readonly summary = this.stats.summary;
	readonly difficulties = BOT_DIFFICULTIES;
	readonly difficultyNames = DIFFICULTY_NAMES;
	readonly confirmingReset = signal(false);
	readonly close = output<void>();

	percent(rate: number): string {
		return `${Math.round(rate * 100)} %`;
	}

	formatDate(iso: string): string {
		return new Date(iso).toLocaleString('de-DE', {
			day: '2-digit',
			month: '2-digit',
			hour: '2-digit',
			minute: '2-digit'
		});
	}

	resultLabel(round: RoundResult): string {
		const result = round.won ? 'Sieg' : 'Niederlage';
		const bots = round.botCount === 1 ? '1 Bot' : `${round.botCount} Bots`;
		return `${result} · ${bots} · ${DIFFICULTY_NAMES[round.difficulty]}`;
	}

	confirmReset(): void {
		this.stats.reset();
		this.confirmingReset.set(false);
	}
}
