import React, { useMemo } from 'react';
import Svg, {
  Circle,
  ClipPath,
  Defs,
  Ellipse,
  G,
  LinearGradient,
  Path,
  RadialGradient,
  Stop,
} from 'react-native-svg';
import { BeadMaterialTheme } from '../constants/materials';
import { BeadKind } from '../types/tasbih';
import { getBeadGrainSpec } from '../utils/beadGeometry';

interface BeadSvgProps {
  beadIndex: number;
  kind: BeadKind;
  radius: number;
  material: BeadMaterialTheme;
  /** Slight rotation along the draped cord (degrees) */
  cordAngleDeg?: number;
  /** Visual glow pulse when bead is actively grabbed or just impacted */
  isHighlighted?: boolean;
}

/**
 * Renders a hyper-realistic 3D spherical bead (olive wood with unique organic marbling
 * and dark knots, translucent amber, polished onyx, or emerald jade) OR a carved
 * flattened fasilah divider/marker bead modeled directly after authentic misbahas.
 */
export const BeadSvg: React.FC<BeadSvgProps> = React.memo(
  ({ beadIndex, kind, radius, material, cordAngleDeg = 90, isHighlighted = false }) => {
    const pad = Math.ceil(radius * 0.42);
    const size = radius * 2 + pad * 2;
    const cx = size / 2;
    const cy = size / 2;
    const uid = `b_${material.id}_${kind}_${beadIndex}`;

    const grain = useMemo(() => getBeadGrainSpec(beadIndex), [beadIndex]);

    // Cord direction relative to vertical (90 deg = straight down)
    const alignRot = cordAngleDeg - 90;

    if (kind === 'marker') {
      // Smaller flattened carved biconical disc bead (fasilah), matching the photo's two dividers
      const rx = radius * 0.9;
      const ry = radius * 0.48;
      return (
        <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
          <Defs>
            <RadialGradient id={`${uid}_mbase`} cx="36%" cy="30%" r="72%" fx="32%" fy="26%">
              <Stop offset="0%" stopColor={material.markerLight} />
              <Stop offset="48%" stopColor={material.markerMid} />
              <Stop offset="88%" stopColor={material.markerDark} />
              <Stop offset="100%" stopColor={material.beadDeepShadow} />
            </RadialGradient>
            <LinearGradient id={`${uid}_mridge`} x1="0%" y1="0%" x2="100%" y2="0%">
              <Stop offset="0%" stopColor={material.beadDeepShadow} stopOpacity={0.35} />
              <Stop offset="35%" stopColor={material.specularColor} stopOpacity={0.48} />
              <Stop offset="70%" stopColor={material.markerAccentRing} stopOpacity={0.25} />
              <Stop offset="100%" stopColor={material.beadDeepShadow} stopOpacity={0.45} />
            </LinearGradient>
          </Defs>

          {/* Soft surface cast shadow */}
          <Ellipse
            cx={cx + radius * 0.14}
            cy={cy + radius * 0.24}
            rx={rx * 0.94}
            ry={ry * 0.85}
            fill={material.shadowColor}
            transform={`rotate(${alignRot}, ${cx + radius * 0.14}, ${cy + radius * 0.24})`}
          />

          <G transform={`rotate(${alignRot}, ${cx}, ${cy})`}>
            {/* Top & bottom bore-hole shadows */}
            <Ellipse
              cx={cx}
              cy={cy - ry * 0.92}
              rx={radius * 0.22}
              ry={radius * 0.08}
              fill={material.cordColor}
              opacity={0.75}
            />
            <Ellipse
              cx={cx}
              cy={cy + ry * 0.92}
              rx={radius * 0.22}
              ry={radius * 0.08}
              fill={material.cordColor}
              opacity={0.75}
            />

            {/* Main carved disc body */}
            <Ellipse
              cx={cx}
              cy={cy}
              rx={rx}
              ry={ry}
              fill={`url(#${uid}_mbase)`}
              stroke={material.beadDeepShadow}
              strokeOpacity={0.24}
              strokeWidth={0.8}
            />

            {/* Turned center collar ridge */}
            <Path
              d={`M ${cx - rx * 0.92} ${cy} Q ${cx} ${cy + ry * 0.22} ${cx + rx * 0.92} ${cy}`}
              stroke={`url(#${uid}_mridge)`}
              strokeWidth={radius * 0.12}
              strokeLinecap="round"
              fill="none"
            />

            {/* Subtle top-left gloss highlight */}
            <Ellipse
              cx={cx - rx * 0.28}
              cy={cy - ry * 0.34}
              rx={rx * 0.34}
              ry={ry * 0.2}
              fill={material.specularColor}
              opacity={material.specularOpacity * 0.72}
              transform={`rotate(-14, ${cx - rx * 0.28}, ${cy - ry * 0.34})`}
            />
          </G>
        </Svg>
      );
    }

    // Regular full-bodied spherical bead (slightly hand-turned baroque proportion)
    const rx = radius * 1.02;
    const ry = radius * 0.96;

    return (
      <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <Defs>
          <ClipPath id={`${uid}_clip`}>
            <Ellipse cx={cx} cy={cy} rx={rx} ry={ry} />
          </ClipPath>

          {/* Primary 3D studio-lit spherical body gradient */}
          <RadialGradient id={`${uid}_sphere`} cx="35%" cy="30%" r="74%" fx="30%" fy="25%">
            <Stop offset="0%" stopColor={material.beadHighlight} />
            <Stop offset="26%" stopColor={material.beadLight} />
            <Stop offset="62%" stopColor={material.beadMid} />
            <Stop offset="88%" stopColor={material.beadDark} />
            <Stop offset="100%" stopColor={material.beadDeepShadow} />
          </RadialGradient>

          {/* Translucent inner warm glow (for Honey Amber & Emerald Jade) */}
          {material.hasTranslucentGlow && (
            <RadialGradient id={`${uid}_glow`} cx="62%" cy="66%" r="55%">
              <Stop offset="0%" stopColor={material.beadRimBounce} stopOpacity={0.55} />
              <Stop offset="60%" stopColor={material.beadLight} stopOpacity={0.18} />
              <Stop offset="100%" stopColor={material.beadMid} stopOpacity={0} />
            </RadialGradient>
          )}

          {/* Spherical curvature shading vignette layered OVER wood grain so grain wraps in 3D */}
          <RadialGradient id={`${uid}_shade`} cx="36%" cy="32%" r="68%">
            <Stop offset="0%" stopColor="#FFFFFF" stopOpacity={0.04} />
            <Stop offset="58%" stopColor={material.beadDark} stopOpacity={0.06} />
            <Stop offset="84%" stopColor={material.beadDeepShadow} stopOpacity={0.44} />
            <Stop offset="100%" stopColor={material.beadDeepShadow} stopOpacity={0.72} />
          </RadialGradient>

          {/* Soft ambient rim bounce light along lower-right edge */}
          <LinearGradient id={`${uid}_rim`} x1="20%" y1="15%" x2="88%" y2="88%">
            <Stop offset="0%" stopColor={material.beadHighlight} stopOpacity={0} />
            <Stop offset="76%" stopColor={material.beadRimBounce} stopOpacity={0} />
            <Stop offset="94%" stopColor={material.beadRimBounce} stopOpacity={0.38} />
            <Stop offset="100%" stopColor={material.beadRimBounce} stopOpacity={0.1} />
          </LinearGradient>

          {/* Glossy lacquer specular highlight */}
          <RadialGradient id={`${uid}_spec`} cx="50%" cy="50%" r="50%">
            <Stop offset="0%" stopColor={material.specularColor} stopOpacity={material.specularOpacity} />
            <Stop offset="55%" stopColor={material.specularColor} stopOpacity={material.specularOpacity * 0.32} />
            <Stop offset="100%" stopColor={material.specularColor} stopOpacity={0} />
          </RadialGradient>
        </Defs>

        {/* Soft diffused cast shadow on the surface underneath */}
        <Ellipse
          cx={cx + radius * 0.16}
          cy={cy + radius * 0.25}
          rx={rx * 0.94}
          ry={ry * 0.88}
          fill={material.shadowColor}
        />

        {/* Subtle warm halo when actively grabbed */}
        {isHighlighted && (
          <Ellipse
            cx={cx}
            cy={cy}
            rx={rx * 1.14}
            ry={ry * 1.12}
            fill={material.accent}
            opacity={0.14}
          />
        )}

        <G transform={`rotate(${alignRot}, ${cx}, ${cy})`}>
          {/* Base 3D sphere */}
          <Ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill={`url(#${uid}_sphere)`} />

          {/* Slight organic per-bead warmth shift (real hand-turned olive wood varies bead to bead) */}
          {grain.toneShift !== 0 && (
            <Ellipse
              cx={cx}
              cy={cy}
              rx={rx}
              ry={ry}
              fill={grain.toneShift > 0 ? material.beadHighlight : material.beadDark}
              opacity={Math.abs(grain.toneShift)}
            />
          )}

          {/* Clipped organic wood grain marbling & olive-wood knots */}
          <G clipPath={`url(#${uid}_clip)`}>
            <G transform={`rotate(${grain.grainRotationDeg}, ${cx}, ${cy})`}>
              {grain.veins.map((v, idx) => {
                const y = cy + v.yOffset * ry;
                const bow = v.curveBow * ry;
                const d = `M ${cx - rx * 1.25} ${y} Q ${cx} ${y + bow} ${cx + rx * 1.25} ${y - bow * 0.25}`;
                return (
                  <Path
                    key={idx}
                    d={d}
                    stroke={v.isDark ? material.grainPrimary : material.grainSecondary}
                    strokeWidth={v.strokeWidth * radius * (material.hasWoodGrain ? 1.25 : 0.7)}
                    strokeOpacity={v.opacity * material.grainOpacity}
                    strokeLinecap="round"
                    fill="none"
                  />
                );
              })}

              {/* Concentric dark olive-wood knot ("eye") visible on real olive beads */}
              {material.hasWoodGrain && grain.knot && (
                <G
                  transform={`rotate(${grain.knot.angleDeg}, ${cx + grain.knot.cx * rx}, ${cy + grain.knot.cy * ry})`}
                >
                  <Ellipse
                    cx={cx + grain.knot.cx * rx}
                    cy={cy + grain.knot.cy * ry}
                    rx={grain.knot.rx * rx * 1.42}
                    ry={grain.knot.ry * ry * 1.42}
                    stroke={material.grainSecondary}
                    strokeWidth={radius * 0.06}
                    strokeOpacity={0.5}
                    fill="none"
                  />
                  <Ellipse
                    cx={cx + grain.knot.cx * rx}
                    cy={cy + grain.knot.cy * ry}
                    rx={grain.knot.rx * rx}
                    ry={grain.knot.ry * ry}
                    stroke={material.grainPrimary}
                    strokeWidth={radius * 0.08}
                    strokeOpacity={0.68}
                    fill={material.grainKnot}
                    fillOpacity={0.34}
                  />
                  <Ellipse
                    cx={cx + grain.knot.cx * rx}
                    cy={cy + grain.knot.cy * ry}
                    rx={grain.knot.rx * rx * 0.42}
                    ry={grain.knot.ry * ry * 0.42}
                    fill={material.grainKnot}
                    fillOpacity={0.65}
                  />
                </G>
              )}
            </G>

            {/* Translucent inner luminosity for Amber & Jade */}
            {material.hasTranslucentGlow && (
              <Ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill={`url(#${uid}_glow)`} />
            )}

            {/* 3D spherical curvature shading overlay */}
            <Ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill={`url(#${uid}_shade)`} />

            {/* Subtle warm bounced rim light */}
            <Ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill={`url(#${uid}_rim)`} />

            {/* Subtle drilled string bore-hole shadows at top & bottom poles */}
            <Ellipse
              cx={cx}
              cy={cy - ry * 0.93}
              rx={radius * 0.24}
              ry={radius * 0.1}
              fill={material.cordColor}
              opacity={0.68}
            />
            <Ellipse
              cx={cx}
              cy={cy + ry * 0.93}
              rx={radius * 0.24}
              ry={radius * 0.1}
              fill={material.cordColor}
              opacity={0.78}
            />
          </G>

          {/* Primary glossy polished lacquer specular highlight (top-left) */}
          <Ellipse
            cx={cx - rx * 0.34}
            cy={cy - ry * 0.36}
            rx={rx * 0.34}
            ry={ry * 0.2}
            fill={`url(#${uid}_spec)`}
            transform={`rotate(-32, ${cx - rx * 0.34}, ${cy - ry * 0.36})`}
          />

          {/* Tiny crisp secondary catchlight dot */}
          <Circle
            cx={cx - rx * 0.43}
            cy={cy - ry * 0.42}
            r={radius * 0.085}
            fill={material.specularColor}
            opacity={material.specularOpacity * 0.78}
          />
        </G>
      </Svg>
    );
  }
);
