import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { BeadMaterialTheme } from '../constants/materials';
import { StrandMode } from '../types/tasbih';

interface MiniLoopIndicatorProps {
  /** Progress within current loop (0..33 in 33-mode, or 0..99 in 99-mode) */
  count: number;
  strandMode: StrandMode;
  material: BeadMaterialTheme;
}

/**
 * Miniature artistic silhouette of the full misbaha loop (reminiscent of the
 * iconic heart-draped loop in the user's olive wood photo), showing bead progress
 * and the two marker/divider beads at 33 & 66.
 */
export const MiniLoopIndicator: React.FC<MiniLoopIndicatorProps> = React.memo(
  ({ count, strandMode, material }) => {
    const size = 68;
    const visualBeads = strandMode === '33' ? 33 : 36; // 36 clean dots = 3 sections of 12 representing 99
    const filledBeads =
      strandMode === '33'
        ? count % 33 === 0 && count > 0
          ? 33
          : count % 33
        : Math.min(visualBeads, Math.floor((count / 99) * visualBeads));

    const cx = size / 2;
    const cy = size / 2 - 4;
    const rx = 22;
    const ry = 19;

    const dots = [];
    for (let i = 0; i < visualBeads; i++) {
      // Arrange beads around a warm organic loop starting at the bottom imamah junction
      const angle = Math.PI / 2 + ((i + 0.5) / visualBeads) * Math.PI * 2;
      // Subtle heart-like top dimple reminiscent of the draped misbaha photo
      const topPinch = Math.sin(angle) < 0 ? 1 - 0.12 * Math.pow(Math.cos(angle * 2), 2) : 1;
      const x = cx + Math.cos(angle) * rx * topPinch;
      const y = cy + Math.sin(angle) * ry * topPinch;

      const isMarker =
        strandMode === '99' && (i === 11 || i === 23);
      const isFilled = i < filledBeads;

      dots.push({ x, y, isMarker, isFilled, key: i });
    }

    return (
      <View style={styles.wrap} pointerEvents="none">
        <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
          {/* Tiny imamah & golden tassel at bottom of the mini loop */}
          <Path
            d={`M ${cx} ${cy + ry + 1} L ${cx} ${cy + ry + 9}`}
            stroke={material.imamahMid}
            strokeWidth={3.2}
            strokeLinecap="round"
          />
          <Path
            d={`M ${cx} ${cy + ry + 9} L ${cx - 2.5} ${cy + ry + 16} M ${cx} ${cy + ry + 9} L ${cx + 2.5} ${cy + ry + 16}`}
            stroke={material.tasselGoldMid}
            strokeWidth={1.4}
            strokeLinecap="round"
          />

          {dots.map((d) => (
            <Circle
              key={d.key}
              cx={d.x}
              cy={d.y}
              r={d.isMarker ? 2.5 : 1.75}
              fill={
                d.isMarker
                  ? material.accent
                  : d.isFilled
                  ? material.beadMid
                  : material.textMuted
              }
              opacity={d.isMarker ? 0.95 : d.isFilled ? 0.95 : 0.25}
            />
          ))}
        </Svg>
      </View>
    );
  }
);

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
