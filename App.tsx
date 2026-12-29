import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AppState,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  activateKeepAwakeAsync,
  deactivateKeepAwake,
} from 'expo-keep-awake';
import { LinearGradient } from 'expo-linear-gradient';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { BrandSplash } from './src/components/BrandSplash';
import { CompletionOverlay } from './src/components/CompletionOverlay';
import { FocusGuideModal } from './src/components/FocusGuideModal';
import {
  FocusMoonIcon,
  HapticIcon,
  MicIcon,
  ResetIcon,
  SlidersIcon,
  UndoIcon,
  VolumeOffIcon,
  VolumeOnIcon,
} from './src/components/Icons';
import { MiniLoopIndicator } from './src/components/MiniLoopIndicator';
import {
  MisbahaStrand,
  MisbahaStrandHandle,
} from './src/components/MisbahaStrand';
import { SettingsModal } from './src/components/SettingsModal';
import { VoiceListeningPill } from './src/components/VoiceListeningPill';
import {
  computeTasbihProgress,
  FATIMAH_STAGES,
  isSectionBoundary,
} from './src/constants/dhikr';
import { MATERIALS } from './src/constants/materials';
import {
  enableSystemDnd,
  getFocusDndCapability,
  hasSystemDndPermission,
  restoreSystemDnd,
} from './src/services/focusDnd';
import {
  triggerBeadClackHaptic,
  triggerCompletionHaptic,
  triggerMarkerHaptic,
  triggerPickupTick,
} from './src/services/hapticEngine';
import { soundEngine } from './src/services/soundEngine';
import {
  detectVoiceEngineMode,
  voiceDhikrEngine,
  VoiceEngineMode,
} from './src/services/voiceDhikrEngine';
import { resolveVoiceTarget } from './src/utils/dhikrVoiceMatcher';
import {
  DEFAULT_SETTINGS,
  getTodayDateKey,
  loadDailyStats,
  loadSessionCount,
  loadSettings,
  saveDailyStats,
  saveSessionCount,
  saveSettings,
} from './src/services/storage';
import { DailyStats, TasbihSettings } from './src/types/tasbih';

// Hold native splash cleanly until persisted settings & audio hydrate
SplashScreen.preventAutoHideAsync().catch(() => {});

