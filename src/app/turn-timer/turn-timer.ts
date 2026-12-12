import { Component, DestroyRef, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { TURN_TIMEOUT_MS } from '../../../shared/game/game-logic';
import { SoundService } from '../game/sound.service';

const RING_RADIUS = 9;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

@Component({
	selector: 'app-turn-timer',
	templateUrl: './turn-timer.html',
	styleUrl: './turn-timer.scss'
})
export class TurnTimerComponent {
	private readonly sound = inject(SoundService);

	readonly deadline = input<number | null>(null);
	readonly isMyTurn = input<boolean>(false);
	readonly durationMs = input<number>(TURN_TIMEOUT_MS);

	readonly now = signal(Date.now());
	readonly circumference = RING_CIRCUMFERENCE;

	private lastTickKey: string | null = null;

	readonly remainingMs = computed(() => {
		const deadline = this.deadline();
		if (deadline === null) {
			return 0;
		}
		return Math.max(0, Math.min(this.durationMs(), deadline - this.now()));
	});

	readonly seconds = computed(() => Math.ceil(this.remainingMs() / 1000));

	readonly dashOffset = computed(() => {
		const duration = Math.max(1, this.durationMs());
		const ratio = this.remainingMs() / duration;
		return RING_CIRCUMFERENCE * (1 - ratio);
	});

	readonly isUrgent = computed(() => this.isMyTurn() && this.seconds() > 0 && this.seconds() <= 3);

	readonly ariaLabel = computed(() => {
		const sec = this.seconds();
		const unit = sec === 1 ? 'Sekunde' : 'Sekunden';
		return this.isMyTurn()
			? `Noch ${sec} ${unit} für deinen Zug`
			: `Noch ${sec} ${unit} für den aktuellen Zug`;
	});

	constructor() {
		effect(() => {
			const deadline = this.deadline();
			const sec = this.seconds();
			const mine = this.isMyTurn();
			if (!mine || deadline === null || sec <= 0 || sec > 3) {
				return;
			}
			const key = `${deadline}:${sec}`;
			if (this.lastTickKey !== key) {
				this.lastTickKey = key;
				untracked(() => this.sound.timerTick(sec === 1));
			}
		});

		const timer = setInterval(() => this.now.set(Date.now()), 100);
		inject(DestroyRef).onDestroy(() => clearInterval(timer));
	}
}
