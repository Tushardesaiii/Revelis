import {
  useSharedValue,
  withSpring,
  withTiming,
  type SharedValue,
  type WithSpringConfig,
  type WithTimingConfig,
} from 'react-native-reanimated';

interface AnimatedValueControls {
  value: SharedValue<number>;
  spring: (to: number, config?: WithSpringConfig) => void;
  timing: (to: number, config?: WithTimingConfig) => void;
  set: (to: number) => void;
}

const defaultSpring: WithSpringConfig = {
  damping: 15,
  stiffness: 150,
  mass: 1,
};

const defaultTiming: WithTimingConfig = {
  duration: 300,
};

export function useAnimatedValue(initial: number = 0): AnimatedValueControls {
  const value = useSharedValue(initial);

  const spring = (to: number, config?: WithSpringConfig) => {
    value.value = withSpring(to, { ...defaultSpring, ...config } as any);
  };

  const timing = (to: number, config?: WithTimingConfig) => {
    value.value = withTiming(to, { ...defaultTiming, ...config });
  };

  const set = (to: number) => {
    value.value = to;
  };

  return { value, spring, timing, set };
}