function TasbihScreen() {
  const [settings, setSettings] = useState<TasbihSettings>(DEFAULT_SETTINGS);
  const [count, setCount] = useState<number>(0);
  const [appReady, setAppReady] = useState(false);
  const [showSplash, setShowSplash] = useState(true);
  const [stats, setStats] = useState<DailyStats>({
    dateKey: getTodayDateKey(),
    totalBeadsToday: 0,
    completedFatimahToday: 0,
  });
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [focusModalOpen, setFocusModalOpen] = useState(false);
  const [dndPermission, setDndPermission] = useState(false);
  const [systemDndActive, setSystemDndActive] = useState(false);
  const [showCompletion, setShowCompletion] = useState(false);
  const [sectionToast, setSectionToast] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [voiceListening, setVoiceListening] = useState(false);
  const [voiceMode, setVoiceMode] = useState<VoiceEngineMode>(() =>
    detectVoiceEngineMode()
  );
  const [voiceLevel, setVoiceLevel] = useState(0);
  const [voiceHeardFlash, setVoiceHeardFlash] = useState<string | null>(null);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const strandRef = useRef<MisbahaStrandHandle | null>(null);
  const heardTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const resetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const focusCapability = useMemo(() => getFocusDndCapability(), []);

  // Hydrate persisted state & warm up acoustic audio players
  useEffect(() => {
    soundEngine.init().catch(() => {});

    Promise.all([loadSettings(), loadSessionCount(), loadDailyStats()])
      .then(([loadedSettings, loadedCount, loadedStats]) => {
        setSettings(loadedSettings);
        countRef.current = loadedCount;
        setCount(loadedCount);
        setStats(loadedStats);
      })
      .finally(() => {
        setAppReady(true);
        SplashScreen.hideAsync().catch(() => {});
      });

    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
      if (heardTimerRef.current) clearTimeout(heardTimerRef.current);
      voiceDhikrEngine.stop().catch(() => {});
    };
  }, []);

  // Automatic Focus & Do Not Disturb lifecycle:
  // Engages screen keep-awake + system DND (on Android native builds) when open,
  // and immediately restores the user's phone when switching away or closing the app.
  useEffect(() => {
    let active = true;

    const engageFocus = async () => {
      if (!settings.focusModeEnabled) {
        deactivateKeepAwake('misbaha-focus').catch(() => {});
        await restoreSystemDnd();
        if (active) setSystemDndActive(false);
        return;
      }

      activateKeepAwakeAsync('misbaha-focus').catch(() => {});
      const granted = await hasSystemDndPermission();
      if (!active) return;
      setDndPermission(granted);

      if (granted) {
        const ok = await enableSystemDnd();
        if (active) setSystemDndActive(ok);
      } else {
        setSystemDndActive(false);
      }
    };

    const releaseFocus = async () => {
      deactivateKeepAwake('misbaha-focus').catch(() => {});
      await restoreSystemDnd();
      if (active) setSystemDndActive(false);
    };

    if (AppState.currentState === 'active') {
      engageFocus();
    }

    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        engageFocus();
      } else {
        releaseFocus();
        // Pause microphone listening cleanly whenever leaving the app
        if (voiceDhikrEngine.isListening()) {
          voiceDhikrEngine.stop().catch(() => {});
        }
      }
    });

    return () => {
      active = false;
      sub.remove();
      deactivateKeepAwake('misbaha-focus').catch(() => {});
      restoreSystemDnd();
    };
  }, [settings.focusModeEnabled]);

  const material = MATERIALS[settings.materialId];

  const progress = useMemo(
    () =>
      computeTasbihProgress(count, settings.presetId, settings.fatimahTarget),
    [count, settings.presetId, settings.fatimahTarget]
  );

  // Keep latest voice-matching context in a ref so the continuous listener
  // automatically tracks Tasbih Fatimah transitions (SubhanAllah -> Alhamdulillah -> Allahu Akbar)
  const voiceTargetRef = useRef({
    presetId: settings.presetId,
    sectionIndex: progress.sectionIndex,
    voiceMatchAny: settings.voiceMatchAny,
    phraseLabel: progress.phrase.transliteration,
    showCompletion,
  });
  voiceTargetRef.current = {
    presetId: settings.presetId,
    sectionIndex: progress.sectionIndex,
    voiceMatchAny: settings.voiceMatchAny,
    phraseLabel: progress.phrase.transliteration,
    showCompletion,
  };

  // Auto-stop microphone cleanly upon completing the full Tasbih round
  useEffect(() => {
    if (showCompletion && voiceListening) {
      voiceDhikrEngine.stop().catch(() => {});
    }
  }, [showCompletion, voiceListening]);

  const startVoiceListening = useCallback(
    async (localeOverride?: 'en-US' | 'ar-SA') => {
      setVoiceError(null);
      const locale = localeOverride ?? settings.voiceLocale;
      await voiceDhikrEngine.start({
        locale,
        getTarget: () =>
          resolveVoiceTarget(
            voiceTargetRef.current.presetId,
            voiceTargetRef.current.sectionIndex,
            voiceTargetRef.current.voiceMatchAny
          ),
        onBeadTrigger: (heardText) => {
          if (voiceTargetRef.current.showCompletion) return;
          // Physically glide, clack, vibrate, and count the next bead!
          strandRef.current?.pullBead();
          const label = heardText
            ? heardText.slice(0, 28)
            : voiceTargetRef.current.phraseLabel;
          setVoiceHeardFlash(label);
          if (heardTimerRef.current) clearTimeout(heardTimerRef.current);
          heardTimerRef.current = setTimeout(() => {
            setVoiceHeardFlash(null);
          }, 950);
        },
        onLevelChange: (lvl) => {
          setVoiceLevel(lvl);
        },
        onStatusChange: ({ listening, mode, error }) => {
          setVoiceListening(listening);
          setVoiceMode(mode);
          if (error) setVoiceError(error);
        },
      });
    },
    [settings.voiceLocale]
  );

  const toggleVoiceMode = useCallback(() => {
    triggerPickupTick(settings.hapticsEnabled);
    if (voiceListening) {
      voiceDhikrEngine.stop().catch(() => {});
      setVoiceError(null);
    } else {
      startVoiceListening().catch(() => {});
    }
  }, [settings.hapticsEnabled, startVoiceListening, voiceListening]);

  const flashSectionToast = useCallback((msg: string) => {
    setSectionToast(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setSectionToast(null);
    }, 2200);
  }, []);

  const handleUpdateSettings = useCallback(
    (patch: Partial<TasbihSettings>) => {
      setSettings((prev) => {
        const next = { ...prev, ...patch };
        saveSettings(next).catch(() => {});

        // Reset session cleanly when switching dhikr preset
        if (patch.presetId && patch.presetId !== prev.presetId) {
          countRef.current = 0;
          setCount(0);
          setShowCompletion(false);
          saveSessionCount(0).catch(() => {});
        }
        return next;
      });
    },
    []
  );

  const handlePickupTick = useCallback(() => {
    triggerPickupTick(settings.hapticsEnabled);
  }, [settings.hapticsEnabled]);

  const countRef = useRef(count);
  countRef.current = count;

  const handleBeadPulled = useCallback(
    (wasMarker: boolean) => {
      const nextCount = countRef.current + 1;
      countRef.current = nextCount;
      const boundary = isSectionBoundary(
        nextCount,
        settings.fatimahTarget,
        settings.presetId
      );
      const nextProgress = computeTasbihProgress(
        nextCount,
        settings.presetId,
        settings.fatimahTarget
      );

      // Play authentic acoustic clack + tactile haptic feedback
      if (nextProgress.isCompleted && nextCount === nextProgress.totalTarget) {
        soundEngine.playMarkerClack(settings.soundEnabled, material.soundProfile);
        setTimeout(() => {
          soundEngine.playCompletionChime(settings.soundEnabled);
        }, 120);
        triggerCompletionHaptic(settings.hapticsEnabled);
        setShowCompletion(true);
      } else if (wasMarker || boundary) {
        soundEngine.playMarkerClack(settings.soundEnabled, material.soundProfile);
        triggerMarkerHaptic(settings.hapticsEnabled, settings.hapticStrength);

        if (settings.presetId === 'fatimah') {
          if (nextCount === 33) {
            flashSectionToast('33 SubhanAllah · Begin Alhamdulillah');
          } else if (nextCount === 66) {
            flashSectionToast('33 Alhamdulillah · Begin Allahu Akbar');
          }
        } else if (nextCount % 33 === 0) {
          flashSectionToast(`Round ${nextCount / 33} complete (33)`);
        }
      } else {
        soundEngine.playBeadClack(settings.soundEnabled, material.soundProfile);
        triggerBeadClackHaptic(settings.hapticsEnabled, settings.hapticStrength);
      }

      setCount(nextCount);
      saveSessionCount(nextCount).catch(() => {});

      setStats((prev) => {
        const today = getTodayDateKey();
        const base =
          prev.dateKey === today
            ? prev
            : { dateKey: today, totalBeadsToday: 0, completedFatimahToday: 0 };
        const updated: DailyStats = {
          dateKey: today,
          totalBeadsToday: base.totalBeadsToday + 1,
          completedFatimahToday:
            base.completedFatimahToday +
            (nextProgress.isCompleted && nextCount === nextProgress.totalTarget ? 1 : 0),
        };
        saveDailyStats(updated).catch(() => {});
        return updated;
      });
    },
    [
      flashSectionToast,
      material.soundProfile,
      settings.fatimahTarget,
      settings.hapticStrength,
      settings.hapticsEnabled,
      settings.presetId,
      settings.soundEnabled,
    ]
  );

  const handleUndoBead = useCallback(() => {
    if (countRef.current <= 0) return;
    const next = countRef.current - 1;
    countRef.current = next;
    setCount(next);
    setShowCompletion(false);
    saveSessionCount(next).catch(() => {});
    triggerPickupTick(settings.hapticsEnabled);
  }, [settings.hapticsEnabled]);

  const handleResetTap = useCallback(() => {
    if (count === 0) return;
    if (!confirmReset) {
      setConfirmReset(true);
      triggerPickupTick(settings.hapticsEnabled);
      if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
      resetTimerRef.current = setTimeout(() => setConfirmReset(false), 2600);
      return;
    }
    setConfirmReset(false);
    countRef.current = 0;
    setCount(0);
    setShowCompletion(false);
    saveSessionCount(0).catch(() => {});
    triggerPickupTick(settings.hapticsEnabled);
  }, [confirmReset, count, settings.hapticsEnabled]);

  const handleStartNewRound = useCallback(() => {
    setShowCompletion(false);
    countRef.current = 0;
    setCount(0);
    saveSessionCount(0).catch(() => {});
  }, []);

  const handleContinueFree = useCallback(() => {
    setShowCompletion(false);
  }, []);

  const toggleStrandModeQuick = useCallback(() => {
    handleUpdateSettings({
      strandMode: settings.strandMode === '99' ? '33' : '99',
    });
    triggerPickupTick(settings.hapticsEnabled);
  }, [handleUpdateSettings, settings.hapticsEnabled, settings.strandMode]);

  const toggleVoiceLocaleQuick = useCallback(() => {
    const nextLocale = settings.voiceLocale === 'en-US' ? 'ar-SA' : 'en-US';
    handleUpdateSettings({ voiceLocale: nextLocale });
    if (voiceListening) {
      startVoiceListening(nextLocale).catch(() => {});
    }
  }, [handleUpdateSettings, settings.voiceLocale, startVoiceListening, voiceListening]);

  return (
    <LinearGradient
      colors={[material.bgTop, material.bgMid, material.bgBottom]}
      locations={[0, 0.55, 1]}
      style={styles.root}
    >
      <StatusBar
        style={material.isDark ? 'light' : 'dark'}
        hidden={settings.focusModeEnabled && !showSplash}
        animated
      />

      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        {/* Top Minimal Header Bar */}
        <View style={styles.topBar}>
          <Pressable
            onPress={toggleStrandModeQuick}
            style={[
              styles.strandPill,
              {
                backgroundColor: material.surfaceCard,
                borderColor: material.surfaceBorder,
              },
            ]}
          >
            <View
              style={[styles.pillDot, { backgroundColor: material.accent }]}
            />
            <Text style={[styles.strandPillText, { color: material.textPrimary }]}>
              {settings.strandMode === '99' ? '99 Beads' : '33 Beads × 3'}
            </Text>
          </Pressable>

          <View style={styles.topActions}>
            <Pressable
              onPress={() => setFocusModalOpen(true)}
              hitSlop={8}
              style={[
                styles.iconBtn,
                {
                  backgroundColor: settings.focusModeEnabled
                    ? material.accentSoft
                    : material.surfaceCard,
                  borderColor: settings.focusModeEnabled
                    ? material.accent
                    : material.surfaceBorder,
                },
              ]}
              accessibilityLabel="Focus and Do Not Disturb"
            >
              <FocusMoonIcon
                size={18}
                color={
                  settings.focusModeEnabled
                    ? material.accent
                    : material.textMuted
                }
                filled={settings.focusModeEnabled}
              />
              {systemDndActive && (
                <View
                  style={[styles.dndLiveDot, { backgroundColor: material.accent }]}
                />
              )}
            </Pressable>

            <Pressable
              onPress={() =>
                handleUpdateSettings({ soundEnabled: !settings.soundEnabled })
              }
              hitSlop={8}
              style={[
                styles.iconBtn,
                {
                  backgroundColor: material.surfaceCard,
                  borderColor: material.surfaceBorder,
                },
              ]}
              accessibilityLabel="Toggle sound"
            >
              {settings.soundEnabled ? (
                <VolumeOnIcon size={19} color={material.textPrimary} />
              ) : (
                <VolumeOffIcon size={19} color={material.textMuted} />
              )}
            </Pressable>

            <Pressable
              onPress={() =>
                handleUpdateSettings({ hapticsEnabled: !settings.hapticsEnabled })
              }
              hitSlop={8}
              style={[
                styles.iconBtn,
                {
                  backgroundColor: material.surfaceCard,
                  borderColor: material.surfaceBorder,
                },
              ]}
              accessibilityLabel="Toggle vibration"
            >
              <HapticIcon
                size={19}
                color={
                  settings.hapticsEnabled
                    ? material.textPrimary
                    : material.textMuted
                }
                active={settings.hapticsEnabled}
              />
            </Pressable>

            <Pressable
              onPress={() => setSettingsOpen(true)}
              hitSlop={8}
              style={[
                styles.iconBtn,
                {
                  backgroundColor: material.surfaceCard,
                  borderColor: material.surfaceBorder,
                },
              ]}
              accessibilityLabel="Customize misbaha"
            >
              <SlidersIcon size={19} color={material.textPrimary} />
            </Pressable>
          </View>
        </View>

        {/* Dhikr Display & 3-Section Tasbih Fatimah Progress */}
        <View style={styles.dhikrHeader}>
          <Text style={[styles.arabicText, { color: material.textPrimary }]}>
            {progress.phrase.arabic}
          </Text>
          <Text style={[styles.translitText, { color: material.textSecondary }]}>
            {progress.phrase.transliteration}
          </Text>
          <Text style={[styles.translationText, { color: material.textMuted }]}>
            {progress.phrase.translation}
          </Text>

          {/* 3-Division Progress Strip (33 · 33 · 33/34) */}
          <View style={styles.sectionProgressRow}>
            {[0, 1, 2].map((idx) => {
              const target =
                settings.presetId === 'fatimah' && idx === 2
                  ? settings.fatimahTarget === 100
                    ? 34
                    : 33
                  : 33;
              const fillRatio =
                idx < progress.sectionIndex
                  ? 1
                  : idx === progress.sectionIndex
                  ? Math.min(1, progress.sectionCount / target)
                  : 0;
              const isActive = idx === progress.sectionIndex;

              return (
                <View key={idx} style={styles.sectionBarCol}>
                  <View
                    style={[
                      styles.sectionTrack,
                      { backgroundColor: material.surfaceBorder },
                    ]}
                  >
                    <View
                      style={[
                        styles.sectionFill,
                        {
                          width: `${Math.round(fillRatio * 100)}%`,
                          backgroundColor: isActive
                            ? material.accent
                            : material.beadMid,
                        },
                      ]}
                    />
                  </View>
                  {settings.presetId === 'fatimah' && (
                    <Text
                      style={[
                        styles.sectionMiniLabel,
                        {
                          color: isActive
                            ? material.accent
                            : material.textMuted,
                          fontWeight: isActive ? '700' : '500',
                        },
                      ]}
                      numberOfLines={1}
                    >
                      {FATIMAH_STAGES[idx].transliteration}
                    </Text>
                  )}
                </View>
              );
            })}
          </View>
        </View>

        {/* Main Interactive Misbaha Stage + Subtle Floating Counter & Mini Loop */}
        <View style={styles.stageContainer}>
          {/* Left-side tranquil numeric readout + full-loop miniature silhouette */}
          <View style={styles.leftTelemetry} pointerEvents="none">
            <MiniLoopIndicator
              count={count}
              strandMode={settings.strandMode}
              material={material}
            />

            <View style={styles.counterBlock}>
              <Text style={[styles.bigCount, { color: material.textPrimary }]}>
                {progress.sectionCount}
              </Text>
              <Text style={[styles.countTarget, { color: material.textMuted }]}>
                of {progress.sectionTarget}
              </Text>
            </View>

            <View
              style={[
                styles.totalBadge,
                {
                  backgroundColor: material.surfaceCard,
                  borderColor: material.surfaceBorder,
                },
              ]}
            >
              <Text style={[styles.totalText, { color: material.textSecondary }]}>
                {progress.totalTarget
                  ? `${count} / ${progress.totalTarget}`
                  : `${count} total`}
              </Text>
            </View>

            {settings.strandMode === '33' && (
              <Text style={[styles.roundLabel, { color: material.textMuted }]}>
                Loop {Math.min(3, Math.floor(count / 33) + 1)} of 3
              </Text>
            )}
          </View>

          {/* The Tactile Curved Olive-Wood Misbaha Strand */}
          <MisbahaStrand
            ref={strandRef}
            count={count}
            strandMode={settings.strandMode}
            material={material}
            tapToPull={settings.tapToPull}
            disabled={showCompletion}
            onPickupTick={handlePickupTick}
            onBeadPulled={handleBeadPulled}
            onUndoBead={handleUndoBead}
          />

          {/* Live Voice Dhikr Listening Pill */}
          <VoiceListeningPill
            visible={voiceListening}
            mode={voiceMode}
            level={voiceLevel}
            expectedPhrase={progress.phrase.transliteration}
            heardFlash={voiceHeardFlash}
            errorText={voiceError}
            locale={settings.voiceLocale}
            material={material}
            onToggleLocale={toggleVoiceLocaleQuick}
            onStop={() => {
              setVoiceError(null);
              voiceDhikrEngine.stop().catch(() => {});
            }}
          />

          {/* Subtle transition banner when crossing a 33-bead divider */}
          {sectionToast && !voiceListening && (
            <View
              pointerEvents="none"
              style={[
                styles.toastPill,
                {
                  backgroundColor: material.isDark
                    ? 'rgba(30, 26, 22, 0.94)'
                    : 'rgba(255, 251, 245, 0.95)',
                  borderColor: material.accent,
                },
              ]}
            >
              <Text style={[styles.toastText, { color: material.accent }]}>
                {sectionToast}
              </Text>
            </View>
          )}
        </View>

        {/* Bottom Subtle Utility Footer (Undo & Reset) */}
        <View style={styles.bottomBar}>
          <Pressable
            onPress={handleUndoBead}
            disabled={count === 0}
            style={[
              styles.bottomBtn,
              {
                backgroundColor: material.surfaceCard,
                borderColor: material.surfaceBorder,
                opacity: count === 0 ? 0.42 : 1,
              },
            ]}
          >
            <UndoIcon size={16} color={material.textSecondary} />
            <Text style={[styles.bottomBtnText, { color: material.textSecondary }]}>
              Undo
            </Text>
          </Pressable>

          {/* Hands-Free Voice Recitation Toggle */}
          <Pressable
            onPress={toggleVoiceMode}
            style={[
              styles.voiceBtn,
              {
                backgroundColor: voiceListening
                  ? material.accent
                  : material.surfaceCard,
                borderColor: voiceListening
                  ? material.accent
                  : material.surfaceBorder,
              },
            ]}
            accessibilityLabel="Toggle voice dhikr counting"
          >
            <MicIcon
              size={16}
              color={voiceListening ? '#FFFFFF' : material.accent}
              active={voiceListening}
            />
            <Text
              style={[
                styles.voiceBtnText,
                { color: voiceListening ? '#FFFFFF' : material.textPrimary },
              ]}
            >
              {voiceListening ? 'Listening…' : 'Speak'}
            </Text>
          </Pressable>

          <Pressable
            onPress={handleResetTap}
            disabled={count === 0}
            style={[
              styles.bottomBtn,
              {
                backgroundColor: confirmReset
                  ? material.accentSoft
                  : material.surfaceCard,
                borderColor: confirmReset
                  ? material.accent
                  : material.surfaceBorder,
                opacity: count === 0 ? 0.42 : 1,
              },
            ]}
          >
            <ResetIcon
              size={16}
              color={confirmReset ? material.accent : material.textSecondary}
            />
            <Text
              style={[
                styles.bottomBtnText,
                {
                  color: confirmReset
                    ? material.accent
                    : material.textSecondary,
                },
              ]}
            >
              {confirmReset ? 'Tap again' : 'Reset'}
            </Text>
          </Pressable>
        </View>
      </SafeAreaView>

      {/* Customization & Stats Sheet */}
      <SettingsModal
        visible={settingsOpen}
        settings={settings}
        material={material}
        stats={stats}
        onClose={() => setSettingsOpen(false)}
        onUpdateSettings={handleUpdateSettings}
      />

      {/* Focus & Automatic Do Not Disturb Sheet */}
      <FocusGuideModal
        visible={focusModalOpen}
        material={material}
        focusModeEnabled={settings.focusModeEnabled}
        capability={focusCapability}
        hasPermission={dndPermission}
        systemDndActive={systemDndActive}
        onToggleFocusMode={(enabled) =>
          handleUpdateSettings({ focusModeEnabled: enabled })
        }
        onClose={() => setFocusModalOpen(false)}
      />

      {/* Serene Completion Overlay */}
      <CompletionOverlay
        visible={showCompletion}
        presetId={settings.presetId}
        totalCount={count}
        material={material}
        onStartNewRound={handleStartNewRound}
        onContinueFree={handleContinueFree}
      />

      {/* Branded Animated Splash Screen */}
      {showSplash && (
        <BrandSplash
          material={material}
          ready={appReady}
          onFinished={() => setShowSplash(false)}
        />
      )}
    </LinearGradient>
  );
}

