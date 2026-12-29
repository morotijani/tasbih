const fs = require('node:fs');
const path = require('node:path');
const {
  withAndroidManifest,
  withDangerousMod,
  withMainApplication,
} = require('@expo/config-plugins');

const DND_PERMISSION = 'android.permission.ACCESS_NOTIFICATION_POLICY';

function createFocusDndModuleKotlin(packageName) {
  return `package ${packageName}.focusdnd

import android.app.NotificationManager
import android.content.Context
import android.content.Intent
import android.os.Build
import android.provider.Settings
import com.facebook.react.bridge.LifecycleEventListener
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod

class FocusDndModule(private val reactContext: ReactApplicationContext) :
  ReactContextBaseJavaModule(reactContext), LifecycleEventListener {

  init {
    reactContext.addLifecycleEventListener(this)
  }

  override fun getName(): String = "FocusDndModule"

  private fun getNotificationManager(): NotificationManager? {
    return reactContext.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager
  }

  @ReactMethod
  fun hasPermission(promise: Promise) {
    try {
      if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M) {
        promise.resolve(true)
        return
      }
      val nm = getNotificationManager()
      promise.resolve(nm?.isNotificationPolicyAccessGranted == true)
    } catch (e: Exception) {
      promise.resolve(false)
    }
  }

  @ReactMethod
  fun openPermissionSettings(promise: Promise) {
    try {
      val intent = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
        Intent(Settings.ACTION_NOTIFICATION_POLICY_ACCESS_SETTINGS)
      } else {
        Intent(Settings.ACTION_SETTINGS)
      }
      intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      reactContext.startActivity(intent)
      promise.resolve(true)
    } catch (e: Exception) {
      promise.resolve(false)
    }
  }

  @ReactMethod
  fun enableDnd(promise: Promise) {
    try {
      if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M) {
        promise.resolve(false)
        return
      }
      val nm = getNotificationManager()
      if (nm == null || !nm.isNotificationPolicyAccessGranted) {
        promise.resolve(false)
        return
      }
      synchronized(LOCK) {
        if (!didEnableDnd) {
          previousFilter = nm.currentInterruptionFilter
        }
        // Alarms-only silences calls, notifications & banners while allowing prayer/wake alarms
        if (nm.currentInterruptionFilter != NotificationManager.INTERRUPTION_FILTER_ALARMS &&
            nm.currentInterruptionFilter != NotificationManager.INTERRUPTION_FILTER_NONE) {
          nm.setInterruptionFilter(NotificationManager.INTERRUPTION_FILTER_ALARMS)
          didEnableDnd = true
        } else if (didEnableDnd) {
          nm.setInterruptionFilter(NotificationManager.INTERRUPTION_FILTER_ALARMS)
        }
      }
      promise.resolve(true)
    } catch (e: Exception) {
      promise.resolve(false)
    }
  }

  @ReactMethod
  fun restoreDnd(promise: Promise) {
    try {
      restoreIfNeeded(reactContext)
      promise.resolve(true)
    } catch (e: Exception) {
      promise.resolve(false)
    }
  }

  override fun onHostResume() {
    // Re-enabling is driven cleanly by JS Focus Mode setting state
  }

  override fun onHostPause() {
    // Safety guarantee: immediately restore user's phone DND when leaving the app
    restoreIfNeeded(reactContext)
  }

  override fun onHostDestroy() {
    restoreIfNeeded(reactContext)
  }

  companion object {
    private val LOCK = Any()
    private var previousFilter: Int = NotificationManager.INTERRUPTION_FILTER_ALL
    private var didEnableDnd: Boolean = false

    fun restoreIfNeeded(context: Context) {
      if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M) return
      synchronized(LOCK) {
        if (!didEnableDnd) return
        val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager
          ?: return
        if (nm.isNotificationPolicyAccessGranted) {
          try {
            nm.setInterruptionFilter(previousFilter)
          } catch (_: Exception) {
          }
        }
        didEnableDnd = false
      }
    }
  }
}
`;
}

function createFocusDndPackageKotlin(packageName) {
  return `package ${packageName}.focusdnd

import com.facebook.react.ReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.uimanager.ViewManager

class FocusDndPackage : ReactPackage {
  override fun createNativeModules(reactContext: ReactApplicationContext): List<NativeModule> {
    return listOf(FocusDndModule(reactContext))
  }

  override fun createViewManagers(reactContext: ReactApplicationContext): List<ViewManager<*, *>> {
    return emptyList()
  }
}
`;
}

/**
 * Expo Config Plugin that adds native Android Do Not Disturb (DND) control:
 * - Declares ACCESS_NOTIFICATION_POLICY in AndroidManifest.xml
 * - Generates FocusDndModule.kt & FocusDndPackage.kt with automatic onHostPause/onHostDestroy restore
 * - Registers FocusDndPackage in MainApplication.kt
 */
function withFocusDnd(config) {
  // 1. Add ACCESS_NOTIFICATION_POLICY permission
  config = withAndroidManifest(config, (mod) => {
    const manifest = mod.modResults.manifest;
    if (!manifest['uses-permission']) {
      manifest['uses-permission'] = [];
    }
    const exists = manifest['uses-permission'].some(
      (p) => p.$ && p.$['android:name'] === DND_PERMISSION
    );
    if (!exists) {
      manifest['uses-permission'].push({
        $: { 'android:name': DND_PERMISSION },
      });
    }
    return mod;
  });

  // 2. Write Kotlin native module files during prebuild
  config = withDangerousMod(config, [
    'android',
    async (mod) => {
      const packageName =
        (mod.android && mod.android.package) || 'com.tasbih.misbaha';
      const packagePath = packageName.replace(/\./g, path.sep);
      const targetDir = path.join(
        mod.modRequest.platformProjectRoot,
        'app',
        'src',
        'main',
        'java',
        packagePath,
        'focusdnd'
      );

      fs.mkdirSync(targetDir, { recursive: true });
      fs.writeFileSync(
        path.join(targetDir, 'FocusDndModule.kt'),
        createFocusDndModuleKotlin(packageName),
        'utf8'
      );
      fs.writeFileSync(
        path.join(targetDir, 'FocusDndPackage.kt'),
        createFocusDndPackageKotlin(packageName),
        'utf8'
      );

      return mod;
    },
  ]);

  // 3. Register FocusDndPackage inside MainApplication.kt
  config = withMainApplication(config, (mod) => {
    const packageName =
      (mod.android && mod.android.package) || 'com.tasbih.misbaha';
    let contents = mod.modResults.contents;

    const importLine = `import ${packageName}.focusdnd.FocusDndPackage`;
    if (!contents.includes(importLine)) {
      contents = contents.replace(
        /package [^\n]+\n/,
        (match) => `${match}${importLine}\n`
      );
    }

    if (!contents.includes('FocusDndPackage()')) {
      // Kotlin Expo MainApplication pattern: PackageList(this).packages.apply { ... }
      if (contents.includes('PackageList(this).packages.apply {')) {
        contents = contents.replace(
          'PackageList(this).packages.apply {',
          'PackageList(this).packages.apply {\n              add(FocusDndPackage())'
        );
      } else if (contents.includes('PackageList(this).packages')) {
        contents = contents.replace(
          'PackageList(this).packages',
          'PackageList(this).packages.apply { add(FocusDndPackage()) }'
        );
      }
    }

    mod.modResults.contents = contents;
    return mod;
  });

  return config;
}

module.exports = withFocusDnd;
