// All sound is synthesised with WebAudio: no audio files, no network.
// A small pentatonic music loop (major by day, minor by night), rain noise,
// and one-shot effects for chopping, pickups, crafting, hurt and wisps.
import { isNight } from './world.js';

const DAY_SCALE = [0, 2, 4, 7, 9, 12, 14, 16];
const NIGHT_SCALE = [0, 3, 5, 7, 10, 12, 15, 17];
const BASE_NOTE = 220; // A3

function noteFrequency(semitones) {
  return BASE_NOTE * Math.pow(2, semitones / 12);
}

export function createAudio() {
  return {
    context: null,
    master: null,
    musicGain: null,
    rainGain: null,
    muted: false,
    beat: 0,
    beatTimer: 0,
    melodyIndex: 0,
    started: false,
  };
}

/** Call from the first user gesture; browsers block audio before that. */
export function unlockAudio(audio) {
  if (audio.started) return;
  try {
    const Ctx = window.AudioContext ?? window.webkitAudioContext;
    if (!Ctx) return;
    audio.context = new Ctx();
    audio.master = audio.context.createGain();
    audio.master.gain.value = 0.5;
    audio.master.connect(audio.context.destination);
    audio.musicGain = audio.context.createGain();
    audio.musicGain.gain.value = 0.16;
    audio.musicGain.connect(audio.master);
    // Looping rain noise, built once from a noise buffer.
    const len = audio.context.sampleRate * 2;
    const buffer = audio.context.createBuffer(1, len, audio.context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
    const noise = audio.context.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;
    const filter = audio.context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 900;
    audio.rainGain = audio.context.createGain();
    audio.rainGain.gain.value = 0;
    noise.connect(filter);
    filter.connect(audio.rainGain);
    audio.rainGain.connect(audio.master);
    noise.start();
    audio.started = true;
  } catch {
    audio.started = false;
  }
}

export function setMuted(audio, muted) {
  audio.muted = muted;
  if (audio.master) audio.master.gain.value = muted ? 0 : 0.5;
}

function tone(audio, frequency, duration, type, volume, when = 0, slideTo = null) {
  if (!audio.context || audio.muted) return;
  const now = audio.context.currentTime + when;
  const osc = audio.context.createOscillator();
  const gain = audio.context.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(frequency, now);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain);
  gain.connect(audio.master);
  osc.start(now);
  osc.stop(now + duration + 0.05);
}

function musicTone(audio, frequency, duration, volume) {
  if (!audio.context || audio.muted) return;
  const now = audio.context.currentTime;
  const osc = audio.context.createOscillator();
  const gain = audio.context.createGain();
  osc.type = 'sine';
  osc.frequency.value = frequency;
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(volume, now + 0.05);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain);
  gain.connect(audio.musicGain);
  osc.start(now);
  osc.stop(now + duration + 0.05);
}

export function playEffect(audio, name) {
  if (!audio.context || audio.muted) return;
  switch (name) {
    case 'chop':
      tone(audio, 180, 0.09, 'triangle', 0.35, 0, 90);
      break;
    case 'pickup':
      tone(audio, 660, 0.1, 'sine', 0.25);
      tone(audio, 990, 0.14, 'sine', 0.2, 0.06);
      break;
    case 'craft':
      tone(audio, 523, 0.12, 'sine', 0.25);
      tone(audio, 659, 0.12, 'sine', 0.25, 0.09);
      tone(audio, 784, 0.2, 'sine', 0.25, 0.18);
      break;
    case 'eat':
      tone(audio, 440, 0.08, 'sine', 0.22);
      tone(audio, 587, 0.12, 'sine', 0.2, 0.08);
      break;
    case 'hurt':
      tone(audio, 160, 0.25, 'sawtooth', 0.3, 0, 70);
      break;
    case 'swing':
      tone(audio, 320, 0.12, 'triangle', 0.18, 0, 640);
      break;
    case 'wispDie':
      tone(audio, 880, 0.3, 'sine', 0.22, 0, 220);
      tone(audio, 1320, 0.2, 'sine', 0.12, 0.05, 440);
      break;
    case 'night':
      tone(audio, 220, 0.5, 'sine', 0.22);
      tone(audio, 207, 0.6, 'sine', 0.18, 0.25);
      break;
    case 'dawn':
      tone(audio, 262, 0.3, 'sine', 0.22);
      tone(audio, 330, 0.3, 'sine', 0.22, 0.15);
      tone(audio, 392, 0.5, 'sine', 0.22, 0.3);
      break;
    case 'win':
      [523, 659, 784, 1047].forEach((f, i) => tone(audio, f, 0.35, 'sine', 0.25, i * 0.16));
      break;
    case 'click':
      tone(audio, 520, 0.05, 'square', 0.08);
      break;
    default:
      break;
  }
}

/** The music loop: one soft pluck a beat, a slow bass note every 4 beats. */
export function stepMusic(audio, world, dt) {
  if (!audio.context || audio.muted) return;
  audio.beatTimer -= dt;
  if (audio.beatTimer > 0) return;
  audio.beatTimer = 0.52;
  audio.beat += 1;
  const night = isNight(world);
  const scale = night ? NIGHT_SCALE : DAY_SCALE;
  // A wandering melody: mostly stepwise, sometimes a leap, sometimes a rest.
  const roll = Math.random();
  if (roll > 0.22) {
    audio.melodyIndex += Math.floor(Math.random() * 5) - 2;
    audio.melodyIndex = Math.max(0, Math.min(scale.length - 1, audio.melodyIndex));
    musicTone(audio, noteFrequency(scale[audio.melodyIndex]), 0.9, 0.5);
  }
  if (audio.beat % 4 === 0) {
    musicTone(audio, noteFrequency(night ? -12 : -12), 1.6, 0.35);
    musicTone(audio, noteFrequency(night ? -5 : 0), 1.6, 0.2);
  }
  if (audio.rainGain) {
    const target = world.raining ? 0.05 : 0;
    audio.rainGain.gain.setTargetAtTime(target, audio.context.currentTime, 0.8);
  }
}
