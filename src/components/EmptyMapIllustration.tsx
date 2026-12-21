import React from 'react';
import { View } from 'react-native';
import Svg, {
  Circle,
  Ellipse,
  G,
  Path,
  Rect,
} from 'react-native-svg';

interface EmptyMapIllustrationProps {
  width?: number;
  height?: number;
}

/**
 * Original mini-map vignette for the empty state: a soft sheet with contour
 * lines, a small area polygon, a route with nodes, and a clay location pin.
 */
export function EmptyMapIllustration({
  width = 246,
  height = 128,
}: EmptyMapIllustrationProps) {
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ width, height }}
    >
      <Svg width="100%" height="100%" viewBox="0 0 264 136" fill="none">
        <Rect
          x="4"
          y="6"
          width="256"
          height="124"
          rx="26"
          fill="var(--pk-illus-paper)"
          stroke="var(--pk-illus-border)"
          strokeWidth="1"
        />

        {/* Faint topo contours */}
        <G opacity="0.9">
          <Path
            d="M22 44C38 25 76 22 100 35C122 47 120 68 95 73C73 77 56 69 55 57"
            stroke="var(--pk-illus-contour)"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <Path
            d="M15 55C34 32 74 28 98 41"
            stroke="var(--pk-illus-contour-soft)"
            strokeWidth="1.3"
            strokeLinecap="round"
          />
          <Path
            d="M212 104C229 99 241 87 246 72"
            stroke="var(--pk-illus-contour)"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <Path
            d="M222 113C237 108 247 99 253 86"
            stroke="var(--pk-illus-contour-soft)"
            strokeWidth="1.3"
            strokeLinecap="round"
          />
        </G>

        {/* Dotted survey grid */}
        <G fill="var(--pk-illus-dot)" opacity="0.85">
          <Circle cx="35" cy="102" r="1.3" />
          <Circle cx="49" cy="108" r="1.3" />
          <Circle cx="63" cy="114" r="1.3" />
          <Circle cx="141" cy="31" r="1.3" />
          <Circle cx="155" cy="31" r="1.3" />
          <Circle cx="169" cy="31" r="1.3" />
          <Circle cx="220" cy="102" r="1.3" />
        </G>

        {/* Area polygon */}
        <Path
          d="M158 43L208 32L232 60L211 89L168 79Z"
          fill="var(--pk-illus-area-fill)"
          fillOpacity="0.92"
          stroke="var(--pk-illus-area-stroke)"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <Circle cx="158" cy="43" r="3.4" fill="var(--pk-illus-node)" stroke="var(--pk-illus-area-stroke)" strokeWidth="2" />
        <Circle cx="208" cy="32" r="3.4" fill="var(--pk-illus-node)" stroke="var(--pk-illus-area-stroke)" strokeWidth="2" />
        <Circle cx="232" cy="60" r="3.4" fill="var(--pk-illus-node)" stroke="var(--pk-illus-area-stroke)" strokeWidth="2" />
        <Circle cx="211" cy="89" r="3.4" fill="var(--pk-illus-node)" stroke="var(--pk-illus-area-stroke)" strokeWidth="2" />
        <Circle cx="168" cy="79" r="3.4" fill="var(--pk-illus-node)" stroke="var(--pk-illus-area-stroke)" strokeWidth="2" />

        {/* Route with casing */}
        <Path
          d="M38 96C60 104 74 104 91 93C106 83 118 72 136 76C151 80 157 91 178 86"
          stroke="var(--pk-illus-node)"
          strokeWidth="7"
          strokeLinecap="round"
        />
        <Path
          d="M38 96C60 104 74 104 91 93C106 83 118 72 136 76C151 80 157 91 178 86"
          stroke="var(--pk-illus-route)"
          strokeWidth="2.6"
          strokeLinecap="round"
        />
        <Circle cx="38" cy="96" r="4.3" fill="var(--pk-illus-node)" stroke="var(--pk-illus-route)" strokeWidth="2.4" />
        <Circle cx="136" cy="76" r="4.3" fill="var(--pk-illus-node)" stroke="var(--pk-illus-route)" strokeWidth="2.4" />
        <Circle cx="178" cy="86" r="4.3" fill="var(--pk-illus-node)" stroke="var(--pk-illus-route)" strokeWidth="2.4" />

        {/* Location pin with soft shadow */}
        <Ellipse cx="105" cy="82" rx="12" ry="4" fill="#0D3B2F" opacity="0.12" />
        <Path
          d="M105 27C94.5 27 86 35.5 86 46C86 60.2 105 81 105 81C105 81 124 60.2 124 46C124 35.5 115.5 27 105 27Z"
          fill="var(--pk-illus-pin)"
          stroke="var(--pk-illus-node)"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        <Circle cx="105" cy="46" r="6.4" fill="var(--pk-illus-node)" />
        <Circle cx="105" cy="46" r="2.8" fill="var(--pk-illus-pin)" />

        {/* Tiny compass */}
        <G opacity="0.9">
          <Circle cx="226" cy="111" r="10" fill="var(--pk-illus-node)" stroke="var(--pk-illus-compass-border)" strokeWidth="1" />
          <Path d="M226 104.2L229 111H223L226 104.2Z" fill="var(--pk-illus-compass)" />
          <Path d="M226 117.8L223 111H229L226 117.8Z" fill="var(--pk-illus-compass-border)" />
        </G>
      </Svg>
    </View>
  );
}
