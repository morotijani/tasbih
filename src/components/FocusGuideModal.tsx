import React from 'react';
import { Modal, Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { BeadMaterialTheme } from '../constants/materials';
import {
  FocusDndCapability,
  openSystemDndSettings,
} from '../services/focusDnd';
import { CloseIcon, FocusMoonIcon } from './Icons';

interface FocusGuideModalProps {
  visible: boolean;
  material: BeadMaterialTheme;
  focusModeEnabled: boolean;
  capability: FocusDndCapability;
  hasPermission: boolean;
  systemDndActive: boolean;
  onToggleFocusMode: (enabled: boolean) => void;
  onClose: () => void;
}

export const FocusGuideModal: React.FC<FocusGuideModalProps> = ({
  visible,
  material,
  focusModeEnabled,
  capability,
  hasPermission,
  systemDndActive,
  onToggleFocusMode,
  onClose,
}) => {
  const sheetBg = material.isDark ? '#1B1815' : '#FDF9F2';
  const cardBg = material.isDark
    ? 'rgba(255,255,255,0.05)'
    : 'rgba(139,90,43,0.06)';

  const statusText = !focusModeEnabled
    ? 'Off'
    : systemDndActive
    ? 'Phone DND Active · Restores on exit'
    : 'Sanctuary Active · Status bar hidden & screen awake';

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />

        <View
          style={[
            styles.card,
            {
              backgroundColor: sheetBg,
              borderColor: material.surfaceBorder,
            },
          ]}
        >
          <View style={styles.headerRow}>
            <View style={styles.titleWrap}>
              <View
                style={[
                  styles.iconCircle,
                  { backgroundColor: material.accentSoft },
                ]}
              >
                <FocusMoonIcon size={20} color={material.accent} filled />
              </View>
              <View style={styles.titleTextCol}>
                <Text style={[styles.title, { color: material.textPrimary }]}>
                  Focus & Do Not Disturb
                </Text>
                <Text style={[styles.statusLine, { color: material.accent }]}>
                  {statusText}
                </Text>
              </View>
            </View>
            <Pressable
              onPress={onClose}
              hitSlop={10}
              style={[
                styles.closeBtn,
                { backgroundColor: cardBg, borderColor: material.surfaceBorder },
              ]}
            >
              <CloseIcon size={17} color={material.textPrimary} />
            </Pressable>
          </View>

          {/* Master Focus Sanctuary Toggle */}
          <View
            style={[
              styles.toggleBox,
              { backgroundColor: cardBg, borderColor: material.surfaceBorder },
            ]}
          >
            <View style={styles.toggleText}>
              <Text style={[styles.toggleTitle, { color: material.textPrimary }]}>
                Auto Focus Mode
              </Text>
              <Text style={[styles.toggleSub, { color: material.textMuted }]}>
                Silences distractions while Misbaha is open, keeps screen awake,
                and restores your phone automatically when you leave.
              </Text>
            </View>
            <Switch
              value={focusModeEnabled}
              onValueChange={onToggleFocusMode}
              trackColor={{ false: '#9E9388', true: material.accent }}
              thumbColor="#FFFFFF"
            />
          </View>

          {/* Platform-specific System DND Setup */}
          {capability === 'android-native' && (
            <View
              style={[
                styles.infoBox,
                { backgroundColor: cardBg, borderColor: material.surfaceBorder },
              ]}
            >
              <Text style={[styles.infoHeading, { color: material.textPrimary }]}>
                {hasPermission
                  ? 'Automatic Android DND Ready'
                  : 'One-Time Android DND Permission'}
              </Text>
              <Text style={[styles.infoBody, { color: material.textSecondary }]}>
                {hasPermission
                  ? 'Misbaha automatically turns on Do Not Disturb (Alarms Only) whenever you open the app, and restores your exact previous sound mode the moment you switch away or close it.'
                  : 'Grant "Do Not Disturb Access" to Misbaha once so it can automatically silence calls and notifications while you recite, and restore them as soon as you leave.'}
              </Text>
              {!hasPermission && (
                <Pressable
                  onPress={() => openSystemDndSettings()}
                  style={[styles.actionBtn, { backgroundColor: material.accent }]}
                >
                  <Text style={styles.actionBtnText}>
                    Grant Do Not Disturb Access
                  </Text>
                </Pressable>
              )}
            </View>
          )}

          {capability === 'android-expo-go' && (
            <View
              style={[
                styles.infoBox,
                { backgroundColor: cardBg, borderColor: material.surfaceBorder },
              ]}
            >
              <Text style={[styles.infoHeading, { color: material.textPrimary }]}>
                Running inside Expo Go
              </Text>
              <Text style={[styles.infoBody, { color: material.textSecondary }]}>
                In-app Sanctuary Mode (hidden notification bar & screen awake) is
                active right now. Automatic system-wide Android Do Not Disturb is
                built into the app via its native config plugin and activates
                automatically when built with{' '}
                <Text style={{ fontWeight: '700' }}>npx expo run:android</Text>{' '}
                or EAS Build.
              </Text>
            </View>
          )}

          {capability === 'ios-focus' && (
            <View
              style={[
                styles.infoBox,
                { backgroundColor: cardBg, borderColor: material.surfaceBorder },
              ]}
            >
              <Text style={[styles.infoHeading, { color: material.textPrimary }]}>
                Automatic iPhone Do Not Disturb (15-sec Setup)
              </Text>
              <Text style={[styles.infoBody, { color: material.textSecondary }]}>
                Apple restricts apps from toggling system DND directly, but iOS
                has a built-in trigger that turns DND ON whenever Misbaha opens
                and OFF the instant you leave:
              </Text>
              <View style={styles.stepsList}>
                <Text style={[styles.stepItem, { color: material.textPrimary }]}>
                  1. Open iPhone Settings → Focus → Do Not Disturb
                </Text>
                <Text style={[styles.stepItem, { color: material.textPrimary }]}>
                  2. Tap Add Schedule → App → choose Misbaha
                </Text>
                <Text style={[styles.stepItem, { color: material.textPrimary }]}>
                  3. Done — iOS now silences notifications automatically until
                  you leave Misbaha.
                </Text>
              </View>
              <Pressable
                onPress={() => openSystemDndSettings()}
                style={[styles.actionBtn, { backgroundColor: material.accent }]}
              >
                <Text style={styles.actionBtnText}>Open iPhone Settings</Text>
              </Pressable>
            </View>
          )}

          {capability === 'web' && (
            <View
              style={[
                styles.infoBox,
                { backgroundColor: cardBg, borderColor: material.surfaceBorder },
              ]}
            >
              <Text style={[styles.infoHeading, { color: material.textPrimary }]}>
                Distraction-Free Sanctuary
              </Text>
              <Text style={[styles.infoBody, { color: material.textSecondary }]}>
                On mobile devices, Focus Mode hides the system status bar, keeps
                your screen awake during remembrance, and automatically engages
                system Do Not Disturb until you leave the app.
              </Text>
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(18, 12, 6, 0.5)',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  card: {
    width: '100%',
    maxWidth: 400,
    alignSelf: 'center',
    borderRadius: 24,
    borderWidth: 1,
    padding: 20,
    gap: 14,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  titleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 12,
  },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleTextCol: {
    flex: 1,
  },
  title: {
    fontSize: 17,
    fontWeight: '700',
  },
  statusLine: {
    fontSize: 11.5,
    fontWeight: '600',
    marginTop: 2,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toggleBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    gap: 12,
  },
  toggleText: {
    flex: 1,
  },
  toggleTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  toggleSub: {
    fontSize: 12,
    lineHeight: 17,
    marginTop: 3,
  },
  infoBox: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    gap: 8,
  },
  infoHeading: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  infoBody: {
    fontSize: 12.5,
    lineHeight: 18,
  },
  stepsList: {
    gap: 5,
    marginTop: 2,
  },
  stepItem: {
    fontSize: 12.5,
    lineHeight: 18,
    fontWeight: '500',
  },
  actionBtn: {
    marginTop: 6,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  actionBtnText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '700',
  },
});
