import { useCallback, useEffect, useState } from 'react';
import { View, Text, TextInput, StyleSheet, ScrollView, Pressable, Platform, Modal } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useRouter } from 'expo-router';
import * as Notifications from 'expo-notifications';
import { supabase } from '../../lib/supabase';
import { useAuthStore } from '../../store/authStore';
import { getRankProgress } from '../../lib/rank';
import { roleLabel } from '../../lib/roles';
import { listMyDirectConversations, DirectConversation } from '../../lib/chat';
import { awardXP, XP_AWARDS } from '../../lib/xp';
import { useLevelUp } from '../../hooks/useLevelUp';
import StaffAvatar from '../../components/StaffAvatar';
import ClockInSlider from '../../components/ClockInSlider';
import ConfettiOverlay from '../../components/ConfettiOverlay';
import CelebrationModal from '../../components/CelebrationModal';
import RadialWheel, { WheelAction } from '../../components/RadialWheel';
import ElasticTaskLine, { AssignTarget } from '../../components/ElasticTaskLine';
import { sendPushNotification } from '../../lib/notify';
import { fetchStaffMembers } from '../../lib/staff';
import { writeWidgetData } from '../../lib/widgetData';
import { useThemeStore } from '../../store/themeStore';
import LoadingSpinner from '../../components/LoadingSpinner';
import SkeletonCard from '../../components/SkeletonCard';
import { useNetworkStatus } from '../../hooks/useNetworkStatus';
import { queuePendingClockIn, getPendingClockIn, clearPendingClockIn } from '../../lib/offlineQueue';
import { COLOURS, FONT_SIZES } from '../../constants/theme';

interface HomeProfile {
  fullName: string;
  shortName: string | null;
  role: string;
  avatarUrl: string | null;
  avatarBg: string;
  avatarFg: string;
  xpTotal: number;
  rank: string;
  streakCurrent: number;
  streakBest: number;
  lastClockIn: string | null;
  ventureId: string | null;
}

interface StatCard {
  label: string;
  value: string;
}

interface PriorityTask {
  id: string;
  title: string;
  dueDate: string | null;
}

interface Broadcast {
  id: string;
  title: string;
  body: string;
  createdAt: string;
}

