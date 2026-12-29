import React from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { DHIKR_PRESETS } from '../constants/dhikr';
import { BeadMaterialTheme, MATERIAL_LIST } from '../constants/materials';
import {
  DailyStats,
  FatimahTarget,
  HapticStrength,
  MaterialId,
  PresetId,
  StrandMode,
  TasbihSettings,
} from '../types/tasbih';
import { BeadSvg } from './BeadSvg';
import { CloseIcon } from './Icons';

interface SettingsModalProps {
  visible: boolean;
  settings: TasbihSettings;
  material: BeadMaterialTheme;
  stats: DailyStats;
  onClose: () => void;
  onUpdateSettings: (patch: Partial<TasbihSettings>) => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  visible,
  settings,
  material,
  stats,
  onClose,
  onUpdateSettings,
}) => {
  const sheetBg = material.isDark ? '#1B1815' : '#FDF9F2';
  const cardBg = material.isDark ? 'rgba(255,255,255,0.05)' : 'rgba(139,90,43,0.055)';
  const selectedBg = material.accentSoft;

  const renderSegmentedOption = <T extends string | number>(
    value: T,
    current: T,
    label: string,
    sublabel: string | undefined,
    onSelect: (v: T) => void
  ) => {
    const active = value === current;
    return (
      <Pressable
        key={String(value)}
        onPress={() => onSelect(value)}
        style={[
          styles.segmentBtn,
          {
            backgroundColor: active ? selectedBg : cardBg,
            borderColor: active ? material.accent : material.surfaceBorder,
          },
        ]}
      >
        <Text
          style={[
            styles.segmentTitle,
            { color: active ? material.accent : material.textPrimary },
          ]}
        >
          {label}
        </Text>
        {sublabel ? (
          <Text style={[styles.segmentSub, { color: material.textMuted }]}>
            {sublabel}
          </Text>
        ) : null}
      </Pressable>
    );
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />

        <View
          style={[
            styles.sheet,
            {
              backgroundColor: sheetBg,
              borderColor: material.surfaceBorder,
            },
          ]}
        >
          <View style={styles.handleBarWrap}>
            <View style={[styles.handleBar, { backgroundColor: material.textMuted }]} />
          </View>

          <View style={styles.headerRow}>
            <View>
              <Text style={[styles.title, { color: material.textPrimary }]}>
                Misbaha Craft & Dhikr
              </Text>
              <Text style={[styles.subtitle, { color: material.textMuted }]}>
                Customize your strand, material, and tactile feel
              </Text>
            </View>
            <Pressable
              onPress={onClose}
              hitSlop={10}
              style={[
                styles.closeBtn,
                { backgroundColor: cardBg, borderColor: material.surfaceBorder },
              ]}
            >
              <CloseIcon size={18} color={material.textPrimary} />
            </Pressable>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.scrollContent}
          >
            {/* Today's Remembrance Summary */}
            <View
              style={[
                styles.statsCard,
                { backgroundColor: cardBg, borderColor: material.surfaceBorder },
              ]}
            >
              <View style={styles.statCol}>
                <Text style={[styles.statNumber, { color: material.accent }]}>
                  {stats.totalBeadsToday}
                </Text>
                <Text style={[styles.statLabel, { color: material.textSecondary }]}>
                  Beads Today
                </Text>
              </View>
              <View style={[styles.statDivider, { backgroundColor: material.surfaceBorder }]} />
              <View style={styles.statCol}>
                <Text style={[styles.statNumber, { color: material.accent }]}>
                  {stats.completedFatimahToday}
                </Text>
                <Text style={[styles.statLabel, { color: material.textSecondary }]}>
                  Completed Rounds
                </Text>
              </View>
            </View>

            {/* Bead Material Craftsmanship */}
            <Text style={[styles.sectionLabel, { color: material.textSecondary }]}>
              BEAD MATERIAL
            </Text>
            <View style={styles.materialGrid}>
              {MATERIAL_LIST.map((m) => {
                const active = settings.materialId === m.id;
                return (
                  <Pressable
                    key={m.id}
                    onPress={() => onUpdateSettings({ materialId: m.id as MaterialId })}
                    style={[
                      styles.materialCard,
                      {
                        backgroundColor: active ? selectedBg : cardBg,
                        borderColor: active ? material.accent : material.surfaceBorder,
                      },
                    ]}
                  >
                    <View style={styles.beadPreview}>
                      <BeadSvg
                        beadIndex={12}
                        kind="regular"
                        radius={17}
                        material={m}
                      />
                    </View>
                    <Text
                      style={[
                        styles.materialName,
                        { color: active ? material.accent : material.textPrimary },
                      ]}
                    >
                      {m.name}
                    </Text>
                    <Text
                      style={[styles.materialSound, { color: material.textMuted }]}
                    >
                      {m.soundProfile === 'wood' ? 'Warm wood clack' : 'Crisp stone click'}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {/* Bead Count / Strand Structure */}
            <Text style={[styles.sectionLabel, { color: material.textSecondary }]}>
              MISBAHA STRAND
            </Text>
            <View style={styles.rowGap}>
              {renderSegmentedOption<StrandMode>(
                '99',
                settings.strandMode,
                '99 Beads',
                '3 sections of 33 with dividers',
                (v) => onUpdateSettings({ strandMode: v })
              )}
              {renderSegmentedOption<StrandMode>(
                '33',
                settings.strandMode,
                '33 Beads',
                'Loop 3 times for Tasbih Fatimah',
                (v) => onUpdateSettings({ strandMode: v })
              )}
            </View>

            {/* Tasbih Fatimah 99 vs 100 option */}
            {settings.presetId === 'fatimah' && (
              <>
                <Text style={[styles.sectionLabel, { color: material.textSecondary }]}>
                  TASBIH FATIMAH COUNT
                </Text>
                <View style={styles.rowGap}>
                  {renderSegmentedOption<FatimahTarget>(
                    99,
                    settings.fatimahTarget,
                    '33 · 33 · 33',
                    '99 beads + Tahlil completion',
                    (v) => onUpdateSettings({ fatimahTarget: v })
                  )}
                  {renderSegmentedOption<FatimahTarget>(
                    100,
                    settings.fatimahTarget,
                    '33 · 33 · 34',
                    'Allahu Akbar 34 times (100)',
                    (v) => onUpdateSettings({ fatimahTarget: v })
                  )}
                </View>
              </>
            )}

            {/* Dhikr Preset Selection */}
            <Text style={[styles.sectionLabel, { color: material.textSecondary }]}>
              REMEMBRANCE (DHIKR)
            </Text>
            <View style={styles.presetList}>
              {DHIKR_PRESETS.map((preset) => {
                const active = settings.presetId === preset.id;
                return (
                  <Pressable
                    key={preset.id}
                    onPress={() => onUpdateSettings({ presetId: preset.id as PresetId })}
                    style={[
                      styles.presetRow,
                      {
                        backgroundColor: active ? selectedBg : cardBg,
                        borderColor: active ? material.accent : material.surfaceBorder,
                      },
                    ]}
                  >
                    <View style={styles.presetTextWrap}>
                      <Text
                        style={[
                          styles.presetTitle,
                          { color: active ? material.accent : material.textPrimary },
                        ]}
                      >
                        {preset.name}
                      </Text>
                      <Text style={[styles.presetSub, { color: material.textMuted }]}>
                        {preset.subtitle}
                      </Text>
                    </View>
                    {active && (
                      <View style={[styles.activeDot, { backgroundColor: material.accent }]} />
                    )}
                  </Pressable>
                );
              })}
            </View>

            {/* Sensory & Tactile Feedback */}
            <Text style={[styles.sectionLabel, { color: material.textSecondary }]}>
              SENSORY & TACTILE FEEL
            </Text>
            <View
              style={[
                styles.togglesCard,
                { backgroundColor: cardBg, borderColor: material.surfaceBorder },
              ]}
            >
              <View style={styles.toggleRow}>
                <View style={styles.toggleText}>
                  <Text style={[styles.toggleTitle, { color: material.textPrimary }]}>
                    Bead Clack Sound
                  </Text>
                  <Text style={[styles.toggleSub, { color: material.textMuted }]}>
                    Natural acoustic click & marker double-knock
                  </Text>
                </View>
                <Switch
                  value={settings.soundEnabled}
                  onValueChange={(v) => onUpdateSettings({ soundEnabled: v })}
                  trackColor={{ false: '#9E9388', true: material.accent }}
                  thumbColor="#FFFFFF"
                />
              </View>

              <View style={[styles.toggleDivider, { backgroundColor: material.surfaceBorder }]} />

              <View style={styles.toggleRow}>
                <View style={styles.toggleText}>
                  <Text style={[styles.toggleTitle, { color: material.textPrimary }]}>
                    Haptic Vibration
                  </Text>
                  <Text style={[styles.toggleSub, { color: material.textMuted }]}>
                    Tactile pulse on pull & distinct 33-bead divider feel
                  </Text>
                </View>
                <Switch
                  value={settings.hapticsEnabled}
                  onValueChange={(v) => onUpdateSettings({ hapticsEnabled: v })}
                  trackColor={{ false: '#9E9388', true: material.accent }}
                  thumbColor="#FFFFFF"
                />
              </View>

              {settings.hapticsEnabled && (
                <View style={styles.hapticStrengthRow}>
                  {(['subtle', 'realistic', 'strong'] as HapticStrength[]).map((level) => {
                    const active = settings.hapticStrength === level;
                    return (
                      <Pressable
                        key={level}
                        onPress={() => onUpdateSettings({ hapticStrength: level })}
                        style={[
                          styles.strengthChip,
                          {
                            backgroundColor: active ? material.accent : 'transparent',
                            borderColor: active ? material.accent : material.surfaceBorder,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.strengthChipText,
                            { color: active ? '#FFFFFF' : material.textSecondary },
                          ]}
                        >
                          {level[0].toUpperCase() + level.slice(1)}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              )}

              <View style={[styles.toggleDivider, { backgroundColor: material.surfaceBorder }]} />

              <View style={styles.toggleRow}>
                <View style={styles.toggleText}>
                  <Text style={[styles.toggleTitle, { color: material.textPrimary }]}>
                    Tap to Pull Bead
                  </Text>
                  <Text style={[styles.toggleSub, { color: material.textMuted }]}>
                    Allow quick taps in addition to sliding beads down
                  </Text>
                </View>
                <Switch
                  value={settings.tapToPull}
                  onValueChange={(v) => onUpdateSettings({ tapToPull: v })}
                  trackColor={{ false: '#9E9388', true: material.accent }}
                  thumbColor="#FFFFFF"
                />
              </View>

              <View style={[styles.toggleDivider, { backgroundColor: material.surfaceBorder }]} />

              <View style={styles.toggleRow}>
                <View style={styles.toggleText}>
                  <Text style={[styles.toggleTitle, { color: material.textPrimary }]}>
                    Auto Focus & Do Not Disturb
                  </Text>
                  <Text style={[styles.toggleSub, { color: material.textMuted }]}>
                    Silence notifications while open & restore when you leave
                  </Text>
                </View>
                <Switch
                  value={settings.focusModeEnabled}
                  onValueChange={(v) => onUpdateSettings({ focusModeEnabled: v })}
                  trackColor={{ false: '#9E9388', true: material.accent }}
                  thumbColor="#FFFFFF"
                />
              </View>

              <View style={[styles.toggleDivider, { backgroundColor: material.surfaceBorder }]} />

              <View style={styles.toggleRow}>
                <View style={styles.toggleText}>
                  <Text style={[styles.toggleTitle, { color: material.textPrimary }]}>
                    Voice Dhikr Language
                  </Text>
                  <Text style={[styles.toggleSub, { color: material.textMuted }]}>
                    Recognition language when speaking phrases hands-free
                  </Text>
                </View>
              </View>
              <View style={styles.hapticStrengthRow}>
                {(
                  [
                    { id: 'en-US', label: 'English · Translit' },
                    { id: 'ar-SA', label: 'العربية · Arabic' },
                  ] as const
                ).map((opt) => {
                  const active = settings.voiceLocale === opt.id;
                  return (
                    <Pressable
                      key={opt.id}
                      onPress={() => onUpdateSettings({ voiceLocale: opt.id })}
                      style={[
                        styles.strengthChip,
                        {
                          backgroundColor: active ? material.accent : 'transparent',
                          borderColor: active ? material.accent : material.surfaceBorder,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.strengthChipText,
                          { color: active ? '#FFFFFF' : material.textSecondary },
                        ]}
                      >
                        {opt.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <View style={[styles.toggleDivider, { backgroundColor: material.surfaceBorder }]} />

              <View style={styles.toggleRow}>
                <View style={styles.toggleText}>
                  <Text style={[styles.toggleTitle, { color: material.textPrimary }]}>
                    Match Any Dhikr Phrase
                  </Text>
                  <Text style={[styles.toggleSub, { color: material.textMuted }]}>
                    Off: matches current Tasbih Fatimah stage automatically
                  </Text>
                </View>
                <Switch
                  value={settings.voiceMatchAny}
                  onValueChange={(v) => onUpdateSettings({ voiceMatchAny: v })}
                  trackColor={{ false: '#9E9388', true: material.accent }}
                  thumbColor="#FFFFFF"
                />
              </View>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(18, 12, 6, 0.48)',
    justifyContent: 'flex-end',
  },
  sheet: {
    maxHeight: '88%',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderTopWidth: 1,
    paddingHorizontal: 20,
    paddingBottom: 28,
  },
  handleBarWrap: {
    alignItems: 'center',
    paddingTop: 10,
    paddingBottom: 6,
  },
  handleBar: {
    width: 40,
    height: 4,
    borderRadius: 99,
    opacity: 0.35,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  subtitle: {
    fontSize: 13,
    marginTop: 2,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    paddingTop: 6,
    paddingBottom: 18,
  },
  statsCard: {
    flexDirection: 'row',
    borderRadius: 18,
    borderWidth: 1,
    paddingVertical: 14,
    marginBottom: 18,
  },
  statCol: {
    flex: 1,
    alignItems: 'center',
  },
  statNumber: {
    fontSize: 22,
    fontWeight: '700',
  },
  statLabel: {
    fontSize: 12,
    marginTop: 2,
    fontWeight: '500',
  },
  statDivider: {
    width: 1,
    marginVertical: 4,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.1,
    marginBottom: 9,
    marginTop: 6,
  },
  materialGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 14,
  },
  materialCard: {
    width: '48.2%',
    borderRadius: 16,
    borderWidth: 1.2,
    paddingVertical: 12,
    paddingHorizontal: 10,
    alignItems: 'center',
  },
  beadPreview: {
    marginBottom: 4,
  },
  materialName: {
    fontSize: 14,
    fontWeight: '700',
  },
  materialSound: {
    fontSize: 11,
    marginTop: 2,
  },
  rowGap: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 14,
  },
  segmentBtn: {
    flex: 1,
    borderRadius: 14,
    borderWidth: 1.2,
    paddingVertical: 12,
    paddingHorizontal: 12,
  },
  segmentTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  segmentSub: {
    fontSize: 11,
    marginTop: 3,
    lineHeight: 15,
  },
  presetList: {
    gap: 8,
    marginBottom: 14,
  },
  presetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 14,
    borderWidth: 1.2,
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  presetTextWrap: {
    flex: 1,
    paddingRight: 10,
  },
  presetTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  presetSub: {
    fontSize: 12,
    marginTop: 2,
  },
  activeDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
  },
  togglesCard: {
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 11,
  },
  toggleText: {
    flex: 1,
    paddingRight: 12,
  },
  toggleTitle: {
    fontSize: 14,
    fontWeight: '600',
  },
  toggleSub: {
    fontSize: 12,
    marginTop: 2,
  },
  toggleDivider: {
    height: 1,
  },
  hapticStrengthRow: {
    flexDirection: 'row',
    gap: 8,
    paddingBottom: 12,
  },
  strengthChip: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
  },
  strengthChipText: {
    fontSize: 12,
    fontWeight: '600',
  },
});
