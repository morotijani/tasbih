import fs from 'node:fs';
import path from 'node:path';

const SAMPLE_RATE = 44100;
const OUT_DIR = path.resolve(process.cwd(), 'assets', 'sounds');
fs.mkdirSync(OUT_DIR, { recursive: true });

// Deterministic PRNG so generated audio is reproducible and crisp
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function writeWav(filePath, samples) {
  const numSamples = samples.length;
  const buffer = Buffer.alloc(44 + numSamples * 2);

  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + numSamples * 2, 4);
  buffer.write('WAVE', 8);
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16); // PCM chunk size
  buffer.writeUInt16LE(1, 20); // PCM format
  buffer.writeUInt16LE(1, 22); // Mono
  buffer.writeUInt32LE(SAMPLE_RATE, 24);
  buffer.writeUInt32LE(SAMPLE_RATE * 2, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write('data', 36);
  buffer.writeUInt32LE(numSamples * 2, 40);

  let peak = 0;
  for (let i = 0; i < numSamples; i++) {
    const a = Math.abs(samples[i]);
    if (a > peak) peak = a;
  }
  const scale = peak > 0 ? 0.9 / peak : 1;

  for (let i = 0; i < numSamples; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i] * scale));
    buffer.writeInt16LE(Math.round(clamped * 32767), 44 + i * 2);
  }

  fs.writeFileSync(filePath, buffer);
}

// Simple 1-pole lowpass + highpass helper for natural wood transient shaping
function synthesizeBeadClack({
  seed,
  durationSec = 0.085,
  modes,
  noiseAmp = 0.42,
  noiseDecay = 0.0014,
  bounceDelaySec = 0.011,
  bounceAmp = 0.19,
  secondBounceDelaySec = 0,
  secondBounceAmp = 0,
}) {
  const rng = mulberry32(seed);
  const length = Math.floor(SAMPLE_RATE * durationSec);
  const out = new Float32Array(length);

  const addImpact = (startSec, gain, freqScale = 1.0) => {
    const startIdx = Math.floor(startSec * SAMPLE_RATE);
    let lp = 0;
    let prevLp = 0;

    for (let i = startIdx; i < length; i++) {
      const t = (i - startIdx) / SAMPLE_RATE;
      // Fast attack envelope (0.25 ms) so there is zero digital click distortion
      const attack = Math.min(1, t / 0.00028);

      // Modal hardwood / stone resonances
      let body = 0;
      for (const m of modes) {
        const f = m.freq * freqScale;
        const env = Math.exp(-t / m.decay);
        // Subtle pitch bend downward on impact (realistic nonlinear contact stiffness)
        const phase = 2 * Math.PI * (f * t + m.pitchDrop * (1 - Math.exp(-t / 0.0015)));
        body += m.amp * env * Math.sin(phase);
      }

      // Band-limited contact transient (white noise shaped through 1-pole LP & HP)
      const white = rng() * 2 - 1;
      lp = lp + 0.34 * (white - lp);
      const bp = lp - prevLp * 0.72;
      prevLp = lp;
      const noiseEnv = Math.exp(-t / noiseDecay);
      const transient = noiseAmp * noiseEnv * bp;

      out[i] += gain * attack * (body + transient);
    }
  };

  addImpact(0.0005, 1.0, 1.0);
  if (bounceAmp > 0 && bounceDelaySec > 0) {
    addImpact(bounceDelaySec, bounceAmp, 1.035);
  }
  if (secondBounceAmp > 0 && secondBounceDelaySec > 0) {
    addImpact(secondBounceDelaySec, secondBounceAmp, 1.07);
  }

  // Smooth tail fadeout
  const fadeSamples = Math.floor(SAMPLE_RATE * 0.012);
  for (let i = 0; i < fadeSamples; i++) {
    const idx = length - 1 - i;
    if (idx >= 0) {
      out[idx] *= i / fadeSamples;
    }
  }

  return out;
}

// 1. Four natural olive-wood bead clacks (subtle organic variation per bead)
const oliveVariations = [
  {
    name: 'wood_clack_1.wav',
    seed: 101,
    bounceDelaySec: 0.0115,
    bounceAmp: 0.18,
    modes: [
      { freq: 470, amp: 0.34, decay: 0.0085, pitchDrop: 0.04 },
      { freq: 1580, amp: 0.82, decay: 0.0072, pitchDrop: 0.08 },
      { freq: 2890, amp: 0.56, decay: 0.0046, pitchDrop: 0.06 },
      { freq: 4720, amp: 0.28, decay: 0.0024, pitchDrop: 0.03 },
    ],
  },
  {
    name: 'wood_clack_2.wav',
    seed: 202,
    bounceDelaySec: 0.0132,
    bounceAmp: 0.15,
    modes: [
      { freq: 445, amp: 0.36, decay: 0.009, pitchDrop: 0.04 },
      { freq: 1495, amp: 0.84, decay: 0.0078, pitchDrop: 0.07 },
      { freq: 2740, amp: 0.52, decay: 0.0048, pitchDrop: 0.05 },
      { freq: 4480, amp: 0.25, decay: 0.0026, pitchDrop: 0.03 },
    ],
  },
  {
    name: 'wood_clack_3.wav',
    seed: 303,
    bounceDelaySec: 0.0104,
    bounceAmp: 0.21,
    modes: [
      { freq: 505, amp: 0.31, decay: 0.008, pitchDrop: 0.04 },
      { freq: 1665, amp: 0.8, decay: 0.0068, pitchDrop: 0.09 },
      { freq: 3060, amp: 0.58, decay: 0.0042, pitchDrop: 0.06 },
      { freq: 4980, amp: 0.29, decay: 0.0022, pitchDrop: 0.03 },
    ],
  },
  {
    name: 'wood_clack_4.wav',
    seed: 404,
    bounceDelaySec: 0.0124,
    bounceAmp: 0.17,
    modes: [
      { freq: 460, amp: 0.33, decay: 0.0088, pitchDrop: 0.04 },
      { freq: 1540, amp: 0.85, decay: 0.0075, pitchDrop: 0.08 },
      { freq: 2810, amp: 0.54, decay: 0.0045, pitchDrop: 0.05 },
      { freq: 4610, amp: 0.26, decay: 0.0025, pitchDrop: 0.03 },
    ],
  },
];

