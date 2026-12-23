import type { AmbientMix, AmbientSound, VinylTrackId, VinylTrackMeta } from '../types/book';

/**
 * Curated vinyl record catalog — each record renders its own center label on the 3D turntable
 * and synthesizes a distinct, rich, boosted Web Audio arrangement with analog vinyl crackle.
 */
export const VINYL_TRACKS: VinylTrackMeta[] = [
  {
    id: 'lofi',
    title: 'Quiet Sessions',
    genre: 'Lo-Fi Jazz',
    labelColor: '#c85c40',
    accentColor: '#f3ead9',
    bpmLabel: '64 BPM',
  },
  {
    id: 'midnight',
    title: 'Midnight Rain',
    genre: 'Rain & Pads',
    labelColor: '#3f5a75',
    accentColor: '#e8eef5',
    bpmLabel: '52 BPM',
  },
  {
    id: 'bossa',
    title: 'Sunday Bossa',
    genre: 'Warm Acoustic',
    labelColor: '#4c6d56',
    accentColor: '#f0ece1',
    bpmLabel: '76 BPM',
  },
  {
    id: 'waltz',
    title: 'Candlelight Waltz',
    genre: 'Chamber Piano',
    labelColor: '#b0863a',
    accentColor: '#fbf5e6',
    bpmLabel: '3/4 Slow',
  },
  {
    id: 'synth',
    title: 'Tape Drift',
    genre: 'Analog Chill',
    labelColor: '#694d6e',
    accentColor: '#f3ebf5',
    bpmLabel: '58 BPM',
  },
  {
    id: 'hearth',
    title: 'Hearth & Cello',
    genre: 'Fire & Strings',
    labelColor: '#8d432e',
    accentColor: '#f5e8da',
    bpmLabel: '48 BPM',
  },
  {
    id: 'forest',
    title: 'Forest Dawn',
    genre: 'Wind & Chimes',
    labelColor: '#566f4d',
    accentColor: '#eef2e8',
    bpmLabel: '54 BPM',
  },
  {
    id: 'library',
    title: 'Library Stillness',
    genre: 'Room Tone',
    labelColor: '#7b6852',
    accentColor: '#f4ede1',
    bpmLabel: '44 BPM',
  },
  {
    id: 'chirp',
    title: 'Chirp (Disc Mix)',
    genre: 'Retro Lounge',
    labelColor: '#b93428',
    accentColor: '#f6ead9',
    bpmLabel: '108 BPM',
  },
  {
    id: 'cat',
    title: 'Cat (Pixel Disc)',
    genre: '8-Bit Groove',
    labelColor: '#489342',
    accentColor: '#eef6ea',
    bpmLabel: '112 BPM',
  },
  {
    id: 'mellohi',
    title: 'Mellohi (Music Box)',
    genre: 'Retro Waltz',
    labelColor: '#7e4e91',
    accentColor: '#f4ebf7',
    bpmLabel: '3/4 Slow',
  },
  {
    id: 'sweden',
    title: 'Block Meadow',
    genre: 'Calm Piano',
    labelColor: '#4a7da8',
    accentColor: '#edf3fa',
    bpmLabel: '62 BPM',
  },
];

let audioCtx: AudioContext | null = null;
let noiseBuffer: AudioBuffer | null = null;
let limiterNode: DynamicsCompressorNode | null = null;
let analyserNode: AnalyserNode | null = null;
let analyserData: Uint8Array<ArrayBuffer> | null = null;

// Active ambient soundscape nodes
let ambientGain: GainNode | null = null;
let ambientNodes: AudioNode[] = [];
let currentAmbient: AmbientSound = 'off';

// Active vinyl turntable nodes
let vinylGain: GainNode | null = null;
let vinylNodes: AudioNode[] = [];
let vinylTimers: number[] = [];
let vinylPlayingState = false;
let currentVinylTrack: VinylTrackId = 'lofi';

// Custom uploaded audio file (<audio> element)
let customAudioEl: HTMLAudioElement | null = null;
let customAudioUrl: string | null = null;
let customAudioActive = false;
let customTimeListener: ((current: number, duration: number) => void) | null = null;

function ensureCustomAudioEl(): HTMLAudioElement | null {
  if (typeof window === 'undefined') return null;
  if (!customAudioEl) {
    const el = new Audio();
    el.loop = true;
    el.preload = 'metadata';
    el.addEventListener('timeupdate', () => {
      if (customTimeListener && el) {
        customTimeListener(el.currentTime || 0, Number.isFinite(el.duration) ? el.duration : 0);
      }
    });
    el.addEventListener('loadedmetadata', () => {
      if (customTimeListener && el) {
        customTimeListener(el.currentTime || 0, Number.isFinite(el.duration) ? el.duration : 0);
      }
    });
    customAudioEl = el;
  }
  return customAudioEl;
}

export function onCustomAudioTimeUpdate(
  cb: ((current: number, duration: number) => void) | null
): void {
  customTimeListener = cb;
}

export function loadCustomAudioFile(file: File, volume = 0.78): string | null {
  const el = ensureCustomAudioEl();
  if (!el) return null;
  stopVinylNodes();
  vinylPlayingState = false;
  if (customAudioUrl) {
    URL.revokeObjectURL(customAudioUrl);
  }
  customAudioUrl = URL.createObjectURL(file);
  el.src = customAudioUrl;
  el.volume = Math.max(0.05, Math.min(1, volume));
  customAudioActive = true;
  el.play().catch(() => {});
  return customAudioUrl;
}