export default function App() {
  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <TasbihScreen />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: Platform.OS === 'android' ? 12 : 6,
    paddingBottom: 8,
  },
  strandPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    gap: 7,
  },
  pillDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  strandPillText: {
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: 0.2,
  },
  topActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  dndLiveDot: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  dhikrHeader: {
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingTop: 6,
    paddingBottom: 8,
  },
  arabicText: {
    fontSize: 34,
    fontWeight: '600',
    letterSpacing: 0.5,
    textAlign: 'center',
    lineHeight: 48,
  },
  translitText: {
    fontSize: 15,
    fontWeight: '600',
    letterSpacing: 0.4,
    marginTop: 1,
  },
  translationText: {
    fontSize: 12,
    marginTop: 2,
  },
  sectionProgressRow: {
    flexDirection: 'row',
    width: '100%',
    maxWidth: 340,
    gap: 10,
    marginTop: 14,
  },
  sectionBarCol: {
    flex: 1,
    alignItems: 'center',
  },
  sectionTrack: {
    width: '100%',
    height: 4.5,
    borderRadius: 99,
    overflow: 'hidden',
  },
  sectionFill: {
    height: '100%',
    borderRadius: 99,
  },
  sectionMiniLabel: {
    fontSize: 10,
    marginTop: 5,
    letterSpacing: 0.2,
  },
  stageContainer: {
    flex: 1,
    position: 'relative',
    width: '100%',
  },
  leftTelemetry: {
    position: 'absolute',
    left: 20,
    top: '20%',
    alignItems: 'center',
    zIndex: 10,
  },
  counterBlock: {
    alignItems: 'center',
    marginTop: 6,
  },
  bigCount: {
    fontSize: 44,
    fontWeight: '700',
    letterSpacing: -1.5,
    lineHeight: 48,
  },
  countTarget: {
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.4,
    marginTop: 1,
  },
  totalBadge: {
    marginTop: 10,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  totalText: {
    fontSize: 11,
    fontWeight: '600',
  },
  roundLabel: {
    fontSize: 11,
    fontWeight: '500',
    marginTop: 6,
  },
  toastPill: {
    position: 'absolute',
    top: 10,
    alignSelf: 'center',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    zIndex: 20,
  },
  toastText: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  bottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 4,
    paddingBottom: Platform.OS === 'android' ? 14 : 8,
  },
  bottomBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  bottomBtnText: {
    fontSize: 12,
    fontWeight: '600',
  },
  voiceBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 999,
    borderWidth: 1.1,
  },
  voiceBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
});
