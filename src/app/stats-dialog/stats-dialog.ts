import {
	Component,
	DestroyRef,
	ElementRef,
	afterNextRender,
	inject,
	output,
	signal,
	viewChild
} from '@angular/core';
import { BOT_DIFFICULTIES, BotDifficulty, DIFFICULTY_NAMES } from '../../../shared/game/bot';
import { DifficultyStats, RoundResult, statsFor } from '../game/stats';
import { StatsService } from '../game/stats.service';
import { openNativeModal } from '../shared/native-dialog';

@Component({
	selector: 'app-stats-dialog',
	templateUrl: './stats-dialog.html',
	styleUrl: './stats-dialog.scss'
})
export class StatsDialogComponent {
	private readonly stats = inject(StatsService);
	private readonly dialogRef = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
	private readonly destroyRef = inject(DestroyRef);

	readonly summary = this.stats.summary;
	readonly difficulties: readonly BotDifficulty[] = BOT_DIFFICULTIES;
	readonly difficultyNames = DIFFICULTY_NAMES;
	readonly confirmingReset = signal(false);
	readonly close = output<void>();

	constructor() {
		afterNextRender(() => {
			const dialog = this.dialogRef().nativeElement;
			const cleanup = openNativeModal(dialog, { lightDismiss: true });
			this.destroyRef.onDestroy(() => {
				cleanup();
				if (dialog.open) {
					dialog.close();
				}
			});
		});
	}

	onNativeClose(): void {
		const dialog = this.dialogRef().nativeElement;
		dialog.returnValue = '';
		this.close.emit();
	}

	percent(rate: number): string {
		return `${Math.round(rate * 100)} %`;
	}

	difficultyStats(difficulty: BotDifficulty): DifficultyStats {
		return statsFor(this.summary(), difficulty);
	}

	difficultyGames(difficulty: BotDifficulty): number {
		return this.difficultyStats(difficulty).games;
	}

	difficultyWins(difficulty: BotDifficulty): number {
		return this.difficultyStats(difficulty).wins;
	}

	difficultyWinRate(difficulty: BotDifficulty): string {
		return this.percent(this.difficultyStats(difficulty).winRate);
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
		const pts = round.won && round.points ? ` · +${round.points} Pkt.` : '';
		return `${result}${pts} · ${bots} · ${DIFFICULTY_NAMES[round.difficulty]}`;
	}

	confirmReset(): void {
		this.stats.reset();
		this.confirmingReset.set(false);
	}
}