export function setCustomAudioPlaying(playing: boolean, volume = 0.78): boolean {
  const el = ensureCustomAudioEl();
  if (!el || !customAudioActive || !customAudioUrl) return false;
  el.volume = Math.max(0.05, Math.min(1, volume));
  if (playing) {
    el.play().catch(() => {});
  } else {
    el.pause();
  }
  return true;
}

export function setCustomAudioVolume(volume: number): void {
  if (customAudioEl) {
    customAudioEl.volume = Math.max(0.05, Math.min(1, volume));
  }
}

export function seekCustomAudio(seconds: number): void {
  if (customAudioEl && Number.isFinite(customAudioEl.duration)) {
    customAudioEl.currentTime = Math.max(0, Math.min(customAudioEl.duration, seconds));
  }
}

export function clearCustomAudioFile(): void {
  if (customAudioEl) {
    customAudioEl.pause();
    customAudioEl.removeAttribute('src');
    customAudioEl.load();
  }
  if (customAudioUrl) {
    URL.revokeObjectURL(customAudioUrl);
    customAudioUrl = null;
  }
  customAudioActive = false;
}

export function isCustomAudioActive(): boolean {
  return customAudioActive && Boolean(customAudioUrl);
}

/** Returns a live 0..1 audio level for the 3D brass VU meter needle. */
export function getVinylAudioLevel(playing: boolean, elapsedTime: number): number {
  if (!playing) return 0;
  if (analyserNode && analyserData && audioCtx && audioCtx.state === 'running' && !customAudioActive) {
    analyserNode.getByteFrequencyData(analyserData);
    let sum = 0;
    const len = Math.min(24, analyserData.length);
    for (let i = 0; i < len; i++) {
      sum += analyserData[i];
    }
    const rms = sum / (len * 255);
    if (rms > 0.01) {
      return Math.min(1, rms * 2.15);
    }
  }
  // Gentle musical sway for custom <audio> playback or warm idle playback
  const wave =
    0.42 +
    0.22 * Math.sin(elapsedTime * 3.1) +
    0.14 * Math.sin(elapsedTime * 7.3) +
    0.08 * Math.cos(elapsedTime * 11.7);
  return Math.max(0.12, Math.min(0.95, wave));
}

function getContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioContextClass =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioContextClass) return null;
    audioCtx = new AudioContextClass();

    // Gentle master compressor/limiter so boosted audio sounds warm, full, & never clips
    const comp = audioCtx.createDynamicsCompressor();
    comp.threshold.value = -10;
    comp.knee.value = 12;
    comp.ratio.value = 4;
    comp.attack.value = 0.008;
    comp.release.value = 0.16;

    const analyser = audioCtx.createAnalyser();
    analyser.fftSize = 128;
    analyser.smoothingTimeConstant = 0.78;
    comp.connect(analyser);
    analyser.connect(audioCtx.destination);
    analyserNode = analyser;
    analyserData = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
    limiterNode = comp;
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function getOutput(ctx: AudioContext): AudioNode {
  return limiterNode ?? ctx.destination;
}

function getPinkNoiseBuffer(ctx: AudioContext, duration = 2.4): AudioBuffer {
  if (noiseBuffer && noiseBuffer.sampleRate === ctx.sampleRate && noiseBuffer.duration >= duration) {
    return noiseBuffer;
  }
  const length = Math.floor(ctx.sampleRate * duration);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);

  let b0 = 0,
    b1 = 0,
    b2 = 0,
    b3 = 0,
    b4 = 0,
    b5 = 0,
    b6 = 0;
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    b0 = 0.99886 * b0 + white * 0.0555179;
    b1 = 0.99332 * b1 + white * 0.0750759;
    b2 = 0.969 * b2 + white * 0.153852;
    b3 = 0.8665 * b3 + white * 0.3104856;
    b4 = 0.55 * b4 + white * 0.5329522;
    b5 = -0.7616 * b5 - white * 0.016898;
    data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.075;
    b6 = white * 0.115926;
  }
  noiseBuffer = buffer;
  return buffer;
}

function stopVinylNodes() {
  for (const timer of vinylTimers) {
    window.clearInterval(timer);
    window.clearTimeout(timer);
  }
  vinylTimers = [];
  for (const node of vinylNodes) {
    try {
      if ('stop' in node && typeof (node as AudioScheduledSourceNode).stop === 'function') {
        (node as AudioScheduledSourceNode).stop();
      }
      node.disconnect();
    } catch {
      // ignore
    }
  }
  vinylNodes = [];
  if (vinylGain) {
    try {
      vinylGain.disconnect();
    } catch {
      // ignore
    }
    vinylGain = null;
  }
}

function triggerTone(
  ctx: AudioContext,
  dest: AudioNode,
  freq: number,
  startAt: number,
  duration: number,
  gainPeak: number,
  type: OscillatorType = 'triangle',
  attack = 0.05
) {
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, startAt);

  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, startAt);
  g.gain.linearRampToValueAtTime(gainPeak, startAt + attack);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gainPeak * 0.38), startAt + duration * 0.45);
  g.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);

  osc.connect(g);
  g.connect(dest);
  osc.start(startAt);
  osc.stop(startAt + duration + 0.08);
}

/**
 * Plays boosted analog vinyl crackle + the selected vinyl record arrangement.
 */
