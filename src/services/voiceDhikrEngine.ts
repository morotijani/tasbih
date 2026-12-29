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

  // Expo Go fallback: expo-audio live microphone metering cadence detector
  private recorder: AudioRecorder | null = null;
  private meterInterval: ReturnType<typeof setInterval> | null = null;
  private noiseFloorDb = -46;
  private speechStartMs: number | null = null;
  private silenceStartMs: number | null = null;
  private clackIgnoreUntilMs = 0;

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

    this.config?.onLevelChange?.(0);
    this.config?.onStatusChange?.({
      listening: false,
      mode: this.mode,
      error: null,
    });
  }

  private emitBeadTrigger(heardText?: string): void {
    const now = Date.now();
    // Anti-jitter guard: prevent accidental double-triggers within 340ms
    if (now - this.lastTriggerMs < 340) return;
    this.lastTriggerMs = now;
    // Ignore speaker wood-clack echo in cadence mode for 340ms
    this.clackIgnoreUntilMs = now + 340;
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
          // Retry briefly if native recognizer was still stopping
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
          // Check top alternatives to catch slight phonetic ASR variations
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
              }, i * 360);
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
          // Transient timeout / no-speech: quietly keep listening!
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
            if (this.active) this.config?.onLevelChange?.(0.2);
          }, 220);

          const matched = countDhikrMatches(text, target);
          const prevMatched = this.webResultIndexMatchCount.get(idx) ?? 0;

          if (matched > prevMatched) {
            const delta = Math.min(3, matched - prevMatched);
            this.webResultIndexMatchCount.set(idx, matched);
            for (let k = 0; k < delta; k++) {
              setTimeout(() => {
                if (this.active) this.emitBeadTrigger(text.trim());
              }, k * 360);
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
  // 3. Expo Go Built-In Fallback: Adaptive Voice Cadence via expo-audio Metering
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
      this.noiseFloorDb = -46;
      this.speechStartMs = null;
      this.silenceStartMs = null;
      this.clackIgnoreUntilMs = Date.now() + 300;

      this.config.onStatusChange?.({
        listening: true,
        mode: 'cadence-metering',
        error: null,
      });

      this.meterInterval = setInterval(() => {
        if (!this.active || !this.recorder || !this.config) return;
        const now = Date.now();
        const status = this.recorder.getStatus();
        const db = typeof status.metering === 'number' ? status.metering : -60;

        // Ignore brief echo window right after wooden bead clack plays
        if (now < this.clackIgnoreUntilMs) {
          this.config.onLevelChange?.(0.12);
          return;
        }

        // Normalize -58 dB .. -12 dB -> 0 .. 1 for live voice wave animation
        const norm = Math.max(0, Math.min(1, (db + 58) / 44));
        this.config.onLevelChange?.(norm);

        const onsetThreshold = Math.max(-34, Math.min(-18, this.noiseFloorDb + 11));
        const releaseThreshold = onsetThreshold - 5;

        if (this.speechStartMs === null) {
          // Track calm ambient room floor while silent
          if (db < onsetThreshold - 2) {
            this.noiseFloorDb = this.noiseFloorDb * 0.94 + db * 0.06;
          } else {
            // Voice onset detected
            this.speechStartMs = now;
            this.silenceStartMs = null;
          }
        } else {
          // Currently inside a spoken dhikr phrase
          if (db < releaseThreshold) {
            if (this.silenceStartMs === null) {
              this.silenceStartMs = now;
            } else if (now - this.silenceStartMs >= 210) {
              const spokenDuration = this.silenceStartMs - this.speechStartMs;
              this.speechStartMs = null;
              this.silenceStartMs = null;

              // Trigger bead pull if it lasted like a real spoken phrase (>= 150ms)
              if (spokenDuration >= 150) {
                this.emitBeadTrigger();
              }
            }
          } else {
            this.silenceStartMs = null;
            // If user chants continuously without long pauses (> 1.4s), gently count rhythmic beat
            if (now - this.speechStartMs >= 1450) {
              this.speechStartMs = now;
              this.emitBeadTrigger();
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
