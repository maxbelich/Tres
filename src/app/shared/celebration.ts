import { Component, input } from '@angular/core';

@Component({
	selector: 'app-celebration',
	template: `
		<div class="shower" aria-hidden="true">
			@for (piece of pieces; track $index) {
				<i
					[style.left.%]="piece.x"
					[style.background]="piece.color"
					[style.--drift]="piece.drift"
					[style.animation-delay.ms]="piece.delay"
					[style.animation-duration.ms]="piece.duration"
				></i>
			}
		</div>
		@if (winner()) {
			<div class="winner" role="status">
				<small>{{ title() }}</small
				><strong>{{ winner() }}</strong>
			</div>
		}
	`,
	styles: `
		:host {
			display: block;
		}
		.winner {
			margin-top: 1rem;
			color: var(--gold-bright);
			text-align: center;
			overflow-wrap: anywhere;
		}
		small {
			font-size: 0.8rem;
			text-transform: uppercase;
			letter-spacing: 0.14em;
		}
		strong {
			display: block;
			font:
				bold clamp(1.7rem, 4vw, 2.4rem) Georgia,
				serif;
			margin: 0.2rem 0 0.75rem;
		}
		.shower {
			position: fixed;
			inset: 0;
			pointer-events: none;
			overflow: hidden;
			z-index: 200;
			animation: clear 3.6s forwards;
		}
		i {
			position: absolute;
			top: -18px;
			width: 7px;
			height: 13px;
			border-radius: 2px;
			animation: fall linear both;
		}
		i:nth-child(3n) {
			border-radius: 50%;
			height: 7px;
		}
		@keyframes fall {
			0% {
				transform: translate(0, 0) rotate(0) rotateY(0);
			}
			45% {
				transform: translate(var(--drift), 39dvh) rotate(210deg) rotateY(350deg);
			}
			80% {
				opacity: 1;
			}
			100% {
				transform: translate(0, 106dvh) rotate(540deg) rotateY(790deg);
				opacity: 0;
			}
		}
		@keyframes clear {
			to {
				visibility: hidden;
			}
		}
		@media (prefers-reduced-motion: reduce) {
			.shower {
				display: none;
			}
			i {
				animation: none;
			}
		}
	`
})
export class Celebration {
	title = input('');
	winner = input('');
	readonly pieces = Array.from({ length: 64 }, (_, i) => ({
		x: Math.random() * 100,
		drift: (Math.random() - 0.5) * 140 + 'px',
		color: ['#ffcf68', '#75ebc4', '#ff8298', '#91bcff', '#ffefc7'][i % 5],
		delay: Math.random() * 700,
		duration: 2350 + Math.random() * 550
	}));
}