export function setVinylPlayerAudio(
  playing: boolean,
  volume = 0.78,
  trackId: VinylTrackId = currentVinylTrack
): void {
  // Pause any custom uploaded audio when switching to built-in synth records
  if (customAudioEl && customAudioActive) {
    customAudioEl.pause();
    customAudioActive = false;
  }

  const clampedVol = Math.max(0.05, Math.min(1, volume));
  const boostedLevel = clampedVol * 1.25;

  if (
    playing === vinylPlayingState &&
    trackId === currentVinylTrack &&
    vinylGain &&
    audioCtx
  ) {
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    vinylGain.gain.setTargetAtTime(boostedLevel, audioCtx.currentTime, 0.14);
    return;
  }

  stopVinylNodes();
  vinylPlayingState = playing;
  currentVinylTrack = trackId;
  if (!playing) return;

  const ctx = getContext();
  if (!ctx) return;

  const startSynth = () => {
    if (!vinylPlayingState || currentVinylTrack !== trackId) return;
    stopVinylNodes();

    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, ctx.currentTime);
    master.gain.exponentialRampToValueAtTime(Math.max(0.01, boostedLevel), ctx.currentTime + 0.35);
    master.connect(getOutput(ctx));
    vinylGain = master;

    setupVinylSynth(ctx, master, trackId);
  };

  if (ctx.state === 'suspended') {
    ctx.resume().then(startSynth).catch(startSynth);
  } else {
    startSynth();
  }
}