for (const v of oliveVariations) {
  const samples = synthesizeBeadClack(v);
  writeWav(path.join(OUT_DIR, v.name), samples);
}

// 2. Smaller carved marker/divider (fasilah) bead — crisp double wood knock
const markerSamples = synthesizeBeadClack({
  seed: 555,
  durationSec: 0.13,
  noiseAmp: 0.36,
  noiseDecay: 0.0012,
  bounceDelaySec: 0.036,
  bounceAmp: 0.52,
  secondBounceDelaySec: 0.052,
  secondBounceAmp: 0.14,
  modes: [
    { freq: 620, amp: 0.28, decay: 0.011, pitchDrop: 0.05 },
    { freq: 1960, amp: 0.88, decay: 0.0095, pitchDrop: 0.09 },
    { freq: 3580, amp: 0.58, decay: 0.0058, pitchDrop: 0.06 },
    { freq: 5620, amp: 0.3, decay: 0.003, pitchDrop: 0.03 },
  ],
});
writeWav(path.join(OUT_DIR, 'marker_clack.wav'), markerSamples);

// 3. Stone / Amber / Onyx crisp clack variations
const stoneVariations = [
  {
    name: 'stone_clack_1.wav',
    seed: 701,
    durationSec: 0.075,
    noiseAmp: 0.3,
    noiseDecay: 0.0009,
    bounceDelaySec: 0.0095,
    bounceAmp: 0.22,
    modes: [
      { freq: 820, amp: 0.22, decay: 0.006, pitchDrop: 0.03 },
      { freq: 2380, amp: 0.78, decay: 0.0058, pitchDrop: 0.06 },
      { freq: 4290, amp: 0.72, decay: 0.0042, pitchDrop: 0.05 },
      { freq: 6950, amp: 0.42, decay: 0.0024, pitchDrop: 0.02 },
    ],
  },
  {
    name: 'stone_clack_2.wav',
    seed: 702,
    durationSec: 0.075,
    noiseAmp: 0.28,
    noiseDecay: 0.0009,
    bounceDelaySec: 0.0108,
    bounceAmp: 0.19,
    modes: [
      { freq: 785, amp: 0.24, decay: 0.0065, pitchDrop: 0.03 },
      { freq: 2290, amp: 0.8, decay: 0.006, pitchDrop: 0.06 },
      { freq: 4120, amp: 0.7, decay: 0.0044, pitchDrop: 0.05 },
      { freq: 6720, amp: 0.38, decay: 0.0025, pitchDrop: 0.02 },
    ],
  },
];

for (const v of stoneVariations) {
  const samples = synthesizeBeadClack(v);
  writeWav(path.join(OUT_DIR, v.name), samples);
}

// 4. Serene warm acoustic completion resonance (soft wooden chime + warm fifth)
function synthesizeCompletionChime() {
  const durationSec = 0.95;
  const length = Math.floor(SAMPLE_RATE * durationSec);
  const out = new Float32Array(length);

  // Subtle initial bead knock + warm resonant harmonic chord (D5 + A5)
  const notes = [
    { start: 0.0, freq: 587.33, amp: 0.45, decay: 0.32 },
    { start: 0.0, freq: 1174.66, amp: 0.16, decay: 0.18 },
    { start: 0.085, freq: 880.0, amp: 0.42, decay: 0.38 },
    { start: 0.085, freq: 1760.0, amp: 0.12, decay: 0.2 },
    { start: 0.17, freq: 1174.66, amp: 0.28, decay: 0.42 },
  ];

  for (const n of notes) {
    const startIdx = Math.floor(n.start * SAMPLE_RATE);
    for (let i = startIdx; i < length; i++) {
      const t = (i - startIdx) / SAMPLE_RATE;
      const attack = Math.min(1, t / 0.006);
      const env = Math.exp(-t / n.decay);
      out[i] += n.amp * attack * env * Math.sin(2 * Math.PI * n.freq * t);
    }
  }

  const fadeSamples = Math.floor(SAMPLE_RATE * 0.08);
  for (let i = 0; i < fadeSamples; i++) {
    const idx = length - 1 - i;
    if (idx >= 0) out[idx] *= i / fadeSamples;
  }

  return out;
}

writeWav(path.join(OUT_DIR, 'complete_chime.wav'), synthesizeCompletionChime());

console.log('Generated acoustic misbaha sound assets in:', OUT_DIR);
