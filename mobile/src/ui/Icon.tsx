import React from 'react';
import Svg, { Path } from 'react-native-svg';
import { icons } from './icons';
import { colors } from './theme';

export function Icon({
  name,
  size = 22,
  color = colors.text2,
  width = 1.8,
}: {
  name: string;
  size?: number;
  color?: string;
  width?: number;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d={icons[name] || icons.table}
        stroke={color}
        strokeWidth={width}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}
