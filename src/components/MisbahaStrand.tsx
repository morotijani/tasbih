import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import { LayoutChangeEvent, StyleSheet, Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { BeadMaterialTheme } from '../constants/materials';
import { BeadKind, StrandMode } from '../types/tasbih';
import { buildStrandSvgPath, evaluateStrandCurve } from '../utils/beadGeometry';
import { BeadSvg } from './BeadSvg';
import { ImamahTasselSvg } from './ImamahTasselSvg';

export interface MisbahaStrandHandle {
  /** Programmatically pulls the active bead down along the cord (e.g. triggered by voice dhikr) */
  pullBead: () => void;
}

interface MisbahaStrandProps {
  count: number;
  strandMode: StrandMode;
  material: BeadMaterialTheme;
  tapToPull: boolean;
  disabled?: boolean;
  onPickupTick: () => void;
  onBeadPulled: (wasMarker: boolean) => void;
  onUndoBead: () => void;
}

// Parametric curve positions along t in [0, 1] for our realistic draped misbaha
const UPPER_SLOTS = [-0.04, 0.065, 0.17, 0.275, 0.38]; // 5 waiting beads above active
const ACTIVE_T = 0.485;
const LANDING_T = 0.675; // Where the active bead clacks into the lower stack
const LOWER_SLOTS = [0.675, 0.775, 0.87]; // 3 resting lower beads
const IMAMAH_T = 0.895;

// Visual drag distance in pixels corresponding to pulling the active bead across the cord gap
const PULL_TRAVEL_PX = 104;

/**
 * Determines whether a bead at 1-based beadNumber should render as a carved
 * fasilah marker/divider disc bead.
 */
function getBeadKindForPosition(beadNumber: number, strandMode: StrandMode): BeadKind {
  if (beadNumber <= 0) return 'regular';
  if (strandMode === '99') {
    const posIn99 = ((beadNumber - 1) % 99) + 1;
    if (posIn99 === 33 || posIn99 === 66) return 'marker';
    return 'regular';
  }
  if (beadNumber % 33 === 0) return 'marker';
  return 'regular';
}

export const MisbahaStrand = forwardRef<MisbahaStrandHandle, MisbahaStrandProps>(
  (
    {
      count,
      strandMode,
      material,
      tapToPull,
      disabled = false,
      onPickupTick,
      onBeadPulled,
      onUndoBead,
    },
    ref
  ) => {
  const [stageSize, setStageSize] = useState({ width: 380, height: 480 });
  const [isGrabbed, setIsGrabbed] = useState(false);

  const handleLayout = useCallback((e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (width > 0 && height > 0) {
      setStageSize({ width, height });
    }
  }, []);

  const beadRadius = useMemo(() => {
    const base = Math.min(stageSize.width * 0.088, stageSize.height * 0.062);
    return Math.max(22, Math.min(31, Math.round(base)));
  }, [stageSize.width, stageSize.height]);

  const beadSvgSize = beadRadius * 2 + Math.ceil(beadRadius * 0.42) * 2;

  // Shared animation values driven at 60/120fps on UI thread
  const pullProgress = useSharedValue(0); // 0 = at ACTIVE_T, 1 = landed at LANDING_T
  const cascadeSlide = useSharedValue(0); // smooth upper-stack feed after each bead lands
  const impactCompression = useSharedValue(0); // lower stack recoil on clack
  const impactFlash = useSharedValue(0); // subtle golden contact shimmer
  const tasselAngle = useSharedValue(0); // live pendulum swing of Imamah & silk tassel
  const undoPull = useSharedValue(0); // subtle upward resistance when pulling back to undo

  // Keep live props/callbacks in a ref so the GestureDetector instance stays 100% stable
  // across bead increments (prevents RNGH v3 from detaching/re-attaching gestures mid-pull)
  const latestRef = useRef({
    count,
    strandMode,
    tapToPull,
    disabled,
    onPickupTick,
    onBeadPulled,
    onUndoBead,
  });
  latestRef.current = {
    count,
    strandMode,
    tapToPull,
    disabled,
    onPickupTick,
    onBeadPulled,
    onUndoBead,
  };

  const commitTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const swingDirRef = useRef(1);
  const hasTickedRef = useRef(false);
  const currentPullRef = useRef(0);

  // Clean up any pending commit timer on unmount
  useEffect(() => {
    return () => {
      if (commitTimerRef.current) {
        clearTimeout(commitTimerRef.current);
      }
    };
  }, []);

  // Subtle idle breathing sway on the golden tassel so the misbaha feels genuinely alive
  useEffect(() => {
    const id = setInterval(() => {
      if (!commitTimerRef.current && currentPullRef.current === 0) {
        tasselAngle.value = withSpring((Math.random() - 0.5) * 1.4, {
          damping: 8,
          stiffness: 28,
          mass: 1.4,
        });
      }
    }, 4200);
    return () => clearInterval(id);
  }, [tasselAngle]);

  const geometry = useMemo(() => {
    const { width, height } = stageSize;
    const activePt = evaluateStrandCurve(ACTIVE_T, width, height);
    const landingPt = evaluateStrandCurve(LANDING_T, width, height);
    const imamahPt = evaluateStrandCurve(IMAMAH_T, width, height);
    const upperPts = UPPER_SLOTS.map((t) => evaluateStrandCurve(t, width, height));
    const lowerPts = LOWER_SLOTS.map((t) => evaluateStrandCurve(t, width, height));
    const cordPath = buildStrandSvgPath(width, height, -0.08, IMAMAH_T + 0.02, 48);
    const midPt = evaluateStrandCurve((ACTIVE_T + LANDING_T) * 0.5, width, height);

    return {
      activePt,
      landingPt,
      midPt,
      imamahPt,
      upperPts,
      lowerPts,
      cordPath,
    };
  }, [stageSize]);

  // Execute the bead impact physics, audio/haptics, and state increment (pure JS, never stalls)
  const finalizeBeadLanding = useCallback(
    (velocityY: number) => {
      commitTimerRef.current = null;
      currentPullRef.current = 0;

      const { count: liveCount, strandMode: liveStrand, disabled: liveDisabled, onBeadPulled: notifyPulled } =
        latestRef.current;

      if (liveDisabled) {
        pullProgress.value = 0;
        return;
      }

      const nextBeadNumber = liveCount + 1;
      const wasMarker = getBeadKindForPosition(nextBeadNumber, liveStrand) === 'marker';

      // 1. Fire audio + haptics + parent state increment at the exact moment of impact
      notifyPulled(wasMarker);

      // 2. Lower stack wooden compression recoil
      impactCompression.value = withSequence(
        withTiming(1, { duration: 42, easing: Easing.out(Easing.quad) }),
        withSpring(0, { damping: 11, stiffness: 320, mass: 0.7 })
      );

      // 3. Subtle warm contact shimmer glint
      impactFlash.value = withSequence(
        withTiming(1, { duration: 35 }),
        withTiming(0, { duration: 240, easing: Easing.out(Easing.quad) })
      );

      // 4. Lively weighted pendulum swing on the wooden Imamah & golden silk tassel
      swingDirRef.current = -swingDirRef.current;
      const impulseDeg =
        (wasMarker ? 9.5 : 5.2 + Math.min(4.5, Math.abs(velocityY) / 280)) *
        swingDirRef.current;

      tasselAngle.value = withSequence(
        withTiming(impulseDeg, { duration: 130, easing: Easing.out(Easing.quad) }),
        withSpring(0, {
          damping: 4.6,
          stiffness: 42,
          mass: 1.35,
        })
      );

      // 5. Reset active bead and smoothly feed the next upper bead into thumb position
      pullProgress.value = 0;
      cascadeSlide.value = -1;
      cascadeSlide.value = withSpring(0, {
        damping: 17,
        stiffness: 235,
        mass: 0.78,
      });
    },
    [cascadeSlide, impactCompression, impactFlash, pullProgress, tasselAngle]
  );

  // Trigger a smooth snap to the lower stack; re-entrant safe for rapid counting
  const commitBeadPull = useCallback(
    (velocityY = 0) => {
      if (latestRef.current.disabled) return;

      // If a previous snap was still in its last few milliseconds, finalize it immediately
      // so fast consecutive pulls or taps NEVER get dropped or stuck!
      if (commitTimerRef.current) {
        clearTimeout(commitTimerRef.current);
        finalizeBeadLanding(velocityY);
      }

      const startProgress = currentPullRef.current;
      const remaining = Math.max(0, 1 - startProgress);

      // If the user already pulled all the way down to the lower stack, clack immediately
      if (remaining < 0.08) {
        pullProgress.value = 1;
        finalizeBeadLanding(velocityY);
        return;
      }

      const baseDuration = velocityY > 550 ? 64 : velocityY > 220 ? 82 : 108;
      const durationMs = Math.max(36, Math.round(baseDuration * remaining));

      pullProgress.value = withTiming(1, {
        duration: durationMs,
        easing: Easing.in(Easing.quad),
      });

      commitTimerRef.current = setTimeout(() => {
        finalizeBeadLanding(velocityY);
      }, durationMs);
    },
    [finalizeBeadLanding, pullProgress]
  );

  // Expose imperative bead pull so hands-free Voice Dhikr physically pulls and clacks each bead!
  useImperativeHandle(
    ref,
    () => ({
      pullBead: () => {
        if (latestRef.current.disabled) return;
        currentPullRef.current = 0;
        commitBeadPull(340);
      },
    }),
    [commitBeadPull]
  );

  // Stable Gesture instance created ONCE (empty deps + .runOnJS(true))
  // Guarantees RNGH v3 never tears down handlers between counts and works on iOS, Android & Web
  const composedGesture = useMemo(() => {
    const pan = Gesture.Pan()
      .runOnJS(true)
      .minDistance(7)
      .onBegin(() => {
        if (latestRef.current.disabled) return;
        setIsGrabbed(true);
        hasTickedRef.current = false;
      })
      .onUpdate((e) => {
        if (latestRef.current.disabled) return;
        if (e.translationY >= 0) {
          undoPull.value = 0;
          const p = Math.max(0, Math.min(1, e.translationY / PULL_TRAVEL_PX));
          currentPullRef.current = p;
          pullProgress.value = p;
          if (p >= 0.32 && !hasTickedRef.current) {
            hasTickedRef.current = true;
            latestRef.current.onPickupTick();
          }
        } else {
          currentPullRef.current = 0;
          pullProgress.value = 0;
          undoPull.value = Math.max(-1, e.translationY / 72);
        }
      })
      .onEnd((e) => {
        setIsGrabbed(false);
        if (latestRef.current.disabled) return;

        const p = currentPullRef.current;
        const shouldCommit =
          p >= 0.44 || (e.velocityY > 340 && e.translationY > 12);
        const shouldUndo = e.translationY < -56 && e.velocityY < -140;

        undoPull.value = withSpring(0, { damping: 16, stiffness: 260 });

        if (shouldCommit) {
          commitBeadPull(e.velocityY);
        } else if (shouldUndo && latestRef.current.count > 0) {
          currentPullRef.current = 0;
          pullProgress.value = 0;
          cascadeSlide.value = 0.65;
          cascadeSlide.value = withSpring(0, { damping: 18, stiffness: 240 });
          tasselAngle.value = withSequence(
            withTiming(-4, { duration: 110 }),
            withSpring(0, { damping: 6, stiffness: 55 })
          );
          latestRef.current.onUndoBead();
        } else {
          // Released before threshold — spring gently back up to resting spot
          currentPullRef.current = 0;
          pullProgress.value = withSpring(0, {
            damping: 15,
            stiffness: 260,
            mass: 0.8,
          });
        }
      })
      .onFinalize(() => {
        setIsGrabbed(false);
      });

    const tap = Gesture.Tap()
      .runOnJS(true)
      .maxDistance(14)
      .onEnd((_e, success) => {
        if (!success) return;
        if (latestRef.current.disabled || !latestRef.current.tapToPull) return;
        currentPullRef.current = 0;
        commitBeadPull(420);
      });

    return Gesture.Exclusive(pan, tap);
  }, [cascadeSlide, commitBeadPull, pullProgress, tasselAngle, undoPull]);

  // Active bead curved glide + thumb lift scale + gentle tactile roll along cord
  const activeBeadAnimStyle = useAnimatedStyle(() => {
    const p = pullProgress.value;
    const u = 1 - p;
    const x =
      u * u * geometry.activePt.x +
      2 * u * p * geometry.midPt.x +
      p * p * geometry.landingPt.x;
    const y =
      u * u * geometry.activePt.y +
      2 * u * p * geometry.midPt.y +
      p * p * geometry.landingPt.y;

    const scale = interpolate(
      p,
      [0, 0.25, 0.88, 1],
      [1, 1.055, 1.03, 0.985],
      Extrapolation.CLAMP
    );
    const rollDeg = interpolate(p, [0, 1], [0, 14], Extrapolation.CLAMP);

    const feedDy = cascadeSlide.value * (geometry.activePt.y - geometry.upperPts[4].y);
    const feedDx = cascadeSlide.value * (geometry.activePt.x - geometry.upperPts[4].x);

    return {
      transform: [
        { translateX: x - beadSvgSize / 2 + feedDx },
        { translateY: y - beadSvgSize / 2 + feedDy + undoPull.value * 12 },
        { scale },
        { rotate: `${rollDeg}deg` },
      ],
    };
  }, [geometry, beadSvgSize]);

  // Upper waiting beads smoothly follow tension and cascade down one slot on commit
  const upperStackAnimStyle = useAnimatedStyle(() => {
    const anticipation = pullProgress.value * 4.5;
    const stepDy = geometry.activePt.y - geometry.upperPts[4].y;
    const stepDx = geometry.activePt.x - geometry.upperPts[4].x;
    return {
      transform: [
        { translateX: cascadeSlide.value * stepDx },
        { translateY: cascadeSlide.value * stepDy + anticipation },
      ],
    };
  }, [geometry]);

  // Lower stack reacts physically to the wooden bead impact
  const lowerStackAnimStyle = useAnimatedStyle(() => {
    const recoilY = impactCompression.value * 5.2;
    const squash = interpolate(impactCompression.value, [0, 1], [1, 0.97]);
    return {
      transform: [{ translateY: recoilY }, { scaleY: squash }],
    };
  });

  // Subtle golden contact glint at the collision point between active and lower stack
  const impactFlashStyle = useAnimatedStyle(() => ({
    opacity: impactFlash.value * 0.65,
    transform: [{ scale: interpolate(impactFlash.value, [0, 1], [0.55, 1.35]) }],
  }));

  // Imamah + Golden Silk Tassel live pendulum physics pivoting from top cord entry
  const imamahScale = useMemo(() => {
    return Math.max(0.76, Math.min(1.06, beadRadius / 26.5));
  }, [beadRadius]);
  const imamahWidth = 120 * imamahScale;
  const imamahHeight = 175 * imamahScale;

  const tasselPendulumStyle = useAnimatedStyle(() => {
    const recoilY = impactCompression.value * 6.0;
    const halfH = imamahHeight / 2;
    return {
      transform: [
        { translateY: recoilY - halfH },
        { rotate: `${tasselAngle.value}deg` },
        { translateY: halfH },
      ],
    };
  }, [imamahHeight]);

  // Compute bead numbers & kinds for visible slots
  const activeBeadNumber = count + 1;
  const activeKind = getBeadKindForPosition(activeBeadNumber, strandMode);

  const upperBeads = useMemo(() => {
    return geometry.upperPts.map((pt, idx) => {
      const slotsAboveActive = UPPER_SLOTS.length - idx;
      const beadNumber = activeBeadNumber + slotsAboveActive;
      return {
        pt,
        beadNumber,
        kind: getBeadKindForPosition(beadNumber, strandMode),
        key: `u_${idx}`,
      };
    });
  }, [activeBeadNumber, geometry.upperPts, strandMode]);

  const lowerBeads = useMemo(() => {
    return geometry.lowerPts.map((pt, idx) => {
      const beadNumber = count - idx;
      const seedIdx = beadNumber > 0 ? beadNumber : 100 + idx;
      return {
        pt,
        beadNumber: seedIdx,
        kind: beadNumber > 0 ? getBeadKindForPosition(beadNumber, strandMode) : 'regular',
        key: `l_${idx}`,
      };
    });
  }, [count, geometry.lowerPts, strandMode]);

  return (
    <GestureDetector gesture={composedGesture}>
      <View style={styles.stage} onLayout={handleLayout} collapsable={false}>
        {/* Draped Braided Dark Cord */}
        <Svg
          width={stageSize.width}
          height={stageSize.height}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        >
          <Path
            d={geometry.cordPath}
            stroke={material.shadowColor}
            strokeWidth={6}
            strokeLinecap="round"
            fill="none"
            transform="translate(3, 4)"
          />
          <Path
            d={geometry.cordPath}
            stroke={material.cordColor}
            strokeWidth={4.2}
            strokeLinecap="round"
            fill="none"
          />
          <Path
            d={geometry.cordPath}
            stroke={material.cordHighlight}
            strokeWidth={1.6}
            strokeDasharray="4,5"
            strokeLinecap="round"
            fill="none"
            opacity={0.72}
          />
        </Svg>

        {/* Turned Wooden Imamah & Shimmering Golden Silk Tassel (Pivoting Pendulum) */}
        <Animated.View
          pointerEvents="none"
          style={[
            styles.absoluteAnchor,
            {
              left: geometry.imamahPt.x - imamahWidth / 2,
              top: geometry.imamahPt.y - 4,
              width: imamahWidth,
              height: imamahHeight,
            },
            tasselPendulumStyle,
          ]}
        >
          <ImamahTasselSvg material={material} scale={imamahScale} />
        </Animated.View>

        {/* Lower Impacted Bead Stack */}
        <Animated.View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, lowerStackAnimStyle]}
        >
          {lowerBeads.map((b) => (
            <View
              key={b.key}
              style={[
                styles.absoluteAnchor,
                {
                  left: b.pt.x - beadSvgSize / 2,
                  top: b.pt.y - beadSvgSize / 2,
                },
              ]}
            >
              <BeadSvg
                beadIndex={b.beadNumber}
                kind={b.kind}
                radius={beadRadius}
                material={material}
                cordAngleDeg={b.pt.angleDeg}
              />
            </View>
          ))}
        </Animated.View>

        {/* Subtle golden contact glint when beads clack together */}
        <Animated.View
          pointerEvents="none"
          style={[
            styles.impactGlint,
            {
              left: geometry.landingPt.x - beadRadius * 0.85,
              top: geometry.landingPt.y - beadRadius * 0.85,
              width: beadRadius * 1.7,
              height: beadRadius * 1.7,
              borderRadius: beadRadius,
              backgroundColor: material.beadHighlight,
            },
            impactFlashStyle,
          ]}
        />

        {/* Upper Waiting Beads */}
        <Animated.View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, upperStackAnimStyle]}
        >
          {upperBeads.map((b) => (
            <View
              key={b.key}
              style={[
                styles.absoluteAnchor,
                {
                  left: b.pt.x - beadSvgSize / 2,
                  top: b.pt.y - beadSvgSize / 2,
                },
              ]}
            >
              <BeadSvg
                beadIndex={b.beadNumber}
                kind={b.kind}
                radius={beadRadius}
                material={material}
                cordAngleDeg={b.pt.angleDeg}
              />
            </View>
          ))}
        </Animated.View>

        {/* Active Draggable Bead (Thumb Engagement Zone) */}
        <Animated.View
          pointerEvents="none"
          style={[styles.absoluteAnchor, activeBeadAnimStyle]}
        >
          <BeadSvg
            beadIndex={activeBeadNumber}
            kind={activeKind}
            radius={beadRadius}
            material={material}
            cordAngleDeg={geometry.activePt.angleDeg}
            isHighlighted={isGrabbed}
          />
        </Animated.View>

        {/* Whisper-quiet initial hint before first pull */}
        {count === 0 && (
          <View
            pointerEvents="none"
            style={[
              styles.pullHintWrap,
              {
                top: geometry.midPt.y - 12,
                left: geometry.midPt.x + beadRadius + 14,
              },
            ]}
          >
            <Text style={[styles.pullHintText, { color: material.textMuted }]}>
              ↓ Pull bead
            </Text>
          </View>
        )}

        {/* Subtle marker indicator badge when the active bead IS a carved fasilah divider */}
        {activeKind === 'marker' && (
          <View
            pointerEvents="none"
            style={[
              styles.markerBadge,
              {
                top: geometry.activePt.y - 13,
                left: geometry.activePt.x + beadRadius + 12,
                backgroundColor: material.accentSoft,
                borderColor: material.surfaceBorder,
              },
            ]}
          >
            <Text style={[styles.markerBadgeText, { color: material.accent }]}>
              Marker · 33
            </Text>
          </View>
        )}
      </View>
    </GestureDetector>
  );
});

const styles = StyleSheet.create({
  stage: {
    flex: 1,
    width: '100%',
    position: 'relative',
    overflow: 'visible',
  },
  absoluteAnchor: {
    position: 'absolute',
  },
  impactGlint: {
    position: 'absolute',
    pointerEvents: 'none',
  },
  pullHintWrap: {
    position: 'absolute',
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  pullHintText: {
    fontSize: 12,
    letterSpacing: 0.4,
    fontWeight: '500',
    opacity: 0.85,
  },
  markerBadge: {
    position: 'absolute',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  markerBadgeText: {
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 0.3,
  },
});
