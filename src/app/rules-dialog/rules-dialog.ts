import { Component, DestroyRef, ElementRef, afterNextRender, inject, output, viewChild } from '@angular/core';
import { openNativeModal } from '../shared/native-dialog';

@Component({
	selector: 'app-rules-dialog',
	templateUrl: './rules-dialog.html',
	styleUrl: './rules-dialog.scss'
})
export class RulesDialogComponent {
	private readonly dialogRef = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
	private readonly destroyRef = inject(DestroyRef);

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
}
