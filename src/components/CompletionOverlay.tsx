import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { COMPLETION_TAHLIL } from '../constants/dhikr';
import { BeadMaterialTheme } from '../constants/materials';
import { PresetId } from '../types/tasbih';

interface CompletionOverlayProps {
  visible: boolean;
  presetId: PresetId;
  totalCount: number;
  material: BeadMaterialTheme;
  onStartNewRound: () => void;
  onContinueFree: () => void;
}

export const CompletionOverlay: React.FC<CompletionOverlayProps> = ({
  visible,
  presetId,
  totalCount,
  material,
  onStartNewRound,
  onContinueFree,
}) => {
  if (!visible) return null;

  const isFatimah = presetId === 'fatimah';

  return (
    <View style={styles.overlay}>
      <View
        style={[
          styles.card,
          {
            backgroundColor: material.isDark
              ? 'rgba(26, 23, 19, 0.96)'
              : 'rgba(253, 249, 242, 0.97)',
            borderColor: material.accent,
          },
        ]}
      >
        <View style={[styles.badge, { backgroundColor: material.accentSoft }]}>
          <Text style={[styles.badgeText, { color: material.accent }]}>
            {isFatimah ? `TASBIH FATIMAH COMPLETE · ${totalCount}` : `DHIKR COMPLETE · ${totalCount}`}
          </Text>
        </View>

        <Text style={[styles.heading, { color: material.textPrimary }]}>
          May Allah accept your remembrance
        </Text>

        {isFatimah && (
          <View
            style={[
              styles.tahlilBox,
              {
                backgroundColor: material.isDark
                  ? 'rgba(255,255,255,0.04)'
                  : 'rgba(139,90,43,0.06)',
                borderColor: material.surfaceBorder,
              },
            ]}
          >
            <Text style={[styles.tahlilLabel, { color: material.accent }]}>
              CLOSING SUPPLICATION (TO COMPLETE 100)
            </Text>
            <Text style={[styles.tahlilArabic, { color: material.textPrimary }]}>
              {COMPLETION_TAHLIL.arabic}
            </Text>
            <Text style={[styles.tahlilTranslit, { color: material.textSecondary }]}>
              {COMPLETION_TAHLIL.transliteration}
            </Text>
          </View>
        )}

        <Pressable
          onPress={onStartNewRound}
          style={[styles.primaryBtn, { backgroundColor: material.accent }]}
        >
          <Text style={styles.primaryBtnText}>Start New Round</Text>
        </Pressable>

        <Pressable onPress={onContinueFree} style={styles.secondaryBtn}>
          <Text style={[styles.secondaryBtnText, { color: material.textSecondary }]}>
            Keep Counting
          </Text>
        </Pressable>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(18, 11, 5, 0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    zIndex: 50,
  },
  card: {
    width: '100%',
    maxWidth: 380,
    borderRadius: 26,
    borderWidth: 1.2,
    padding: 24,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 22,
    shadowOffset: { width: 0, height: 12 },
    elevation: 10,
  },
  badge: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    marginBottom: 12,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.9,
  },
  heading: {
    fontSize: 19,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: 14,
  },
  tahlilBox: {
    width: '100%',
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    marginBottom: 18,
  },
  tahlilLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.8,
    textAlign: 'center',
    marginBottom: 8,
  },
  tahlilArabic: {
    fontSize: 19,
    lineHeight: 33,
    textAlign: 'center',
    fontWeight: '600',
    marginBottom: 8,
  },
  tahlilTranslit: {
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'center',
    fontStyle: 'italic',
  },
  primaryBtn: {
    width: '100%',
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: 'center',
    marginBottom: 8,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  secondaryBtn: {
    paddingVertical: 8,
    paddingHorizontal: 16,
  },
  secondaryBtnText: {
    fontSize: 13,
    fontWeight: '600',
  },
});
