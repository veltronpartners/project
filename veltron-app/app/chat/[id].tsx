import { useCallback, useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  Pressable,
  FlatList,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { supabase } from '../../lib/supabase';
import { useAuthStore } from '../../store/authStore';
import { usePresenceStore } from '../../store/presenceStore';
import { fetchStaffMember, StaffMember } from '../../lib/staff';
import { getOrCreateDirectChannel, markChannelRead, ChatMessage } from '../../lib/chat';
import { awardXP, XP_AWARDS } from '../../lib/xp';
import { useLevelUp } from '../../hooks/useLevelUp';
import StaffAvatar from '../../components/StaffAvatar';
import ConfettiOverlay from '../../components/ConfettiOverlay';
import CelebrationModal from '../../components/CelebrationModal';
import LoadingSpinner from '../../components/LoadingSpinner';
import { useNetworkStatus } from '../../hooks/useNetworkStatus';
import { queuePendingMessage, getPendingMessages, clearPendingMessages } from '../../lib/offlineQueue';
import { useThemeStore } from '../../store/themeStore';
import { COLOURS, FONT_SIZES } from '../../constants/theme';

const REACTION_EMOJIS = ['👍', '❤️', '😂', '😮', '😢', '🙏'];

type ThreadItem = { kind: 'divider'; id: string; label: string } | { kind: 'message'; id: string; message: ChatMessage };

function isSameDay(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

function dayLabel(iso: string) {
  const date = new Date(iso);
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  if (isSameDay(date, today)) return 'Today';
  if (isSameDay(date, yesterday)) return 'Yesterday';
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

function buildThreadItems(messages: ChatMessage[]): ThreadItem[] {
  const items: ThreadItem[] = [];
  let lastLabel: string | null = null;
  for (const m of messages) {
    const label = dayLabel(m.createdAt);
    if (label !== lastLabel) {
      items.push({ kind: 'divider', id: `divider-${m.id}`, label });
      lastLabel = label;
    }
    items.push({ kind: 'message', id: m.id, message: m });
  }
  return items;
}

function mapRow(row: any): ChatMessage {
  return {
    id: row.id,
    channelId: row.channel_id,
    senderId: row.sender_id,
    body: row.body,
    reactions: row.reactions ?? {},
    createdAt: row.created_at,
  };
}

export default function ChatThreadScreen() {
  const { id: partnerId } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { userId } = useAuthStore();
  const accentColour = useThemeStore((s) => s.accentColour);
  const isConnected = useNetworkStatus();
  const isPartnerOnline = usePresenceStore((s) => s.onlineUserIds.has(partnerId));
  const { showConfetti: showLevelUpConfetti, celebration: levelUpCelebration, dismissConfetti: dismissLevelUpConfetti, dismissCelebration: dismissLevelUpCelebration, triggerLevelUp } = useLevelUp();

  const [partner, setPartner] = useState<StaffMember | null>(null);
  const [channelId, setChannelId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [reactingMessageId, setReactingMessageId] = useState<string | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [loading, setLoading] = useState(true);
  const [myName, setMyName] = useState('');
  const listRef = useRef<FlatList>(null);

  useEffect(() => {
    if (!userId) return;
    supabase
      .from('users')
      .select('full_name')
      .eq('id', userId)
      .single()
      .then(({ data }) => data && setMyName(data.full_name));
  }, [userId]);

  useEffect(() => {
    if (partnerId) fetchStaffMember(partnerId).then(setPartner);
  }, [partnerId]);

  useEffect(() => {
    if (!userId || !partnerId) return;
    let cancelled = false;

    (async () => {
      try {
        const id = await getOrCreateDirectChannel(userId, partnerId);
        if (cancelled) return;
        setChannelId(id);

        const { data } = await supabase
          .from('chat_messages')
          .select('id, channel_id, sender_id, body, reactions, created_at')
          .eq('channel_id', id)
          .order('created_at', { ascending: true });

        if (!cancelled) setMessages((data ?? []).map(mapRow));
        markChannelRead(id, userId);
      } catch {
        if (!cancelled) setLoadError(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [userId, partnerId]);

  useEffect(() => {
    if (!channelId) return;

    const channel = supabase
      .channel(`chat-${channelId}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'chat_messages', filter: `channel_id=eq.${channelId}` },
        (payload) => {
          const row = mapRow(payload.new);
          setMessages((prev) => (prev.some((m) => m.id === row.id) ? prev : [...prev, row]));
          if (userId) markChannelRead(channelId, userId);
        }
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'chat_messages', filter: `channel_id=eq.${channelId}` },
        (payload) => {
          const row = mapRow(payload.new);
          setMessages((prev) => prev.map((m) => (m.id === row.id ? row : m)));
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [channelId, userId]);

  const handleSend = useCallback(async () => {
    const body = input.trim();
    if (!body || !channelId || !userId) return;
    setInput('');

    if (!isConnected) {
      const localId = `pending-${Date.now()}`;
      const createdAt = new Date().toISOString();
      await queuePendingMessage({ localId, channelId, senderId: userId, body, createdAt });
      setMessages((prev) => [...prev, { id: localId, channelId, senderId: userId, body, reactions: {}, createdAt, pending: true }]);
      return;
    }

    const { data } = await supabase
      .from('chat_messages')
      .insert({ channel_id: channelId, sender_id: userId, body })
      .select('id, channel_id, sender_id, body, reactions, created_at')
      .single();

    if (data) {
      const row = mapRow(data);
      setMessages((prev) => (prev.some((m) => m.id === row.id) ? prev : [...prev, row]));
      const result = await awardXP(userId, XP_AWARDS.message_sent, 'message_sent');
      triggerLevelUp(result, myName);
    }
  }, [input, channelId, userId, myName, triggerLevelUp, isConnected]);

  useEffect(() => {
    if (!isConnected || !channelId || !userId) return;

    (async () => {
      const pending = await getPendingMessages(channelId);
      if (pending.length === 0) return;

      for (const queued of pending) {
        const { data } = await supabase
          .from('chat_messages')
          .insert({ channel_id: queued.channelId, sender_id: queued.senderId, body: queued.body })
          .select('id, channel_id, sender_id, body, reactions, created_at')
          .single();

        if (data) {
          const row = mapRow(data);
          setMessages((prev) => prev.filter((m) => m.id !== queued.localId).concat(row));
          await awardXP(userId, XP_AWARDS.message_sent, 'message_sent');
        }
      }

      await clearPendingMessages(channelId);
    })();
  }, [isConnected, channelId, userId]);

  const toggleReaction = useCallback(
    async (message: ChatMessage, emoji: string) => {
      if (!userId) return;
      const current = message.reactions[emoji] ?? [];
      const alreadyReacted = current.includes(userId);
      const updatedUsers = alreadyReacted ? current.filter((u) => u !== userId) : [...current, userId];
      const newReactions = { ...message.reactions };
      if (updatedUsers.length === 0) delete newReactions[emoji];
      else newReactions[emoji] = updatedUsers;

      setMessages((prev) => prev.map((m) => (m.id === message.id ? { ...m, reactions: newReactions } : m)));
      setReactingMessageId(null);

      await supabase.from('chat_messages').update({ reactions: newReactions }).eq('id', message.id);
    },
    [userId]
  );

  const threadItems = buildThreadItems(messages).reverse();

  if (loadError) {
    return (
      <View style={styles.container}>
        <Text style={styles.loadingText}>Couldn't open this conversation. Pull up the chat again to retry.</Text>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Pressable style={styles.header} onPress={() => partnerId && router.push(`/staff/${partnerId}`)}>
        <Pressable onPress={() => router.back()} hitSlop={8} accessibilityRole="button" accessibilityLabel="Go back">
          <Text style={styles.backArrow}>‹</Text>
        </Pressable>
        {partner && (
          <StaffAvatar userId={partner.id} size={38} avatarUrl={partner.avatarUrl} avatarBg={partner.avatarBg} avatarFg={partner.avatarFg} name={partner.shortName ?? partner.fullName} />
        )}
        <View style={styles.headerTextBlock}>
          <Text style={styles.headerName}>{partner?.shortName ?? partner?.fullName ?? '…'}</Text>
          <Text style={styles.headerStatus}>{isPartnerOnline ? 'Online' : 'Offline'}</Text>
        </View>
      </Pressable>

      {loading ? (
        <View style={styles.threadLoadingContainer}>
          <LoadingSpinner />
        </View>
      ) : (
      <FlatList
        ref={listRef}
        data={threadItems}
        keyExtractor={(item) => item.id}
        inverted
        contentContainerStyle={styles.listContent}
        windowSize={7}
        maxToRenderPerBatch={15}
        initialNumToRender={15}
        removeClippedSubviews
        renderItem={({ item }) => {
          if (item.kind === 'divider') {
            return (
              <View style={styles.dividerRow}>
                <Text style={styles.dividerText}>{item.label}</Text>
              </View>
            );
          }

          const message = item.message;
          const outgoing = message.senderId === userId;
          const reactionEntries = (Object.entries(message.reactions) as [string, string[]][]).filter(
            ([, users]) => users.length > 0
          );

          return (
            <View style={[styles.bubbleRow, outgoing ? styles.bubbleRowOutgoing : styles.bubbleRowIncoming]}>
              {!outgoing && partner && (
                <StaffAvatar userId={partner.id} size={26} avatarUrl={partner.avatarUrl} avatarBg={partner.avatarBg} avatarFg={partner.avatarFg} name={partner.shortName ?? partner.fullName} />
              )}
              <View>
                <Pressable
                  onLongPress={() => setReactingMessageId(message.id)}
                  style={[styles.bubble, outgoing ? styles.bubbleOutgoing : styles.bubbleIncoming, message.pending && styles.bubblePending]}
                >
                  <Text style={outgoing ? styles.bubbleTextOutgoing : styles.bubbleTextIncoming}>{message.body}</Text>
                </Pressable>
                {message.pending && <Text style={styles.pendingLabel}>Sending when back online…</Text>}

                {reactionEntries.length > 0 && (
                  <View style={styles.reactionRow}>
                    {reactionEntries.map(([emoji, users]) => (
                      <View key={emoji} style={styles.reactionPill}>
                        <Text style={styles.reactionPillText}>
                          {emoji} {users.length}
                        </Text>
                      </View>
                    ))}
                  </View>
                )}

                {reactingMessageId === message.id && (
                  <View style={[styles.reactionPicker, outgoing ? styles.reactionPickerRight : styles.reactionPickerLeft]}>
                    {REACTION_EMOJIS.map((emoji) => (
                      <Pressable key={emoji} onPress={() => toggleReaction(message, emoji)} hitSlop={4}>
                        <Text style={styles.reactionPickerEmoji}>{emoji}</Text>
                      </Pressable>
                    ))}
                  </View>
                )}
              </View>
            </View>
          );
        }}
      />
      )}

      <View style={styles.inputRow}>
        <TextInput
          style={styles.input}
          value={input}
          onChangeText={setInput}
          placeholder="Message"
          placeholderTextColor={COLOURS.text3}
          multiline
        />
        <Pressable style={styles.sendButton} onPress={handleSend} accessibilityRole="button" accessibilityLabel="Send message">
          <Text style={[styles.sendButtonText, { color: accentColour }]}>➤</Text>
        </Pressable>
      </View>

      {showLevelUpConfetti && <ConfettiOverlay goldOnly onComplete={dismissLevelUpConfetti} />}
      <CelebrationModal
        visible={!!levelUpCelebration}
        icon={levelUpCelebration?.icon ?? '🏆'}
        title={levelUpCelebration?.title ?? ''}
        subtitle={levelUpCelebration?.subtitle ?? ''}
        onClose={dismissLevelUpCelebration}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLOURS.bg,
  },
  loadingText: {
    flex: 1,
    textAlign: 'center',
    textAlignVertical: 'center',
    paddingHorizontal: 32,
    color: COLOURS.text2,
    fontSize: FONT_SIZES.lg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLOURS.border,
  },
  backArrow: {
    fontSize: 26,
    color: COLOURS.text1,
    marginRight: 4,
  },
  headerTextBlock: {
    flex: 1,
  },
  headerName: {
    fontSize: FONT_SIZES.lg,
    fontWeight: '700',
    color: COLOURS.text1,
  },
  headerStatus: {
    fontSize: FONT_SIZES.sm,
    color: COLOURS.text2,
  },
  listContent: {
    padding: 16,
    gap: 8,
  },
  threadLoadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dividerRow: {
    alignItems: 'center',
    marginVertical: 8,
  },
  dividerText: {
    fontSize: FONT_SIZES.sm,
    color: COLOURS.text3,
  },
  bubbleRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 6,
    marginBottom: 4,
  },
  bubbleRowOutgoing: {
    justifyContent: 'flex-end',
  },
  bubbleRowIncoming: {
    justifyContent: 'flex-start',
  },
  bubble: {
    maxWidth: 260,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  bubbleOutgoing: {
    backgroundColor: COLOURS.dark,
    borderBottomRightRadius: 4,
  },
  bubbleIncoming: {
    backgroundColor: COLOURS.card,
    borderWidth: 1,
    borderColor: COLOURS.border,
    borderBottomLeftRadius: 4,
  },
  bubblePending: {
    opacity: 0.5,
  },
  pendingLabel: {
    marginTop: 2,
    fontSize: FONT_SIZES.sm,
    color: COLOURS.text3,
    textAlign: 'right',
  },
  bubbleTextOutgoing: {
    color: '#FFFFFF',
    fontSize: FONT_SIZES.md,
  },
  bubbleTextIncoming: {
    color: COLOURS.text1,
    fontSize: FONT_SIZES.md,
  },
  reactionRow: {
    flexDirection: 'row',
    gap: 4,
    marginTop: 4,
  },
  reactionPill: {
    backgroundColor: COLOURS.card,
    borderWidth: 1,
    borderColor: COLOURS.border,
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  reactionPillText: {
    fontSize: FONT_SIZES.sm,
  },
  reactionPicker: {
    position: 'absolute',
    top: -44,
    flexDirection: 'row',
    gap: 8,
    backgroundColor: COLOURS.card,
    borderWidth: 1,
    borderColor: COLOURS.border,
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  reactionPickerLeft: {
    left: 0,
  },
  reactionPickerRight: {
    right: 0,
  },
  reactionPickerEmoji: {
    fontSize: 20,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    padding: 12,
    borderTopWidth: 1,
    borderTopColor: COLOURS.border,
  },
  input: {
    flex: 1,
    maxHeight: 100,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLOURS.border,
    backgroundColor: COLOURS.card,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: FONT_SIZES.md,
    color: COLOURS.text1,
  },
  sendButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLOURS.dark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendButtonText: {
    color: COLOURS.gold,
    fontSize: 18,
  },
});
