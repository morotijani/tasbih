import { Platform } from 'react-native';
import { createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import type { AudioPlayer } from 'expo-audio';

type SoundProfile = 'wood' | 'stone';

const WOOD_SOURCES = [
  require('../../assets/sounds/wood_clack_1.wav'),
  require('../../assets/sounds/wood_clack_2.wav'),
  require('../../assets/sounds/wood_clack_3.wav'),
  require('../../assets/sounds/wood_clack_4.wav'),
];

const STONE_SOURCES = [
  require('../../assets/sounds/stone_clack_1.wav'),
  require('../../assets/sounds/stone_clack_2.wav'),
];

const MARKER_SOURCE = require('../../assets/sounds/marker_clack.wav');
const COMPLETE_SOURCE = require('../../assets/sounds/complete_chime.wav');

class SoundEngine {
  private initialized = false;
  private woodPlayers: AudioPlayer[] = [];
  private stonePlayers: AudioPlayer[] = [];
  private markerPlayers: AudioPlayer[] = [];
  private completePlayer: AudioPlayer | null = null;
  private woodIdx = 0;
  private stoneIdx = 0;
  private markerIdx = 0;

  // Web Audio API context for zero-latency organic wooden synthesis on Web
  private webCtx: AudioContext | null = null;

  async init(): Promise<void> {
    if (this.initialized) return;
    this.initialized = true;

    if (Platform.OS === 'web') {
      return;
    }

    try {
      await setAudioModeAsync({
        playsInSilentMode: true,
        interruptionMode: 'mixWithOthers',
      });

      this.woodPlayers = WOOD_SOURCES.map((src) => createAudioPlayer(src));
      this.stonePlayers = STONE_SOURCES.map((src) => createAudioPlayer(src));
      this.markerPlayers = [
        createAudioPlayer(MARKER_SOURCE),
        createAudioPlayer(MARKER_SOURCE),
      ];
      this.completePlayer = createAudioPlayer(COMPLETE_SOURCE);
    } catch {
      // Fail silently if audio hardware is unavailable
    }
  }

  private getWebAudioContext(): AudioContext | null {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return null;
    try {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return null;
      if (!this.webCtx) {
        this.webCtx = new Ctx();
      }
      if (this.webCtx.state === 'suspended') {
        this.webCtx.resume().catch(() => {});
      }
      return this.webCtx;
    } catch {
      return null;
    }
  }

  private playWebWoodClack(profile: SoundProfile, isMarker: boolean): void {
    const ctx = this.getWebAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const jitter = 0.96 + Math.random() * 0.08;

    const triggerHit = (offset: number, gainScale: number, pitchMult: number) => {
      const t0 = now + offset;
      const baseFreqs =
        profile === 'wood'
          ? [470, 1580, 2880]
          : [810, 2360, 4250];
      const decays =
        profile === 'wood'
          ? [0.022, 0.018, 0.012]
          : [0.016, 0.015, 0.01];
      const amps =
        profile === 'wood'
          ? [0.16, 0.32, 0.18]
          : [0.1, 0.28, 0.22];

      baseFreqs.forEach((f, i) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f * jitter * pitchMult, t0);
        osc.frequency.exponentialRampToValueAtTime(
          f * jitter * pitchMult * 0.92,
          t0 + decays[i]
        );
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.linearRampToValueAtTime(amps[i] * gainScale, t0 + 0.0006);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + decays[i] * 2.6);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(t0);
        osc.stop(t0 + decays[i] * 3.0);
      });
    };

    if (isMarker) {
      triggerHit(0, 0.95, 1.22);
      triggerHit(0.036, 0.56, 1.28);
    } else {
      triggerHit(0, 0.9, 1.0);
      triggerHit(0.012, 0.18, 1.04);
    }
  }

  private playWebCompleteChime(): void {
    const ctx = this.getWebAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const notes = [
      { t: 0, f: 587.33, dur: 0.75, amp: 0.16 },
      { t: 0.09, f: 880.0, dur: 0.85, amp: 0.14 },
      { t: 0.18, f: 1174.66, dur: 0.9, amp: 0.1 },
    ];
    for (const n of notes) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(n.f, now + n.t);
      g.gain.setValueAtTime(0.0001, now + n.t);
      g.gain.linearRampToValueAtTime(n.amp, now + n.t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, now + n.t + n.dur);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now + n.t);
      osc.stop(now + n.t + n.dur + 0.02);
    }
  }

  private fireNativePlayer(player: AudioPlayer | undefined, volume = 0.95): void {
    if (!player) return;
    try {
      player.volume = volume;
      if (player.currentTime > 0.005) {
        player
          .seekTo(0)
          .then(() => {
            try {
              player.play();
            } catch {}
          })
          .catch(() => {
            try {
              player.play();
            } catch {}
          });
      } else {
        player.play();
      }
      // Pre-rewind quietly after the short clack finishes so the next hit is 0ms instant
      setTimeout(() => {
        try {
          if (!player.playing) {
            player.seekTo(0).catch(() => {});
          }
        } catch {}
      }, 150);
    } catch {
      // Safe fallback
    }
  }

  playBeadClack(enabled: boolean, profile: SoundProfile): void {
    if (!enabled) return;

    if (Platform.OS === 'web') {
      this.playWebWoodClack(profile, false);
      return;
    }

    if (!this.initialized) {
      this.init().catch(() => {});
    }

    const volume = 0.88 + Math.random() * 0.12;
    if (profile === 'stone' && this.stonePlayers.length > 0) {
      const p = this.stonePlayers[this.stoneIdx % this.stonePlayers.length];
      this.stoneIdx += 1;
      this.fireNativePlayer(p, volume);
      return;
    }

    if (this.woodPlayers.length > 0) {
      const p = this.woodPlayers[this.woodIdx % this.woodPlayers.length];
      this.woodIdx += 1;
      this.fireNativePlayer(p, volume);
    }
  }

  playMarkerClack(enabled: boolean, profile: SoundProfile): void {
    if (!enabled) return;

    if (Platform.OS === 'web') {
      this.playWebWoodClack(profile, true);
      return;
    }

    if (this.markerPlayers.length > 0) {
      const p = this.markerPlayers[this.markerIdx % this.markerPlayers.length];
      this.markerIdx += 1;
      this.fireNativePlayer(p, 1.0);
    }
  }

  playCompletionChime(enabled: boolean): void {
    if (!enabled) return;

    if (Platform.OS === 'web') {
      this.playWebCompleteChime();
      return;
    }

    this.fireNativePlayer(this.completePlayer ?? undefined, 0.85);
  }

  dispose(): void {
    [...this.woodPlayers, ...this.stonePlayers, ...this.markerPlayers].forEach((p) => {
      try {
        p.remove();
      } catch {}
    });
    if (this.completePlayer) {
      try {
        this.completePlayer.remove();
      } catch {}
    }
    this.woodPlayers = [];
    this.stonePlayers = [];
    this.markerPlayers = [];
    this.completePlayer = null;
    this.initialized = false;
  }
}

export const soundEngine = new SoundEngine();
