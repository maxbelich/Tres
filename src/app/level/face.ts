import { Component, input, computed } from '@angular/core';
import { rank, suit, wild, pause, symbols } from '../../../shared/game/level';

@Component({
	selector: 'level-face',
	template: `<div [style.--ink]="ink()" [attr.aria-label]="description()" role="img">
		<small>{{ mark() }}</small
		><b>{{ number() }}</b
		><small>{{ mark() }}</small>
	</div>`,
	styles: `
		:host {
			display: block;
			container-type: inline-size;
		}
		div {
			background: linear-gradient(145deg, #fffef7, #f3e4c9);
			border-radius: 11cqw;
			aspect-ratio: 2/3;
			color: var(--ink);
			box-shadow: 0 6cqw 10cqw #0004;
			display: grid;
			grid-template-rows: 1fr auto 1fr;
			padding: 10cqw;
			position: relative;
		}
		div:before {
			content: '';
			position: absolute;
			inset: 5cqw;
			border: 2cqw solid;
			border-radius: 7cqw;
		}
		small {
			font: bold 20cqw/1 system-ui;
			letter-spacing: -0.05em;
		}
		small:last-child {
			transform: rotate(180deg);
		}
		b {
			font:
				bold 54cqw/1 Georgia,
				serif;
			text-align: center;
			letter-spacing: -0.07em;
			padding-right: 4cqw;
			border-block: 1cqw solid;
			padding-block: 6cqw;
		}
	`
})
export class Face {
	id = input.required<number>();
	ink = computed(() =>
		this.id() >= 104 ? '#533582' : ['#bd3841', '#2260b0', '#087260', '#985304'][suit(this.id())]
	);
	mark = computed(() =>
		wild(this.id()) ? 'Wild' : pause(this.id()) ? 'Stop' : symbols[suit(this.id())]
	);
	number = computed(() => (wild(this.id()) ? '★' : pause(this.id()) ? 'Ⅱ' : rank(this.id())));
	description = computed(() =>
		wild(this.id())
			? 'Joker'
			: pause(this.id())
				? 'Pause'
				: ['Rot', 'Blau', 'Grün', 'Gold'][suit(this.id())] + ' ' + rank(this.id())
	);
}