function setupVinylSynth(ctx: AudioContext, master: GainNode, trackId: VinylTrackId): void {

  // Authentic warm analog vinyl surface crackle (subtle, never harsh)
  const crackleBuf = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate);
  const cData = crackleBuf.getChannelData(0);
  for (let i = 0; i < cData.length; i++) {
    const base = (Math.random() * 2 - 1) * 0.01;
    const pop = Math.random() > 0.9993 ? (Math.random() * 2 - 1) * 0.18 : 0;
    cData[i] = base + pop;
  }
  const crackle = ctx.createBufferSource();
  crackle.buffer = crackleBuf;
  crackle.loop = true;

  const chp = ctx.createBiquadFilter();
  chp.type = 'highpass';
  chp.frequency.value = 1200;
  const clp = ctx.createBiquadFilter();
  clp.type = 'lowpass';
  clp.frequency.value = 4800;
  const cGain = ctx.createGain();
  cGain.gain.value = 0.28;

  crackle.connect(chp);
  chp.connect(clp);
  clp.connect(cGain);
  cGain.connect(master);
  crackle.start();
  vinylNodes.push(crackle, chp, clp, cGain);

  // Warm analog low-pass bus for all musical voices
  const warmBus = ctx.createBiquadFilter();
  warmBus.type = 'lowpass';
  warmBus.frequency.value = trackId === 'synth' ? 1450 : trackId === 'waltz' ? 2100 : 1200;
  warmBus.Q.value = 0.65;
  warmBus.connect(master);
  vinylNodes.push(warmBus);

  const drift = () => 1 + (Math.random() - 0.5) * 0.004;

  if (trackId === 'lofi') {
    const chords = [
      { bass: 87.31, notes: [174.61, 220.0, 261.63, 329.63], mel: 440.0 }, // Fmaj7
      { bass: 82.41, notes: [164.81, 196.0, 246.94, 293.66], mel: 392.0 }, // Em7
      { bass: 73.42, notes: [146.83, 174.61, 220.0, 261.63], mel: 329.63 }, // Dm7
      { bass: 65.41, notes: [130.81, 164.81, 196.0, 246.94], mel: 293.66 }, // Cmaj7
    ];
    let step = 0;
    const playBar = () => {
      if (!vinylPlayingState || !audioCtx || !vinylGain) return;
      const now = ctx.currentTime;
      const ch = chords[step % chords.length];
      step += 1;
      triggerTone(ctx, warmBus, ch.bass, now, 3.2, 0.24, 'sine', 0.08);
      ch.notes.forEach((f, i) =>
        triggerTone(ctx, warmBus, f * drift(), now + i * 0.045, 3.4, 0.13, i % 2 === 0 ? 'triangle' : 'sine', 0.12)
      );
      // Soft Rhodes top note echoes
      triggerTone(ctx, warmBus, ch.mel, now + 0.9, 1.4, 0.085, 'sine', 0.04);
      triggerTone(ctx, warmBus, ch.notes[3] * 2, now + 1.85, 1.1, 0.06, 'sine', 0.05);
    };
    playBar();
    vinylTimers.push(window.setInterval(playBar, 3400));
  } else if (trackId === 'midnight') {
    // Soft distant rain layer underneath deep nocturnal minor pads
    const rainSrc = ctx.createBufferSource();
    rainSrc.buffer = getPinkNoiseBuffer(ctx, 4.0);
    rainSrc.loop = true;
    const rLp = ctx.createBiquadFilter();
    rLp.type = 'lowpass';
    rLp.frequency.value = 1800;
    const rHp = ctx.createBiquadFilter();
    rHp.type = 'highpass';
    rHp.frequency.value = 340;
    const rGain = ctx.createGain();
    rGain.gain.value = 0.24;
    rainSrc.connect(rHp);
    rHp.connect(rLp);
    rLp.connect(rGain);
    rGain.connect(master);
    rainSrc.start();
    vinylNodes.push(rainSrc, rHp, rLp, rGain);

    const chords = [
      { bass: 55.0, notes: [110.0, 164.81, 196.0, 246.94, 261.63] }, // Am9
      { bass: 87.31, notes: [130.81, 174.61, 220.0, 329.63] }, // Fmaj7
      { bass: 65.41, notes: [130.81, 164.81, 196.0, 293.66] }, // Cadd9
      { bass: 49.0, notes: [98.0, 146.83, 196.0, 246.94] }, // G
    ];
    let step = 0;
    const playPad = () => {
      if (!vinylPlayingState || !audioCtx || !vinylGain) return;
      const now = ctx.currentTime;
      const ch = chords[step % chords.length];
      step += 1;
      triggerTone(ctx, warmBus, ch.bass, now, 5.4, 0.22, 'sine', 0.8);
      ch.notes.forEach((f, i) =>
        triggerTone(ctx, warmBus, f * drift(), now + i * 0.08, 5.6, 0.11, 'sine', 0.9)
      );
    };
    playPad();
    vinylTimers.push(window.setInterval(playPad, 4800));
  } else if (trackId === 'bossa') {
    const chords = [
      { bass: 130.81, notes: [196.0, 246.94, 329.63] }, // Cmaj7
      { bass: 110.0, notes: [196.0, 261.63, 329.63] }, // Am7
      { bass: 146.83, notes: [174.61, 220.0, 261.63] }, // Dm7
      { bass: 98.0, notes: [174.61, 246.94, 329.63] }, // G13
    ];
    let bar = 0;
    const playBossa = () => {
      if (!vinylPlayingState || !audioCtx || !vinylGain) return;
      const now = ctx.currentTime;
      const ch = chords[bar % chords.length];
      bar += 1;
      // Classic gentle bossa clave comping (0.0, 0.55, 1.35, 2.05)
      triggerTone(ctx, warmBus, ch.bass * 0.5, now, 1.2, 0.26, 'sine', 0.02);
      triggerTone(ctx, warmBus, ch.bass * 0.75, now + 1.45, 1.1, 0.22, 'sine', 0.02);
      [0, 0.62, 1.22, 1.92].forEach((offset, k) => {
        ch.notes.forEach((f, i) =>
          triggerTone(
            ctx,
            warmBus,
            f * drift(),
            now + offset + i * 0.02,
            k === 3 ? 0.8 : 0.52,
            0.1,
            'triangle',
            0.015
          )
        );
      });
    };
    playBossa();
    vinylTimers.push(window.setInterval(playBossa, 2650));
  } else if (trackId === 'waltz') {
    // Graceful 3/4 harp / music-box chamber waltz in Eb major
    const bars = [
      [155.56, 233.08, 311.13, 392.0, 466.16], // Ebmaj
      [130.81, 196.0, 261.63, 311.13, 392.0], // Cm
      [103.83, 155.56, 207.65, 261.63, 311.13], // Ab
      [116.54, 174.61, 233.08, 293.66, 349.23], // Bb
    ];
    let idx = 0;
    const playWaltzBar = () => {
      if (!vinylPlayingState || !audioCtx || !vinylGain) return;
      const now = ctx.currentTime;
      const notes = bars[idx % bars.length];
      idx += 1;
      // Beat 1 bass, beats 2 & 3 warm arpeggiated notes
      triggerTone(ctx, warmBus, notes[0], now, 1.9, 0.22, 'sine', 0.03);
      triggerTone(ctx, warmBus, notes[1], now + 0.62, 1.1, 0.13, 'triangle', 0.02);
      triggerTone(ctx, warmBus, notes[2], now + 0.66, 1.1, 0.12, 'sine', 0.02);
      triggerTone(ctx, warmBus, notes[3], now + 1.24, 1.2, 0.14, 'triangle', 0.02);
      triggerTone(ctx, warmBus, notes[4], now + 1.56, 1.35, 0.11, 'sine', 0.02);
    };
    playWaltzBar();
    vinylTimers.push(window.setInterval(playWaltzBar, 1920));
  } else if (trackId === 'hearth') {
    // Cozy fireplace rumble + gentle crackle + deep warm cello fifths
    const rumble = ctx.createBufferSource();
    rumble.buffer = getPinkNoiseBuffer(ctx, 4.0);
    rumble.loop = true;
    const rLp = ctx.createBiquadFilter();
    rLp.type = 'lowpass';
    rLp.frequency.value = 260;
    const rGain = ctx.createGain();
    rGain.gain.value = 0.65;
    rumble.connect(rLp);
    rLp.connect(rGain);
    rGain.connect(master);
    rumble.start();
    vinylNodes.push(rumble, rLp, rGain);

    const hiss = ctx.createBufferSource();
    hiss.buffer = getPinkNoiseBuffer(ctx, 4.0);
    hiss.loop = true;
    const hBp = ctx.createBiquadFilter();
    hBp.type = 'bandpass';
    hBp.frequency.value = 1900;
    hBp.Q.value = 2.0;
    const hGain = ctx.createGain();
    hGain.gain.value = 0.16;
    const lfo = ctx.createOscillator();
    const lfoG = ctx.createGain();
    lfo.type = 'sawtooth';
    lfo.frequency.value = 2.8;
    lfoG.gain.value = 0.1;
    lfo.connect(lfoG);
    lfoG.connect(hGain.gain);
    hiss.connect(hBp);
    hBp.connect(hGain);
    hGain.connect(master);
    hiss.start();
    lfo.start();
    vinylNodes.push(hiss, hBp, hGain, lfo, lfoG);

    const drones = [
      [73.42, 110.0, 146.83], // D
      [65.41, 98.0, 130.81], // C
      [58.27, 87.31, 116.54], // Bb
      [55.0, 82.41, 110.0], // A
    ];
    let step = 0;
    const playCello = () => {
      if (!vinylPlayingState || !audioCtx || !vinylGain) return;
      const now = ctx.currentTime;
      const notes = drones[step % drones.length];
      step += 1;
      notes.forEach((f, i) =>
        triggerTone(ctx, warmBus, f * drift(), now + i * 0.12, 5.2, i === 0 ? 0.2 : 0.11, 'sawtooth', 1.1)
      );
    };
    playCello();
    vinylTimers.push(window.setInterval(playCello, 4900));
  } else if (trackId === 'forest') {
    // Soft breeze through pines + sparse serene pentatonic wind chimes
    const breeze = ctx.createBufferSource();
    breeze.buffer = getPinkNoiseBuffer(ctx, 4.0);
    breeze.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 620;
    bp.Q.value = 0.6;
    const bLfo = ctx.createOscillator();
    const bLfoG = ctx.createGain();
    bLfo.frequency.value = 0.09;
    bLfoG.gain.value = 220;
    bLfo.connect(bLfoG);
    bLfoG.connect(bp.frequency);
    const bGain = ctx.createGain();
    bGain.gain.value = 0.36;
    breeze.connect(bp);
    bp.connect(bGain);
    bGain.connect(master);
    breeze.start();
    bLfo.start();
    vinylNodes.push(breeze, bp, bLfo, bLfoG, bGain);

    const pentatonic = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33];
    const playChime = () => {
      if (!vinylPlayingState || !audioCtx || !vinylGain) return;
      const now = ctx.currentTime;
      const f = pentatonic[Math.floor(Math.random() * pentatonic.length)];
      triggerTone(ctx, warmBus, f, now, 3.2, 0.12, 'sine', 0.03);
      if (Math.random() > 0.45) {
        const f2 = pentatonic[Math.floor(Math.random() * pentatonic.length)];
        triggerTone(ctx, warmBus, f2, now + 0.55 + Math.random() * 0.4, 2.8, 0.085, 'sine', 0.04);
      }
    };
    playChime();
    vinylTimers.push(window.setInterval(playChime, 2600));
  } else if (trackId === 'chirp') {
    // Original bouncy retro lounge music-disc groove inspired by classic block-game discs
    const chords = [
      { bass: 110.0, chord: [220.0, 261.63, 329.63, 392.0], mel: [523.25, 493.88, 440.0, 392.0] }, // Am7
      { bass: 98.0, chord: [196.0, 246.94, 293.66, 392.0], mel: [440.0, 392.0, 329.63, 293.66] }, // G
      { bass: 87.31, chord: [174.61, 220.0, 261.63, 329.63], mel: [392.0, 440.0, 523.25, 440.0] }, // Fmaj7
      { bass: 82.41, chord: [164.81, 196.0, 246.94, 329.63], mel: [392.0, 329.63, 293.66, 261.63] }, // Em7
    ];
    let step = 0;
    const playChirp = () => {
      if (!vinylPlayingState || !audioCtx || !vinylGain) return;
      const now = ctx.currentTime;
      const ch = chords[step % chords.length];
      step += 1;
      // Quirky upbeat organ-like lounge bass & offbeat stabs
      triggerTone(ctx, warmBus, ch.bass * 0.5, now, 0.42, 0.25, 'triangle', 0.015);
      triggerTone(ctx, warmBus, ch.bass * 0.75, now + 0.56, 0.36, 0.2, 'triangle', 0.015);
      triggerTone(ctx, warmBus, ch.bass * 0.5, now + 1.12, 0.42, 0.24, 'triangle', 0.015);
      triggerTone(ctx, warmBus, ch.bass * 0.66, now + 1.68, 0.38, 0.2, 'triangle', 0.015);

      [0.28, 0.84, 1.4, 1.96].forEach((offset) => {
        ch.chord.forEach((f) =>
          triggerTone(ctx, warmBus, f * drift(), now + offset, 0.24, 0.068, 'square', 0.01)
        );
      });
      // Playful retro music-box melody line
      ch.mel.forEach((f, i) => {
        triggerTone(ctx, warmBus, f * 1.0, now + i * 0.56 + 0.14, 0.38, 0.095, 'triangle', 0.015);
      });
    };
    playChirp();
    vinylTimers.push(window.setInterval(playChirp, 2240));
  } else if (trackId === 'cat') {
    // Cheerful sunny 8-bit square-wave / marimba pixel walk groove
    const bars = [
      { bass: 130.81, notes: [261.63, 329.63, 392.0, 523.25, 440.0, 392.0] },
      { bass: 146.83, notes: [293.66, 349.23, 440.0, 523.25, 493.88, 392.0] },
      { bass: 110.0, notes: [220.0, 261.63, 329.63, 440.0, 392.0, 329.63] },
      { bass: 98.0, notes: [196.0, 246.94, 293.66, 392.0, 329.63, 293.66] },
    ];
    let step = 0;
    const playCat = () => {
      if (!vinylPlayingState || !audioCtx || !vinylGain) return;
      const now = ctx.currentTime;
      const bar = bars[step % bars.length];
      step += 1;
      [0, 0.54, 1.08, 1.62].forEach((off, i) =>
        triggerTone(
          ctx,
          warmBus,
          bar.bass * (i % 2 === 0 ? 1 : 1.5),
          now + off,
          0.34,
          0.16,
          'triangle',
          0.01
        )
      );
      bar.notes.forEach((f, i) => {
        triggerTone(ctx, warmBus, f, now + i * 0.36, 0.28, 0.085, i % 2 === 0 ? 'square' : 'triangle', 0.01);
      });
    };
    playCat();
    vinylTimers.push(window.setInterval(playCat, 2160));
  } else if (trackId === 'mellohi') {
    // Nostalgic slightly detuned 3/4 music-box waltz
    const bars = [
      [146.83, 220.0, 293.66, 349.23], // Dm
      [116.54, 174.61, 233.08, 293.66], // Bb
      [130.81, 196.0, 261.63, 329.63], // C
      [110.0, 164.81, 220.0, 277.18], // A
    ];
    let step = 0;
    const playMellohi = () => {
      if (!vinylPlayingState || !audioCtx || !vinylGain) return;
      const now = ctx.currentTime;
      const notes = bars[step % bars.length];
      step += 1;
      triggerTone(ctx, warmBus, notes[0] * 0.996, now, 1.8, 0.2, 'sine', 0.03);
      triggerTone(ctx, warmBus, notes[1] * 1.004, now + 0.58, 0.95, 0.12, 'triangle', 0.02);
      triggerTone(ctx, warmBus, notes[2] * 0.994, now + 0.58, 0.95, 0.1, 'sine', 0.02);
      triggerTone(ctx, warmBus, notes[3] * 1.006, now + 1.16, 1.15, 0.13, 'triangle', 0.02);
    };
    playMellohi();
    vinylTimers.push(window.setInterval(playMellohi, 1780));
  } else if (trackId === 'sweden') {
    // Wistful calm minimalist felt-piano chords in D major
    const chords = [
      [146.83, 220.0, 277.18, 369.99], // Dmaj7
      [110.0, 164.81, 220.0, 329.63], // A
      [123.47, 185.0, 246.94, 293.66], // Bm
      [98.0, 146.83, 196.0, 246.94], // G
    ];
    let step = 0;
    const playMeadow = () => {
      if (!vinylPlayingState || !audioCtx || !vinylGain) return;
      const now = ctx.currentTime;
      const notes = chords[step % chords.length];
      step += 1;
      notes.forEach((f, i) => {
        triggerTone(ctx, warmBus, f * drift(), now + i * 0.26, 4.4, i === 0 ? 0.2 : 0.12, 'sine', 0.16);
      });
      // Soft high octave felt echo
      triggerTone(ctx, warmBus, notes[3] * 2, now + 1.9, 2.8, 0.055, 'sine', 0.09);
    };
    playMeadow();
    vinylTimers.push(window.setInterval(playMeadow, 4400));
  } else if (trackId === 'library') {
    // Deep muffled room tone + ultra-slow warm harmonium breath
    const tone = ctx.createBufferSource();
    tone.buffer = getPinkNoiseBuffer(ctx, 4.0);
    tone.loop = true;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 420;
    const tGain = ctx.createGain();
    tGain.gain.value = 0.55;
    tone.connect(lp);
    lp.connect(tGain);
    tGain.connect(master);
    tone.start();
    vinylNodes.push(tone, lp, tGain);

    const chords = [
      [130.81, 196.0, 261.63],
      [110.0, 164.81, 220.0],
      [116.54, 174.61, 233.08],
      [98.0, 146.83, 196.0],
    ];
    let step = 0;
    const playHarm = () => {
      if (!vinylPlayingState || !audioCtx || !vinylGain) return;
      const now = ctx.currentTime;
      const notes = chords[step % chords.length];
      step += 1;
      notes.forEach((f) =>
        triggerTone(ctx, warmBus, f * drift(), now, 6.2, 0.095, 'sine', 1.4)
      );
    };
    playHarm();
    vinylTimers.push(window.setInterval(playHarm, 5600));
  } else {
    // 'synth' — dreamy detuned analog tape pads + warm slow sub pulse
    const chords = [
      { bass: 65.41, notes: [196.0, 246.94, 293.66, 329.63] },
      { bass: 55.0, notes: [164.81, 220.0, 261.63, 329.63] },
      { bass: 43.65, notes: [174.61, 220.0, 261.63, 349.23] },
      { bass: 49.0, notes: [146.83, 196.0, 246.94, 293.66] },
    ];
    let idx = 0;
    const playSynth = () => {
      if (!vinylPlayingState || !audioCtx || !vinylGain) return;
      const now = ctx.currentTime;
      const ch = chords[idx % chords.length];
      idx += 1;
      triggerTone(ctx, warmBus, ch.bass, now, 4.4, 0.28, 'sine', 0.25);
      ch.notes.forEach((f) => {
        triggerTone(ctx, warmBus, f * 0.997, now, 4.6, 0.07, 'sawtooth', 0.6);
        triggerTone(ctx, warmBus, f * 1.003, now, 4.6, 0.07, 'triangle', 0.6);
      });
    };
    playSynth();
    vinylTimers.push(window.setInterval(playSynth, 4200));
  }
}

