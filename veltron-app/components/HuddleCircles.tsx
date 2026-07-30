import { useCallback, useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, Dimensions } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  useAnimatedReaction,
  useAnimatedProps,
  withSpring,
  runOnJS,
  SharedValue,
} from 'react-native-reanimated';
import Svg, { Line } from 'react-native-svg';
import * as Haptics from 'expo-haptics';
import { supabase } from '../lib/supabase';
import { fetchStaffMembers, StaffMember } from '../lib/staff';
import { sendPushNotification } from '../lib/notify';
import StaffAvatar from './StaffAvatar';
import { COLOURS, FONT_SIZES } from '../constants/theme';
import { useThemeStore } from '../store/themeStore';
import LoadingSpinner from './LoadingSpinner';

const CIRCLE_SIZE = 64;
const SNAP_DISTANCE = 45;
const SNAP_SPRING = { mass: 1, damping: 16, stiffness: 220 };
const UNSNAP_VELOCITY = 500;
const LONG_PRESS_MS = 150;
const AnimatedLine = Animated.createAnimatedComponent(Line);

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const GRID_COLUMNS = 3;

export default function HuddleCircles() {
  const [staff, setStaff] = useState<StaffMember[] | null>(null);

  useEffect(() => {
    fetchStaffMembers().then(setStaff);
  }, []);

  if (!staff) {
    return (
      <View style={styles.loadingContainer}>
        <LoadingSpinner />
      </View>
    );
  }

  return <HuddleCanvas key={staff.length} staff={staff} />;
}

function HuddleCanvas({ staff }: { staff: StaffMember[] }) {
  const count = staff.length;
  const accentColour = useThemeStore((s) => s.accentColour);

  // One shared value per circle so each can be individually spring-animated —
  // a single shared value holding an array of {x,y} pairs can't drive
  // per-element withSpring the way individual shared values can.
  /* eslint-disable react-hooks/rules-of-hooks */
  const xs = staff.map((_, i) => useSharedValue((i % GRID_COLUMNS) * 100 + 40));
  const ys = staff.map((_, i) => useSharedValue(Math.floor(i / GRID_COLUMNS) * 100 + 40));
  /* eslint-enable react-hooks/rules-of-hooks */

  const groupIds = useSharedValue<number[]>(staff.map((_, i) => i));
  const nextGroupId = useSharedValue(count);
  const notifiedGroupsRef = useRef(new Set<string>());
  const [huddleLabel, setHuddleLabel] = useState<{ x: number; y: number } | null>(null);

  const snapHaptic = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  }, []);

  const createHuddleChannel = useCallback(
    async (memberIds: string[]) => {
      const { data: userData } = await supabase.auth.getUser();
      const creatorId = userData.user?.id;
      if (!creatorId) return;

      const { data: channel, error } = await supabase
        .from('chat_channels')
        .insert({ type: 'huddle', created_by: creatorId, name: 'Huddle' })
        .select('id')
        .single();
      if (error || !channel) return;

      await supabase
        .from('chat_channel_members')
        .insert(memberIds.map((userId) => ({ channel_id: channel.id, user_id: userId })));

      await sendPushNotification({
        userIds: memberIds,
        title: 'Huddle',
        body: "You've been pulled into a huddle",
      });
    },
    []
  );

  const checkHuddleFormation = useCallback(
    (memberIndices: number[]) => {
      if (memberIndices.length < 3) return;
      const memberIds = memberIndices.map((i) => staff[i]!.id).sort();
      const key = memberIds.join(',');
      if (notifiedGroupsRef.current.has(key)) return;
      notifiedGroupsRef.current.add(key);

      const avgX = memberIndices.reduce((sum, i) => sum + xs[i]!.value, 0) / memberIndices.length;
      const avgY = memberIndices.reduce((sum, i) => sum + ys[i]!.value, 0) / memberIndices.length;
      setHuddleLabel({ x: avgX, y: avgY - 50 });

      createHuddleChannel(memberIds);
    },
    [staff, createHuddleChannel]
  );

  // Runs whenever any circle's position changes — the summed positions act
  // as a cheap "did anything move" signal for the reaction to key off.
  useAnimatedReaction(
    () => xs.reduce((a, sv) => a + sv.value, 0) + ys.reduce((a, sv) => a + sv.value, 0),
    () => {
      for (let i = 0; i < count; i++) {
        for (let j = i + 1; j < count; j++) {
          // i and j are always in-bounds here (both < count, the length of
          // every one of these per-circle arrays) — the `!`s just satisfy
          // noUncheckedIndexedAccess, which can't see that invariant.
          const xi = xs[i]!;
          const yi = ys[i]!;
          const xj = xs[j]!;
          const yj = ys[j]!;
          if (groupIds.value[i] === groupIds.value[j]) continue;
          const dx = xj.value - xi.value;
          const dy = yj.value - yi.value;
          const dist = Math.sqrt(dx * dx + dy * dy);
          if (dist < SNAP_DISTANCE) {
            const groupA = groupIds.value[i]!;
            const groupB = groupIds.value[j]!;
            groupIds.value = groupIds.value.map((g) => (g === groupB ? groupA : g));

            const midX = (xi.value + xj.value) / 2;
            const midY = (yi.value + yj.value) / 2;
            const ux = dist === 0 ? 1 : dx / dist;
            const uy = dist === 0 ? 0 : dy / dist;
            xi.value = withSpring(midX - (ux * CIRCLE_SIZE) / 2, SNAP_SPRING);
            yi.value = withSpring(midY - (uy * CIRCLE_SIZE) / 2, SNAP_SPRING);
            xj.value = withSpring(midX + (ux * CIRCLE_SIZE) / 2, SNAP_SPRING);
            yj.value = withSpring(midY + (uy * CIRCLE_SIZE) / 2, SNAP_SPRING);

            runOnJS(snapHaptic)();

            const members: number[] = [];
            for (let k = 0; k < count; k++) {
              if (groupIds.value[k] === groupA) members.push(k);
            }
            runOnJS(checkHuddleFormation)(members);
          }
        }
      }
    }
  );

  return (
    <View style={styles.canvas}>
      <SnapLines count={count} xs={xs} ys={ys} groupIds={groupIds} />
      {staff.map((member, i) => (
        <Circle
          key={member.id}
          member={member}
          index={i}
          xs={xs}
          ys={ys}
          groupIds={groupIds}
          nextGroupId={nextGroupId}
        />
      ))}
      {huddleLabel && (
        <View style={[styles.huddleLabel, { left: huddleLabel.x - 60, top: huddleLabel.y }]}>
          <Text style={[styles.huddleLabelText, { color: accentColour }]}>Huddle formed</Text>
        </View>
      )}
    </View>
  );
}

