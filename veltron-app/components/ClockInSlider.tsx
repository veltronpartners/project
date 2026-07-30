import { useCallback, useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, LayoutChangeEvent } from 'react-native';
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

const HANDLE_SIZE = 44;
const EDGE_INSET = 5;
// Physics values — exact, do not change.
const COMPLETION_THRESHOLD = 0.95;
const SPRING_CONFIG = { mass: 1, damping: 12, stiffness: 180 };
const ICON_MORPH_MS = 400;

interface ClockInSliderProps {
  onClockIn: () => void;
  completed: boolean;
}

export default function ClockInSlider({ onClockIn, completed }: ClockInSliderProps) {
  // Captured once: were we already done *before* this screen mounted, vs.
  // completed live via the gesture just now. The two need different UI —
  // a static "done today" state needs no animation at all.
  const alreadyDoneAtMount = useRef(completed).current;
  const accentColour = useThemeStore((s) => s.accentColour);

  const [trackWidth, setTrackWidth] = useState(0);
  const [justCompleted, setJustCompleted] = useState(false);

  const translateX = useSharedValue(0);
  const iconProgress = useSharedValue(0); // 0 = arrow, 1 = checkmark
  const maxTranslate = Math.max(trackWidth - HANDLE_SIZE - EDGE_INSET * 2, 1);

  useEffect(() => {
    if (alreadyDoneAtMount && trackWidth > 0) {
      translateX.value = maxTranslate;
      iconProgress.value = 1;
    }
  }, [alreadyDoneAtMount, trackWidth]);

  const handleLayout = (e: LayoutChangeEvent) => {
    setTrackWidth(e.nativeEvent.layout.width);
  };

  const triggerComplete = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    setJustCompleted(true);
    setTimeout(() => onClockIn(), ICON_MORPH_MS);
  }, [onClockIn]);

  const pan = Gesture.Pan()
    .enabled(!alreadyDoneAtMount && !justCompleted)
    .onChange((event) => {
      const next = translateX.value + event.changeX;
      translateX.value = Math.max(0, Math.min(next, maxTranslate));
    })
    .onEnd(() => {
      if (translateX.value >= maxTranslate * COMPLETION_THRESHOLD) {
        translateX.value = withSpring(maxTranslate, SPRING_CONFIG);
        iconProgress.value = withTiming(1, { duration: ICON_MORPH_MS });
        runOnJS(triggerComplete)();
      } else {
        translateX.value = withSpring(0, SPRING_CONFIG);
      }
    });

  const handleStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
  }));

  const fillStyle = useAnimatedStyle(() => ({
    width: translateX.value + HANDLE_SIZE + EDGE_INSET,
  }));

  const textStyle = useAnimatedStyle(() => ({
    opacity: alreadyDoneAtMount ? 1 : interpolate(translateX.value, [0, maxTranslate * 0.5], [1, 0], Extrapolation.CLAMP),
  }));

  const arrowIconStyle = useAnimatedStyle(() => ({
    opacity: 1 - iconProgress.value,
  }));

  const checkIconStyle = useAnimatedStyle(() => ({
    opacity: iconProgress.value,
  }));

  const label = alreadyDoneAtMount ? 'Clocked in today ✓' : justCompleted ? 'Clocked in!' : 'Slide to clock in';

  return (
    <View style={styles.container} onLayout={handleLayout}>
      <Animated.View style={[styles.fill, fillStyle, { backgroundColor: accentColour }]} />
      <Animated.Text style={[styles.label, textStyle]}>{label}</Animated.Text>
      <GestureDetector gesture={pan}>
        <Animated.View
          style={[styles.handle, handleStyle, { backgroundColor: accentColour }]}
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel="Clock in slider"
          accessibilityHint="Slide right to clock in for the day"
          accessibilityState={{ disabled: alreadyDoneAtMount || justCompleted }}
        >
          <Animated.Text style={[styles.handleIcon, styles.handleIconOverlay, arrowIconStyle]}>→</Animated.Text>
          <Animated.Text style={[styles.handleIcon, styles.handleIconOverlay, checkIconStyle]}>✓</Animated.Text>
        </Animated.View>
      </GestureDetector>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    height: 52,
    borderRadius: 18,
    backgroundColor: COLOURS.dark,
    justifyContent: 'center',
    overflow: 'hidden',
  },
  fill: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    backgroundColor: COLOURS.gold,
    opacity: 0.15,
  },
  label: {
    position: 'absolute',
    width: '100%',
    textAlign: 'center',
    fontSize: FONT_SIZES.lg,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  handle: {
    position: 'absolute',
    left: EDGE_INSET,
    top: 4,
    width: HANDLE_SIZE,
    height: HANDLE_SIZE,
    borderRadius: 10,
    backgroundColor: COLOURS.gold,
    alignItems: 'center',
    justifyContent: 'center',
  },
  handleIcon: {
    fontSize: 20,
    fontWeight: '700',
    color: COLOURS.dark,
  },
  handleIconOverlay: {
    position: 'absolute',
  },
});
