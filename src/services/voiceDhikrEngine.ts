import { Platform } from 'react-native';
import {
  AudioModule,
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
} from 'expo-audio';
import type { AudioRecorder } from 'expo-audio';
import { requireOptionalNativeModule } from 'expo-modules-core';
import type {
  ExpoSpeechRecognitionErrorEvent,
  ExpoSpeechRecognitionModule,
  ExpoSpeechRecognitionResultEvent,
} from 'expo-speech-recognition';
import { VoiceLocale } from '../types/tasbih';
import {
  countDhikrMatches,
  DhikrVoiceTarget,
} from '../utils/dhikrVoiceMatcher';

export type VoiceEngineMode = 'speech-native' | 'speech-web' | 'cadence-metering';

export interface VoiceStartConfig {
  locale: VoiceLocale;
  getTarget: () => DhikrVoiceTarget;
  onBeadTrigger: (heardText?: string) => void;
  onTranscript?: (text: string) => void;
  onLevelChange?: (normalized01: number) => void;
  onStatusChange?: (status: {
    listening: boolean;
    mode: VoiceEngineMode;
    error?: string | null;
  }) => void;
}

const CONTEXTUAL_DHIKR_STRINGS = [
  'SubhanAllah',
  'Subhan Allah',
  'Alhamdulillah',
  'Alhamdu lillah',
  'Allahu Akbar',
  'SubhanAllahi wa bihamdihi',
  'Astaghfirullah',
  'Allahumma salli ala Muhammad',
  'La ilaha illallah',
  'سبحان الله',
  'الحمد لله',
  'الله أكبر',
  'أستغفر الله',
  'لا إله إلا الله',
  'اللهم صل على محمد',
];

// Web Speech API minimal typing for browser support
interface WebSpeechRecognitionEvent {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: {
      isFinal: boolean;
      0: { transcript: string };
    };
  };
}