function stopAmbientNodes() {
  for (const node of ambientNodes) {
    try {
      if ('stop' in node && typeof (node as AudioScheduledSourceNode).stop === 'function') {
        (node as AudioScheduledSourceNode).stop();
      }
      node.disconnect();
    } catch {
      // ignore
    }
  }
  ambientNodes = [];
  if (ambientGain) {
    try {
      ambientGain.disconnect();
    } catch {
      // ignore
    }
    ambientGain = null;
  }
}

export function setAmbientSoundscape(mode: AmbientSound, volume = 0.75): void {
  const clampedVol = Math.max(0, Math.min(1, volume));
  if (mode === currentAmbient && ambientGain && audioCtx) {
    ambientGain.gain.setTargetAtTime(clampedVol * 0.85, audioCtx.currentTime, 0.16);
    return;
  }

  stopAmbientNodes();
  currentAmbient = mode;
  if (mode === 'off') return;

  const ctx = getContext();
  if (!ctx) return;

  const master = ctx.createGain();
  master.gain.setValueAtTime(0.0001, ctx.currentTime);
  master.gain.exponentialRampToValueAtTime(
    Math.max(0.002, clampedVol * 0.85),
    ctx.currentTime + 0.5
  );
  master.connect(getOutput(ctx));
  ambientGain = master;

  const buffer = getPinkNoiseBuffer(ctx, 4.0);

  if (mode === 'rain') {
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;

    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 380;

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 2800;

    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.value = 0.14;
    lfoGain.gain.value = 420;
    lfo.connect(lfoGain);
    lfoGain.connect(lp.frequency);

    src.connect(hp);
    hp.connect(lp);
    lp.connect(master);

    src.start();
    lfo.start();
    ambientNodes = [src, hp, lp, lfo, lfoGain];
  } else if (mode === 'fireplace') {
    const rumble = ctx.createBufferSource();
    rumble.buffer = buffer;
    rumble.loop = true;

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 260;

    const rumbleGain = ctx.createGain();
    rumbleGain.gain.value = 1.9;

    const hiss = ctx.createBufferSource();
    hiss.buffer = buffer;
    hiss.loop = true;

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1850;
    bp.Q.value = 1.8;

    const crackleGain = ctx.createGain();
    crackleGain.gain.value = 0.34;

    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.type = 'sawtooth';
    lfo.frequency.value = 3.2;
    lfoGain.gain.value = 0.18;
    lfo.connect(lfoGain);
    lfoGain.connect(crackleGain.gain);

    rumble.connect(lp);
    lp.connect(rumbleGain);
    rumbleGain.connect(master);

    hiss.connect(bp);
    bp.connect(crackleGain);
    crackleGain.connect(master);

    rumble.start();
    hiss.start();
    lfo.start();
    ambientNodes = [rumble, lp, rumbleGain, hiss, bp, crackleGain, lfo, lfoGain];
  } else if (mode === 'library') {
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 480;

    const notch = ctx.createBiquadFilter();
    notch.type = 'notch';
    notch.frequency.value = 180;

    const gain = ctx.createGain();
    gain.gain.value = 1.25;

    src.connect(lp);
    lp.connect(notch);
    notch.connect(gain);
    gain.connect(master);

    src.start();
    ambientNodes = [src, lp, notch, gain];
  }
}

