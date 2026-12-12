import { Component, input } from '@angular/core';

export interface TresStampEvent {
	readonly id: number;
	readonly playerName: string;
	readonly isSelf: boolean;
}

@Component({
	selector: 'app-tres-stamp',
	templateUrl: './tres-stamp.html',
	styleUrl: './tres-stamp.scss'
})
export class TresStampComponent {
	readonly event = input<TresStampEvent | null>(null);
}
