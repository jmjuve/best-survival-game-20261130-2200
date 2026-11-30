// Embervale's sounds: every effect is synthesized with WebAudio, so the game
// ships no audio files and never reaches the network for a sound.

/** Build the synth. It stays silent until the player first interacts. */
export function createSoundBank() {
  let context = null;
  let master = null;
  let muted = false;

  function ensureContext() {
    if (context !== null) return true;
    try {
      const AudioContext = window.AudioContext ?? window.webkitAudioContext;
      if (!AudioContext) return false;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = 0.22;
      master.connect(context.destination);
      return true;
    } catch {
      return false;
    }
  }

  /** One short tone: an oscillator bent from one pitch to another. */
  function tone({ type, from, to, seconds, delay = 0, volume = 1 }) {
    if (muted || !ensureContext()) return;
    const start = context.currentTime + delay;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(from, start);
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(1, to), start + seconds);
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
    oscillator.connect(gain);
    gain.connect(master);
    oscillator.start(start);
    oscillator.stop(start + seconds + 0.02);
  }

  /** One burst of filtered noise: a chop, a thud, a rustle. */
  function noise({ seconds, delay = 0, volume = 1, frequency = 1200 }) {
    if (muted || !ensureContext()) return;
    const start = context.currentTime + delay;
    const length = Math.max(1, Math.floor(context.sampleRate * seconds));
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let index = 0; index < length; index += 1) data[index] = Math.random() * 2 - 1;
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = frequency;
    const gain = context.createGain();
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(start);
    source.stop(start + seconds + 0.02);
  }

  return {
    /** Wake the audio context from a real user gesture. */
    unlock() {
      if (ensureContext() && context.state === 'suspended') context.resume().catch(() => {});
    },
    chop() {
      noise({ seconds: 0.09, volume: 0.9, frequency: 900 });
      tone({ type: 'square', from: 180, to: 90, seconds: 0.08, volume: 0.4 });
    },
    mine() {
      tone({ type: 'triangle', from: 520, to: 240, seconds: 0.07, volume: 0.7 });
      noise({ seconds: 0.06, volume: 0.5, frequency: 2400 });
    },
    pick() {
      tone({ type: 'sine', from: 660, to: 990, seconds: 0.12, volume: 0.6 });
    },
    eat() {
      noise({ seconds: 0.08, volume: 0.6, frequency: 700 });
      tone({ type: 'sine', from: 300, to: 420, seconds: 0.1, delay: 0.08, volume: 0.5 });
    },
    craft() {
      tone({ type: 'triangle', from: 220, to: 330, seconds: 0.12, volume: 0.7 });
      tone({ type: 'triangle', from: 330, to: 440, seconds: 0.14, delay: 0.12, volume: 0.7 });
      noise({ seconds: 0.1, delay: 0.05, volume: 0.5, frequency: 500 });
    },
    denied() {
      tone({ type: 'square', from: 160, to: 110, seconds: 0.16, volume: 0.5 });
    },
    hurt() {
      tone({ type: 'sawtooth', from: 140, to: 60, seconds: 0.22, volume: 0.8 });
      noise({ seconds: 0.14, volume: 0.6, frequency: 400 });
    },
    swing() {
      noise({ seconds: 0.12, volume: 0.4, frequency: 1800 });
    },
    wolfDie() {
      tone({ type: 'sawtooth', from: 220, to: 50, seconds: 0.4, volume: 0.7 });
    },
    growl() {
      tone({ type: 'sawtooth', from: 70, to: 48, seconds: 0.7, volume: 0.55 });
      tone({ type: 'sawtooth', from: 93, to: 61, seconds: 0.7, delay: 0.05, volume: 0.4 });
    },
    dawnChime() {
      tone({ type: 'sine', from: 523, to: 523, seconds: 0.35, volume: 0.5 });
      tone({ type: 'sine', from: 659, to: 659, seconds: 0.35, delay: 0.14, volume: 0.5 });
      tone({ type: 'sine', from: 784, to: 784, seconds: 0.5, delay: 0.28, volume: 0.5 });
    },
    duskChime() {
      tone({ type: 'sine', from: 392, to: 392, seconds: 0.35, volume: 0.5 });
      tone({ type: 'sine', from: 311, to: 311, seconds: 0.35, delay: 0.14, volume: 0.5 });
      tone({ type: 'sine', from: 262, to: 262, seconds: 0.5, delay: 0.28, volume: 0.5 });
    },
    gameOver() {
      tone({ type: 'triangle', from: 330, to: 330, seconds: 0.4, volume: 0.6 });
      tone({ type: 'triangle', from: 262, to: 262, seconds: 0.4, delay: 0.35, volume: 0.6 });
      tone({ type: 'triangle', from: 196, to: 196, seconds: 0.8, delay: 0.7, volume: 0.6 });
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
  };
}
