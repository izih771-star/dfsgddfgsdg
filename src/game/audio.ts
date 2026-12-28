import { SoundEffect } from './commands';

let audioCtx: AudioContext | null = null;

function ensureCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(
  ctx: AudioContext,
  freq: number,
  duration: number,
  type: OscillatorType = 'sine',
  gainValue = 0.035,
  delay = 0
) {
  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(gainValue, now + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export function playSfx(effect: SoundEffect, muted: boolean): void {
  if (muted) return;
  const ctx = ensureCtx();
  if (!ctx) return;

  switch (effect) {
    case 'key':
      playTone(ctx, 420 + Math.random() * 40, 0.035, 'triangle', 0.014);
      break;
    case 'ok':
      playTone(ctx, 520, 0.08, 'sine', 0.022);
      break;
    case 'scan':
      playTone(ctx, 640, 0.06, 'sine', 0.024, 0);
      playTone(ctx, 820, 0.08, 'sine', 0.02, 0.07);
      break;
    case 'exploit':
      playTone(ctx, 360, 0.08, 'triangle', 0.03, 0);
      playTone(ctx, 540, 0.09, 'triangle', 0.03, 0.07);
      playTone(ctx, 720, 0.16, 'sine', 0.032, 0.15);
      break;
    case 'loot':
      playTone(ctx, 587, 0.08, 'sine', 0.03, 0);
      playTone(ctx, 880, 0.14, 'sine', 0.03, 0.08);
      break;
    case 'contract':
      playTone(ctx, 440, 0.1, 'triangle', 0.03, 0);
      playTone(ctx, 554, 0.1, 'triangle', 0.03, 0.08);
      playTone(ctx, 659, 0.18, 'triangle', 0.032, 0.16);
      break;
    case 'alert':
      playTone(ctx, 290, 0.12, 'sawtooth', 0.024, 0);
      playTone(ctx, 220, 0.16, 'sawtooth', 0.024, 0.13);
      break;
    case 'error':
      playTone(ctx, 195, 0.13, 'sawtooth', 0.022, 0);
      break;
  }
}
