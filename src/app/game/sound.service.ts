import { Injectable, signal } from '@angular/core';

const MUTE_KEY = 'tres.soundMuted';

function readMuted(): boolean {
	try {
		return globalThis.localStorage?.getItem(MUTE_KEY) === '1';
	} catch {
		return false;
	}
}

function writeMuted(muted: boolean): void {
	try {
		globalThis.localStorage?.setItem(MUTE_KEY, muted ? '1' : '0');
	} catch {
		// Speicher nicht verfügbar
	}
}

/** Dezente, rein synthetische Web-Audio-Effekte ohne externe Audiodateien. */
@Injectable({ providedIn: 'root' })
export class SoundService {
	private context: AudioContext | null = null;
	readonly muted = signal(readMuted());

	toggleMute(): void {
		const next = !this.muted();
		this.muted.set(next);
		writeMuted(next);
	}

	playCard(): void {
		this.tone(420, 0.055, 'triangle', 0.08, 520);
	}

	drawCard(): void {
		this.tone(260, 0.06, 'sine', 0.06, 330);
	}

	penalty(): void {
		this.tone(220, 0.11, 'sawtooth', 0.06, 160);
		this.tone(175, 0.14, 'sawtooth', 0.05, 130, 0.1);
	}

	tres(): void {
		this.tresStamp();
	}

	/** Markanter Stempel-Schlag + spannender Doppel-Ton für den aktiven Tres-Modus (1 Karte). */
	tresStamp(): void {
		// 1. Dumpfer Stempel-Aufprall auf dem Tisch
		this.tone(165, 0.11, 'triangle', 0.16, 48, 0);
		this.tone(95, 0.09, 'sine', 0.14, 42, 0.01);
		// 2. Kurzer spannungsgeladener Doppel-Signalton
		this.tone(587.33, 0.1, 'triangle', 0.1, 587.33, 0.04);
		this.tone(880, 0.22, 'triangle', 0.11, 880, 0.13);
		this.tone(1318.5, 0.18, 'sine', 0.045, 1318.5, 0.14);
	}

	win(): void {
		this.tone(523.25, 0.12, 'triangle', 0.09, 523.25, 0);
		this.tone(659.25, 0.12, 'triangle', 0.09, 659.25, 0.11);
		this.tone(783.99, 0.14, 'triangle', 0.1, 783.99, 0.22);
		this.tone(1046.5, 0.28, 'triangle', 0.1, 1046.5, 0.34);
	}

	lose(): void {
		this.tone(392, 0.14, 'sine', 0.07, 370, 0);
		this.tone(311.13, 0.22, 'sine', 0.07, 261.63, 0.15);
	}

	private getContext(): AudioContext | null {
		if (this.muted()) {
			return null;
		}
		const AudioCtor = (
			globalThis as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext }
		).AudioContext ??
			(globalThis as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
		if (!AudioCtor) {
			return null;
		}
		if (!this.context) {
			try {
				this.context = new AudioCtor();
			} catch {
				return null;
			}
		}
		if (this.context.state === 'suspended') {
			void this.context.resume().catch(() => {});
		}
		return this.context;
	}

	private tone(
		startFreq: number,
		duration: number,
		type: OscillatorType,
		volume: number,
		endFreq: number = startFreq,
		delaySeconds = 0
	): void {
		const ctx = this.getContext();
		if (!ctx) {
			return;
		}
		try {
			const now = ctx.currentTime + delaySeconds;
			const osc = ctx.createOscillator();
			const gain = ctx.createGain();
			osc.type = type;
			osc.frequency.setValueAtTime(startFreq, now);
			if (endFreq !== startFreq) {
				osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
			}
			gain.gain.setValueAtTime(0.0001, now);
			gain.gain.linearRampToValueAtTime(volume, now + 0.012);
			gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
			osc.connect(gain);
			gain.connect(ctx.destination);
			osc.start(now);
			osc.stop(now + duration + 0.02);
		} catch {
			// Audio-Fehler nie an die UI weitergeben
		}
	}
}
