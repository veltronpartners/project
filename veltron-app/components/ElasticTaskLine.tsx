import { useCallback, useRef } from 'react';
import { View, Text, Pressable, StyleSheet, findNodeHandle } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  useAnimatedProps,
  withSpring,
  withTiming,
  withSequence,
  runOnJS,
  SharedValue,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import * as Haptics from 'expo-haptics';
import StaffAvatar from './StaffAvatar';
import { COLOURS, FONT_SIZES } from '../constants/theme';
import { useThemeStore } from '../store/themeStore';

const ASSIGN_THRESHOLD = 60;
const WOBBLE_SPRING = { mass: 1, damping: 8, stiffness: 300 };
const AnimatedPath = Animated.createAnimatedComponent(Path);

export interface AssignableTask {
  id: string;
  title: string;
  dueDate: string | null;
}

export interface AssignTarget {
  id: string;
  label: string;
  avatarUrl: string | null;
  avatarBg: string;
  avatarFg: string;
}

interface ElasticTaskLineProps {
  tasks: AssignableTask[];
  targets: AssignTarget[];
  onAssign: (taskId: string, targetId: string) => void;
  onComplete: (taskId: string) => void;
}

export default function ElasticTaskLine({ tasks, targets, onAssign, onComplete }: ElasticTaskLineProps) {
  const rootRef = useRef<View>(null);
  const targetRefs = useRef<(View | null)[]>([]);
  const targetXs = useSharedValue<number[]>([]);
  const targetYs = useSharedValue<number[]>([]);

  const measureTargets = useCallback(() => {
    const rootHandle = findNodeHandle(rootRef.current);
    if (!rootHandle) return;

    const xs: number[] = new Array(targets.length).fill(0);
    const ys: number[] = new Array(targets.length).fill(0);

    targetRefs.current.forEach((ref, i) => {
      ref?.measureLayout(
        rootHandle,
        (left, top, width, height) => {
          xs[i] = left + width / 2;
          ys[i] = top + height / 2;
          targetXs.value = [...xs];
          targetYs.value = [...ys];
        },
        () => {}
      );
    });
  }, [targets.length]);

  return (
    <View ref={rootRef} style={styles.root}>
      {tasks.map((task) => (
        <TaskRow
          key={task.id}
          task={task}
          targets={targets}
          targetXs={targetXs}
          targetYs={targetYs}
          rootRef={rootRef}
          onAssign={onAssign}
          onComplete={onComplete}
        />
      ))}

      <View style={styles.targetRow}>
        {targets.map((target, i) => (
          <View
            key={target.id}
            ref={(ref) => {
              targetRefs.current[i] = ref;
            }}
            onLayout={measureTargets}
            style={styles.targetSlot}
          >
            <StaffAvatar userId={target.id} size={40} avatarUrl={target.avatarUrl} avatarBg={target.avatarBg} avatarFg={target.avatarFg} name={target.label} />
            <Text style={styles.targetLabel} numberOfLines={1}>
              {target.label}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

function TaskRow({
  task,
  targets,
  targetXs,
  targetYs,
  rootRef,
  onAssign,
  onComplete,
}: {
  task: AssignableTask;
  targets: AssignTarget[];
  targetXs: SharedValue<number[]>;
  targetYs: SharedValue<number[]>;
  rootRef: React.RefObject<View | null>;
  onAssign: (taskId: string, targetId: string) => void;
  onComplete: (taskId: string) => void;
}) {
  const cardRef = useRef<View>(null);
  const accentColour = useThemeStore((s) => s.accentColour);
  const startX = useSharedValue(0);
  const startY = useSharedValue(0);
  const fingerX = useSharedValue(0);
  const fingerY = useSharedValue(0);
  const isDragging = useSharedValue(false);
  const nearestTargetIndex = useSharedValue(-1);
  const rotateX = useSharedValue(0);
  const rotateY = useSharedValue(0);
  const lineOpacity = useSharedValue(0);

  const beginDrag = useCallback(() => {
    const rootHandle = findNodeHandle(rootRef.current);
    if (!rootHandle) return;
    cardRef.current?.measureLayout(
      rootHandle,
      (left, top, width, height) => {
        startX.value = left + width - 24;
        startY.value = top + height / 2;
        fingerX.value = startX.value;
        fingerY.value = startY.value;
        isDragging.value = true;
        lineOpacity.value = withTiming(1, { duration: 100 });
      },
      () => {}
    );
  }, []);

  const completeAssign = useCallback(
    (targetIndex: number) => {
      const target = targets[targetIndex];
      if (!target) return;
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
      onAssign(task.id, target.id);
    },
    [task.id, targets, onAssign]
  );

  const pan = Gesture.Pan()
    .onBegin(() => {
      runOnJS(beginDrag)();
    })
    .onChange((e) => {
      if (!isDragging.value) return;
      fingerX.value += e.changeX;
      fingerY.value += e.changeY;

      let nearestIndex = -1;
      let nearestDist = ASSIGN_THRESHOLD;
      for (let i = 0; i < targetXs.value.length; i++) {
        const dx = targetXs.value[i]! - fingerX.value;
        const dy = targetYs.value[i]! - fingerY.value;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < nearestDist) {
          nearestDist = dist;
          nearestIndex = i;
        }
      }
      nearestTargetIndex.value = nearestIndex;
    })
    .onEnd(() => {
      isDragging.value = false;
      lineOpacity.value = withTiming(0, { duration: 150 });

      if (nearestTargetIndex.value >= 0) {
        runOnJS(completeAssign)(nearestTargetIndex.value);
      } else {
        rotateX.value = withSequence(withTiming(3, { duration: 60 }), withTiming(-3, { duration: 60 }), withSpring(0, WOBBLE_SPRING));
        rotateY.value = withSequence(withTiming(-3, { duration: 60 }), withTiming(3, { duration: 60 }), withSpring(0, WOBBLE_SPRING));
      }
      nearestTargetIndex.value = -1;
    });

  const cardStyle = useAnimatedStyle(() => ({
    transform: [{ perspective: 400 }, { rotateX: `${rotateX.value}deg` }, { rotateY: `${rotateY.value}deg` }],
  }));

  const lineContainerStyle = useAnimatedStyle(() => ({
    opacity: lineOpacity.value,
  }));

  const animatedPathProps = useAnimatedProps(() => {
    const midX = (startX.value + fingerX.value) / 2;
    const midY = (startY.value + fingerY.value) / 2;
    const dx = fingerX.value - startX.value;
    const dy = fingerY.value - startY.value;
    const distance = Math.sqrt(dx * dx + dy * dy);
    return {
      d: `M ${startX.value} ${startY.value} Q ${midX} ${midY} ${fingerX.value} ${fingerY.value}`,
      strokeWidth: Math.max(1, 4 - distance / 100),
    };
  });

  return (
    <>
      <Animated.View ref={cardRef} style={[styles.taskCard, cardStyle]}>
        <Pressable style={styles.completeButton} onPress={() => onComplete(task.id)} hitSlop={8}>
          <Text style={styles.completeButtonIcon}>○</Text>
        </Pressable>
        <View style={styles.taskTextBlock}>
          <Text style={styles.taskTitle}>{task.title}</Text>
          {task.dueDate && <Text style={styles.taskDue}>{task.dueDate}</Text>}
        </View>
        <GestureDetector gesture={pan}>
          <View style={styles.dragHandle}>
            <Text style={styles.dragHandleIcon}>⠿</Text>
          </View>
        </GestureDetector>
      </Animated.View>

      <Animated.View style={[StyleSheet.absoluteFill, lineContainerStyle]} pointerEvents="none">
        <Svg style={StyleSheet.absoluteFill}>
          <AnimatedPath animatedProps={animatedPathProps} stroke={accentColour} fill="none" />
        </Svg>
      </Animated.View>
    </>
  );
}

const styles = StyleSheet.create({
  root: {
    position: 'relative',
  },
  taskCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLOURS.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLOURS.border,
    padding: 12,
    marginBottom: 10,
  },
  completeButton: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 4,
  },
  completeButtonIcon: {
    fontSize: 18,
    color: COLOURS.text3,
  },
  taskTextBlock: {
    flex: 1,
  },
  taskTitle: {
    fontSize: FONT_SIZES.md,
    color: COLOURS.text1,
  },
  taskDue: {
    marginTop: 2,
    fontSize: FONT_SIZES.sm,
    color: COLOURS.text2,
  },
  dragHandle: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dragHandleIcon: {
    fontSize: 18,
    color: COLOURS.text3,
  },
  targetRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 4,
  },
  targetSlot: {
    alignItems: 'center',
    width: 56,
  },
  targetLabel: {
    marginTop: 4,
    fontSize: FONT_SIZES.sm,
    color: COLOURS.text2,
    textAlign: 'center',
  },
});
