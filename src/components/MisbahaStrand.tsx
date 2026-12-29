import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { LayoutChangeEvent, StyleSheet, Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  Extrapolation,
  interpolate,
  runOnJS,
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
// Upper waiting beads sit neatly stacked above the active bead;
// Below the active bead is the exposed braided cord gap;
// Lower stacked beads rest right above the wooden Imamah & golden silk tassel.
const UPPER_SLOTS = [-0.04, 0.065, 0.17, 0.275, 0.38]; // 5 waiting beads above active
const ACTIVE_T = 0.485;
const LANDING_T = 0.675; // Where the active bead clacks into the lower stack
const LOWER_SLOTS = [0.675, 0.775, 0.87]; // 3 resting lower beads
const IMAMAH_T = 0.895;

// Visual drag distance in pixels corresponding to pulling the active bead across the cord gap
const PULL_TRAVEL_PX = 108;

/**
 * Determines whether a bead at 1-based beadNumber should render as a carved
 * fasilah marker/divider disc bead.
 * - In 99-bead mode: positions 33 and 66 (and multiples of 33) display as the
 *   unmistakable smaller carved wooden divider bead separating each 33-bead section!
 * - In 33-bead mode: every 33rd bead marks the loop boundary with the carved divider.
 */
function getBeadKindForPosition(beadNumber: number, strandMode: StrandMode): BeadKind {
  if (beadNumber <= 0) return 'regular';
  if (strandMode === '99') {
    const posIn99 = ((beadNumber - 1) % 99) + 1;
    if (posIn99 === 33 || posIn99 === 66) return 'marker';
    return 'regular';
  }
  // 33-bead mode: every 33rd bead is the distinctive divider/loop marker bead
  if (beadNumber % 33 === 0) return 'marker';
  return 'regular';
}

export const MisbahaStrand: React.FC<MisbahaStrandProps> = ({
  count,
  strandMode,
  material,
  tapToPull,
  disabled = false,
  onPickupTick,
  onBeadPulled,
  onUndoBead,
}) => {
  const [stageSize, setStageSize] = useState({ width: 380, height: 480 });
  const [isGrabbed, setIsGrabbed] = useState(false);

  const handleLayout = useCallback((e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (width > 0 && height > 0) {
      setStageSize({ width, height });
    }
  }, []);

  // Responsive bead radius proportional to viewport so it looks hand-sized on phones & tablets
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
  const isAnimatingRef = useRef(false);
  const swingDirRef = useRef(1);
  const hasTickedRef = useRef(false);
  const prevCountRef = useRef(count);

  // Synchronize pull reset + upper-stack cascade on the exact frame `count` updates
  // so every unique wood-grain bead transitions with zero 1-frame flicker!
  useLayoutEffect(() => {
    const prev = prevCountRef.current;
    prevCountRef.current = count;
    if (count > prev) {
      pullProgress.value = 0;
      cascadeSlide.value = -1;
      cascadeSlide.value = withSpring(0, {
        damping: 17,
        stiffness: 235,
        mass: 0.78,
      });
    } else if (count < prev) {
      pullProgress.value = 0;
      cascadeSlide.value = 0.65;
      cascadeSlide.value = withSpring(0, {
        damping: 18,
        stiffness: 240,
      });
    }
  }, [count, cascadeSlide, pullProgress]);

  // Subtle idle breathing sway on the golden tassel so the misbaha feels genuinely alive
  useEffect(() => {
    const id = setInterval(() => {
      if (!isAnimatingRef.current) {
        tasselAngle.value = withSpring(
          (Math.random() - 0.5) * 1.4,
          { damping: 8, stiffness: 28, mass: 1.4 }
        );
      }
    }, 4200);
    return () => clearInterval(id);
  }, [tasselAngle]);

  // Precompute exact geometric points along the curved braided cord
  const geometry = useMemo(() => {
    const { width, height } = stageSize;
    const activePt = evaluateStrandCurve(ACTIVE_T, width, height);
    const landingPt = evaluateStrandCurve(LANDING_T, width, height);
    const imamahPt = evaluateStrandCurve(IMAMAH_T, width, height);
    const upperPts = UPPER_SLOTS.map((t) => evaluateStrandCurve(t, width, height));
    const lowerPts = LOWER_SLOTS.map((t) => evaluateStrandCurve(t, width, height));
    const cordPath = buildStrandSvgPath(width, height, -0.08, IMAMAH_T + 0.02, 48);

    // Mid-curve sample for authentic curved trajectory interpolation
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

  // Trigger the full tactile commit sequence (clack sound, haptics, recoil, tassel pendulum, index shift)
  const commitBeadPull = useCallback(
    (velocityY = 0) => {
      if (disabled || isAnimatingRef.current) return;
      isAnimatingRef.current = true;

      const nextBeadNumber = count + 1;
      const wasMarker = getBeadKindForPosition(nextBeadNumber, strandMode) === 'marker';

      // Fast flick snaps crisply in ~68ms; gentle tap glides naturally in ~115ms
      const durationMs = velocityY > 550 ? 66 : velocityY > 220 ? 84 : 112;

      const onLanded = () => {
        // 1. Fire audio + haptics + parent state increment at the exact frame of contact!
        onBeadPulled(wasMarker);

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

        // 4. Lively weighted pendulum swing on the wooden Imamah & golden silk tassel!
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

        // 5. Unlock for next pull (pullProgress & cascadeSlide sync in useLayoutEffect on `count` update)
        isAnimatingRef.current = false;
      };

      pullProgress.value = withTiming(
        1,
        { duration: durationMs, easing: Easing.in(Easing.quad) },
        (finished) => {
          if (finished) {
            runOnJS(onLanded)();
          } else {
            runOnJS(() => {
              isAnimatingRef.current = false;
            })();
          }
        }
      );
    },
    [
      count,
      disabled,
      impactCompression,
      impactFlash,
      onBeadPulled,
      pullProgress,
      cascadeSlide,
      strandMode,
      tasselAngle,
    ]
  );

  const triggerPickupSafe = useCallback(() => {
    if (!hasTickedRef.current) {
      hasTickedRef.current = true;
      onPickupTick();
    }
  }, [onPickupTick]);

  const resetTickFlag = useCallback(() => {
    hasTickedRef.current = false;
  }, []);

  const handleUndoSafe = useCallback(() => {
    if (count > 0 && !disabled) {
      onUndoBead();
      tasselAngle.value = withSequence(
        withTiming(-4, { duration: 110 }),
        withSpring(0, { damping: 6, stiffness: 55 })
      );
    }
  }, [count, disabled, onUndoBead, tasselAngle]);

  // Tactile Pan + Tap Gesture supporting natural thumb drag, quick flick, undo-up, and effortless tap
  const panGesture = useMemo(
    () =>
      Gesture.Pan()
        .enabled(!disabled)
        .minDistance(6)
        .onBegin(() => {
          runOnJS(setIsGrabbed)(true);
          runOnJS(resetTickFlag)();
        })
        .onUpdate((e) => {
          if (e.translationY >= 0) {
            undoPull.value = 0;
            const p = Math.max(0, Math.min(1, e.translationY / PULL_TRAVEL_PX));
            pullProgress.value = p;
            if (p >= 0.32) {
              runOnJS(triggerPickupSafe)();
            }
          } else {
            // Gentle upward drag feedback for undo
            pullProgress.value = 0;
            undoPull.value = Math.max(-1, e.translationY / 72);
          }
        })
        .onEnd((e) => {
          runOnJS(setIsGrabbed)(false);
          const p = pullProgress.value;
          const shouldCommit =
            p >= 0.46 || (e.velocityY > 360 && e.translationY > 14);
          const shouldUndo = e.translationY < -56 && e.velocityY < -140;

          undoPull.value = withSpring(0, { damping: 16, stiffness: 260 });

          if (shouldCommit) {
            runOnJS(commitBeadPull)(e.velocityY);
          } else if (shouldUndo) {
            runOnJS(handleUndoSafe)();
          } else {
            // Release before threshold — bead springs back smoothly to resting spot
            pullProgress.value = withSpring(0, {
              damping: 15,
              stiffness: 260,
              mass: 0.8,
            });
          }
        })
        .onFinalize(() => {
          runOnJS(setIsGrabbed)(false);
        }),
    [
      commitBeadPull,
      disabled,
      handleUndoSafe,
      pullProgress,
      resetTickFlag,
      triggerPickupSafe,
      undoPull,
    ]
  );

  const tapGesture = useMemo(
    () =>
      Gesture.Tap()
        .enabled(!disabled && tapToPull)
        .maxDistance(14)
        .onEnd(() => {
          runOnJS(commitBeadPull)(420);
        }),
    [commitBeadPull, disabled, tapToPull]
  );

  const composedGesture = useMemo(
    () => Gesture.Race(panGesture, tapGesture),
    [panGesture, tapGesture]
  );

  // Active bead curved glide + thumb lift scale + gentle tactile roll along cord
  const activeBeadAnimStyle = useAnimatedStyle(() => {
    const p = pullProgress.value;
    // Quadratic Bézier interpolation along (activePt -> midPt -> landingPt)
    const u = 1 - p;
    const x =
      u * u * geometry.activePt.x +
      2 * u * p * geometry.midPt.x +
      p * p * geometry.landingPt.x;
    const y =
      u * u * geometry.activePt.y +
      2 * u * p * geometry.midPt.y +
      p * p * geometry.landingPt.y;

    // Slight lift when grabbed + subtle upward resistance on undo pull
    const scale = interpolate(
      p,
      [0, 0.25, 0.88, 1],
      [1, 1.055, 1.03, 0.985],
      Extrapolation.CLAMP
    );
    const rollDeg = interpolate(p, [0, 1], [0, 14], Extrapolation.CLAMP);

    // Feed-in cascade slide from previous upper slot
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
    transform: [
      { scale: interpolate(impactFlash.value, [0, 1], [0.55, 1.35]) },
    ],
  }));

  // Imamah + Golden Silk Tassel live pendulum physics pivoting from top cord entry
  const imamahScale = useMemo(() => {
    return Math.max(0.76, Math.min(1.06, beadRadius / 26.5));
  }, [beadRadius]);
  const imamahWidth = 120 * imamahScale;
  const imamahHeight = 175 * imamahScale;

  const tasselPendulumStyle = useAnimatedStyle(() => {
    const recoilY = impactCompression.value * 6.0;
    // Pivot cleanly around the top cord entry of the wooden Imamah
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
  // Active bead is the next bead to be counted (count + 1)
  const activeBeadNumber = count + 1;
  const activeKind = getBeadKindForPosition(activeBeadNumber, strandMode);

  // Upper beads sit waiting above the active bead: count+6 (top) down to count+2 (closest)
  const upperBeads = useMemo(() => {
    return geometry.upperPts.map((pt, idx) => {
      const slotsAboveActive = UPPER_SLOTS.length - idx; // 5, 4, 3, 2, 1
      const beadNumber = activeBeadNumber + slotsAboveActive;
      return {
        pt,
        beadNumber,
        kind: getBeadKindForPosition(beadNumber, strandMode),
        key: `u_${idx}`,
      };
    });
  }, [activeBeadNumber, geometry.upperPts, strandMode]);

  // Lower beads are the most recently pulled beads resting on the Imamah
  const lowerBeads = useMemo(() => {
    return geometry.lowerPts.map((pt, idx) => {
      const beadNumber = count - idx; // most recently pulled at idx 0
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
      <View style={styles.stage} onLayout={handleLayout}>
        {/* Draped Braided Dark Cord */}
        <Svg
          width={stageSize.width}
          height={stageSize.height}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        >
          {/* Soft shadow cast by cord */}
          <Path
            d={geometry.cordPath}
            stroke={material.shadowColor}
            strokeWidth={6}
            strokeLinecap="round"
            fill="none"
            transform="translate(3, 4)"
          />
          {/* Core dark braided cord */}
          <Path
            d={geometry.cordPath}
            stroke={material.cordColor}
            strokeWidth={4.2}
            strokeLinecap="round"
            fill="none"
          />
          {/* Subtle twisted fiber highlight along the cord */}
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
};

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
