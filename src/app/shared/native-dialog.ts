/**
 * Öffnet ein natives `<dialog>`-Element modal (mit Fallback für Testumgebungen ohne showModal)
 * und ergänzt Light-Dismiss-Verhalten für Browser ohne `closedby`-Unterstützung (z. B. Safari).
 */
export function openNativeModal(
	dialog: HTMLDialogElement,
	options: { lightDismiss?: boolean } = {}
): () => void {
	if (!dialog.open) {
		if (typeof dialog.showModal === 'function') {
			dialog.showModal();
		} else {
			dialog.setAttribute('open', '');
		}
	}

	if (!options.lightDismiss || 'closedBy' in HTMLDialogElement.prototype) {
		return () => {};
	}

	let pressedOutside = false;
	const isOutside = (event: PointerEvent): boolean => {
		const rect = dialog.getBoundingClientRect();
		return (
			event.clientX < rect.left ||
			event.clientX > rect.right ||
			event.clientY < rect.top ||
			event.clientY > rect.bottom
		);
	};

	const onPointerDown = (event: PointerEvent): void => {
		pressedOutside = isOutside(event);
	};
	const onPointerUp = (event: PointerEvent): void => {
		if (pressedOutside && isOutside(event) && dialog.open) {
			dialog.close();
		}
		pressedOutside = false;
	};

	dialog.addEventListener('pointerdown', onPointerDown);
	dialog.addEventListener('pointerup', onPointerUp);

	return () => {
		dialog.removeEventListener('pointerdown', onPointerDown);
		dialog.removeEventListener('pointerup', onPointerUp);
	};
}
