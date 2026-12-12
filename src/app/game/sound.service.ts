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

/** Synthetische Web-Audio-Effekte ohne externe Audiodateien, inkl. Auto-Unlock für Mobile/Safari. */
@Injectable({ providedIn: 'root' })
export class SoundService {
	private context: AudioContext | null = null;
	private unlocked = false;
	readonly muted = signal(readMuted());

	constructor() {
		this.installGestureUnlock();
	}

	/** Entsperrt den AudioContext synchron innerhalb einer Benutzer-Interaktion (wichtig für Bot-Züge). */
	unlock(): void {
		if (this.unlocked || this.muted()) {
			return;
		}
		const ctx = this.ensureContext();
		if (!ctx) {
			return;
		}
		try {
			if (ctx.state === 'suspended') {
				void ctx.resume().catch(() => {});
			}
			// Kurzer stiller Buffer entsperrt iOS Safari zuverlässig
			const buffer = ctx.createBuffer(1, 1, 22050);
			const source = ctx.createBufferSource();
			source.buffer = buffer;
			source.connect(ctx.destination);
			source.start(0);
			this.unlocked = true;
		} catch {
			// ignorieren
		}
	}

	toggleMute(): void {
		const next = !this.muted();
		this.muted.set(next);
		writeMuted(next);
		if (!next) {
			this.unlock();
			this.tone(520, 0.05, 'triangle', 0.12, 620);
		}
	}

	playCard(): void {
		this.tone(420, 0.06, 'triangle', 0.14, 520);
	}

	/** Doppelter Karten-Klick für einen Zwillings-Doppelzug (2×). */
	playPair(): void {
		this.tone(420, 0.055, 'triangle', 0.15, 520, 0);
		this.tone(540, 0.075, 'triangle', 0.17, 680, 0.065);
	}

	drawCard(): void {
		this.tone(260, 0.065, 'sine', 0.11, 340);
	}

	penalty(): void {
		this.tone(220, 0.13, 'sawtooth', 0.11, 155);
		this.tone(175, 0.16, 'sawtooth', 0.1, 120, 0.11);
	}

	tres(): void {
		this.tresStamp();
	}

	/** Deutlicher Stempel-Aufprall + spannungsgeladener Alarm-Doppelton für den aktiven Tres-Modus (1 Karte). */
	tresStamp(): void {
		// 1. Kräftiger Stempel-Aufprall (Noise-Slap + tiefer Bass-Thump)
		this.noiseBurst(0.085, 0.28, 750);
		this.tone(190, 0.14, 'triangle', 0.4, 44, 0);
		this.tone(110, 0.12, 'sine', 0.34, 38, 0.008);
		// 2. Unüberhörbarer, spannungsgeladener Doppel-Signalton
		this.tone(659.25, 0.12, 'triangle', 0.24, 659.25, 0.06);
		this.tone(987.77, 0.28, 'triangle', 0.28, 987.77, 0.16);
		this.tone(1318.5, 0.24, 'sine', 0.12, 1318.5, 0.17);
	}

	win(): void {
		this.tone(523.25, 0.13, 'triangle', 0.18, 523.25, 0);
		this.tone(659.25, 0.13, 'triangle', 0.18, 659.25, 0.11);
		this.tone(783.99, 0.15, 'triangle', 0.2, 783.99, 0.22);
		this.tone(1046.5, 0.32, 'triangle', 0.22, 1046.5, 0.34);
	}

	lose(): void {
		this.tone(392, 0.15, 'sine', 0.14, 360, 0);
		this.tone(311.13, 0.25, 'sine', 0.14, 250, 0.16);
	}

	private installGestureUnlock(): void {
		const doc = globalThis.document;
		if (!doc || typeof doc.addEventListener !== 'function') {
			return;
		}
		const handler = (): void => {
			this.unlock();
			if (this.unlocked) {
				doc.removeEventListener('pointerdown', handler, true);
				doc.removeEventListener('keydown', handler, true);
			}
		};
		doc.addEventListener('pointerdown', handler, { capture: true, passive: true });
		doc.addEventListener('keydown', handler, { capture: true, passive: true });
	}

	private ensureContext(): AudioContext | null {
		if (this.muted()) {
			return null;
		}
		const AudioCtor =
			(globalThis as { AudioContext?: typeof AudioContext }).AudioContext ??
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

	private noiseBurst(duration: number, volume: number, cutoffHz: number): void {
		const ctx = this.ensureContext();
		if (!ctx) {
			return;
		}
		try {
			const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * duration));
			const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
			const data = buffer.getChannelData(0);
			for (let i = 0; i < sampleCount; i++) {
				data[i] = (Math.random() * 2 - 1) * Math.exp((-i / sampleCount) * 6);
			}
			const source = ctx.createBufferSource();
			source.buffer = buffer;

			const filter = ctx.createBiquadFilter();
			filter.type = 'lowpass';
			filter.frequency.setValueAtTime(cutoffHz, ctx.currentTime);

			const gain = ctx.createGain();
			gain.gain.setValueAtTime(volume, ctx.currentTime);
			gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);

			source.connect(filter);
			filter.connect(gain);
			gain.connect(ctx.destination);
			source.start(ctx.currentTime);
		} catch {
			// Audio-Fehler nie an die UI weitergeben
		}
	}

	private tone(
		startFreq: number,
		duration: number,
		type: OscillatorType,
		volume: number,
		endFreq: number = startFreq,
		delaySeconds = 0
	): void {
		const ctx = this.ensureContext();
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
			gain.gain.linearRampToValueAtTime(volume, now + 0.01);
			gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
			osc.connect(gain);
			gain.connect(ctx.destination);
			osc.start(now);
			osc.stop(now + duration + 0.025);
		} catch {
			// Audio-Fehler nie an die UI weitergeben
		}
	}
}
