export type SoundName = 'attack' | 'critical' | 'burst' | 'chest' | 'lastStand' | 'levelUp';

type Note = [frequency: number, start: number, duration: number];

const SOUNDS: Record<SoundName, { wave: OscillatorType; gain: number; notes: Note[] }> = {
  attack: { wave: 'square', gain: 0.03, notes: [[220, 0, 0.06]] },
  critical: { wave: 'sawtooth', gain: 0.06, notes: [[520, 0, 0.06], [780, 0.05, 0.1]] },
  burst: { wave: 'sawtooth', gain: 0.08, notes: [[262, 0, 0.12], [392, 0.08, 0.12], [784, 0.16, 0.3]] },
  chest: { wave: 'triangle', gain: 0.1, notes: [[523, 0, 0.1], [659, 0.1, 0.1], [784, 0.2, 0.1], [1047, 0.3, 0.3]] },
  lastStand: { wave: 'sawtooth', gain: 0.09, notes: [[196, 0, 0.25], [147, 0.2, 0.25], [587, 0.45, 0.4]] },
  levelUp: { wave: 'triangle', gain: 0.1, notes: [[440, 0, 0.1], [554, 0.09, 0.1], [880, 0.18, 0.25]] },
};

let context: AudioContext | undefined;
let muted = false;

export function setMuted(value: boolean): void {
  muted = value;
}

// 外部の音声ファイルを使わず合成する。音が出せない環境では何もしない
export function playSound(name: SoundName): void {
  if (muted || typeof AudioContext === 'undefined') return;
  try {
    context ??= new AudioContext();
    if (context.state === 'suspended') void context.resume();
    const { wave, gain, notes } = SOUNDS[name];
    for (const [frequency, start, duration] of notes) {
      const at = context.currentTime + start;
      const oscillator = context.createOscillator();
      const volume = context.createGain();
      oscillator.type = wave;
      oscillator.frequency.value = frequency;
      volume.gain.setValueAtTime(gain, at);
      volume.gain.exponentialRampToValueAtTime(0.001, at + duration);
      oscillator.connect(volume).connect(context.destination);
      oscillator.start(at);
      oscillator.stop(at + duration);
    }
  } catch (error) {
    console.warn('Failed to play sound', error);
  }
}
