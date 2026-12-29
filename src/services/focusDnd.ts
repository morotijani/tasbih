import { Linking, NativeModules, Platform } from 'react-native';

interface NativeFocusDndModule {
  hasPermission(): Promise<boolean>;
  openPermissionSettings(): Promise<boolean>;
  enableDnd(): Promise<boolean>;
  restoreDnd(): Promise<boolean>;
}

const nativeDnd: NativeFocusDndModule | undefined =
  Platform.OS === 'android'
    ? (NativeModules.FocusDndModule as NativeFocusDndModule | undefined)
    : undefined;

export type FocusDndCapability =
  | 'android-native'
  | 'android-expo-go'
  | 'ios-focus'
  | 'web';

export function getFocusDndCapability(): FocusDndCapability {
  if (Platform.OS === 'web') return 'web';
  if (Platform.OS === 'ios') return 'ios-focus';
  if (Platform.OS === 'android') {
    return nativeDnd ? 'android-native' : 'android-expo-go';
  }
  return 'web';
}

export async function hasSystemDndPermission(): Promise<boolean> {
  if (!nativeDnd) return false;
  try {
    return await nativeDnd.hasPermission();
  } catch {
    return false;
  }
}

export async function openSystemDndSettings(): Promise<void> {
  if (Platform.OS === 'android' && nativeDnd) {
    try {
      await nativeDnd.openPermissionSettings();
      return;
    } catch {
      // Fallback below
    }
  }

  try {
    await Linking.openSettings();
  } catch {
    // Ignore if platform doesn't support opening settings
  }
}

export async function enableSystemDnd(): Promise<boolean> {
  if (!nativeDnd) return false;
  try {
    return await nativeDnd.enableDnd();
  } catch {
    return false;
  }
}

export async function restoreSystemDnd(): Promise<void> {
  if (!nativeDnd) return;
  try {
    await nativeDnd.restoreDnd();
  } catch {
    // Ignore restore failure safely
  }
}