interface WebSpeechRecognitionInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((e: WebSpeechRecognitionEvent) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

function getNativeSpeechModule(): typeof ExpoSpeechRecognitionModule | null {
  if (Platform.OS === 'web') return null;
  try {
    return requireOptionalNativeModule<typeof ExpoSpeechRecognitionModule>(
      'ExpoSpeechRecognition'
    );
  } catch {
    return null;
  }
}

function getWebSpeechConstructor(): (new () => WebSpeechRecognitionInstance) | null {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: new () => WebSpeechRecognitionInstance;
    webkitSpeechRecognition?: new () => WebSpeechRecognitionInstance;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function detectVoiceEngineMode(): VoiceEngineMode {
  if (Platform.OS === 'web') {
    return getWebSpeechConstructor() ? 'speech-web' : 'cadence-metering';
  }
  const nativeMod = getNativeSpeechModule();
  if (nativeMod && nativeMod.isRecognitionAvailable?.()) {
    return 'speech-native';
  }
  return 'cadence-metering';
}

class VoiceDhikrEngine {
  private active = false;
  private mode: VoiceEngineMode = 'cadence-metering';
  private config: VoiceStartConfig | null = null;

  // Phrase-matching continuous utterance trackers
  private matchedInCurrentUtterance = 0;
  private lastTriggerMs = 0;
  private restartTimer: ReturnType<typeof setTimeout> | null = null;

  // Native speech listeners
  private nativeSubs: Array<{ remove: () => void }> = [];

  // Web speech recognizer
  private webRec: WebSpeechRecognitionInstance | null = null;
  private webResultIndexMatchCount = new Map<number, number>();

  // Expo Go fallback: calibrated Voice Cadence detector via expo-audio metering
  private recorder: AudioRecorder | null = null;
  private meterInterval: ReturnType<typeof setInterval> | null = null;
  private noiseFloorDb = -42;
  private calibrationSamples: number[] = [];
  private isCalibrated = false;
  private consecutiveOnsetFrames = 0;
  private consecutiveQuietFrames = 0;
  private speechStartMs: number | null = null;
  private peakDbDuringSpeech = -100;
  private cooldownUntilMs = 0;

  isListening(): boolean {
    return this.active;
  }

  getMode(): VoiceEngineMode {
    return this.mode;
  }

  async start(config: VoiceStartConfig): Promise<boolean> {
    await this.stop();

    this.config = config;
    this.mode = detectVoiceEngineMode();
    this.matchedInCurrentUtterance = 0;
    this.lastTriggerMs = 0;
    this.webResultIndexMatchCount.clear();

    if (this.mode === 'speech-native') {
      return this.startNativeSpeech();
    }
    if (this.mode === 'speech-web') {
      return this.startWebSpeech();
    }
    return this.startCadenceMetering();
  }

  async stop(): Promise<void> {
    this.active = false;

    if (this.restartTimer) {
      clearTimeout(this.restartTimer);
      this.restartTimer = null;
    }

    // Stop native speech recognition
    this.nativeSubs.forEach((s) => {
      try {
        s.remove();
      } catch {}
    });
    this.nativeSubs = [];
    const nativeMod = getNativeSpeechModule();
    if (nativeMod) {
      try {
        nativeMod.stop();
      } catch {}
    }

    // Stop Web Speech API
    if (this.webRec) {
      try {
        this.webRec.onend = null;
        this.webRec.onresult = null;
        this.webRec.onerror = null;
        this.webRec.stop();
      } catch {}
      this.webRec = null;
    }

    // Stop Expo Go cadence metering recorder
    if (this.meterInterval) {
      clearInterval(this.meterInterval);
      this.meterInterval = null;
    }
    if (this.recorder) {
      try {
        await this.recorder.stop();
      } catch {}
      this.recorder = null;
      if (Platform.OS !== 'web') {
        setAudioModeAsync({
          allowsRecording: false,
          playsInSilentMode: true,
          interruptionMode: 'mixWithOthers',
        }).catch(() => {});
      }
    }

    this.speechStartMs = null;
    this.consecutiveOnsetFrames = 0;
    this.consecutiveQuietFrames = 0;
    this.calibrationSamples = [];
    this.isCalibrated = false;

    this.config?.onLevelChange?.(0);
    this.config?.onStatusChange?.({
      listening: false,
      mode: this.mode,
      error: null,
    });
  }

  private emitBeadTrigger(heardText?: string, cooldownMs = 360): void {
    const now = Date.now();
    if (now - this.lastTriggerMs < 360) return;
    this.lastTriggerMs = now;
    // Block acoustic/haptic feedback echo (bead animation + wood clack + motor buzz)
    this.cooldownUntilMs = now + cooldownMs;
    this.config?.onBeadTrigger(heardText);
  }

  // ---------------------------------------------------------------------------
  // 1. Native iOS / Android Speech Recognition (Dev Build / Production Build)
  // ---------------------------------------------------------------------------
  private async startNativeSpeech(): Promise<boolean> {
    const mod = getNativeSpeechModule();
    if (!mod || !this.config) return this.startCadenceMetering();

    try {
      const perm = await mod.requestPermissionsAsync();
      if (!perm.granted) {
        this.config.onStatusChange?.({
          listening: false,
          mode: 'speech-native',
          error: 'Microphone & Speech Recognition permission is required.',
        });
        return false;
      }

      this.active = true;
      this.matchedInCurrentUtterance = 0;

      const startRecognitionSession = () => {
        if (!this.active || !this.config) return;
        this.matchedInCurrentUtterance = 0;
        try {
          mod.start({
            lang: this.config.locale,
            interimResults: true,
            continuous: true,
            maxAlternatives: 3,
            contextualStrings: CONTEXTUAL_DHIKR_STRINGS,
            volumeChangeEventOptions: { enabled: true, intervalMillis: 110 },
          });
        } catch {
          this.scheduleNativeRestart(400);
        }
      };

      const onResult = mod.addListener(
        'result',
        (event: ExpoSpeechRecognitionResultEvent) => {
          if (!this.active || !this.config) return;
          const results = event.results ?? [];
          if (results.length === 0) return;

          const primaryTranscript = results[0]?.transcript ?? '';
          if (primaryTranscript) {
            this.config.onTranscript?.(primaryTranscript);
          }

          const target = this.config.getTarget();
          let bestCount = 0;
          for (const r of results) {
            const c = countDhikrMatches(r.transcript ?? '', target);
            if (c > bestCount) bestCount = c;
          }

          if (bestCount > this.matchedInCurrentUtterance) {
            const delta = Math.min(3, bestCount - this.matchedInCurrentUtterance);
            this.matchedInCurrentUtterance = bestCount;
            for (let i = 0; i < delta; i++) {
              setTimeout(() => {
                if (this.active) this.emitBeadTrigger(primaryTranscript);
              }, i * 380);
            }
          }

          if (event.isFinal) {
            this.matchedInCurrentUtterance = 0;
          }
        }
      );

      const onVolume = mod.addListener('volumechange', (e: { value: number }) => {
        if (!this.active || !this.config) return;
        const norm = Math.max(0, Math.min(1, (e.value + 1) / 9));
        this.config.onLevelChange?.(norm);
      });

      const onError = mod.addListener(
        'error',
        (e: ExpoSpeechRecognitionErrorEvent) => {
          if (!this.active) return;
          if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
            this.config?.onStatusChange?.({
              listening: false,
              mode: 'speech-native',
              error: 'Speech recognition permission denied.',
            });
            this.stop();
            return;
          }
          this.scheduleNativeRestart(350);
        }
      );

      const onEnd = mod.addListener('end', () => {
        if (!this.active) return;
        this.matchedInCurrentUtterance = 0;
        this.scheduleNativeRestart(220);
      });

      this.nativeSubs = [onResult, onVolume, onError, onEnd];
      this.config.onStatusChange?.({
        listening: true,
        mode: 'speech-native',
        error: null,
      });

      startRecognitionSession();
      return true;
    } catch {
      return this.startCadenceMetering();
    }
  }

  private scheduleNativeRestart(delayMs: number): void {
    if (this.restartTimer) clearTimeout(this.restartTimer);
    this.restartTimer = setTimeout(() => {
      if (!this.active || !this.config) return;
      const mod = getNativeSpeechModule();
      if (!mod) return;
      try {
        this.matchedInCurrentUtterance = 0;
        mod.start({
          lang: this.config.locale,
          interimResults: true,
          continuous: true,
          maxAlternatives: 3,
          contextualStrings: CONTEXTUAL_DHIKR_STRINGS,
          volumeChangeEventOptions: { enabled: true, intervalMillis: 110 },
        });
      } catch {
        // Ignore transient busy state
      }
    }, delayMs);
  }

  // ---------------------------------------------------------------------------
  // 2. Web Speech API (Chrome, Edge, Safari desktop & mobile web)
  // ---------------------------------------------------------------------------
  private async startWebSpeech(): Promise<boolean> {
    const Ctor = getWebSpeechConstructor();
    if (!Ctor || !this.config) {
      this.config?.onStatusChange?.({
        listening: false,
        mode: 'speech-web',
        error: 'Speech recognition is not supported in this browser.',
      });
      return false;
    }

    this.active = true;
    this.webResultIndexMatchCount.clear();

    const startBrowserSession = () => {
      if (!this.active || !this.config) return;
      const rec = new Ctor();
      rec.lang = this.config.locale;
      rec.continuous = true;
      rec.interimResults = true;
      rec.maxAlternatives = 3;

      rec.onresult = (event: WebSpeechRecognitionEvent) => {
        if (!this.active || !this.config) return;
        const target = this.config.getTarget();

        for (let idx = event.resultIndex; idx < event.results.length; idx++) {
          const res = event.results[idx];
          const text = res?.[0]?.transcript ?? '';
          if (!text) continue;

          this.config.onTranscript?.(text.trim());
          this.config.onLevelChange?.(0.72);
          setTimeout(() => {
            if (this.active) this.config?.onLevelChange?.(0.18);
          }, 220);

          const matched = countDhikrMatches(text, target);
          const prevMatched = this.webResultIndexMatchCount.get(idx) ?? 0;

          if (matched > prevMatched) {
            const delta = Math.min(3, matched - prevMatched);
            this.webResultIndexMatchCount.set(idx, matched);
            for (let k = 0; k < delta; k++) {
              setTimeout(() => {
                if (this.active) this.emitBeadTrigger(text.trim());
              }, k * 380);
            }
          }
        }
      };

      rec.onerror = (e: { error: string }) => {
        if (!this.active) return;
        if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
          this.config?.onStatusChange?.({
            listening: false,
            mode: 'speech-web',
            error: 'Microphone permission denied in browser.',
          });
          this.stop();
        }
      };

      rec.onend = () => {
        if (!this.active) return;
        this.webResultIndexMatchCount.clear();
        this.restartTimer = setTimeout(() => {
          startBrowserSession();
        }, 250);
      };

      this.webRec = rec;
      try {
        rec.start();
      } catch {
        // Ignore already-started
      }
    };

    this.config.onStatusChange?.({
      listening: true,
      mode: 'speech-web',
      error: null,
    });
    startBrowserSession();
    return true;
  }

  // ---------------------------------------------------------------------------
  // 3. Expo Go Built-In Fallback: Calibrated Voice Cadence via expo-audio Metering
  //    - Calibrates to real room noise floor on start (first ~400ms)
  //    - Requires a clear voice rise (+12 dB above room floor) AND drop back to quiet
  //    - Flushes Android MediaRecorder peak buffer during a 720ms post-clack cooldown
  //      so wooden clack audio & haptic vibration can NEVER self-trigger a loop
  // ---------------------------------------------------------------------------
  private async startCadenceMetering(): Promise<boolean> {
    if (!this.config) return false;

    if (Platform.OS === 'web') {
      this.config.onStatusChange?.({
        listening: false,
        mode: 'cadence-metering',
        error: 'Voice recognition requires Chrome, Edge, Safari, or the mobile app.',
      });
      return false;
    }

    try {
      const perm = await requestRecordingPermissionsAsync();
      if (!perm.granted) {
        this.config.onStatusChange?.({
          listening: false,
          mode: 'cadence-metering',
          error: 'Microphone permission is required for Voice Dhikr.',
        });
        return false;
      }

      await setAudioModeAsync({
        allowsRecording: true,
        playsInSilentMode: true,
        shouldRouteThroughEarpiece: false,
        interruptionMode: 'mixWithOthers',
      });

      const recorder = new AudioModule.AudioRecorder({
        ...RecordingPresets.LOW_QUALITY,
        isMeteringEnabled: true,
      });
      await recorder.prepareToRecordAsync();
      recorder.record();

      this.recorder = recorder;
      this.active = true;
      this.noiseFloorDb = -42;
      this.calibrationSamples = [];
      this.isCalibrated = false;
      this.consecutiveOnsetFrames = 0;
      this.consecutiveQuietFrames = 0;
      this.speechStartMs = null;
      this.peakDbDuringSpeech = -100;
      this.cooldownUntilMs = 0;

      this.config.onStatusChange?.({
        listening: true,
        mode: 'cadence-metering',
        error: null,
      });

      this.meterInterval = setInterval(() => {
        if (!this.active || !this.recorder || !this.config) return;
        const now = Date.now();
        // Always read getStatus() every tick so Android flushes MediaRecorder.getMaxAmplitude()
        const status = this.recorder.getStatus();
        const rawDb = typeof status.metering === 'number' ? status.metering : -65;
        // Clamp extreme platform sentinels (-160 on silent iOS frames)
        const db = Math.max(-70, Math.min(0, rawDb));

        // 1. Initial room noise calibration (~400ms / 6 samples)
        if (!this.isCalibrated) {
          this.calibrationSamples.push(db);
          this.config.onLevelChange?.(0.1);
          if (this.calibrationSamples.length >= 6) {
            const sorted = [...this.calibrationSamples].sort((a, b) => a - b);
            // Median ambient room level
            this.noiseFloorDb = sorted[Math.floor(sorted.length / 2)];
            this.isCalibrated = true;
          }
          return;
        }

        // 2. Post-trigger acoustic & haptic ringdown cooldown (720ms)
        if (now < this.cooldownUntilMs) {
          this.speechStartMs = null;
          this.consecutiveOnsetFrames = 0;
          this.consecutiveQuietFrames = 0;
          this.peakDbDuringSpeech = -100;
          this.config.onLevelChange?.(0.12);
          return;
        }

        // Visual wave level relative to the calibrated room floor (calm when silent!)
        const aboveFloor = Math.max(0, db - this.noiseFloorDb);
        const norm = Math.max(0.06, Math.min(1, aboveFloor / 26));
        this.config.onLevelChange?.(norm);

        // Dynamic thresholds anchored to the actual room ambient floor
        const onsetThreshold = Math.min(-4, this.noiseFloorDb + 12);
        const releaseThreshold = Math.min(-9, this.noiseFloorDb + 6);
        const requiredPeak = Math.min(-2, this.noiseFloorDb + 14);

        if (this.speechStartMs === null) {
          // Idle: waiting for a distinct spoken dhikr phrase
          if (db >= onsetThreshold) {
            this.consecutiveOnsetFrames += 1;
            this.peakDbDuringSpeech = Math.max(this.peakDbDuringSpeech, db);
            // Require 2 consecutive ticks (~130ms) above threshold to reject stray clicks
            if (this.consecutiveOnsetFrames >= 2) {
              this.speechStartMs = now - 65;
              this.consecutiveQuietFrames = 0;
            }
          } else {
            this.consecutiveOnsetFrames = 0;
            this.peakDbDuringSpeech = -100;
            // Continuously adapt room floor smoothly while idle
            const alpha = db > this.noiseFloorDb ? 0.08 : 0.04;
            this.noiseFloorDb = this.noiseFloorDb * (1 - alpha) + db * alpha;
          }
        } else {
          // Inside a spoken phrase: wait for voice to clearly finish and drop back to silence
          this.peakDbDuringSpeech = Math.max(this.peakDbDuringSpeech, db);
          const elapsed = now - this.speechStartMs;

          if (db < releaseThreshold) {
            this.consecutiveQuietFrames += 1;
            // 2 quiet frames (~130ms) after speech -> phrase finished!
            if (this.consecutiveQuietFrames >= 2) {
              const peak = this.peakDbDuringSpeech;
              this.speechStartMs = null;
              this.consecutiveOnsetFrames = 0;
              this.consecutiveQuietFrames = 0;
              this.peakDbDuringSpeech = -100;

              if (elapsed >= 130 && elapsed <= 2600 && peak >= requiredPeak) {
                // 720ms cooldown absorbs bead glide (105ms) + wood clack + haptic vibration
                this.emitBeadTrigger(undefined, 720);
              }
            }
          } else {
            this.consecutiveQuietFrames = 0;
            // Safety guard: if sound stays flat/loud > 2.6s with no drop, it's steady
            // background noise (e.g. AC/fan) — re-baseline noise floor & NEVER runaway-count!
            if (elapsed > 2600) {
              this.noiseFloorDb = this.noiseFloorDb * 0.5 + db * 0.5;
              this.speechStartMs = null;
              this.consecutiveOnsetFrames = 0;
              this.consecutiveQuietFrames = 0;
              this.peakDbDuringSpeech = -100;
            }
          }
        }
      }, 65);

      return true;
    } catch {
      this.config.onStatusChange?.({
        listening: false,
        mode: 'cadence-metering',
        error: 'Could not start microphone listener.',
      });
      return false;
    }
  }
}

export const voiceDhikrEngine = new VoiceDhikrEngine();
