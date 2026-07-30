import { ReactNode, useCallback, useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
  runOnJS,
  interpolate,
  Extrapolation,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { COLOURS, FONT_SIZES } from '../constants/theme';
import { useThemeStore } from '../store/themeStore';

const ACTIVATION_DELAY = 200;
const BLOOM_CONFIG = { mass: 1, damping: 14, stiffness: 200 };
const WEDGE_RADIUS = 90;
const WEDGE_SIZE = 48;

export interface WheelAction {
  icon: string;
  label: string;
  action: string;
}

interface RadialWheelProps {
  actions: WheelAction[];
  onSelect: (action: string) => void;
  children: ReactNode;
}

function Wedge({
  action,
  index,
  count,
  activeWedge,
}: {
  action: WheelAction;
  index: number;
  count: number;
  activeWedge: ReturnType<typeof useSharedValue<number>>;
}) {
  const angle = (index / count) * 2 * Math.PI - Math.PI / 2;
  const x = Math.cos(angle) * WEDGE_RADIUS;
  const y = Math.sin(angle) * WEDGE_RADIUS;
  const accentColour = useThemeStore((s) => s.accentColour);

  const style = useAnimatedStyle(() => {
    const isActive = activeWedge.value === index;
    return {
      transform: [{ scale: withTiming(isActive ? 1.15 : 1, { duration: 120 }) }],
      backgroundColor: isActive ? accentColour : COLOURS.dark,
    };
  });

  return (
    <View
      style={[styles.wedgeSlot, { left: 100 + x - WEDGE_SIZE / 2, top: 100 + y - WEDGE_SIZE / 2 }]}
      accessible
      accessibilityRole="button"
      accessibilityLabel={action.label}
    >
      <Animated.View style={[styles.wedge, style]}>
        <Text style={styles.wedgeIcon}>{action.icon}</Text>
      </Animated.View>
      <Text style={styles.wedgeLabel} numberOfLines={1}>
        {action.label}
      </Text>
    </View>
  );
}

export default function RadialWheel({ actions, onSelect, children }: RadialWheelProps) {
  const originX = useSharedValue(0);
  const originY = useSharedValue(0);
  const bloom = useSharedValue(0);
  const activeWedge = useSharedValue(-1);
  const wheelStyleVisible = useSharedValue(false);

  const openHaptic = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }, []);

  const rotaryHaptic = useCallback(() => {
    Haptics.selectionAsync();
  }, []);

  const handleSelect = useCallback(
    (index: number) => {
      if (index < 0 || index >= actions.length) return;
      onSelect(actions[index]!.action);
    },
    [actions, onSelect]
  );

  // Local mirror of bloom > 0 so we know whether to mount the wheel's JSX at
  // all (a shared value alone can't gate conditional rendering from the JS thread).
  const [isWheelMounted, setIsWheelMounted] = useState(false);
  const showWheel = useCallback(() => setIsWheelMounted(true), []);
  const hideWheel = useCallback(() => setIsWheelMounted(false), []);

  const actionCount = actions.length;

  const longPress = Gesture.LongPress()
    .minDuration(ACTIVATION_DELAY)
    .onStart((e) => {
      originX.value = e.x;
      originY.value = e.y;
      activeWedge.value = -1;
      bloom.value = withSpring(1, BLOOM_CONFIG);
      runOnJS(showWheel)();
      runOnJS(openHaptic)();
    });

  const pan = Gesture.Pan()
    .onChange((e) => {
      if (bloom.value < 0.5 || actionCount === 0) return;
      const fingerX = e.translationX;
      const fingerY = e.translationY;
      const angle = Math.atan2(fingerY, fingerX);
      const normalized = ((angle + Math.PI / 2 + Math.PI * 2) % (Math.PI * 2)) / (Math.PI * 2);
      const wedgeIndex = Math.floor(normalized * actionCount) % actionCount;
      if (wedgeIndex !== activeWedge.value) {
        activeWedge.value = wedgeIndex;
        runOnJS(rotaryHaptic)();
      }
    })
    .onEnd(() => {
      if (bloom.value > 0.5) {
        runOnJS(handleSelect)(activeWedge.value);
      }
      bloom.value = withTiming(0, { duration: 150 });
      runOnJS(hideWheel)();
    });

  const composed = Gesture.Simultaneous(longPress, pan);

  const containerStyle = useAnimatedStyle(() => ({
    left: originX.value - 100,
    top: originY.value - 100,
    opacity: bloom.value,
    transform: [{ scale: interpolate(bloom.value, [0, 1], [0.4, 1], Extrapolation.CLAMP) }],
  }));

  return (
    <GestureDetector gesture={composed}>
      <View style={styles.root}>
        {children}
        {isWheelMounted && (
          <Animated.View style={[styles.wheelContainer, containerStyle]} pointerEvents="none">
            {actions.map((action, index) => (
              <Wedge key={action.action} action={action} index={index} count={actionCount} activeWedge={activeWedge} />
            ))}
          </Animated.View>
        )}
      </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  wheelContainer: {
    position: 'absolute',
    width: 200,
    height: 200,
  },
  wedgeSlot: {
    position: 'absolute',
    width: WEDGE_SIZE,
    alignItems: 'center',
  },
  wedge: {
    width: WEDGE_SIZE,
    height: WEDGE_SIZE,
    borderRadius: WEDGE_SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  wedgeIcon: {
    fontSize: 20,
  },
  wedgeLabel: {
    marginTop: 4,
    fontSize: FONT_SIZES.sm,
    color: COLOURS.text1,
    fontWeight: '600',
    textAlign: 'center',
  },
});
