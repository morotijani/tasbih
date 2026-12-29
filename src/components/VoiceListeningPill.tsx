import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { BeadMaterialTheme } from '../constants/materials';
import { VoiceEngineMode } from '../services/voiceDhikrEngine';
import { VoiceLocale } from '../types/tasbih';

interface VoiceListeningPillProps {
  visible: boolean;
  mode: VoiceEngineMode;
  level: number;
  expectedPhrase: string;
  heardFlash: string | null;
  errorText: string | null;
  locale: VoiceLocale;
  material: BeadMaterialTheme;
  onToggleLocale: () => void;
  onStop: () => void;
}

/**
 * Floating live voice status pill shown above the Misbaha strand while
 * hands-free voice counting is active. Reacts in real time to vocal volume
 * and flashes whenever a spoken dhikr triggers a bead pull.
 */
export const VoiceListeningPill: React.FC<VoiceListeningPillProps> = ({
  visible,
  mode,
  level,
  expectedPhrase,
  heardFlash,
  errorText,
  locale,
  material,
  onToggleLocale,
  onStop,
}) => {
  if (!visible && !errorText) return null;

  const isPhraseMode = mode === 'speech-native' || mode === 'speech-web';
  const clamped = Math.max(0.08, Math.min(1, level));

  const barHeights = [
    5 + clamped * 9,
    7 + clamped * 13,
    5 + clamped * 8,
  ];

  const statusText = errorText
    ? errorText
    : heardFlash
    ? `✓ ${heardFlash}`
    : isPhraseMode
    ? `Say “${expectedPhrase}”`
    : `Speak “${expectedPhrase}” to pull`;

  return (
    <View
      style={[
        styles.pill,
        {
          backgroundColor: material.isDark
            ? 'rgba(30, 26, 22, 0.94)'
            : 'rgba(255, 251, 245, 0.96)',
          borderColor: errorText ? '#C44536' : material.accent,
        },
      ]}
    >
      {/* Live 3-bar reactive voice waveform */}
      {!errorText && (
        <View style={styles.waveRow}>
          {barHeights.map((h, i) => (
            <View
              key={i}
              style={[
                styles.waveBar,
                {
                  height: h,
                  backgroundColor: material.accent,
                },
              ]}
            />
          ))}
        </View>
      )}

      <View style={styles.textCol}>
        <Text
          style={[
            styles.mainText,
            { color: errorText ? '#C44536' : material.textPrimary },
          ]}
          numberOfLines={1}
        >
          {statusText}
        </Text>
        {!errorText && !isPhraseMode && (
          <Text style={[styles.subHint, { color: material.textMuted }]} numberOfLines={1}>
            Voice Cadence · Pause gently between recitations
          </Text>
        )}
      </View>

      {/* Quick EN / AR switcher in full speech-recognition mode */}
      {!errorText && isPhraseMode && (
        <Pressable
          onPress={onToggleLocale}
          hitSlop={6}
          style={[
            styles.langChip,
            {
              backgroundColor: material.accentSoft,
              borderColor: material.surfaceBorder,
            },
          ]}
        >
          <Text style={[styles.langChipText, { color: material.accent }]}>
            {locale === 'ar-SA' ? 'عربي' : 'EN'}
          </Text>
        </Pressable>
      )}

      <Pressable
        onPress={onStop}
        hitSlop={6}
        style={[styles.stopChip, { backgroundColor: material.accentSoft }]}
      >
        <Text style={[styles.stopText, { color: material.accent }]}>
          {errorText ? 'OK' : 'Stop'}
        </Text>
      </Pressable>
    </View>
  );
};

const styles = StyleSheet.create({
  pill: {
    position: 'absolute',
    top: 8,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    maxWidth: '92%',
    paddingLeft: 12,
    paddingRight: 8,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1.1,
    gap: 9,
    zIndex: 25,
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  waveRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2.5,
    height: 20,
    width: 15,
    justifyContent: 'center',
  },
  waveBar: {
    width: 3,
    borderRadius: 2,
  },
  textCol: {
    flexShrink: 1,
  },
  mainText: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.15,
  },
  subHint: {
    fontSize: 10,
    marginTop: 1,
  },
  langChip: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    borderWidth: 1,
  },
  langChipText: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  stopChip: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  stopText: {
    fontSize: 11,
    fontWeight: '700',
  },
});
