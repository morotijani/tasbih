import React from 'react';
import Svg, {
  Defs,
  Ellipse,
  G,
  LinearGradient,
  Path,
  Rect,
  Stop,
} from 'react-native-svg';
import { BeadMaterialTheme } from '../constants/materials';

interface ImamahTasselSvgProps {
  material: BeadMaterialTheme;
  scale?: number;
}

/**
 * Hand-turned wooden Imamah (Alif headpiece) with decorative lathed collars,
 * dark braided cord knot, and multi-strand shimmering golden silk tassel (karkusha),
 * directly inspired by the user's olive wood misbaha reference photograph.
 */
export const ImamahTasselSvg: React.FC<ImamahTasselSvgProps> = React.memo(
  ({ material, scale = 1 }) => {
    const width = 120 * scale;
    const height = 175 * scale;
    const uid = `imamah_${material.id}`;

    // Multi-strand natural silk tassel curves fanning gracefully downward
    const strands = [
      { xEnd: 34, ctrlX: 52, yEnd: 158, w: 1.4, tone: 'dark' },
      { xEnd: 40, ctrlX: 54, yEnd: 164, w: 1.6, tone: 'mid' },
      { xEnd: 46, ctrlX: 56, yEnd: 167, w: 1.8, tone: 'light' },
      { xEnd: 51, ctrlX: 57, yEnd: 169, w: 1.6, tone: 'mid' },
      { xEnd: 56, ctrlX: 59, yEnd: 171, w: 1.9, tone: 'light' },
      { xEnd: 60, ctrlX: 60, yEnd: 172, w: 2.0, tone: 'light' },
      { xEnd: 65, ctrlX: 61, yEnd: 170, w: 1.7, tone: 'mid' },
      { xEnd: 70, ctrlX: 63, yEnd: 168, w: 1.9, tone: 'light' },
      { xEnd: 75, ctrlX: 64, yEnd: 166, w: 1.6, tone: 'dark' },
      { xEnd: 81, ctrlX: 66, yEnd: 163, w: 1.7, tone: 'mid' },
      { xEnd: 87, ctrlX: 68, yEnd: 157, w: 1.5, tone: 'light' },
      { xEnd: 92, ctrlX: 70, yEnd: 152, w: 1.3, tone: 'dark' },
    ] as const;

    const getStrandColor = (tone: 'light' | 'mid' | 'dark') =>
      tone === 'light'
        ? material.tasselGoldLight
        : tone === 'mid'
        ? material.tasselGoldMid
        : material.tasselGoldDark;

    return (
      <Svg width={width} height={height} viewBox="0 0 120 175">
        <Defs>
          <LinearGradient id={`${uid}_wood`} x1="0%" y1="0%" x2="100%" y2="0%">
            <Stop offset="0%" stopColor={material.imamahDark} />
            <Stop offset="28%" stopColor={material.imamahLight} />
            <Stop offset="56%" stopColor={material.imamahMid} />
            <Stop offset="85%" stopColor={material.imamahDark} />
            <Stop offset="100%" stopColor={material.beadDeepShadow} />
          </LinearGradient>

          <LinearGradient id={`${uid}_tassel_cap`} x1="0%" y1="0%" x2="100%" y2="0%">
            <Stop offset="0%" stopColor={material.tasselGoldDark} />
            <Stop offset="42%" stopColor={material.tasselGoldLight} />
            <Stop offset="100%" stopColor={material.tasselGoldDark} />
          </LinearGradient>

          <LinearGradient id={`${uid}_tassel_fan`} x1="0%" y1="0%" x2="100%" y2="100%">
            <Stop offset="0%" stopColor={material.tasselGoldLight} stopOpacity={0.92} />
            <Stop offset="55%" stopColor={material.tasselGoldMid} stopOpacity={0.86} />
            <Stop offset="100%" stopColor={material.tasselGoldDark} stopOpacity={0.62} />
          </LinearGradient>
        </Defs>

        {/* Soft ambient shadow behind Imamah & tassel */}
        <G opacity={0.45} transform="translate(5, 6)">
          <Path
            d="M 48 10 C 48 2, 72 2, 72 10 L 69 27 C 71 33, 68 48, 70 64 C 71 72, 66 78, 60 78 C 54 78, 49 72, 50 64 C 52 48, 49 33, 51 27 Z"
            fill={material.shadowColor}
          />
          <Path
            d="M 55 95 Q 42 135 35 162 L 90 158 Q 76 130 65 95 Z"
            fill={material.shadowColor}
            opacity={0.55}
          />
        </G>

        {/* Top braided cord entering Imamah */}
        <Rect x="57" y="0" width="6" height="10" rx="3" fill={material.cordColor} />

        {/* Turned wooden Imamah upper bulb */}
        <Ellipse cx="60" cy="15" rx="13.5" ry="9.5" fill={`url(#${uid}_wood)`} />

        {/* Turned decorative neck rings/collars */}
        <Rect x="48.5" y="22.5" width="23" height="5" rx="2.5" fill={`url(#${uid}_wood)`} />
        <Rect x="50" y="27" width="20" height="2.4" rx="1.2" fill={material.imamahRing} opacity={0.85} />
        <Rect x="50.5" y="29.5" width="19" height="4.2" rx="2.1" fill={`url(#${uid}_wood)`} />

        {/* Main hourglass turned wooden Imamah stem */}
        <Path
          d="M 51.5 33.5 C 53 45, 51 56, 49.5 67 C 49 74, 53.5 79.5, 60 79.5 C 66.5 79.5, 71 74, 70.5 67 C 69 56, 67 45, 68.5 33.5 Z"
          fill={`url(#${uid}_wood)`}
        />

        {/* Subtle vertical olive-wood grain streaks on the Imamah stem */}
        {material.hasWoodGrain && (
          <G opacity={0.42}>
            <Path
              d="M 56 36 C 57.5 49, 55.5 60, 56.5 74"
              stroke={material.grainPrimary}
              strokeWidth={1.6}
              fill="none"
            />
            <Path
              d="M 63.5 36 C 62 48, 64.5 59, 63 75"
              stroke={material.grainPrimary}
              strokeWidth={1.2}
              fill="none"
            />
          </G>
        )}

        {/* Glossy lengthwise specular sheen on Imamah */}
        <Path
          d="M 54.5 11 C 53.5 22, 54.5 46, 53.5 68"
          stroke={material.specularColor}
          strokeWidth={2.4}
          strokeLinecap="round"
          opacity={material.specularOpacity * 0.45}
          fill="none"
        />

        {/* Dark braided cord knot below Imamah (just like the photo) */}
        <Path
          d="M 55 79 L 65 79 L 63.5 91 C 62 93.5, 58 93.5, 56.5 91 Z"
          fill={material.tasselKnot}
        />
        <Ellipse cx="60" cy="84" rx="5.2" ry="2.6" fill={material.cordHighlight} opacity={0.4} />

        {/* Golden silk tassel wrapped collar */}
        <Path
          d="M 54.5 90.5 Q 60 88.5 65.5 90.5 L 66.5 103.5 Q 60 105.5 53.5 103.5 Z"
          fill={`url(#${uid}_tassel_cap)`}
        />
        <Path
          d="M 54 96.5 Q 60 98 66 96.5"
          stroke={material.tasselGoldDark}
          strokeWidth={1.2}
          fill="none"
          opacity={0.7}
        />
        <Path
          d="M 53.8 100.5 Q 60 102 66.2 100.5"
          stroke={material.tasselGoldDark}
          strokeWidth={1.2}
          fill="none"
          opacity={0.7}
        />

        {/* Soft silk body underlay */}
        <Path
          d="M 54 103 Q 46 132 37 159 Q 60 169 89 156 Q 74 130 66 103 Z"
          fill={`url(#${uid}_tassel_fan)`}
          opacity={0.48}
        />

        {/* Individual shimmering golden silk tassel strands */}
        {strands.map((s, idx) => (
          <Path
            key={idx}
            d={`M ${55 + (idx / (strands.length - 1)) * 10} 103 Q ${s.ctrlX} 134 ${s.xEnd} ${s.yEnd}`}
            stroke={getStrandColor(s.tone)}
            strokeWidth={s.w}
            strokeLinecap="round"
            fill="none"
            opacity={0.92}
          />
        ))}
      </Svg>
    );
  }
);
