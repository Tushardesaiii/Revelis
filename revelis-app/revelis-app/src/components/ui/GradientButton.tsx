import React, { useEffect, useState } from 'react';
import { Pressable, ActivityIndicator, ViewStyle, StyleSheet, View } from 'react-native';
import { Text } from '@/components/ui/AppText';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withRepeat,
  withTiming,
  Easing,
} from 'react-native-reanimated';
import * as haptics from '@/lib/haptics';
import { COLORS, SPACING, HOLO_SHIMMER } from '@/constants/theme';
import * as rs from '@/lib/responsive';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

type ButtonSize = 'sm' | 'md' | 'lg';
type ButtonVariant = 'primary' | 'outline';

interface GradientButtonProps {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  size?: ButtonSize;
  fullWidth?: boolean;
  icon?: React.ReactNode;
  variant?: ButtonVariant;
  /** Override the gradient edge colours (defaults to the restrained grey edge). */
  borderColors?: readonly string[];
  /** Continuously rotate the gradient edge for a shimmering border. */
  shimmer?: boolean;
  /** Signature holographic shimmer sweep (the "Send OTP" effect). Implies shimmer. */
  holo?: boolean;
}

const SIZE_MAP: Record<ButtonSize, number> = {
  sm: 44,
  md: 52,
  lg: 58,
};

const FONT_MAP: Record<ButtonSize, number> = {
  sm: 15,
  md: 17,
  lg: 17,
};

/**
 * Restrained "onboarding" CTA: deep-black fill with a thin diagonal
 * gradient edge — the same premium treatment as OnboardingButton.
 * The colourful filled gradient has been retired so every primary
 * action across the app matches the onboarding / login / vibe screens.
 */
const PRIMARY_BORDER = [
  'rgba(10,10,15,0)',
  'rgba(30,30,38,0.8)',
  'rgba(55,55,65,1)',
  'rgba(70,70,82,1)',
  'rgba(55,55,65,1)',
  'rgba(30,30,38,0.8)',
  'rgba(10,10,15,0)',
] as const;

const GradientButton: React.FC<GradientButtonProps> = ({
  title,
  onPress,
  disabled = false,
  loading = false,
  size = 'md',
  fullWidth = false,
  icon,
  variant = 'primary',
  borderColors: borderColorsProp,
  shimmer = false,
  holo = false,
}) => {
  const scale = useSharedValue(1);
  const rotation = useSharedValue(0);
  const [shimmerW, setShimmerW] = useState(0);

  // `holo` always animates; the sweep is calmer (4800ms) to match the Send OTP CTA.
  const animateShimmer = shimmer || holo;

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  useEffect(() => {
    if (!animateShimmer) return;
    rotation.value = withRepeat(
      withTiming(360, { duration: holo ? 4800 : 3000, easing: Easing.linear }),
      -1,
      false,
    );
  }, [animateShimmer, holo]);

  const spinStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${rotation.value}deg` }],
  }));

  const handlePressIn = () => {
    scale.value = withSpring(0.97, { damping: 15, stiffness: 300 });
  };

  const handlePressOut = () => {
    scale.value = withSpring(1, { damping: 15, stiffness: 300 });
  };

  const handlePress = () => {
    if (disabled || loading) return;
    haptics.tap();
    onPress();
  };

  const height = SIZE_MAP[size];
  const fontSize = FONT_MAP[size];
  const radius = height / 2;

  // Square that fully covers the button at any rotation angle.
  const shimmerDiag =
    animateShimmer && shimmerW > 0
      ? Math.ceil(Math.sqrt(shimmerW * shimmerW + height * height)) + 8
      : 0;

  const containerStyle: ViewStyle = {
    height,
    borderRadius: radius,
    overflow: 'hidden',
    opacity: disabled ? 0.4 : 1,
    ...(fullWidth ? { alignSelf: 'stretch' as const } : { alignSelf: 'flex-start' as const }),
  };

  const innerContent = (
    <View style={styles.contentRow}>
      {loading ? (
        <ActivityIndicator color={COLORS.textPrimary} size="small" />
      ) : (
        <>
          {icon && <View style={styles.iconWrap}>{icon}</View>}
          <Text style={[styles.label, { fontSize }]} numberOfLines={1}>
            {title}
          </Text>
        </>
      )}
    </View>
  );

  // `holo` forces the signature holographic sweep; otherwise honour an explicit
  // override, else the restrained grey edge.
  const borderColors = holo ? HOLO_SHIMMER : (borderColorsProp ?? PRIMARY_BORDER);

  return (
    <Animated.View style={[animatedStyle, fullWidth && styles.fullWidth]}>
      <AnimatedPressable
        onPress={handlePress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        disabled={disabled || loading}
        style={containerStyle}
        onLayout={
          animateShimmer
            ? (e) => setShimmerW(e.nativeEvent.layout.width)
            : undefined
        }
        accessibilityRole="button"
        accessibilityLabel={loading ? `${title}, loading` : title}
        accessibilityState={{ disabled: disabled || loading }}
      >
        {animateShimmer ? (
          shimmerDiag > 0 && (
            <Animated.View
              pointerEvents="none"
              style={[
                {
                  position: 'absolute',
                  width: shimmerDiag,
                  height: shimmerDiag,
                  left: (shimmerW - shimmerDiag) / 2,
                  top: (height - shimmerDiag) / 2,
                },
                spinStyle,
              ]}
            >
              <LinearGradient
                colors={borderColors as unknown as [string, string, ...string[]]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={{ width: shimmerDiag, height: shimmerDiag }}
              />
            </Animated.View>
          )
        ) : (
          <LinearGradient
            colors={borderColors as unknown as [string, string, ...string[]]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
        )}
        <View
          style={[
            styles.inner,
            { height: height - 3, borderRadius: radius - 1.5 },
          ]}
        >
          {innerContent}
        </View>
      </AnimatedPressable>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  fullWidth: {
    alignSelf: 'stretch',
  },
  inner: {
    alignSelf: 'stretch',
    margin: rs.ms(1.5),
    backgroundColor: '#0D0D0F',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: SPACING.xl,
  },
  contentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconWrap: {
    marginRight: SPACING.sm,
  },
  label: {
    color: '#E8E8F2',
    fontWeight: '600',
    fontFamily: 'Poppins_600SemiBold',
    letterSpacing: 0.3,
  },
});

export default GradientButton;