export function playPageFlipSound(
  direction: 'next' | 'prev' = 'next',
  muted = false
): void {
  if (muted) return;
  const ctx = getContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const buffer = getPinkNoiseBuffer(ctx);

  const rustle = ctx.createBufferSource();
  rustle.buffer = buffer;

  const bandpass = ctx.createBiquadFilter();
  bandpass.type = 'bandpass';
  bandpass.frequency.setValueAtTime(direction === 'next' ? 950 : 1200, now);
  bandpass.frequency.exponentialRampToValueAtTime(direction === 'next' ? 2250 : 1950, now + 0.16);
  bandpass.frequency.exponentialRampToValueAtTime(direction === 'next' ? 680 : 620, now + 0.44);
  bandpass.Q.setValueAtTime(1.15, now);

  const highShelf = ctx.createBiquadFilter();
  highShelf.type = 'highshelf';
  highShelf.frequency.setValueAtTime(3600, now);
  highShelf.gain.setValueAtTime(-2.5, now);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(0.42, now + 0.06);
  gain.gain.exponentialRampToValueAtTime(0.24, now + 0.2);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.46);

  rustle.connect(bandpass);
  bandpass.connect(highShelf);
  highShelf.connect(gain);
  gain.connect(getOutput(ctx));
  rustle.start(now, Math.random() * 0.25, 0.5);

  const edge = ctx.createBufferSource();
  edge.buffer = buffer;
  const edgeFilter = ctx.createBiquadFilter();
  edgeFilter.type = 'bandpass';
  edgeFilter.frequency.setValueAtTime(direction === 'next' ? 1650 : 1480, now + 0.34);
  edgeFilter.Q.setValueAtTime(2.4, now + 0.34);

  const edgeGain = ctx.createGain();
  edgeGain.gain.setValueAtTime(0.0001, now + 0.3);
  edgeGain.gain.linearRampToValueAtTime(0.16, now + 0.36);
  edgeGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.49);

  edge.connect(edgeFilter);
  edgeFilter.connect(edgeGain);
  edgeGain.connect(getOutput(ctx));
  edge.start(now + 0.3, Math.random() * 0.4, 0.24);
}

