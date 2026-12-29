import { Platform } from 'react-native';
import * as Haptics from 'expo-haptics';
import { HapticStrength } from '../types/tasbih';

const isNative = Platform.OS === 'ios' || Platform.OS === 'android';

/**
 * Subtle tactile resistance tick as the thumb drags a bead past the tension threshold
 */
export function triggerPickupTick(enabled: boolean): void {
  if (!enabled || !isNative) return;
  Haptics.selectionAsync().catch(() => {});
}

/**
 * Realistic wooden bead-on-bead collision impulse
 */
export function triggerBeadClackHaptic(
  enabled: boolean,
  strength: HapticStrength
): void {
  if (!enabled || !isNative) return;

  const style =
    strength === 'subtle'
      ? Haptics.ImpactFeedbackStyle.Light
      : strength === 'strong'
      ? Haptics.ImpactFeedbackStyle.Heavy
      : Haptics.ImpactFeedbackStyle.Medium;

  Haptics.impactAsync(style).catch(() => {});
}

/**
 * Distinct double-pulse haptic when crossing a 33-bead carved marker (fasilah) bead
 * so you can feel the section change even with your eyes closed.
 */
export function triggerMarkerHaptic(
  enabled: boolean,
  strength: HapticStrength
): void {
  if (!enabled || !isNative) return;

  const firstStyle =
    strength === 'subtle'
      ? Haptics.ImpactFeedbackStyle.Medium
      : Haptics.ImpactFeedbackStyle.Heavy;

  Haptics.impactAsync(firstStyle).catch(() => {});
  setTimeout(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Rigid ?? Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
  }, 55);
}

/**
 * Warm triple-beat completion cadence upon completing Tasbih Fatimah (99 or 100)
 */
export function triggerCompletionHaptic(enabled: boolean): void {
  if (!enabled || !isNative) return;
  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  setTimeout(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
  }, 140);
  setTimeout(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
  }, 260);
}
