import { useEffect } from 'react';
import { View, StyleSheet } from 'react-native';
import Animated, { useSharedValue, useAnimatedStyle, withRepeat, withTiming, Easing } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { COLOURS } from '../constants/theme';

interface SkeletonCardProps {
  width: number;
  height: number;
  borderRadius?: number;
}

export default function SkeletonCard({ width, height, borderRadius = 12 }: SkeletonCardProps) {
  const shimmer = useSharedValue(-1);

  useEffect(() => {
    shimmer.value = withRepeat(withTiming(1, { duration: 1100, easing: Easing.linear }), -1, false);
  }, []);

  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: shimmer.value * width }],
  }));

  return (
    <View style={[styles.base, { width, height, borderRadius }]}>
      <Animated.View style={[{ position: 'absolute', top: 0, bottom: 0, width: width * 2, left: -width / 2 }, style]}>
        <LinearGradient
          colors={[COLOURS.bg2, COLOURS.card, COLOURS.bg2]}
          start={{ x: 0, y: 0.5 }}
          end={{ x: 1, y: 0.5 }}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    backgroundColor: COLOURS.bg2,
    overflow: 'hidden',
  },
});
