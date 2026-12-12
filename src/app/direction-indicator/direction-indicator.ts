import { Component, computed, input } from '@angular/core';
import { CardColor } from '../../../shared/game/cards';
import { Direction } from '../../../shared/game/game-logic';

@Component({
	selector: 'app-direction-indicator',
	templateUrl: './direction-indicator.html',
	styleUrl: './direction-indicator.scss'
})
export class DirectionIndicatorComponent {
	readonly direction = input.required<Direction>();
	readonly activeColor = input<CardColor>('red');

	readonly ariaLabel = computed(() =>
		this.direction() === 1
			? 'Spielrichtung: im Uhrzeigersinn'
			: 'Spielrichtung: gegen den Uhrzeigersinn'
	);
}
