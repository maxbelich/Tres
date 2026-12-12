import { Component, computed, input } from '@angular/core';
import { Card, COLOR_NAMES, cardDescription } from '../../../shared/game/cards';

@Component({
	selector: 'app-card',
	templateUrl: './card.html',
	styleUrl: './card.scss'
})
export class CardComponent {
	readonly card = input.required<Card>();
	readonly faceDown = input(false);

	readonly mainSymbol = computed(() => {
		const card = this.card();
		switch (card.type) {
			case 'number':
				return String(card.value);
			case 'skip':
				return '⊘';
			case 'reverse':
				return '⇄';
			case 'draw-two':
				return '+2';
			case 'wild':
				return '★';
			case 'wild-draw-four':
				return '+4';
		}
	});

	readonly caption = computed(() => {
		switch (this.card().type) {
			case 'number':
				return '';
			case 'skip':
				return 'Aussetzen';
			case 'reverse':
				return 'Drehen';
			case 'draw-two':
				return 'Nachziehen';
			case 'wild':
				return 'Farbe wählen';
			case 'wild-draw-four':
				return 'Farbe + 4';
		}
	});

	readonly colorSymbol = computed(() => {
		const color = this.card().color;
		return color === 'wild' ? '✦' : COLOR_NAMES[color];
	});

	readonly ariaLabel = computed(() => {
		const card = this.card();
		const colorName = card.color === 'wild' ? 'Wild' : COLOR_NAMES[card.color];
		const value = card.type === 'number' ? String(card.value) : this.caption();
		return `${colorName} ${value}`.trim();
	});

	readonly tooltip = computed(() => cardDescription(this.card()));
}