function isSameDay(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

function greetingForNow() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

export default function HomeScreen() {
  const router = useRouter();
  const { userId, role } = useAuthStore();
  const accentColour = useThemeStore((s) => s.accentColour);
  const isConnected = useNetworkStatus();
  const { showConfetti: showLevelUpConfetti, celebration: levelUpCelebration, dismissConfetti: dismissLevelUpConfetti, dismissCelebration: dismissLevelUpCelebration, triggerLevelUp } = useLevelUp();

  const [profile, setProfile] = useState<HomeProfile | null>(null);
  const [profileMissing, setProfileMissing] = useState(false);
  const [statCards, setStatCards] = useState<StatCard[]>([]);
  const [broadcast, setBroadcast] = useState<Broadcast | null>(null);
  const [broadcastModalVisible, setBroadcastModalVisible] = useState(false);
  const [dismissedAnnouncementId, setDismissedAnnouncementId] = useState<string | null>(null);
  const [tasks, setTasks] = useState<PriorityTask[]>([]);
  const [assignTargets, setAssignTargets] = useState<AssignTarget[]>([]);
  const [conversations, setConversations] = useState<DirectConversation[]>([]);
  const [showConfetti, setShowConfetti] = useState(false);
  const [showCelebration, setShowCelebration] = useState(false);
  const [clockInCelebration, setClockInCelebration] = useState({ icon: '🔥', title: 'Clocked in!', subtitle: '' });
  const [showBroadcastSheet, setShowBroadcastSheet] = useState(false);
  const [broadcastTitleInput, setBroadcastTitleInput] = useState('');
  const [broadcastBodyInput, setBroadcastBodyInput] = useState('');

  const loadProfile = useCallback(async () => {
    if (!userId) return;
    const [{ data: userRow }, { data: profileRow }] = await Promise.all([
      supabase.from('users').select('full_name, role, avatar_url').eq('id', userId).single(),
      supabase
        .from('staff_profiles')
        .select('short_name, avatar_bg, avatar_fg, xp_total, rank, streak_current, streak_best, last_clock_in, venture_id')
        .eq('user_id', userId)
        .single(),
    ]);
    if (!userRow || !profileRow) {
      setProfileMissing(true);
      return;
    }
    setProfileMissing(false);
    setProfile({
      fullName: userRow.full_name,
      role: userRow.role,
      avatarUrl: userRow.avatar_url,
      shortName: profileRow.short_name,
      avatarBg: profileRow.avatar_bg,
      avatarFg: profileRow.avatar_fg,
      xpTotal: profileRow.xp_total,
      rank: profileRow.rank,
      streakCurrent: profileRow.streak_current,
      streakBest: profileRow.streak_best,
      lastClockIn: profileRow.last_clock_in,
      ventureId: profileRow.venture_id,
    });
  }, [userId]);

  useEffect(() => {
    AsyncStorage.getItem('dismissedAnnouncementId').then(setDismissedAnnouncementId);
  }, []);

  const handleDismissBroadcast = useCallback(async () => {
    if (!broadcast) return;
    await AsyncStorage.setItem('dismissedAnnouncementId', broadcast.id);
    setDismissedAnnouncementId(broadcast.id);
    setBroadcastModalVisible(false);
  }, [broadcast]);

  useEffect(() => {
    if (!profileMissing) return;
    const timer = setInterval(() => {
      loadProfile();
    }, 3000);
    return () => clearInterval(timer);
  }, [profileMissing, loadProfile]);

  useEffect(() => {
    if (!profile) return;
    const totalUnread = conversations.reduce((sum, c) => sum + c.unreadCount, 0);
    const clockedIn = profile.lastClockIn ? isSameDay(new Date(profile.lastClockIn), new Date()) : false;
    writeWidgetData({
      name: profile.shortName ?? profile.fullName.split(' ')[0] ?? profile.fullName,
      clockedIn,
      unreadCount: totalUnread,
      streakCurrent: profile.streakCurrent,
      nextTask: tasks[0]?.title ?? null,
    });
  }, [profile, conversations, tasks]);

  const loadStatCards = useCallback(async () => {
    if (!userId || !role) return;

    if (role === 'director') {
      const [{ count: teamCount }, { count: openTaskCount }, { count: ventureCount }] = await Promise.all([
        supabase.from('users').select('id', { count: 'exact', head: true }).eq('is_active', true),
        supabase.from('project_tasks').select('id', { count: 'exact', head: true }).neq('status', 'complete'),
        supabase.from('ventures').select('id', { count: 'exact', head: true }),
      ]);
      setStatCards([
        { label: 'Team', value: String(teamCount ?? 0) },
        { label: 'Open tasks', value: String(openTaskCount ?? 0) },
        { label: 'Ventures', value: String(ventureCount ?? 0) },
      ]);
      return;
    }

    const { count: myTaskCount } = await supabase
      .from('project_tasks')
      .select('id', { count: 'exact', head: true })
      .eq('assignee_id', userId)
      .neq('status', 'complete');

    const myConversations = await listMyDirectConversations(userId);
    const unreadTotal = myConversations.reduce((sum, c) => sum + c.unreadCount, 0);

    const cards: StatCard[] = [
      { label: 'My tasks', value: String(myTaskCount ?? 0) },
      { label: 'Unread', value: String(unreadTotal) },
    ];

    if (role === 'veltron_lead') {
      const { data: profileRow } = await supabase
        .from('staff_profiles')
        .select('venture_id')
        .eq('user_id', userId)
        .single();

      if (profileRow?.venture_id) {
        const startOfMonth = new Date();
        startOfMonth.setDate(1);
        const { data: royalty } = await supabase
          .from('royalty_records')
          .select('royalty_pct')
          .eq('venture_id', profileRow.venture_id)
          .gte('period_month', startOfMonth.toISOString().slice(0, 10))
          .order('period_month', { ascending: false })
          .limit(1)
          .maybeSingle();
        cards.push({ label: 'Royalty tier', value: royalty ? `${royalty.royalty_pct}%` : '—' });
      }
    }

    setStatCards(cards);
  }, [userId, role]);

  const loadBroadcast = useCallback(async () => {
    const { data } = await supabase
      .from('announcements')
      .select('id, title, body, created_at')
      .eq('pinned', true)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    setBroadcast(data ? { id: data.id, title: data.title, body: data.body, createdAt: data.created_at } : null);
  }, []);

  const loadTasks = useCallback(async () => {
    if (!userId) return;
    const { data } = await supabase
      .from('project_tasks')
      .select('id, title, due_date')
      .eq('assignee_id', userId)
      .neq('status', 'complete')
      .order('due_date', { ascending: true, nullsFirst: false })
      .limit(2);
    setTasks((data ?? []).map((t) => ({ id: t.id, title: t.title, dueDate: t.due_date })));
  }, [userId]);

  const loadAssignTargets = useCallback(async () => {
    if (!userId) return;
    const staff = await fetchStaffMembers();
    setAssignTargets(
      staff
        .filter((s) => s.id !== userId)
        .map((s) => ({
          id: s.id,
          label: s.shortName ?? s.fullName,
          avatarUrl: s.avatarUrl,
          avatarBg: s.avatarBg,
          avatarFg: s.avatarFg,
        }))
    );
  }, [userId]);

  const handleAssignTask = useCallback(
    async (taskId: string, targetUserId: string) => {
      if (!userId) return;
      const task = tasks.find((t) => t.id === taskId);

      await supabase.from('project_tasks').update({ assignee_id: targetUserId }).eq('id', taskId);
      const result = await awardXP(userId, XP_AWARDS.task_assigned, 'task_assigned');
      if (profile) triggerLevelUp(result, profile.fullName);

      setTasks((prev) => prev.filter((t) => t.id !== taskId));

      if (task) {
        await sendPushNotification({
          userId: targetUserId,
          title: 'Task assigned',
          body: `${profile?.shortName ?? profile?.fullName ?? 'A teammate'} assigned you: ${task.title}`,
        });
      }
    },
    [userId, tasks, profile, triggerLevelUp]
  );

  const handleCompleteTask = useCallback(
    async (taskId: string) => {
      if (!userId) return;

      await supabase.from('project_tasks').update({ status: 'complete' }).eq('id', taskId);
      const result = await awardXP(userId, XP_AWARDS.task_complete, 'task_complete');
      if (profile) triggerLevelUp(result, profile.fullName);

      setTasks((prev) => prev.filter((t) => t.id !== taskId));
    },
    [userId, profile, triggerLevelUp]
  );

  const loadConversations = useCallback(async () => {
    if (!userId) return;
    const convos = await listMyDirectConversations(userId);
    setConversations(convos.slice(0, 2));
  }, [userId]);

  useEffect(() => {
    loadProfile();
    loadStatCards();
    loadBroadcast();
    loadTasks();
    loadAssignTargets();
    loadConversations();
  }, [loadProfile, loadStatCards, loadBroadcast, loadTasks, loadAssignTargets, loadConversations]);

  useEffect(() => {
    if (!userId) return;

    const announcementsChannel = supabase
      .channel('home-announcements')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'announcements' }, () => {
        loadBroadcast();
      })
      .subscribe();

    const xpChannel = supabase
      .channel('home-xp')
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'staff_profiles', filter: `user_id=eq.${userId}` },
        (payload) => {
          const row = payload.new as { xp_total: number; rank: string; streak_current: number; streak_best: number };
          setProfile((prev) => (prev ? { ...prev, xpTotal: row.xp_total, rank: row.rank, streakCurrent: row.streak_current, streakBest: row.streak_best } : prev));
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(announcementsChannel);
      supabase.removeChannel(xpChannel);
    };
  }, [userId, loadBroadcast]);

  useEffect(() => {
    (async () => {
      if (Platform.OS === 'web') return;
      const { status } = await Notifications.requestPermissionsAsync();
      if (status === 'granted') {
        const token = (await Notifications.getExpoPushTokenAsync()).data;
        if (userId && token) {
          await supabase.from('staff_profiles').update({ push_token: token }).eq('user_id', userId);
        }
      }
    })();
  }, [userId]);

  const performClockIn = useCallback(async () => {
    if (!userId || !profile) return;

    const now = new Date();
    const last = profile.lastClockIn ? new Date(profile.lastClockIn) : null;
    const yesterday = new Date(now);
    yesterday.setDate(yesterday.getDate() - 1);
    const continuingStreak = last ? isSameDay(last, yesterday) : false;
    const newStreak = continuingStreak ? profile.streakCurrent + 1 : 1;
    const newBest = Math.max(newStreak, profile.streakBest);

    await supabase.from('attendance').insert({ user_id: userId, clock_in_at: now.toISOString(), streak_day: newStreak });

    const result = await awardXP(userId, XP_AWARDS.clock_in, 'clock_in');
    triggerLevelUp(result, profile.fullName);

    await supabase
      .from('staff_profiles')
      .update({ streak_current: newStreak, streak_best: newBest, last_clock_in: now.toISOString() })
      .eq('user_id', userId);

    let finalXpTotal = result.xpTotal;

    if (newStreak === 30) {
      const streakResult = await awardXP(userId, XP_AWARDS.streak_30_day, 'streak_30_day');
      triggerLevelUp(streakResult, profile.fullName);
      finalXpTotal = streakResult.xpTotal;
      await supabase.from('staff_profiles').update({ crown_badge: true }).eq('user_id', userId);
      setClockInCelebration({ icon: '👑', title: '30 days — legend status', subtitle: 'Gold crown badge earned permanently.' });
    } else if (newStreak === 5) {
      const streakResult = await awardXP(userId, XP_AWARDS.streak_5_day, 'streak_5_day');
      triggerLevelUp(streakResult, profile.fullName);
      finalXpTotal = streakResult.xpTotal;
      setClockInCelebration({ icon: '🔥', title: '5-day streak!', subtitle: "You're on fire. Keep going." });
    } else {
      setClockInCelebration({ icon: '🔥', title: `Day ${newStreak} — you're on fire!`, subtitle: `${newStreak} day streak` });
    }

    setProfile((prev) =>
      prev
        ? {
            ...prev,
            streakCurrent: newStreak,
            streakBest: newBest,
            lastClockIn: now.toISOString(),
            xpTotal: finalXpTotal,
            rank: getRankProgress(finalXpTotal).rank,
          }
        : prev
    );

    setShowConfetti(true);
    setTimeout(() => setShowCelebration(true), 400);
  }, [userId, profile, triggerLevelUp]);

  const handleClockIn = useCallback(async () => {
    if (!userId) return;

    if (!isConnected) {
      await queuePendingClockIn({ userId, queuedAt: new Date().toISOString() });
      setClockInCelebration({
        icon: '📶',
        title: "You're offline",
        subtitle: 'Clock-in will sync when reconnected',
      });
      setShowCelebration(true);
      return;
    }

    await performClockIn();
  }, [userId, isConnected, performClockIn]);

  useEffect(() => {
    if (!isConnected || !userId) return;
    getPendingClockIn().then(async (pending) => {
      if (pending && pending.userId === userId) {
        await clearPendingClockIn();
        await performClockIn();
      }
    });
  }, [isConnected, userId, performClockIn]);

  const submitBroadcast = useCallback(async () => {
    if (!userId || !broadcastTitleInput.trim() || !broadcastBodyInput.trim()) return;
    await supabase.from('announcements').insert({
      title: broadcastTitleInput.trim(),
      body: broadcastBodyInput.trim(),
      posted_by: userId,
      pinned: true,
    });
    setBroadcastTitleInput('');
    setBroadcastBodyInput('');
    setShowBroadcastSheet(false);
    loadBroadcast();
  }, [userId, broadcastTitleInput, broadcastBodyInput, loadBroadcast]);

  if (!userId || !profile) {
    return (
      <View style={[styles.container, styles.loadingContainer]}>
        <LoadingSpinner />
        {profileMissing && <Text style={styles.loadingText}>Setting up your profile…</Text>}
      </View>
    );
  }

  const rankProgress = getRankProgress(profile.xpTotal);
  const clockedInToday = profile.lastClockIn ? isSameDay(new Date(profile.lastClockIn), new Date()) : false;
  const displayName = profile.shortName ?? profile.fullName.split(' ')[0] ?? profile.fullName;

  const wheelActions: WheelAction[] = [
    { icon: '💬', label: 'New message', action: 'new_message' },
    { icon: '⏰', label: 'Clock in', action: 'clock_in' },
    { icon: '🤖', label: 'Ask Vela', action: 'open_vela' },
    ...(role === 'director' ? [{ icon: '📣', label: 'Broadcast', action: 'broadcast' }] : []),
  ];

  function handleWheelAction(action: string) {
    if (action === 'new_message') router.push('/(tabs)/inbox');
    else if (action === 'clock_in') {
      if (!clockedInToday) handleClockIn();
    } else if (action === 'open_vela') router.push('/(tabs)/vela');
    else if (action === 'broadcast') setShowBroadcastSheet(true);
  }

  return (
    <View style={styles.container}>
      <RadialWheel actions={wheelActions} onSelect={handleWheelAction}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.headerRow}>
          <View style={[styles.avatarRing, { borderColor: accentColour }]}>
            <StaffAvatar userId={userId} size={56} avatarUrl={profile.avatarUrl} avatarBg={profile.avatarBg} avatarFg={profile.avatarFg} name={profile.fullName} />
          </View>
          <View style={styles.greetingBlock}>
            <Text style={styles.greeting}>
              {greetingForNow()} {displayName}
            </Text>
            <Text style={styles.roleSubtitle}>{roleLabel(profile.role)}</Text>
          </View>
        </View>

        <Pressable style={styles.xpBar} onPress={() => router.push('/xp')}>
          <View style={styles.xpBarTop}>
            <Text style={styles.rankBadge}>{rankProgress.rank}</Text>
            <Text style={styles.xpTotalText}>{profile.xpTotal} XP</Text>
          </View>
          <View style={styles.xpTrack}>
            <View style={[styles.xpFill, { width: `${rankProgress.progress * 100}%`, backgroundColor: accentColour }]} />
          </View>
        </Pressable>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.statRow}>
          {statCards.length === 0
            ? [0, 1, 2].map((i) => (
                <View key={i} style={{ marginRight: 10 }}>
                  <SkeletonCard width={90} height={64} borderRadius={14} />
                </View>
              ))
            : statCards.map((card) => (
                <View key={card.label} style={styles.statCard}>
                  <Text style={styles.statValue}>{card.value}</Text>
                  <Text style={styles.statLabel}>{card.label}</Text>
                </View>
              ))}
        </ScrollView>

        {broadcast && broadcast.id !== dismissedAnnouncementId && (
          <Pressable style={styles.broadcastCard} onPress={() => setBroadcastModalVisible(true)}>
            <Text style={[styles.broadcastTag, { color: accentColour }]}>From the CEO</Text>
            <Text style={styles.broadcastTitle}>{broadcast.title}</Text>
            <Text style={styles.broadcastBody} numberOfLines={2}>
              {broadcast.body}
            </Text>
          </Pressable>
        )}

        <View style={styles.streakWidget}>
          {Array.from({ length: 7 }).map((_, i) => (
            <Text key={i} style={[styles.flame, { opacity: i < Math.min(profile.streakCurrent, 7) ? 1 : 0.25 }]}>
              🔥
            </Text>
          ))}
          <Text style={styles.streakCount}>{profile.streakCurrent} day streak</Text>
        </View>

        <ClockInSlider completed={clockedInToday} onClockIn={handleClockIn} />

        <Text style={styles.sectionTitle}>Priority tasks</Text>
        <Text style={styles.sectionHint}>Drag a task onto a teammate to reassign it</Text>
        {tasks.length === 0 ? (
          <View style={styles.inlineEmptyState}>
            <Text style={styles.inlineEmptyEmoji}>🌤️</Text>
            <Text style={styles.inlineEmptyTitle}>No pending tasks</Text>
            <Text style={styles.inlineEmptySubtitle}>Enjoy the quiet.</Text>
          </View>
        ) : (
          <ElasticTaskLine tasks={tasks} targets={assignTargets} onAssign={handleAssignTask} onComplete={handleCompleteTask} />
        )}

        <Text style={styles.sectionTitle}>Messages</Text>
        {conversations.length === 0 ? (
          <Text style={styles.emptyText}>No conversations yet</Text>
        ) : (
          conversations.map((c) => (
            <Pressable key={c.channelId} style={styles.messageRow} onPress={() => router.push(`/chat/${c.partner.id}`)}>
              <StaffAvatar userId={c.partner.id} size={40} avatarUrl={c.partner.avatarUrl} avatarBg={c.partner.avatarBg} avatarFg={c.partner.avatarFg} name={c.partner.shortName ?? c.partner.fullName} />
              <View style={styles.messageTextBlock}>
                <Text style={styles.messageName}>{c.partner.shortName ?? c.partner.fullName}</Text>
                <Text style={styles.messagePreview} numberOfLines={1}>
                  {c.lastMessage?.body ?? 'Say hello'}
                </Text>
              </View>
              {c.unreadCount > 0 && (
                <View style={[styles.unreadBadge, { backgroundColor: accentColour }]}>
                  <Text style={styles.unreadBadgeText}>{c.unreadCount}</Text>
                </View>
              )}
            </Pressable>
          ))
        )}
      </ScrollView>
      </RadialWheel>

      {showConfetti && <ConfettiOverlay onComplete={() => setShowConfetti(false)} />}
      <CelebrationModal
        visible={showCelebration}
        icon={clockInCelebration.icon}
        title={clockInCelebration.title}
        subtitle={clockInCelebration.subtitle}
        onClose={() => setShowCelebration(false)}
      />

      {showLevelUpConfetti && <ConfettiOverlay goldOnly onComplete={dismissLevelUpConfetti} />}
      <CelebrationModal
        visible={!!levelUpCelebration}
        icon={levelUpCelebration?.icon ?? '🏆'}
        title={levelUpCelebration?.title ?? ''}
        subtitle={levelUpCelebration?.subtitle ?? ''}
        onClose={dismissLevelUpCelebration}
      />

      <Modal visible={broadcastModalVisible} transparent animationType="fade" onRequestClose={() => setBroadcastModalVisible(false)}>
        <View style={styles.sheetOverlay}>
          <View style={styles.sheet}>
            <Text style={[styles.broadcastTag, { color: accentColour }]}>From the CEO</Text>
            <Text style={styles.sheetTitle}>{broadcast?.title}</Text>
            <Text style={styles.broadcastModalBody}>{broadcast?.body}</Text>
            {broadcast && <Text style={styles.broadcastModalTimestamp}>{new Date(broadcast.createdAt).toLocaleString()}</Text>}
            <View style={styles.sheetButtonRow}>
              <Pressable style={styles.sheetCancelButton} onPress={() => setBroadcastModalVisible(false)}>
                <Text style={styles.sheetCancelText}>Close</Text>
              </Pressable>
              <Pressable style={[styles.sheetSubmitButton, { backgroundColor: accentColour }]} onPress={handleDismissBroadcast}>
                <Text style={styles.sheetSubmitText}>Dismiss</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={showBroadcastSheet} transparent animationType="slide" onRequestClose={() => setShowBroadcastSheet(false)}>
        <View style={styles.sheetOverlay}>
          <View style={styles.sheet}>
            <Text style={styles.sheetTitle}>Post a broadcast</Text>
            <TextInput
              style={styles.sheetInput}
              value={broadcastTitleInput}
              onChangeText={setBroadcastTitleInput}
              placeholder="Title"
              placeholderTextColor={COLOURS.text3}
            />
            <TextInput
              style={[styles.sheetInput, styles.sheetInputMultiline]}
              value={broadcastBodyInput}
              onChangeText={setBroadcastBodyInput}
              placeholder="Body"
              placeholderTextColor={COLOURS.text3}
              multiline
            />
            <View style={styles.sheetButtonRow}>
              <Pressable style={styles.sheetCancelButton} onPress={() => setShowBroadcastSheet(false)}>
                <Text style={styles.sheetCancelText}>Cancel</Text>
              </Pressable>
              <Pressable style={[styles.sheetSubmitButton, { backgroundColor: accentColour }]} onPress={submitBroadcast}>
                <Text style={styles.sheetSubmitText}>Post</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLOURS.bg,
  },
  loadingContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    marginTop: 16,
    textAlign: 'center',
    color: COLOURS.text2,
    fontSize: FONT_SIZES.lg,
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 40,
    gap: 16,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatarRing: {
    borderWidth: 2,
    borderColor: COLOURS.gold,
    borderRadius: 32,
    padding: 2,
  },
  greetingBlock: {
    flex: 1,
  },
  greeting: {
    fontSize: FONT_SIZES.xl,
    fontWeight: '700',
    color: COLOURS.text1,
  },
  roleSubtitle: {
    marginTop: 2,
    fontSize: FONT_SIZES.md,
    color: COLOURS.text2,
  },
  xpBar: {
    backgroundColor: COLOURS.card,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: COLOURS.border,
  },
  xpBarTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  rankBadge: {
    fontSize: FONT_SIZES.md,
    fontWeight: '700',
    color: COLOURS.dark,
  },
  xpTotalText: {
    fontSize: FONT_SIZES.md,
    color: COLOURS.text2,
  },
  xpTrack: {
    height: 8,
    borderRadius: 4,
    backgroundColor: COLOURS.bg2,
    overflow: 'hidden',
  },
  xpFill: {
    height: '100%',
    backgroundColor: COLOURS.gold,
    borderRadius: 4,
  },
  statRow: {
    flexGrow: 0,
  },
  statCard: {
    backgroundColor: COLOURS.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLOURS.border,
    paddingVertical: 12,
    paddingHorizontal: 18,
    marginRight: 10,
    minWidth: 90,
    alignItems: 'center',
  },
  statValue: {
    fontSize: 20,
    fontWeight: '800',
    color: COLOURS.dark,
  },
  statLabel: {
    marginTop: 4,
    fontSize: FONT_SIZES.sm,
    color: COLOURS.text2,
  },
  broadcastCard: {
    backgroundColor: COLOURS.dark,
    borderRadius: 16,
    padding: 16,
  },
  broadcastTag: {
    alignSelf: 'flex-start',
    color: COLOURS.gold,
    fontSize: FONT_SIZES.sm,
    fontWeight: '700',
    marginBottom: 6,
  },
  broadcastTitle: {
    color: '#FFFFFF',
    fontSize: FONT_SIZES.lg,
    fontWeight: '700',
  },
  broadcastBody: {
    marginTop: 6,
    color: 'rgba(255,255,255,0.75)',
    fontSize: FONT_SIZES.md,
  },
  streakWidget: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  flame: {
    fontSize: 18,
  },
  streakCount: {
    marginLeft: 8,
    fontSize: FONT_SIZES.md,
    color: COLOURS.text2,
  },
  sectionTitle: {
    fontSize: FONT_SIZES.lg,
    fontWeight: '700',
    color: COLOURS.text1,
    marginTop: 4,
  },
  emptyText: {
    fontSize: FONT_SIZES.md,
    color: COLOURS.text3,
  },
  inlineEmptyState: {
    alignItems: 'center',
    paddingVertical: 20,
  },
  inlineEmptyEmoji: {
    fontSize: 32,
  },
  inlineEmptyTitle: {
    marginTop: 8,
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
    color: COLOURS.text1,
  },
  inlineEmptySubtitle: {
    marginTop: 2,
    fontSize: FONT_SIZES.sm,
    color: COLOURS.text2,
  },
  sectionHint: {
    marginTop: -8,
    fontSize: FONT_SIZES.sm,
    color: COLOURS.text3,
  },
  messageRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: COLOURS.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLOURS.border,
    padding: 10,
  },
  messageTextBlock: {
    flex: 1,
  },
  messageName: {
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
    color: COLOURS.text1,
  },
  messagePreview: {
    marginTop: 2,
    fontSize: FONT_SIZES.sm,
    color: COLOURS.text2,
  },
  unreadBadge: {
    backgroundColor: COLOURS.gold,
    borderRadius: 10,
    minWidth: 20,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 5,
  },
  unreadBadgeText: {
    fontSize: FONT_SIZES.sm,
    fontWeight: '700',
    color: COLOURS.dark,
  },
  sheetOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(26,25,16,0.5)',
  },
  sheet: {
    backgroundColor: COLOURS.card,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    gap: 12,
  },
  sheetTitle: {
    fontSize: FONT_SIZES.xl,
    fontWeight: '700',
    color: COLOURS.text1,
  },
  broadcastModalBody: {
    marginTop: 8,
    fontSize: FONT_SIZES.md,
    color: COLOURS.text2,
  },
  broadcastModalTimestamp: {
    marginTop: 12,
    fontSize: FONT_SIZES.sm,
    color: COLOURS.text3,
  },
  sheetInput: {
    height: 48,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLOURS.border,
    backgroundColor: COLOURS.bg,
    paddingHorizontal: 14,
    fontSize: FONT_SIZES.md,
    color: COLOURS.text1,
  },
  sheetInputMultiline: {
    height: 100,
    paddingTop: 12,
    textAlignVertical: 'top',
  },
  sheetButtonRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 4,
  },
  sheetCancelButton: {
    flex: 1,
    height: 48,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLOURS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetCancelText: {
    fontSize: FONT_SIZES.md,
    color: COLOURS.text2,
  },
  sheetSubmitButton: {
    flex: 1,
    height: 48,
    borderRadius: 12,
    backgroundColor: COLOURS.gold,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetSubmitText: {
    fontSize: FONT_SIZES.md,
    fontWeight: '700',
    color: COLOURS.dark,
  },
});
