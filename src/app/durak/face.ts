import { Component, computed, input } from '@angular/core';
import { rank, ranks, suit, suits, suitNames } from '../../../shared/game/durak';
@Component({
	selector: 'durak-card',
	template: `
		@if (id() === -1) {
			<div class="back" role="img" aria-label="Verdeckte Karte"><b>Д</b></div>
		} @else {
			<div class="face" [class.red]="color() % 2" role="img" [attr.aria-label]="description()">
				<span
					>{{ value() }}<i>{{ symbol() }}</i></span
				>
				<b>{{ symbol() }}</b>
				<span
					>{{ value() }}<i>{{ symbol() }}</i></span
				>
			</div>
		}
	`,
	styles: `
		:host {
			display: block;
			container-type: inline-size;
		}
		div {
			aspect-ratio: 2/3;
			width: 100%;
			position: relative;
			display: grid;
			place-items: center;
			overflow: hidden;
			border-radius: 9cqw;
			background: linear-gradient(140deg, #fffef7, #f6ead4);
			color: #15283a;
			box-shadow:
				0 4cqw 9cqw #02081355,
				inset 0 0 0 1.3cqw #d9cdb7;
			user-select: none;
			font-family: Georgia, serif;
		}
		.red {
			color: #bc2434;
		}
		span {
			position: absolute;
			left: 8cqw;
			top: 6cqw;
			font: bold 26cqw/1 Georgia;
			letter-spacing: -0.08em;
			text-align: center;
		}
		span:last-child {
			transform: rotate(180deg);
			inset: auto 8cqw 6cqw auto;
		}
		i {
			display: block;
			font: normal 20cqw/1 Georgia;
		}
		b {
			font: normal 63cqw/1 Georgia;
			z-index: 1;
		}
		.face:before,
		.face:after {
			content: '';
			position: absolute;
			width: 55%;
			aspect-ratio: 1;
			border: 1.6cqw solid #cca35b66;
			transform: rotate(45deg);
			border-radius: 24%;
		}
		.face:after {
			transform: none;
		}
		.back {
			color: #ffe7b0;
			border: 4cqw solid #fff4dc;
			background:
				repeating-linear-gradient(45deg, transparent 0 7cqw, #f4c57270 7cqw 8cqw),
				repeating-linear-gradient(-45deg, #771c31 0 7cqw, #e0a254 7cqw 8cqw);
		}
		.back b {
			font-size: 42cqw;
			padding: 7cqw;
			border: 3cqw double #f0c987;
			background: #691d31;
			border-radius: 50%;
		}
	`
})
export class DurakCard {
	id = input.required<number>();
	color = computed(() => suit(this.id()));
	symbol = computed(() => suits[this.color()]);
	value = computed(() => ranks[rank(this.id())]);
	description = computed(() => suitNames[this.color()] + ' ' + this.value());
}
