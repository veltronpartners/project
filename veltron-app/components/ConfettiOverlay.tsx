import { useEffect, useMemo } from 'react';
import { View, StyleSheet, Dimensions } from 'react-native';
import Animated, { useSharedValue, useAnimatedStyle, withDelay, withTiming, Easing } from 'react-native-reanimated';
import { useThemeStore } from '../store/themeStore';

const PARTICLE_COLOURS = ['#E3A31D', '#34331F', '#22C55E', '#3B82F6', '#EF4444', '#FFFFFF', '#7F77DD', '#D4537E'];
const PARTICLE_COUNT = 55;
const AUTO_DISMISS_MS = 3500;
const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

interface ParticleConfig {
  key: number;
  color: string;
  width: number;
  height: number;
  borderRadius: number;
  xStart: number;
  duration: number;
  delay: number;
  rotation: number;
}

function buildParticles(goldOnly: boolean, accentColour: string): ParticleConfig[] {
  const palette = goldOnly ? [accentColour] : PARTICLE_COLOURS;
  return Array.from({ length: PARTICLE_COUNT }, (_, i) => {
    const width = 5 + Math.random() * 7;
    const height = 5 + Math.random() * 7;
    return {
      key: i,
      color: palette[Math.floor(Math.random() * palette.length)]!,
      width,
      height,
      borderRadius: Math.random() > 0.5 ? Math.max(width, height) / 2 : 2,
      xStart: Math.random() * SCREEN_WIDTH,
      duration: 1200 + Math.random() * 1400,
      delay: Math.random() * 500,
      rotation: Math.random() * 720 * (Math.random() > 0.5 ? 1 : -1),
    };
  });
}

function Particle({ config }: { config: ParticleConfig }) {
  const translateY = useSharedValue(-20);
  const rotate = useSharedValue(0);

  useEffect(() => {
    translateY.value = withDelay(
      config.delay,
      withTiming(SCREEN_HEIGHT + 20, { duration: config.duration, easing: Easing.linear })
    );
    rotate.value = withDelay(config.delay, withTiming(config.rotation, { duration: config.duration, easing: Easing.linear }));
  }, []);

  const style = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }, { rotate: `${rotate.value}deg` }],
  }));

  return (
    <Animated.View
      style={[
        {
          position: 'absolute',
          left: config.xStart,
          top: 0,
          width: config.width,
          height: config.height,
          borderRadius: config.borderRadius,
          backgroundColor: config.color,
        },
        style,
      ]}
    />
  );
}

interface ConfettiOverlayProps {
  onComplete?: () => void;
  goldOnly?: boolean;
}

export default function ConfettiOverlay({ onComplete, goldOnly = false }: ConfettiOverlayProps) {
  const accentColour = useThemeStore((s) => s.accentColour);
  const particles = useMemo(() => buildParticles(goldOnly, accentColour), [goldOnly, accentColour]);

  useEffect(() => {
    const timer = setTimeout(() => onComplete?.(), AUTO_DISMISS_MS);
    return () => clearTimeout(timer);
  }, []);

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {particles.map((p) => (
        <Particle key={p.key} config={p} />
      ))}
    </View>
  );
}