export function playBookPlaceSound(muted = false): void {
  if (muted) return;
  const ctx = getContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(125, now);
  osc.frequency.exponentialRampToValueAtTime(48, now + 0.14);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(0.2, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);

  osc.connect(gain);
  gain.connect(getOutput(ctx));
  osc.start(now);
  osc.stop(now + 0.18);

  const buffer = getPinkNoiseBuffer(ctx);
  const brush = ctx.createBufferSource();
  brush.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(560, now);

  const bGain = ctx.createGain();
  bGain.gain.setValueAtTime(0.0001, now);
  bGain.gain.linearRampToValueAtTime(0.14, now + 0.02);
  bGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);

  brush.connect(filter);
  filter.connect(bGain);
  bGain.connect(getOutput(ctx));
  brush.start(now, Math.random() * 0.3, 0.22);
}

export function playPinClickSound(enabled = true): void {
  if (!enabled) return;
  const ctx = getContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(920, now);
  osc.frequency.exponentialRampToValueAtTime(260, now + 0.045);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(0.14, now + 0.005);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);

  osc.connect(gain);
  gain.connect(getOutput(ctx));
  osc.start(now);
  osc.stop(now + 0.06);
}

/** Tactile wooden/vinyl click when swapping a record onto the turntable spindle */
export function playRecordSwapSound(enabled = true): void {
  if (!enabled) return;
  const ctx = getContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(210, now);
  osc.frequency.exponentialRampToValueAtTime(75, now + 0.09);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(0.24, now + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);

  osc.connect(gain);
  gain.connect(getOutput(ctx));
  osc.start(now);
  osc.stop(now + 0.12);
}

