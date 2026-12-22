import React from 'react';
import { View, Pressable, ViewStyle, StyleProp, StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { COLORS, RADIUS, EFFECTS, GRADIENTS } from '@/constants/theme';
import * as rs from '@/lib/responsive';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

interface GlassCardProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  hasBorder?: boolean;
  borderColors?: string[];
  onPress?: () => void;
  borderRadius?: number;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  accessibilityRole?: string;
}

const GlassCard: React.FC<GlassCardProps> = ({
  children,
  style,
  hasBorder = true,
  borderColors = [...GRADIENTS.neonBorder],
  onPress,
  borderRadius = RADIUS.card,
  accessibilityLabel,
  accessibilityHint,
  accessibilityRole = 'button',
}) => {
  const scale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const handlePressIn = () => {
    if (onPress) {
      scale.value = withSpring(0.98, { damping: 15, stiffness: 300 });
    }
  };

  const handlePressOut = () => {
    if (onPress) {
      scale.value = withSpring(1, { damping: 15, stiffness: 300 });
    }
  };

  const innerStyle: ViewStyle = {
    backgroundColor: EFFECTS.glassFill,
    borderRadius: hasBorder ? borderRadius - 1 : borderRadius,
    overflow: 'hidden',
  };

  const content = (
    <>
      {hasBorder ? (
        <LinearGradient
          colors={borderColors as [string, string, ...string[]]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.borderGradient, { borderRadius }]}
        >
          <View style={[innerStyle, styles.innerCard, style]}>
            {children}
          </View>
        </LinearGradient>
      ) : (
        <View style={[innerStyle, style]}>{children}</View>
      )}
    </>
  );

  if (onPress) {
    return (
      <AnimatedPressable
        onPress={onPress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        style={animatedStyle}
        accessibilityRole={accessibilityRole as any}
        accessibilityLabel={accessibilityLabel}
        accessibilityHint={accessibilityHint}
      >
        {content}
      </AnimatedPressable>
    );
  }

  return <View>{content}</View>;
};

const styles = StyleSheet.create({
  borderGradient: {
    padding: rs.ms(1),
  },
  innerCard: {
    flex: 1,
  },
});

export default GlassCard;