function SnapLines({
  count,
  xs,
  ys,
  groupIds,
}: {
  count: number;
  xs: SharedValue<number>[];
  ys: SharedValue<number>[];
  groupIds: SharedValue<number[]>;
}) {
  return (
    <Svg style={StyleSheet.absoluteFill} pointerEvents="none">
      {Array.from({ length: count }).map((_, i) =>
        Array.from({ length: count }).map((__, j) => {
          if (j <= i) return null;
          return <SnapLine key={`${i}-${j}`} i={i} j={j} xs={xs} ys={ys} groupIds={groupIds} />;
        })
      )}
    </Svg>
  );
}

function SnapLine({
  i,
  j,
  xs,
  ys,
  groupIds,
}: {
  i: number;
  j: number;
  xs: SharedValue<number>[];
  ys: SharedValue<number>[];
  groupIds: SharedValue<number[]>;
}) {
  const accentColour = useThemeStore((s) => s.accentColour);

  const animatedProps = useAnimatedProps(() => {
    const sameGroup = groupIds.value[i] === groupIds.value[j];
    return {
      x1: xs[i]!.value + CIRCLE_SIZE / 2,
      y1: ys[i]!.value + CIRCLE_SIZE / 2,
      x2: xs[j]!.value + CIRCLE_SIZE / 2,
      y2: ys[j]!.value + CIRCLE_SIZE / 2,
      opacity: sameGroup ? 1 : 0,
    };
  });

  return <AnimatedLine animatedProps={animatedProps} stroke={accentColour} strokeWidth={2} />;
}

function Circle({
  member,
  index,
  xs,
  ys,
  groupIds,
  nextGroupId,
}: {
  member: StaffMember;
  index: number;
  xs: SharedValue<number>[];
  ys: SharedValue<number>[];
  groupIds: SharedValue<number[]>;
  nextGroupId: SharedValue<number>;
}) {
  const pan = Gesture.Pan()
    .activateAfterLongPress(LONG_PRESS_MS)
    .onChange((e) => {
      const myGroup = groupIds.value[index];
      for (let k = 0; k < xs.length; k++) {
        if (groupIds.value[k] === myGroup) {
          xs[k]!.value += e.changeX;
          ys[k]!.value += e.changeY;
        }
      }
    })
    .onEnd((e) => {
      const velocity = Math.sqrt(e.velocityX * e.velocityX + e.velocityY * e.velocityY);
      const myGroup = groupIds.value[index];
      const groupSize = groupIds.value.filter((g) => g === myGroup).length;
      if (velocity > UNSNAP_VELOCITY && groupSize > 1) {
        nextGroupId.value += 1;
        groupIds.value = groupIds.value.map((g, idx) => (idx === index ? nextGroupId.value : g));
      }
    });

  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: xs[index]!.value }, { translateY: ys[index]!.value }],
  }));

  return (
    <GestureDetector gesture={pan}>
      <Animated.View style={[styles.circleWrapper, style]}>
        <StaffAvatar userId={member.id} size={CIRCLE_SIZE} avatarUrl={member.avatarUrl} avatarBg={member.avatarBg} avatarFg={member.avatarFg} name={member.shortName ?? member.fullName} />
        <Text style={styles.circleLabel} numberOfLines={1}>
          {member.shortName ?? member.fullName}
        </Text>
      </Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    backgroundColor: COLOURS.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    color: COLOURS.text2,
    fontSize: FONT_SIZES.lg,
  },
  canvas: {
    flex: 1,
    backgroundColor: COLOURS.bg,
  },
  circleWrapper: {
    position: 'absolute',
    width: CIRCLE_SIZE,
    alignItems: 'center',
  },
  circleLabel: {
    marginTop: 4,
    fontSize: FONT_SIZES.sm,
    color: COLOURS.text1,
    fontWeight: '600',
    textAlign: 'center',
  },
  huddleLabel: {
    position: 'absolute',
    backgroundColor: COLOURS.dark,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 6,
    width: 120,
    alignItems: 'center',
  },
  huddleLabelText: {
    color: COLOURS.gold,
    fontSize: FONT_SIZES.sm,
    fontWeight: '700',
  },
});
