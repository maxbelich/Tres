import { Component, output } from '@angular/core';

@Component({
	selector: 'app-rules-dialog',
	templateUrl: './rules-dialog.html',
	styleUrl: './rules-dialog.scss'
})
export class RulesDialogComponent {
	readonly close = output<void>();
}
