import React, { useCallback, useEffect, useRef } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';
import { BeadMaterialTheme } from '../constants/materials';

const SPLASH_LOGO = require('../../assets/splash-logo.png');

interface BrandSplashProps {
  material: BeadMaterialTheme;
  ready: boolean;
  onFinished: () => void;
}

/**
 * Serene, tactile branded splash screen displaying the olive-wood Misbaha logo
 * over a fine golden sacred-geometry halo, smoothly handing off from the native
 * Expo splash screen into the interactive strand. Tap anywhere to skip.
 */
export const BrandSplash: React.FC<BrandSplashProps> = ({
  material,
  ready,
  onFinished,
}) => {
  const containerOpacity = useSharedValue(1);
  const containerScale = useSharedValue(1);
  const logoOpacity = useSharedValue(0);
  const logoScale = useSharedValue(0.88);
  const logoSway = useSharedValue(-2.5);
  const ringScale = useSharedValue(0.82);
  const ringOpacity = useSharedValue(0);
  const titleOpacity = useSharedValue(0);
  const titleTranslateY = useSharedValue(14);

  const dismissedRef = useRef(false);
  const autoTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const finishTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const dismiss = useCallback(() => {
    if (dismissedRef.current) return;
    dismissedRef.current = true;
    if (autoTimerRef.current) clearTimeout(autoTimerRef.current);

    containerOpacity.value = withTiming(0, {
      duration: 420,
      easing: Easing.out(Easing.cubic),
    });
    containerScale.value = withTiming(1.04, {
      duration: 420,
      easing: Easing.out(Easing.cubic),
    });

    finishTimerRef.current = setTimeout(() => {
      onFinished();
    }, 430);
  }, [containerOpacity, containerScale, onFinished]);

  useEffect(() => {
    // Graceful entrance: olive-wood logo settles with subtle pendulum swing
    logoOpacity.value = withTiming(1, {
      duration: 520,
      easing: Easing.out(Easing.quad),
    });
    logoScale.value = withSpring(1, {
      damping: 15,
      stiffness: 110,
      mass: 0.9,
    });
    logoSway.value = withSequence(
      withTiming(2.2, { duration: 680, easing: Easing.inOut(Easing.sin) }),
      withSpring(0, { damping: 6, stiffness: 36, mass: 1.2 })
    );

    ringOpacity.value = withDelay(
      140,
      withTiming(1, { duration: 700, easing: Easing.out(Easing.quad) })
    );
    ringScale.value = withDelay(
      120,
      withSpring(1, { damping: 16, stiffness: 80 })
    );

    titleOpacity.value = withDelay(
      260,
      withTiming(1, { duration: 540, easing: Easing.out(Easing.quad) })
    );
    titleTranslateY.value = withDelay(
      260,
      withTiming(0, { duration: 540, easing: Easing.out(Easing.cubic) })
    );

    return () => {
      if (autoTimerRef.current) clearTimeout(autoTimerRef.current);
      if (finishTimerRef.current) clearTimeout(finishTimerRef.current);
    };
  }, [
    logoOpacity,
    logoScale,
    logoSway,
    ringOpacity,
    ringScale,
    titleOpacity,
    titleTranslateY,
  ]);

  useEffect(() => {
    if (!ready) return;
    autoTimerRef.current = setTimeout(() => {
      dismiss();
    }, 1750);
    return () => {
      if (autoTimerRef.current) clearTimeout(autoTimerRef.current);
    };
  }, [ready, dismiss]);

  const containerStyle = useAnimatedStyle(() => ({
    opacity: containerOpacity.value,
    transform: [{ scale: containerScale.value }],
  }));

  const logoAnimStyle = useAnimatedStyle(() => ({
    opacity: logoOpacity.value,
    transform: [
      { scale: logoScale.value },
      { rotate: `${logoSway.value}deg` },
    ],
  }));

  const ringAnimStyle = useAnimatedStyle(() => ({
    opacity: ringOpacity.value,
    transform: [{ scale: ringScale.value }],
  }));

  const titleAnimStyle = useAnimatedStyle(() => ({
    opacity: titleOpacity.value,
    transform: [{ translateY: titleTranslateY.value }],
  }));

  const bgColors: [string, string, string] = material.isDark
    ? ['#1E140D', '#160E08', '#110905']
    : ['#FCF9F4', '#F9F4EE', '#EFE5D6'];

  const ringStroke = material.isDark ? '#D9AE5B' : '#B98344';

  return (
    <Animated.View style={[styles.overlay, containerStyle]} pointerEvents="auto">
      <Pressable style={styles.pressFill} onPress={dismiss}>
        <LinearGradient
          colors={bgColors}
          locations={[0, 0.55, 1]}
          style={styles.gradient}
        >
          <View style={styles.centerBlock}>
            {/* Subtle hairline antique-gold halo rings echoing the app icon */}
            <Animated.View style={[styles.ringLayer, ringAnimStyle]} pointerEvents="none">
              <Svg width={296} height={296} viewBox="0 0 296 296">
                <Circle
                  cx="148"
                  cy="148"
                  r="134"
                  stroke={ringStroke}
                  strokeWidth={1}
                  strokeOpacity={material.isDark ? 0.34 : 0.24}
                  fill="none"
                />
                <Circle
                  cx="148"
                  cy="148"
                  r="122"
                  stroke={ringStroke}
                  strokeWidth={0.75}
                  strokeDasharray="3,6"
                  strokeOpacity={material.isDark ? 0.24 : 0.18}
                  fill="none"
                />
              </Svg>
            </Animated.View>

            {/* Olive Wood Misbaha Logo Emblem */}
            <Animated.View style={[styles.logoWrap, logoAnimStyle]}>
              <Image
                source={SPLASH_LOGO}
                style={styles.logoImage}
                resizeMode="contain"
              />
            </Animated.View>
          </View>

          {/* Arabic & Editorial Brand Wordmark */}
          <Animated.View style={[styles.wordmarkWrap, titleAnimStyle]}>
            <Text style={[styles.arabicWordmark, { color: material.textPrimary }]}>
              مِسْبَحَة
            </Text>
            <Text style={[styles.englishWordmark, { color: material.accent }]}>
              MISBAHA
            </Text>
            <View style={[styles.rule, { backgroundColor: ringStroke }]} />
            <Text style={[styles.tagline, { color: material.textMuted }]}>
              33 · 99 · TASBIH FATIMAH
            </Text>
          </Animated.View>
        </LinearGradient>
      </Pressable>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 100,
  },
  pressFill: {
    flex: 1,
  },
  gradient: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  centerBlock: {
    width: 296,
    height: 296,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringLayer: {
    position: 'absolute',
    width: 296,
    height: 296,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoWrap: {
    width: 256,
    height: 256,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoImage: {
    width: 256,
    height: 256,
  },
  wordmarkWrap: {
    alignItems: 'center',
    marginTop: 14,
  },
  arabicWordmark: {
    fontSize: 34,
    fontWeight: '600',
    letterSpacing: 1,
    lineHeight: 46,
  },
  englishWordmark: {
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: 6.5,
    marginTop: 4,
    marginLeft: 6,
  },
  rule: {
    width: 34,
    height: 1,
    opacity: 0.45,
    marginVertical: 12,
  },
  tagline: {
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 2.4,
  },
});
