import {
	Component,
	DestroyRef,
	ElementRef,
	afterNextRender,
	inject,
	input,
	output,
	viewChild
} from '@angular/core';
import { CardColor, COLOR_NAMES, COLOR_SYMBOLS, COLORS } from '../../../shared/game/cards';
import { openNativeModal } from '../shared/native-dialog';

@Component({
	selector: 'app-color-dialog',
	templateUrl: './color-dialog.html',
	styleUrl: './color-dialog.scss'
})
export class ColorDialogComponent {
	private readonly dialogRef = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
	private readonly destroyRef = inject(DestroyRef);
	private settled = false;

	readonly hint = input<string | null>(null);
	readonly selectColor = output<CardColor>();
	readonly cancel = output<void>();

	readonly colors = COLORS;
	readonly colorNames = COLOR_NAMES;
	readonly colorSymbols = COLOR_SYMBOLS;

	constructor() {
		afterNextRender(() => {
			const dialog = this.dialogRef().nativeElement;
			const cleanup = openNativeModal(dialog, { lightDismiss: true });
			this.destroyRef.onDestroy(() => {
				cleanup();
				if (dialog.open && typeof dialog.close === 'function') {
					dialog.close();
				}
			});
		});
	}

	pick(color: CardColor): void {
		if (this.settled) {
			return;
		}
		this.settled = true;
		const dialog = this.dialogRef().nativeElement;
		if (dialog.open && typeof dialog.close === 'function') {
			dialog.close();
		}
		this.selectColor.emit(color);
	}

	onCancelClick(): void {
		const dialog = this.dialogRef().nativeElement;
		if (dialog.open && typeof dialog.close === 'function') {
			dialog.close();
		}
		this.emitCancelOnce();
	}

	onNativeClose(): void {
		const dialog = this.dialogRef().nativeElement;
		dialog.returnValue = '';
		this.emitCancelOnce();
	}

	private emitCancelOnce(): void {
		if (this.settled) {
			return;
		}
		this.settled = true;
		this.cancel.emit();
	}
}