/** Gentle warm brass chime played when a Pomodoro focus session completes */
export function playTimerChimeSound(): void {
  const ctx = getContext();
  if (!ctx) return;
  const run = () => {
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.22);
      gain.gain.setValueAtTime(0.0001, now + idx * 0.22);
      gain.gain.linearRampToValueAtTime(0.18, now + idx * 0.22 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.22 + 1.4);
      osc.connect(gain);
      gain.connect(getOutput(ctx));
      osc.start(now + idx * 0.22);
      osc.stop(now + idx * 0.22 + 1.45);
    });
  };
  if (ctx.state === 'suspended') {
    ctx.resume().then(run).catch(run);
  } else {
    run();
  }
}

// ---- Independent Ambient Layer Mixer (Crackle + Rain + Fireplace) ----
let mixCrackleGain: GainNode | null = null;
let mixRainGain: GainNode | null = null;
let mixFireGain: GainNode | null = null;
let mixInitialized = false;

export function setAmbientMix(mix: AmbientMix, masterVolume = 0.78): void {
  const anyOn = mix.crackle > 0.01 || mix.rain > 0.01 || mix.fireplace > 0.01;
  if (!anyOn && !mixInitialized) return;

  const ctx = getContext();
  if (!ctx) return;

  const apply = () => {
    if (!mixInitialized) {
      const buf = getPinkNoiseBuffer(ctx, 4.0);

      // Vinyl crackle bus
      const cBuf = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate);
      const cData = cBuf.getChannelData(0);
      for (let i = 0; i < cData.length; i++) {
        cData[i] =
          (Math.random() * 2 - 1) * 0.012 +
          (Math.random() > 0.9992 ? (Math.random() * 2 - 1) * 0.22 : 0);
      }
      const cSrc = ctx.createBufferSource();
      cSrc.buffer = cBuf;
      cSrc.loop = true;
      const cHp = ctx.createBiquadFilter();
      cHp.type = 'highpass';
      cHp.frequency.value = 1100;
      const cGain = ctx.createGain();
      cGain.gain.value = 0;
      cSrc.connect(cHp);
      cHp.connect(cGain);
      cGain.connect(getOutput(ctx));
      cSrc.start();
      mixCrackleGain = cGain;

      // Soft rain bus
      const rSrc = ctx.createBufferSource();
      rSrc.buffer = buf;
      rSrc.loop = true;
      const rHp = ctx.createBiquadFilter();
      rHp.type = 'highpass';
      rHp.frequency.value = 380;
      const rLp = ctx.createBiquadFilter();
      rLp.type = 'lowpass';
      rLp.frequency.value = 2400;
      const rGain = ctx.createGain();
      rGain.gain.value = 0;
      rSrc.connect(rHp);
      rHp.connect(rLp);
      rLp.connect(rGain);
      rGain.connect(getOutput(ctx));
      rSrc.start();
      mixRainGain = rGain;

      // Cozy fireplace bus
      const fSrc = ctx.createBufferSource();
      fSrc.buffer = buf;
      fSrc.loop = true;
      const fLp = ctx.createBiquadFilter();
      fLp.type = 'lowpass';
      fLp.frequency.value = 290;
      const fGain = ctx.createGain();
      fGain.gain.value = 0;
      fSrc.connect(fLp);
      fLp.connect(fGain);
      fGain.connect(getOutput(ctx));
      fSrc.start();
      mixFireGain = fGain;

      mixInitialized = true;
    }

    const v = Math.max(0.1, Math.min(1, masterVolume));
    mixCrackleGain?.gain.setTargetAtTime(mix.crackle * v * 0.6, ctx.currentTime, 0.12);
    mixRainGain?.gain.setTargetAtTime(mix.rain * v * 0.42, ctx.currentTime, 0.12);
    mixFireGain?.gain.setTargetAtTime(mix.fireplace * v * 0.9, ctx.currentTime, 0.12);
  };

  if (ctx.state === 'suspended') {
    ctx.resume().then(apply).catch(apply);
  } else {
    apply();
  }
}
