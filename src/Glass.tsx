import { GlassView, isLiquidGlassAvailable } from 'expo-glass-effect';
import { View, type ColorValue, type ViewProps } from 'react-native';

const liquid = isLiquidGlassAvailable();

type Props = ViewProps & {
  /** Background where Liquid Glass is not available: Android and iOS before 26. */
  fallback: ColorValue;
  tint?: ColorValue;
};

export function Glass({ fallback, tint, style, ...props }: Props) {
  if (liquid) return <GlassView isInteractive tintColor={tint as string} style={style} {...props} />;
  return <View style={[{ backgroundColor: tint ?? fallback }, style]} {...props} />;
}
